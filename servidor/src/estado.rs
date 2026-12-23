//! O estado vivo do servidor: banco, quem está conectado, salas de chamada e as visões que cada
//! pessoa pode receber. Fica atrás de um Mutex; nada aqui dentro espera rede ou disco.
use crate::banco::*;
use crate::config::*;
use crate::js::*;
use hmac::{Hmac, Mac};
use indexmap::{IndexMap, IndexSet};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::cell::RefCell;
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use tokio::sync::{mpsc, Notify};

pub const STATUSES: &[&str] = &["online", "busy", "brb", "away", "phone", "lunch", "invisible"];
const GRUPOS: &[&str] = &["Favoritos", "Amigos", "Família", "Trabalho"];
const MAX_HISTORICO: usize = 500;
/// Quem não consegue receber (rede travada ou de propósito) não pode encher a memória do servidor.
const MAX_FILA: usize = 16 * 1024 * 1024;
pub const OCULTO: &str = "@oculto.invalid";

pub enum Saida { Texto(String), Ping, Fechar(u16, &'static str) }

pub struct Conexao {
    pub tx: mpsc::UnboundedSender<Saida>,
    pub fila: Arc<AtomicUsize>,
    /// Derruba na hora (mesmo com a escrita presa numa rede travada).
    pub matar: Arc<Notify>,
    pub user: Option<String>,
    pub host: String,
    pub ip: String,
    pub fk: String,
    pub sala: Option<String>,
    pub aberta: bool,
}
#[derive(Default)]
pub struct Presenca { pub sockets: IndexSet<String>, pub status: String }

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Participante { pub peer_id: String, pub email: String, pub mic: bool, pub cam: bool, pub screen: bool, pub deaf: bool }
pub struct Sala { pub gente: IndexMap<String, Participante>, pub inicio: i64, pub pico: usize, pub quem: String }

/// Marcações de tempo por chave, para os limites de uso.
#[derive(Default)]
pub struct Limite(HashMap<String, VecDeque<i64>>);
impl Limite {
    pub fn recentes(&mut self, chave: &str, janela: i64) -> usize {
        let t = agora();
        let Some(v) = self.0.get_mut(chave) else { return 0 };
        while v.front().is_some_and(|x| t - x >= janela) { v.pop_front(); }
        v.len()
    }
    pub fn anotar(&mut self, chave: &str) { self.0.entry(chave.into()).or_default().push_back(agora()); }
    pub fn esquecer(&mut self, chave: &str) { self.0.remove(chave); }
    /// No máximo `max` vezes por `janela` ms. Conta a tentativa atual quando ela passa.
    pub fn atingido(&mut self, chave: &str, max: usize, janela: i64) -> bool {
        if self.recentes(chave, janela) >= max { return true; }
        self.anotar(chave);
        false
    }
    /// Como `atingido`, mas quem insiste acima do limite continua barrado.
    pub fn insistiu(&mut self, chave: &str, max: usize, janela: i64) -> bool {
        self.recentes(chave, janela);
        self.anotar(chave);
        let v = self.0.get_mut(chave).unwrap();
        while v.len() > max + 1 { v.pop_front(); }
        v.len() > max
    }
    fn limpar(&mut self, t: i64) { self.0.retain(|_, v| v.back().is_some_and(|x| t - x < DIA)); }
}
#[derive(Default)]
pub struct Limites {
    pub tentativas: Limite, pub codigos: Limite, pub login: Limite, pub convites: Limite, pub grupos: Limite,
    pub nudge: Limite, pub wink: Limite, pub envios_conta: Limite, pub envios_ip: Limite, pub cadastros: Limite,
    pub denuncias: Limite, pub vinculo: Limite, pub admin: Limite,
}

pub struct Estado {
    pub cfg: Arc<Config>,
    pub db: Banco,
    pub sujo: Arc<Notify>,
    pub online: IndexMap<String, Presenca>,
    pub conexoes: HashMap<String, Conexao>,
    pub salas: IndexMap<String, Sala>,
    pub codigos: HashMap<String, String>,
    pub lim: Limites,
    pub chegou_apelido: bool,
    segredo_apelido: Vec<u8>,
    apelidos: RefCell<(HashMap<String, String>, HashMap<String, String>)>,
    segredo: Vec<u8>,
    pub codigo_admin: String,
    fk_indice: HashMap<String, String>,
    pub google: crate::google::Google,
}

fn hmac256(k: &[u8], s: &str) -> Vec<u8> {
    let mut m = <Hmac<Sha256>>::new_from_slice(k).expect("hmac");
    m.update(s.as_bytes());
    m.finalize().into_bytes().to_vec()
}
pub fn gravar_segredo(p: &std::path::Path, b: &[u8]) {
    let mut op = std::fs::OpenOptions::new();
    op.write(true).create(true).truncate(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut op, 0o600);
    if let Err(e) = op.open(p).and_then(|mut f| std::io::Write::write_all(&mut f, b)) { eprintln!("não gravei {}: {e}", p.display()); }
}

pub fn dm_id(a: &str, b: &str) -> String { if a <= b { format!("dm:{a}|{b}") } else { format!("dm:{b}|{a}") } }
pub fn campo<'a>(m: &'a Value, k: &str) -> &'a str { m.get(k).and_then(Value::as_str).unwrap_or("") }
pub fn escondido_de(m: &Value, quem: &str) -> bool { m.get("hiddenFor").and_then(Value::as_array).is_some_and(|a| a.iter().any(|x| x == quem)) }
pub fn sem_escondidos(m: &Value) -> Value { let mut m = m.clone(); if let Some(o) = m.as_object_mut() { o.shift_remove("hiddenFor"); } m }

pub fn slug_nick(s: &str) -> String {
    use std::sync::LazyLock;
    static TAGS: LazyLock<regex_lite::Regex> = LazyLock::new(|| regex_lite::Regex::new(r"(?i)\[/?(b|i|u|s|c|a|arco)(=[#\w]{1,12})?\]|\([^)]{0,3}\)").unwrap());
    let s = crate::senha::sem_acento(&TAGS.replace_all(s, ""));
    let n: String = s.chars().filter(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '_' | '.')).collect();
    let n: String = n.trim_matches(['.', '_']).chars().take(16).collect();
    if n.len() >= 2 { n } else { String::new() }
}
pub fn email_valido(e: &str) -> bool {
    let Some((a, d)) = e.split_once('@') else { return false };
    let Some((_, tld)) = d.rsplit_once('.') else { return false };
    let base = |s: &str, extra: &str| !s.is_empty() && s.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || extra.contains(c));
    e.len() <= 120 && base(a, "._%+-") && base(d, ".-") && d.len() > tld.len() + 1 && tld.len() >= 2 && tld.chars().all(|c| c.is_ascii_lowercase()) && tld != "invalid"
}

impl Estado {
    pub fn novo(cfg: Arc<Config>, db: Banco, sujo: Arc<Notify>) -> Self {
        let arq = cfg.dados.join("apelidos.key");
        let segredo_apelido = std::fs::read_to_string(&arq).ok().map(|s| s.trim().to_string()).filter(|s| s.len() >= 32).unwrap_or_else(|| {
            let k = hex::encode(aleatorios::<32>());
            gravar_segredo(&arq, format!("{k}\n").as_bytes());
            k
        }).into_bytes();
        // Chave para pseudonimizar registros que precisam sobreviver à exclusão da conta.
        let arq = cfg.dados.join(".segredo");
        let segredo = std::fs::read(&arq).unwrap_or_else(|_| { let k = aleatorios::<32>().to_vec(); gravar_segredo(&arq, &k); k });
        let arq = cfg.dados.join("codigo-moderacao.txt");
        let codigo_admin = std::fs::read_to_string(&arq).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).unwrap_or_else(|| {
            let c = crate::js::codigo(b"ABCDEFGHJKMNPQRSTUVWXYZ23456789", 8);
            gravar_segredo(&arq, format!("{c}\n").as_bytes());
            c
        });
        let mut e = Estado {
            cfg, db, sujo, online: IndexMap::new(), conexoes: HashMap::new(), salas: IndexMap::new(), codigos: HashMap::new(),
            lim: Limites::default(), chegou_apelido: false, segredo_apelido, apelidos: RefCell::default(),
            segredo, codigo_admin, fk_indice: HashMap::new(), google: Default::default(),
        };
        // Contas antigas ganham o código nick#1234 na primeira vez que o servidor sobe com esta versão.
        for email in e.db.users.keys().cloned().collect::<Vec<_>>() {
            let u = &e.db.users[&email];
            let c = u.codigo();
            if !u.nick.is_empty() && !u.tag.is_empty() && !e.codigos.contains_key(&c) { e.codigos.insert(c, email); continue; }
            let nick = Self::nick_padrao(&u.name, &email);
            e.dar_codigo(&email, nick);
            e.salvar();
        }
        for (t, s) in &e.db.tokens { if let Some(k) = &s.fk { e.fk_indice.insert(k.clone(), t.clone()); } }
        e
    }
    pub fn salvar(&self) { self.sujo.notify_one(); }
    pub fn pseudo(&self, email: &str) -> String { b64url(&hmac256(&self.segredo, email))[..22].to_string() }

    /* ---------------------------------------------------------- contas */
    pub fn u(&self, e: &str) -> Option<&Usuario> { self.db.users.get(e) }
    pub fn um(&mut self, e: &str) -> Option<&mut Usuario> { self.db.users.get_mut(e) }
    pub fn nome(&self, e: &str) -> String { self.u(e).map(|u| u.name.clone()).unwrap_or_default() }
    /// `dono` tem `outro` na lista?
    pub fn tem_contato(&self, dono: &str, outro: &str) -> bool { self.u(dono).is_some_and(|u| u.contacts.contains_key(outro)) }
    pub fn bloqueou(&self, dono: &str, outro: &str) -> bool { self.u(dono).and_then(|u| u.contacts.get(outro)).is_some_and(|c| c.blocked) }

    pub fn nick_padrao(nome: &str, email: &str) -> String {
        [slug_nick(nome), slug_nick(email.split('@').next().unwrap_or("")), "msn".into()].into_iter().find(|s| !s.is_empty()).unwrap()
    }
    pub fn dar_codigo(&mut self, email: &str, mut nick: String) {
        let Some(u) = self.db.users.get(email) else { return };
        if !u.nick.is_empty() && !u.tag.is_empty() && self.codigos.get(&u.codigo()).is_some_and(|e| e == email) { self.codigos.remove(&u.codigo()); }
        let livre = |t: &String, n: &str| !t.is_empty() && !self.codigos.contains_key(&format!("{n}#{t}"));
        let mut tag = Some(u.tag.clone()).filter(|t| livre(t, &nick));
        for i in 0.. {
            if tag.is_some() { break; }
            if i == 50 { nick = format!("{}{}", nick.chars().take(12).collect::<String>(), sortear(10, 100)); }
            tag = Some(sortear(1000, 10000).to_string()).filter(|t| livre(t, &nick));
        }
        let u = self.db.users.get_mut(email).unwrap();
        u.nick = nick;
        u.tag = tag.unwrap();
        self.codigos.insert(u.codigo(), email.into());
    }
    pub fn nova_conta(&mut self, email: &str, nome: String, senha: Option<(String, String)>, nasc: String) {
        let grupos: Vec<_> = GRUPOS.iter().map(|n| GrupoContatos { id: uid::<6>(), name: n.to_string() }).collect();
        let (salt, pass) = senha.unwrap_or_else(|| (uid::<16>(), String::new()));
        self.db.users.insert(email.into(), Usuario {
            email: email.into(), name: nome, salt, pass, accent: "aurora".into(), status: "online".into(), default_group: grupos[1].id.clone(),
            groups: grupos, created: agora(), birth: Some(nasc), last_seen: agora(), ..Default::default()
        });
    }
    pub fn nova_sessao(&mut self, email: &str) -> String {
        let t = uid::<24>();
        self.db.tokens.insert(t.clone(), Sessao { email: email.into(), ts: agora(), used: Some(agora()), fk: None });
        self.salvar();
        t
    }
    /// E-mail da conta dona desta sessão (ou `None` se venceu, não existe ou a conta está suspensa).
    pub fn da_sessao(&mut self, token: &str) -> Option<String> {
        let t = self.db.tokens.get_mut(token)?;
        if self.db.users.get(&t.email).is_none_or(|u| u.suspended.is_some()) { return None; }
        let (a, email) = (agora(), t.email.clone());
        if a - t.used.unwrap_or(t.ts) > self.cfg.ret.sessao {
            self.db.tokens.shift_remove(token);
            self.salvar();
            return None;
        }
        if a - t.used.unwrap_or(0) > HORA { t.used = Some(a); self.salvar(); }
        Some(email)
    }
    // Links de arquivo usam uma chave só para arquivos (k), separada do token da sessão: se um link vazar,
    // quem pegou não consegue entrar na conta.
    pub fn chave_arquivos(&mut self, token: &str) -> String {
        let Some(t) = self.db.tokens.get_mut(token) else { return String::new() };
        if let Some(k) = &t.fk { return k.clone(); }
        let k = uid::<18>();
        t.fk = Some(k.clone());
        self.fk_indice.insert(k.clone(), token.into());
        self.salvar();
        k
    }
    pub fn da_chave_arquivos(&mut self, k: &str) -> Option<String> {
        let tok = self.fk_indice.get(k)?.clone();
        if self.db.tokens.get(&tok).is_none_or(|t| t.fk.as_deref() != Some(k)) { self.fk_indice.remove(k); return None; }
        self.da_sessao(&tok)
    }
    pub fn encerrar_sessoes(&mut self, email: &str) { self.db.tokens.retain(|_, t| t.email != email); }

    /* --------------------------------------------------------- visões */
    pub fn me_view(&mut self, e: &str) -> Value {
        let extra = self.me_extra(e);
        let Some(u) = self.u(e) else { return Value::Null };
        let winks: Vec<_> = u.winks.iter().filter_map(|id| self.db.files.get(id).filter(|f| f.kind == "wink").map(|f| json!({ "id": id, "n": f.name, "v": f.tipo.starts_with("video/") }))).collect();
        let mut o = json!({
            "email": u.email, "name": u.name, "pm": u.pm, "avatar": u.avatar, "accent": u.accent, "codigo": u.codigo(), "convite": self.cfg.url_publica,
            "temSenha": !u.pass.is_empty(), "google": u.google.is_some(), "font": u.font, "music": u.music, "som": u.som,
            "status": self.online.get(e).map_or(&u.status, |p| &p.status), "groups": u.groups, "defaultGroup": u.default_group,
            "stickers": u.stickers, "winks": winks,
        });
        o.as_object_mut().unwrap().extend(extra);
        o
    }
    pub fn mandar_me(&mut self, e: &str) { let me = self.me_view(e); self.enviar_a(e, json!({ "t": "me", "me": me })); }

    fn status_visivel(&self, alvo: &str, viewer: &str) -> &str {
        match (self.u(alvo), self.online.get(alvo)) {
            (Some(t), Some(o)) if o.status != "invisible" && t.contacts.get(viewer).is_some_and(|c| !c.blocked) => &o.status,
            _ => "offline",
        }
    }
    pub fn contact_view(&self, viewer: &str, alvo: &str) -> Option<Value> {
        let (v, t) = (self.u(viewer)?, self.u(alvo)?);
        let entrada = v.contacts.get(alvo);
        let st = self.status_visivel(alvo, viewer);
        let mutuo = t.contacts.get(viewer).is_some_and(|c| !c.blocked);
        let mut o = json!({
            "email": alvo, "name": t.name, "accent": t.accent,
            "pm": if mutuo { &t.pm } else { "" }, "avatar": if mutuo { t.avatar.as_deref() } else { None },
            "music": if mutuo && t.music.on && st != "offline" { &t.music.text } else { "" },
            "som": if mutuo { &t.som } else { "" }, "status": st,
        });
        let m = o.as_object_mut().unwrap();
        por(m, "group", entrada.and_then(|c| c.group.clone()));
        m.insert("blocked".into(), entrada.is_some_and(|c| c.blocked).into());
        m.insert("pending".into(), (!t.contacts.contains_key(viewer)).into());
        Some(o)
    }
    pub fn member_view(&self, viewer: &str, m: &str) -> Value {
        let Some(t) = self.u(m) else { return json!({ "email": m, "name": m, "status": "offline" }) };
        let st = self.online.get(m).map_or("offline", |o| &o.status);
        if m != viewer {
            if self.tem_contato(viewer, m) { return self.contact_view(viewer, m).unwrap_or_default(); }
            let st = if st == "invisible" { "offline" } else { st };
            // ECA Digital, Art. 7º: perfil de menor fica no grau máximo de privacidade para quem não é contato.
            if Self::menor(t) { return json!({ "email": m, "name": t.name, "accent": t.accent, "avatar": null, "pm": "", "status": if st == "offline" { st } else { "online" }, "minor": true }); }
            return json!({ "email": m, "name": t.name, "avatar": t.avatar, "accent": t.accent, "pm": t.pm, "status": st });
        }
        json!({ "email": m, "name": t.name, "avatar": t.avatar, "accent": t.accent, "pm": t.pm, "status": st })
    }
    pub fn lista_contatos(&self, e: &str) -> Vec<Value> { self.u(e).map(|u| u.contacts.keys().filter_map(|c| self.contact_view(e, c)).collect()).unwrap_or_default() }
    pub fn lista_pedidos(&self, e: &str) -> Vec<Value> {
        self.u(e).map(|u| u.requests.iter().filter_map(|r| self.u(r)).map(|r| json!({ "email": r.email, "name": r.name, "avatar": r.avatar, "accent": r.accent })).collect()).unwrap_or_default()
    }

    /* ------------------------------------------------ privacidade do e-mail
       O e-mail de alguém só chega a quem é contato dessa pessoa (aceito dos dois lados, ou adicionado
       digitando o próprio e-mail). Para o resto vai um apelido fixo e opaco "<hex>@oculto.invalid", que
       o servidor traduz de volta quando volta num pedido. Moderadores veem tudo. */
    pub fn apelido_de(&self, email: &str) -> String {
        if let Some(a) = self.apelidos.borrow().0.get(email) { return a.clone(); }
        let a = format!("{}{OCULTO}", &hex::encode(hmac256(&self.segredo_apelido, email))[..20]);
        let mut m = self.apelidos.borrow_mut();
        m.0.insert(email.into(), a.clone());
        m.1.insert(a.clone(), email.into());
        a
    }
    fn email_do_apelido(&self, a: &str) -> Option<String> {
        let a = a.to_lowercase();
        if let Some(e) = self.apelidos.borrow().1.get(&a) { return Some(e.clone()); }
        if a.len() != 20 + OCULTO.len() { return None; }
        // Apelido de antes de um reinício: refaz a tabela de quem tem conta.
        for e in self.db.users.keys() { self.apelido_de(e); }
        self.apelidos.borrow().1.get(&a).cloned()
    }
    fn pode_ver_email(&self, viewer: &str, alvo: &str) -> bool {
        if viewer == alvo { return true; }
        let Some(v) = self.u(viewer) else { return false };
        if self.admin(v) { return true; }
        if v.contacts.get(alvo).is_some_and(|c| c.por_email || self.tem_contato(alvo, viewer)) { return true; }
        // Supervisão familiar (ECA Digital): responsável e menor se veem; o responsável vê com quem o menor fala.
        if self.u(alvo).is_some_and(|a| a.guardian.as_deref() == Some(viewer)) || v.guardian.as_deref() == Some(alvo) { return true; }
        v.wards.iter().filter_map(|w| self.u(w)).filter(|w| w.guardian.as_deref() == Some(viewer)).any(|w| {
            w.contacts.contains_key(alvo) || w.requests.iter().any(|r| r == alvo) || self.db.approvals.iter().any(|x| x.ward == w.email && x.other == alvo)
        })
    }
    fn oculta_str(&self, viewer: &str, s: String, campo: Option<&str>) -> String {
        if s.len() > 330 || !s.contains('@') { return s; }
        if self.db.users.contains_key(&s) { return if self.pode_ver_email(viewer, &s) { s } else { self.apelido_de(&s) }; }
        if let Some((a, b)) = s.strip_prefix("dm:").and_then(|r| r.split_once('|')) {
            if self.db.users.contains_key(a) && self.db.users.contains_key(b) { return dm_id(&self.oculta_str(viewer, a.into(), None), &self.oculta_str(viewer, b.into(), None)); }
            return s;
        }
        // Campos que guardam o e-mail de quem já apagou a conta (mensagens de sistema antigas): também viram apelido.
        let de_pessoa = matches!(campo, Some("email" | "from" | "who" | "owner" | "by" | "author" | "guardian" | "ward"));
        if de_pessoa && !s.ends_with(OCULTO) && !s.contains(char::is_whitespace) && s.split('@').count() == 2 && !self.u(viewer).is_some_and(|v| self.admin(v)) { return self.apelido_de(&s); }
        s
    }
    pub fn ocultar(&self, viewer: &str, x: Value, campo: Option<&str>) -> Value {
        match x {
            Value::String(s) => Value::String(self.oculta_str(viewer, s, campo)),
            Value::Array(a) => Value::Array(a.into_iter().map(|v| self.ocultar(viewer, v, campo)).collect()),
            Value::Object(o) => Value::Object(o.into_iter().map(|(k, v)| { let v = self.ocultar(viewer, v, Some(&k)); (self.oculta_str(viewer, k, None), v) }).collect()),
            x => x,
        }
    }
    fn revela_str(&mut self, s: &mut String) {
        if s.len() > 330 || !s.contains(OCULTO) { return; }
        if let Some(e) = self.email_do_apelido(s) { self.chegou_apelido = true; *s = e; return; }
        if let Some((a, b)) = s.strip_prefix("dm:").and_then(|r| r.split_once('|')) {
            let (mut a, mut b) = (a.to_string(), b.to_string());
            self.revela_str(&mut a);
            self.revela_str(&mut b);
            *s = dm_id(&a, &b);
        }
    }
    /// O que chega do app: troca os apelidos pelos e-mails de verdade.
    pub fn revelar(&mut self, x: &mut Value) {
        match x {
            Value::String(s) => self.revela_str(s),
            Value::Array(a) => a.iter_mut().for_each(|v| self.revelar(v)),
            Value::Object(o) => o.values_mut().for_each(|v| self.revelar(v)),
            _ => {}
        }
    }

    /* ---------------------------------------------------------- envio */
    fn enfileirar(&self, c: &Conexao, s: String) {
        if !c.aberta { return; }
        if c.fila.load(Ordering::Relaxed) > MAX_FILA { c.matar.notify_one(); return; }
        c.fila.fetch_add(s.len(), Ordering::Relaxed);
        let _ = c.tx.send(Saida::Texto(s));
    }
    /// Manda para uma janela.
    pub fn enviar(&self, ws: &str, v: Value) {
        let Some(c) = self.conexoes.get(ws) else { return };
        let v = match &c.user { Some(e) => self.ocultar(e, v, None), None => v };
        self.enfileirar(c, v.to_string());
    }
    /// Manda para todas as janelas da pessoa.
    pub fn enviar_a(&self, email: &str, v: Value) {
        let Some(o) = self.online.get(email) else { return };
        let s = self.ocultar(email, v, None).to_string();
        for ws in &o.sockets { if let Some(c) = self.conexoes.get(ws) { self.enfileirar(c, s.clone()); } }
    }
    pub fn erro(&self, ws: &str, texto: impl Into<String>) { self.enviar(ws, json!({ "t": "err", "text": texto.into() })); }
    pub fn info(&self, ws: &str, texto: impl Into<String>) { self.enviar(ws, json!({ "t": "info", "text": texto.into() })); }
    pub fn info_a(&self, email: &str, texto: impl Into<String>) { self.enviar_a(email, json!({ "t": "info", "text": texto.into() })); }
    pub fn fechar(&mut self, ws: &str, codigo: u16, motivo: &'static str) {
        if let Some(c) = self.conexoes.get_mut(ws) { c.aberta = false; let _ = c.tx.send(Saida::Fechar(codigo, motivo)); }
    }

    pub fn avisar_presenca(&self, email: &str) {
        for outro in self.online.keys().filter(|o| *o != email) {
            if self.tem_contato(outro, email) { self.empurrar_contato(outro, email); }
            if self.db.servers.values().any(|s| s.tem(email) && s.tem(outro)) { self.enviar_a(outro, json!({ "t": "serverMember", "member": self.member_view(outro, email) })); }
        }
    }
    pub fn empurrar_contatos(&self, e: &str) {
        let Some(u) = self.u(e) else { return };
        if self.online.contains_key(e) { self.enviar_a(e, json!({ "t": "contacts", "contacts": self.lista_contatos(e), "groups": u.groups, "requests": self.lista_pedidos(e) })); }
    }
    pub fn empurrar_contato(&self, viewer: &str, alvo: &str) {
        if self.tem_contato(viewer, alvo) && self.online.contains_key(viewer) { if let Some(c) = self.contact_view(viewer, alvo) { self.enviar_a(viewer, json!({ "t": "contact", "contact": c })); } }
    }

    /* ------------------------------------------------------ conversas */
    pub fn membros(&self, id: &str) -> Option<Vec<String>> {
        if let Some(r) = id.strip_prefix("ch:") {
            let mut p = r.split(':');
            let s = self.db.servers.get(p.next()?)?;
            return (s.canal(p.next()?)?.tipo == "text").then(|| s.members.clone());
        }
        if let Some(r) = id.strip_prefix("dm:") {
            let (a, b) = r.split_once('|')?;
            return (self.u(a).is_some() && self.u(b).is_some()).then(|| vec![a.into(), b.into()]);
        }
        self.db.convs.get(id).map(|c| c.members.clone())
    }
    pub fn participa(&self, id: &str, e: &str) -> bool { self.membros(id).is_some_and(|m| m.iter().any(|x| x == e)) }
    /// Pode publicar nesta conversa? Conversa privada exige que os dois sejam contatos um do outro.
    pub fn pode_postar(&self, e: &str, id: &str) -> bool {
        let (Some(u), Some(m)) = (self.u(e), self.membros(id)) else { return false };
        if !m.iter().any(|x| x == e) || self.pendente(u) || u.suspended.is_some() { return false; }
        if id.starts_with("dm:") {
            let Some(outro) = m.iter().find(|x| *x != e) else { return false };
            return self.tem_contato(e, outro) && self.tem_contato(outro, e);
        }
        true
    }
    pub fn conv_info(&self, id: &str, viewer: &str) -> Value {
        let ms: Vec<_> = self.membros(id).unwrap_or_default().iter().map(|m| self.member_view(viewer, m)).collect();
        json!({ "id": id, "group": !id.starts_with("dm:"), "members": ms })
    }
    pub fn historico(&self, id: &str, viewer: &str) -> Vec<Value> {
        let Some(l) = self.db.messages.get(id) else { return vec![] };
        let mut v: Vec<_> = l.iter().rev().filter(|m| !escondido_de(m, viewer)).take(60).cloned().collect();
        v.reverse();
        v
    }
    pub fn mensagem(&self, conv: &str, id: &str) -> Option<&Value> { self.db.messages.get(conv)?.iter().rev().find(|m| campo(m, "id") == id) }
    pub fn mensagem_mut(&mut self, conv: &str, id: &str) -> Option<&mut Value> { self.db.messages.get_mut(conv)?.iter_mut().rev().find(|m| campo(m, "id") == id) }
    pub fn guardar(&mut self, conv: &str, m: Value) {
        let v = self.db.messages.entry(conv.into()).or_default();
        v.push(m);
        if v.len() > MAX_HISTORICO { v.drain(..v.len() - MAX_HISTORICO); }
        self.salvar();
    }
    /// Publica uma mensagem na conversa e entrega a quem pode ver. Devolve o id dela.
    pub fn entregar(&mut self, conv: &str, de: &str, corpo: Value) -> Option<String> {
        let membros = self.membros(conv)?;
        let fora: Vec<String> = membros.iter().filter(|x| *x != de && self.bloqueou(x, de)).cloned().collect();
        let id = uid::<8>();
        let mut m = Obj::new();
        m.insert("id".into(), id.clone().into());
        m.insert("from".into(), de.into());
        m.insert("ts".into(), agora().into());
        if let Value::Object(c) = corpo { m.extend(c); }
        let publica = Value::Object(m.clone());
        if !fora.is_empty() { m.insert("hiddenFor".into(), json!(fora)); }
        self.guardar(conv, Value::Object(m));
        let conta = !conv.starts_with("ch:") && matches!(campo(&publica, "type"), "text" | "nudge" | "wink" | "file" | "image" | "sticker" | "gif" | "jogo" | "roda" | "voz");
        let quem = json!({ "id": conv, "members": membros });
        for x in membros.iter().filter(|x| !fora.contains(x)) {
            if conta && x != de { if let Some(u) = self.um(x) { *u.unread.entry(conv.into()).or_insert(0) += 1; } }
            if !self.online.contains_key(x) { continue; }
            self.enviar_a(x, json!({ "t": "msg", "conv": quem, "m": publica }));
            // Contador de não lidas para todas as janelas da pessoa (a bolinha vermelha na lista).
            if x != de { if let Some(n) = self.u(x).and_then(|u| u.unread.get(conv)) { self.enviar_a(x, json!({ "t": "unread", "conv": conv, "n": n })); } }
        }
        Some(id)
    }
    pub fn mandar_conversa(&self, conv: &str, foco: Option<&str>, revelar: bool) {
        for x in self.membros(conv).unwrap_or_default() {
            self.enviar_a(&x, json!({ "t": "conv", "conv": self.conv_info(conv, &x), "history": self.historico(conv, &x), "focus": foco == Some(&x), "reveal": revelar }));
        }
    }

    /* ----------------------------------------------------- servidores */
    pub fn server_view(&self, viewer: &str, s: &Servidor) -> Value {
        let voz: Obj = s.channels.iter().filter(|c| c.tipo == "voice").map(|c| (c.id.clone(), json!(self.gente(&format!("vc:{}:{}", s.id, c.id))))).collect();
        json!({
            "id": s.id, "name": s.name, "icon": s.icon, "accent": s.accent, "owner": s.owner, "invite": s.invite, "channels": s.channels,
            "members": s.members.iter().map(|m| self.member_view(viewer, m)).collect::<Vec<_>>(), "voice": voz,
        })
    }
    pub fn lista_servidores(&self, e: &str) -> Vec<Value> { self.db.servers.values().filter(|s| s.tem(e)).map(|s| self.server_view(e, s)).collect() }
    pub fn empurrar_servidor(&self, id: &str) {
        let Some(s) = self.db.servers.get(id) else { return };
        for m in s.members.iter().filter(|m| self.online.contains_key(*m)) { self.enviar_a(m, json!({ "t": "server", "server": self.server_view(m, s) })); }
    }
    pub fn novo_convite(&self) -> String {
        loop {
            let c = codigo(b"abcdefghjkmnpqrstuvwxyz23456789", 10);
            if !self.db.servers.values().any(|s| s.invite == c) { return c; }
        }
    }
    pub fn tirar_do_servidor(&mut self, id: &str, email: &str, evento: &str) {
        let Some(s) = self.db.servers.get_mut(id) else { return };
        s.members.retain(|m| m != email);
        let (nome, primeiro) = (s.name.clone(), s.primeiro_texto());
        let salas: Vec<_> = s.channels.iter().map(|c| format!("vc:{id}:{}", c.id)).collect();
        for sala in salas {
            let sair: Vec<_> = self.salas.get(&sala).map(|r| r.gente.values().filter(|p| p.email == email).map(|p| p.peer_id.clone()).collect()).unwrap_or_default();
            for p in sair { self.sair_da_sala(&p); }
        }
        self.salvar();
        if let Some(ch) = primeiro { self.entregar(&ch, email, json!({ "type": "sys", "event": evento, "who": email })); }
        self.enviar_a(email, json!({ "t": "serverGone", "id": id, "reason": if evento == "srvkick" { format!("Você foi removido(a) do servidor \"{nome}\".") } else { String::new() } }));
        self.empurrar_servidor(id);
    }
    pub fn apagar_servidor(&mut self, id: &str, motivo: &str) {
        let Some(s) = self.db.servers.get(id).cloned() else { return };
        for c in &s.channels {
            self.fechar_sala(&format!("vc:{id}:{}", c.id));
            self.db.messages.shift_remove(&format!("ch:{id}:{}", c.id));
        }
        self.db.servers.shift_remove(id);
        self.salvar();
        for m in &s.members { self.enviar_a(m, json!({ "t": "serverGone", "id": id, "reason": if *m == s.owner { "" } else { motivo } })); }
    }

    /* ----------------------------------------------- salas de chamada */
    pub fn gente(&self, sala: &str) -> Vec<Participante> { self.salas.get(sala).map(|r| r.gente.values().cloned().collect()).unwrap_or_default() }
    pub fn acesso_sala(&self, sala: &str, e: &str) -> bool {
        if let Some(r) = sala.strip_prefix("vc:") {
            let mut p = r.split(':');
            let (Some(s), Some(c)) = (p.next().and_then(|s| self.db.servers.get(s)), p.next()) else { return false };
            return s.tem(e) && s.canal(c).is_some_and(|c| c.tipo == "voice");
        }
        sala.strip_prefix("conv:").is_some_and(|c| self.pode_postar(e, c))
    }
    pub fn avisar_sala(&self, sala: &str) {
        let gente = self.gente(sala);
        if let Some(r) = sala.strip_prefix("vc:") {
            let mut p = r.split(':');
            let (sid, cid) = (p.next().unwrap_or(""), p.next().unwrap_or(""));
            if let Some(s) = self.db.servers.get(sid) { for m in &s.members { self.enviar_a(m, json!({ "t": "voiceState", "server": sid, "channel": cid, "participants": gente })); } }
        } else {
            let conv = &sala[5..];
            for m in self.membros(conv).unwrap_or_default() { self.enviar_a(&m, json!({ "t": "callState", "conv": conv, "participants": gente })); }
        }
    }
    pub fn sair_da_sala(&mut self, ws: &str) {
        let Some(sala) = self.conexoes.get_mut(ws).and_then(|c| c.sala.take()) else { return };
        let Some(r) = self.salas.get_mut(&sala) else { return };
        let eu = r.gente.shift_remove(ws);
        let (vazia, outros) = (r.gente.is_empty(), r.gente.keys().cloned().collect::<Vec<_>>());
        for o in outros { self.enviar(&o, json!({ "t": "callPeerLeft", "room": sala, "peerId": ws })); }
        if vazia {
            let r = self.salas.shift_remove(&sala).unwrap();
            if let Some(conv) = sala.strip_prefix("conv:").filter(|_| eu.is_some()) {
                self.entregar(conv, &r.quem, json!({ "type": "call", "event": if r.pico > 1 { "end" } else { "missed" }, "dur": agora() - r.inicio }));
            }
        }
        self.avisar_sala(&sala);
    }
    pub fn fechar_sala(&mut self, sala: &str) {
        for p in self.gente(sala) {
            self.enviar(&p.peer_id, json!({ "t": "callKicked", "room": sala }));
            self.sair_da_sala(&p.peer_id);
        }
    }
    pub fn chamadas_de(&self, e: &str) -> Vec<Value> {
        self.salas.keys().filter_map(|s| s.strip_prefix("conv:")).filter(|c| self.participa(c, e)).map(|c| json!({ "conv": c, "participants": self.gente(&format!("conv:{c}")) })).collect()
    }

    /* ------------------------------------------- STUN e retransmissão */
    fn turn_para(&self, email: &str) -> Option<Value> {
        let c = &self.cfg;
        if c.turn_urls.is_empty() { return None; }
        if c.turn_secret.is_empty() { return (!c.turn_user.is_empty()).then(|| json!({ "urls": c.turn_urls, "username": c.turn_user, "credential": c.turn_pass })); }
        use base64::Engine;
        let usuario = format!("{}:{}", agora() / 1000 + 86400, &hex::encode(Sha256::digest(email))[..12]);
        let mut m = <Hmac<sha1::Sha1>>::new_from_slice(c.turn_secret.as_bytes()).expect("hmac");
        m.update(usuario.as_bytes());
        let senha = base64::engine::general_purpose::STANDARD.encode(m.finalize().into_bytes());
        Some(json!({ "urls": c.turn_urls, "username": usuario, "credential": senha }))
    }
    /// Precisa esconder os IPs nesta sala? Canal de voz: sempre. Conversa: só vai direto se todo mundo é contato de todo mundo.
    pub fn precisa_relay(&self, sala: &str) -> bool {
        if !self.cfg.tem_turn() { return false; }
        let Some(conv) = sala.strip_prefix("conv:") else { return true };
        let ms = self.membros(conv).unwrap_or_default();
        ms.iter().any(|a| ms.iter().any(|b| a != b && !self.tem_contato(a, b)))
    }
    pub fn ice_para(&self, host: &str, email: &str) -> Value {
        // Acessando pelo IP, o STUN próprio fica no mesmo IP. Pelo domínio (túnel), usar o STUN próprio
        // entregaria o IP de casa para quem abre o site: usa o da Cloudflare.
        let c = &self.cfg;
        let host = match host.rsplit_once(':') { Some((h, p)) if !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()) => h, _ => host };
        let por_ip = host == "localhost" || (!host.is_empty() && host.chars().all(|c| c.is_ascii_digit() || c == '.')) || (host.starts_with('[') && host.ends_with(']'));
        let mut l = vec![];
        if c.stun_porta != 0 && por_ip { l.push(json!({ "urls": [format!("stun:{host}:{}", c.stun_porta)] })); }
        else if !c.public_host.is_empty() && c.stun_porta != 0 { l.push(json!({ "urls": [format!("stun:{}:{}", c.public_host, c.stun_porta)] })); }
        else if !host.is_empty() { l.push(json!({ "urls": [c.stun_dominio] })); }
        if c.stun_publico { l.push(json!({ "urls": ["stun:stun.l.google.com:19302"] })); }
        l.extend(self.turn_para(email));
        Value::Array(l)
    }

    /* -------------------------------------------------- tarefas de fundo */
    pub fn estatisticas(&self) -> Value { json!({ "online": self.online.len(), "contas": self.db.users.len() }) }
    pub fn a_todos(&self, f: impl Fn(&str, &Conexao) -> Value) {
        for (e, o) in &self.online { for ws in &o.sockets { if let Some(c) = self.conexoes.get(ws) { self.enviar(ws, f(e, c)); } } }
    }
    pub fn limpar_limites(&mut self) {
        let t = agora();
        let l = &mut self.lim;
        for m in [&mut l.tentativas, &mut l.codigos, &mut l.login, &mut l.convites, &mut l.grupos, &mut l.nudge, &mut l.wink, &mut l.envios_conta, &mut l.envios_ip, &mut l.cadastros, &mut l.denuncias, &mut l.vinculo, &mut l.admin] { m.limpar(t); }
    }
    /// Bandeiras de partidas que não existem mais (mensagem apagada, conversa removida, histórico cortado).
    pub fn limpar_minas(&mut self) {
        let vivas: std::collections::HashSet<String> = self.db.messages.values().flatten()
            .filter(|m| campo(m, "jogo") == "bandeiras" && !verdade(m.get("fim")) && !verdade(m.get("removed"))).map(|m| campo(m, "id").to_string()).collect();
        self.db.minas.retain(|k, _| vivas.contains(k));
    }
}
