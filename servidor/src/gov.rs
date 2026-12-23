//! Privacidade (LGPD), proteção de crianças e adolescentes (ECA Digital) e moderação.
//! Fica num módulo separado para ser fácil de auditar.
//!   LGPD = Lei 13.709/2018 · ECA Digital = Lei 15.211/2025 + Decreto 12.880/2026
use crate::banco::*;
use crate::config::*;
use crate::estado::*;
use crate::js::*;
use chrono::Datelike;
use serde_json::{json, Value};

pub const CATEGORIAS: &[(&str, &str)] = &[
    ("abuso-sexual-infantil", "Abuso ou exploração sexual de criança/adolescente"),
    ("aliciamento", "Aliciamento ou contato sexual com menor"),
    ("assedio", "Assédio ou intimidação (bullying)"),
    ("violencia", "Violência ou ameaça"),
    ("odio", "Discurso de ódio ou discriminação"),
    ("autolesao", "Incentivo a automutilação ou suicídio"),
    ("golpe", "Golpe, fraude ou perfil falso"),
    ("spam", "Spam"),
    ("menor-sem-responsavel", "Conta de menor de 16 anos sem responsável"),
    ("privacidade", "Exposição de dados ou imagem sem permissão"),
    ("outro", "Outro motivo"),
];
pub fn categorias() -> Value { Value::Object(CATEGORIAS.iter().map(|(k, v)| (k.to_string(), (*v).into())).collect()) }
fn rotulo(c: &str) -> Option<&'static str> { CATEGORIAS.iter().find(|(k, _)| *k == c).map(|(_, v)| *v) }
fn categoria(v: Option<&Value>) -> &'static str { let t = texto(v); CATEGORIAS.iter().find(|(k, _)| *k == t).map_or("outro", |(k, _)| k) }
fn grave(c: &str) -> bool { matches!(c, "abuso-sexual-infantil" | "aliciamento") }
pub fn hoje() -> String { chrono::Local::now().format("%Y-%m-%d").to_string() }

/// Idade em anos completos; `None` se a data não estiver no formato aaaa-mm-dd.
pub fn idade(nasc: &str) -> Option<i64> {
    let b = nasc.as_bytes();
    if b.len() != 10 || !b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() }) { return None; }
    let n = |r: std::ops::Range<usize>| nasc[r].parse::<i64>().unwrap_or(0);
    let h = chrono::Local::now();
    let (m, d) = (i64::from(h.month()), i64::from(h.day()));
    Some(i64::from(h.year()) - n(0..4) - i64::from((m, d) < (n(5..7), n(8..10))))
}

/// Quem é a pessoa por trás do alvo de uma denúncia.
fn sujeito(t: &Value) -> String { ["author", "email", "owner"].iter().map(|k| campo(t, k)).find(|s| !s.is_empty()).unwrap_or("").to_string() }

impl Estado {
    /* ------------------------------------------------------------ idade */
    fn idade_de(u: &Usuario) -> Option<i64> { idade(u.birth.as_deref().unwrap_or("")) }
    /// Sem data de nascimento: trata como menor (mais protetivo).
    pub fn menor(u: &Usuario) -> bool { Self::idade_de(u).is_none_or(|a| a < 18) }
    pub fn precisa_responsavel(u: &Usuario) -> bool { u.force_guardian || Self::idade_de(u).unwrap_or(0) <= IDADE_VINCULO }
    pub fn pendente(&self, u: &Usuario) -> bool { Self::precisa_responsavel(u) && !u.guardian.as_ref().is_some_and(|g| self.db.users.contains_key(g)) }
    pub fn supervisionado(&self, u: &Usuario) -> bool { Self::precisa_responsavel(u) && !self.pendente(u) }
    /// Como os e-mails não são verificados no cadastro, estar em ADMIN_EMAILS não basta: a pessoa ainda
    /// precisa digitar o código de ativação que só aparece na pasta de dados do servidor.
    pub fn admin(&self, u: &Usuario) -> bool { u.admin_ok && self.cfg.admins.contains(&u.email) }
    pub fn precisa_aprovar(&self, menor: &Usuario, outro: &str) -> bool { self.supervisionado(menor) && !menor.supervision.allow_contacts && !menor.approved.iter().any(|x| x == outro) }
    pub fn sem_servidores(&self, u: &Usuario) -> bool { self.pendente(u) || (self.supervisionado(u) && !u.supervision.allow_servers) }

    /// Código que o responsável digita para vincular a conta do(a) menor: 8 caracteres, troca a cada 7 dias.
    fn codigo_vinculo(&mut self, e: &str) -> String {
        let u = &self.db.users[e];
        if let Some(c) = &u.link_code { if agora() - u.link_code_ts < 7 * DIA { return c.clone(); } }
        let c = loop {
            let c = codigo(b"ABCDEFGHJKMNPQRSTUVWXYZ23456789", 8);
            if !self.db.users.values().any(|x| x.link_code.as_ref() == Some(&c)) { break c; }
        };
        let u = self.um(e).unwrap();
        u.link_code = Some(c.clone());
        u.link_code_ts = agora();
        self.salvar();
        c
    }
    pub fn me_extra(&mut self, e: &str) -> Obj {
        let Some(u) = self.u(e) else { return Obj::new() };
        let pend = self.pendente(u);
        let link = if pend { Some(self.codigo_vinculo(e)) } else { None };
        let u = &self.db.users[e];
        let resp = u.guardian.as_ref().and_then(|g| self.u(g)).map(|g| json!({ "email": g.email, "name": g.name }));
        let admin = self.admin(u);
        let Value::Object(o) = json!({
            "age": Self::idade_de(u), "minor": Self::menor(u), "needsGuardian": Self::precisa_responsavel(u), "pending": pend, "linkCode": link, "guardian": resp,
            "supervision": self.supervisionado(u).then_some(&u.supervision),
            "wards": u.wards.iter().filter(|w| self.u(w).is_some_and(|w| w.guardian.as_deref() == Some(e))).count(),
            "admin": admin, "adminPending": self.cfg.admins.contains(e) && !admin, "terms": u.terms.as_ref().map(|t| &t.version),
            "notices": &u.notices[u.notices.len().saturating_sub(20)..],
        }) else { unreachable!() };
        o
    }

    /* ---------------------------- aceite dos termos e registro de acessos */
    pub fn aceitar_termos(&mut self, e: &str) {
        let at = agora();
        if let Some(u) = self.um(e) { u.terms = Some(Termos { version: TERMOS_VERSAO.into(), at }); }
        let h = self.pseudo(e);
        self.db.aceites.push(json!({ "h": h, "v": TERMOS_VERSAO, "at": at }));
        self.salvar();
    }
    pub fn registrar_acesso(&mut self, e: &str, ip: &str, ev: &str) {
        let a = &mut self.db.acessos;
        a.push(Acesso { e: e.into(), ip: cortar(ip, 64), ts: agora(), ev: ev.into() });
        if a.len() > 101_000 { a.drain(..a.len() - 100_000); }
    }

    /* ------------------------------------------------- supervisão familiar */
    fn wards_view(&self, g: &str) -> Vec<Value> {
        let (Some(resp), dia) = (self.u(g), hoje()) else { return vec![] };
        resp.wards.iter().filter_map(|e| self.u(e)).filter(|w| w.guardian.as_deref() == Some(g)).map(|w| json!({
            "email": w.email, "name": w.name, "age": Self::idade_de(w), "lastSeen": w.last_seen, "online": self.online.contains_key(&w.email),
            "minutesToday": if w.usage.day == dia { w.usage.minutes } else { 0 }, "supervision": w.supervision,
            "contacts": w.contacts.keys().filter_map(|c| self.u(c)).map(|c| json!({ "email": c.email, "name": c.name, "adult": !Self::menor(c), "mutual": c.contacts.contains_key(&w.email) })).collect::<Vec<_>>(),
            "servers": self.db.servers.values().filter(|s| s.tem(&w.email)).map(|s| json!({ "id": s.id, "name": s.name })).collect::<Vec<_>>(),
            "approvals": self.db.approvals.iter().filter(|a| a.ward == w.email).filter_map(|a| self.u(&a.other).map(|o| json!({ "id": a.id, "other": a.other, "name": o.name, "adult": !Self::menor(o), "dir": a.dir, "at": a.at }))).collect::<Vec<_>>(),
        })).collect()
    }
    fn empurrar_wards(&self, g: &str) { if self.u(g).is_some() { self.enviar_a(g, json!({ "t": "wards", "wards": self.wards_view(g) })); } }
    fn ward_de(&self, g: &str, v: Option<&Value>) -> Option<String> {
        let e = texto(v).to_lowercase();
        (self.u(&e)?.guardian.as_deref() == Some(g) && self.u(g)?.wards.contains(&e)).then_some(e)
    }
    pub fn pedir_aprovacao(&mut self, menor: &str, outro: &str, dir: &str, grupo: Option<&Value>, ws: &str) {
        if !self.db.approvals.iter().any(|a| a.ward == menor && a.other == outro) {
            self.db.approvals.push(Aprovacao { id: uid::<8>(), ward: menor.into(), other: outro.into(), dir: dir.into(), group: Some(texto(grupo)).filter(|s| !s.is_empty()), at: agora() });
            self.salvar();
            if let Some(g) = self.u(menor).and_then(|u| u.guardian.clone()) {
                self.empurrar_wards(&g);
                self.info_a(&g, format!("{} tem um contato aguardando sua autorização em \"Supervisão familiar\".", self.nome(menor)));
            }
        }
        self.info(ws, if dir == "out" { "Pedimos autorização ao seu responsável. Quando ele aprovar, o pedido de amizade é enviado." } else { "Pedido enviado. A pessoa vai receber quando puder." });
    }

    /* ------------------------------------------- avisos e moderação */
    fn avisar(&mut self, e: &str, aviso: Value) {
        let Some(u) = self.um(e) else { return };
        let mut n = Obj::new();
        n.insert("id".into(), uid::<8>().into());
        n.insert("at".into(), agora().into());
        if let Value::Object(a) = aviso { n.extend(a); }
        u.notices.push(n.into());
        let sobra = u.notices.len().saturating_sub(20);
        u.notices.drain(..sobra);
        self.salvar();
        self.mandar_me(e);
    }
    fn avisar_moderacao(&self) {
        let n = self.db.reports.iter().filter(|r| campo(r, "status") == "aberta" || r.pointer("/appeal/status").is_some_and(|s| s == "pendente")).count();
        for a in &self.cfg.admins { self.enviar_a(a, json!({ "t": "modPing", "open": n })); }
    }
    fn suspender(&mut self, e: &str, motivo: &str, denuncia: &str) {
        let Some(u) = self.um(e) else { return };
        u.suspended = Some(Suspensao { reason: motivo.into(), at: agora(), report: Some(denuncia.into()) });
        self.encerrar_sessoes(e);
        self.enviar_a(e, json!({ "t": "suspended", "reason": motivo }));
        self.fechar_todas(e);
        self.salvar();
    }
    fn fechar_todas(&mut self, e: &str) {
        for ws in self.online.get(e).map(|o| o.sockets.iter().cloned().collect::<Vec<_>>()).unwrap_or_default() { self.fechar(&ws, 1000, ""); }
    }
    fn report_view(&self, r: &Value) -> Value {
        let mut o = r.as_object().cloned().unwrap_or_default();
        let nome = |e: &str| self.u(e).map(|u| u.name.clone());
        let por_quem = match campo(r, "by") { "" => r.pointer("/reporter/nome").and_then(Value::as_str).map(String::from), by => Some(nome(by).unwrap_or_else(|| "(conta excluída)".into())) };
        let t = &r["target"];
        let alvo = match (campo(t, "email"), campo(t, "author")) { ("", "") => t.get("name").and_then(Value::as_str).map(String::from), ("", a) => nome(a), (e, _) => nome(e) };
        let cat = campo(r, "category");
        por(&mut o, "byName", por_quem);
        por(&mut o, "targetName", alvo);
        por(&mut o, "categoryLabel", Some(rotulo(cat).unwrap_or(cat)));
        o.into()
    }

    /* ------------------------------------------- exclusão de conta */
    pub fn excluir_conta(&mut self, e: &str, motivo: &str) {
        if self.u(e).is_none() { return; }
        self.enviar_a(e, json!({ "t": "accountDeleted", "motivo": motivo }));
        for ws in self.online.get(e).map(|o| o.sockets.iter().cloned().collect::<Vec<_>>()).unwrap_or_default() { self.sair_da_sala(&ws); }
        self.fechar_todas(e);
        self.online.shift_remove(e);
        self.encerrar_sessoes(e);
        // Conversas: apaga as mensagens da pessoa e as conversas privadas dela.
        self.db.messages.retain(|c, l| {
            if c.strip_prefix("dm:").is_some_and(|r| r.split('|').any(|x| x == e)) { return false; }
            l.retain(|m| campo(m, "from") != e);
            true
        });
        for c in self.db.convs.values_mut() { c.members.retain(|m| m != e); }
        for id in self.db.convs.values().filter(|c| c.members.is_empty()).map(|c| c.id.clone()).collect::<Vec<_>>() {
            self.db.convs.shift_remove(&id);
            self.db.messages.shift_remove(&id);
        }
        // Servidores: transfere os que ela criou (ou apaga se ficar vazio) e sai dos outros.
        for id in self.db.servers.values().filter(|s| s.tem(e)).map(|s| s.id.clone()).collect::<Vec<_>>() {
            let s = &mut self.db.servers[&id];
            if s.owner == e {
                let Some(novo) = s.members.iter().find(|m| *m != e).cloned() else { self.apagar_servidor(&id, ""); continue };
                s.owner = novo.clone();
                let nome = s.name.clone();
                self.info_a(&novo, format!("Você agora é o dono do servidor \"{nome}\"."));
            }
            self.tirar_do_servidor(&id, e, "srvleave");
        }
        // Arquivos enviados por ela (exceto os preservados por denúncia de abuso — ECA Digital, Art. 27).
        let pasta = self.cfg.arquivos();
        self.db.files.retain(|id, f| {
            if f.owner != e || f.preserve { return true; }
            let _ = std::fs::remove_file(pasta.join(id));
            false
        });
        // Contatos, pedidos, supervisão.
        for o in self.db.users.keys().filter(|o| *o != e).cloned().collect::<Vec<_>>() {
            let u = self.um(&o).unwrap();
            let mut mudou = u.contacts.shift_remove(e).is_some();
            let (np, nw) = (u.requests.len(), u.wards.len());
            u.requests.retain(|r| r != e);
            u.wards.retain(|w| w != e);
            mudou |= np != u.requests.len();
            let era_responsavel = u.guardian.as_deref() == Some(e);
            let perdeu_ward = nw != u.wards.len();
            if era_responsavel { u.guardian = None; u.link_code = None; mudou = true; }
            if perdeu_ward { self.empurrar_wards(&o); }
            if era_responsavel { self.avisar(&o, json!({ "kind": "semResponsavel", "reason": "A conta do seu responsável foi excluída. Peça a um responsável para vincular sua conta de novo." })); }
            if mudou { self.empurrar_contatos(&o); }
        }
        self.db.approvals.retain(|a| a.ward != e && a.other != e);
        let h = self.pseudo(e);
        self.db.aceites.push(json!({ "h": h, "v": null, "at": agora(), "ev": "conta-excluida", "motivo": motivo }));
        if let Some(u) = self.db.users.shift_remove(e) { if self.codigos.get(&u.codigo()).is_some_and(|x| x == e) { self.codigos.remove(&u.codigo()); } }
        self.salvar();
    }

    /* --------------------------------------------- portabilidade (Art. 18) */
    fn nome_conversa(&self, conv: &str, e: &str) -> String {
        if let Some(r) = conv.strip_prefix("dm:") { let o = r.split('|').find(|x| *x != e).unwrap_or(""); return format!("Conversa com {}", self.u(o).map_or(o, |u| &u.name)); }
        if let Some(r) = conv.strip_prefix("ch:") {
            let (sid, cid) = r.split_once(':').unwrap_or((r, ""));
            let s = self.db.servers.get(sid);
            return format!("Servidor {} · #{}", s.map_or(sid, |s| &s.name), s.and_then(|s| s.canal(cid)).map_or(cid, |c| &c.name));
        }
        "Conversa em grupo".into()
    }
    pub fn exportar(&self, e: &str, origem: &str, k: &str) -> Value {
        let Some(u) = self.u(e) else { return Value::Null };
        let mut mensagens = vec![];
        for (conv, l) in &self.db.messages {
            for m in l.iter().filter(|m| campo(m, "from") == e) {
                let mut o = Obj::new();
                o.insert("conversa".into(), self.nome_conversa(conv, e).into());
                o.insert("em".into(), iso(m["ts"].as_i64().unwrap_or(0)).into());
                por(&mut o, "tipo", m.get("type").cloned());
                por(&mut o, "texto", m.get("text").cloned());
                por(&mut o, "arquivo", m.pointer("/file/name").cloned());
                por(&mut o, "gif", m.get("url").cloned());
                por(&mut o, "figurinha", m.get("key").cloned());
                por(&mut o, "imagem", m.get("fileId").and_then(Value::as_str).map(|f| format!("{origem}/files/{f}?k={k}")));
                por(&mut o, "removidaPelaModeracao", verdade(m.get("removed")).then_some(true));
                mensagens.push(Value::Object(o));
            }
        }
        json!({
            "sobre": "Seus dados no MSN 2026 (LGPD, Art. 18, II e V). Gerado a pedido do titular.",
            "geradoEm": iso(agora()), "controlador": self.cfg.controlador, "contato": self.cfg.contato,
            "conta": {
                "email": e, "nome": u.name, "mensagemPessoal": u.pm, "ouvindo": u.music, "nascimento": u.birth, "criadaEm": iso(u.created),
                "ultimoAcesso": (u.last_seen != 0).then(|| iso(u.last_seen)), "status": u.status, "cena": u.accent, "fonte": u.font,
                "temImagemDeExibicao": u.avatar.is_some(), "imagemDeExibicao": u.avatar,
            },
            "termosAceitos": u.terms,
            "grupos": u.groups.iter().map(|g| &g.name).collect::<Vec<_>>(),
            "contatos": u.contacts.iter().map(|(c, v)| json!({ "email": c, "nome": self.u(c).map(|x| &x.name), "grupo": u.groups.iter().find(|g| Some(&g.id) == v.group.as_ref()).map(|g| &g.name), "bloqueado": v.blocked })).collect::<Vec<_>>(),
            "pedidosRecebidos": u.requests,
            "servidores": self.db.servers.values().filter(|s| s.tem(e)).map(|s| json!({ "nome": s.name, "dono": s.owner == e })).collect::<Vec<_>>(),
            "mensagens": mensagens,
            "arquivosEnviados": self.db.files.iter().filter(|(_, f)| f.owner == e).map(|(id, f)| json!({ "nome": f.name, "tipo": f.tipo, "tamanho": f.size, "em": iso(f.ts), "link": format!("{origem}/files/{id}?k={k}") })).collect::<Vec<_>>(),
            "supervisao": {
                "responsavel": u.guardian, "configuracoes": self.supervisionado(u).then_some(&u.supervision),
                "contasSupervisionadas": u.wards.iter().filter_map(|w| self.u(w)).map(|w| json!({ "email": w.email, "nome": w.name })).collect::<Vec<_>>(),
            },
            "registrosDeAcesso": self.db.acessos.iter().filter(|a| a.e == e).map(|a| json!({ "em": iso(a.ts), "ip": a.ip, "evento": a.ev })).collect::<Vec<_>>(),
            "denunciasFeitas": self.db.reports.iter().filter(|r| campo(r, "by") == e).map(|r| json!({ "em": iso(r["at"].as_i64().unwrap_or(0)), "categoria": rotulo(campo(r, "category")), "situacao": r["status"] })).collect::<Vec<_>>(),
        })
    }

    /* ------------------------------------------------------- retenção */
    pub fn retencao(&mut self) {
        let t = agora();
        let cfg = self.cfg.clone();
        let r = &cfg.ret;
        self.db.messages.retain(|_, l| { l.retain(|m| t - m["ts"].as_i64().unwrap_or(0) < r.mensagens); !l.is_empty() });
        let mut usados: std::collections::HashSet<String> = self.db.users.values().flat_map(|u| u.stickers.iter().chain(&u.winks)).cloned().collect();
        usados.extend(self.db.messages.values().flatten().filter_map(|m| m.get("fileId").and_then(Value::as_str)).map(String::from));
        let pasta = cfg.arquivos();
        // Arquivo que não está em nenhuma mensagem, figurinha ou wink: some depois de 1 dia (upload órfão).
        self.db.files.retain(|id, f| {
            if f.preserve || usados.contains(id) || t - f.ts < r.arquivos.min(DIA) { return true; }
            let _ = std::fs::remove_file(pasta.join(id));
            false
        });
        self.db.tokens.retain(|_, s| t - s.used.unwrap_or(s.ts) <= r.sessao);
        self.db.acessos.retain(|a| t - a.ts < r.acessos);
        self.db.approvals.retain(|a| t - a.at < 30 * DIA);
        self.db.reports.retain(|x| {
            let n = |k: &str| x.get(k).and_then(Value::as_i64).filter(|v| *v != 0);
            let at = n("at").unwrap_or(0);
            campo(x, "status") == "aberta" || x.pointer("/appeal/status").is_some_and(|s| s == "pendente")
                || (verdade(x.get("preserve")) && t < n("preserveUntil").unwrap_or(at + r.denuncias)) || t - n("resolvedAt").unwrap_or(at) < r.denuncias
        });
        let mut inativas = vec![];
        for u in self.db.users.values_mut() {
            u.notices.retain(|x| t - x["at"].as_i64().unwrap_or(0) < 90 * DIA);
            let visto = if u.last_seen != 0 { u.last_seen } else { u.created };
            if r.inatividade != 0 && !self.online.contains_key(&u.email) && t - visto > r.inatividade { inativas.push(u.email.clone()); }
        }
        for e in inativas { self.excluir_conta(&e, "inatividade"); }
        self.salvar();
    }

    /* ------------------------------------------- tempo de uso (supervisão) */
    pub fn contar_uso(&mut self) {
        let dia = hoje();
        for e in self.online.keys().cloned().collect::<Vec<_>>() {
            let Some(u) = self.u(&e) else { continue };
            let conta = self.supervisionado(u) && u.supervision.daily_minutes > 0;
            let u = self.um(&e).unwrap();
            u.last_seen = agora();
            if !conta { continue; }
            if u.usage.day != dia { u.usage = Uso { day: dia.clone(), minutes: 0 }; }
            u.usage.minutes += 1;
            if u.usage.minutes >= u.supervision.daily_minutes {
                self.enviar_a(&e, json!({ "t": "timeUp" }));
                self.fechar_todas(&e);
            }
        }
        self.salvar();
    }
    pub fn acabou_o_tempo(&self, u: &Usuario) -> bool { self.supervisionado(u) && u.supervision.daily_minutes > 0 && u.usage.day == hoje() && u.usage.minutes >= u.supervision.daily_minutes }

    /* ---------------------------------------------- denúncia pública */
    pub fn denuncia_publica(&mut self, b: &Value) -> Result<Value, &'static str> {
        let c = |k: &str, n: usize| aparar(&clip(b.get(k), n)).to_string();
        let (nome, contato, desc) = (c("nome", 120), c("contato", 160), c("descricao", 4000));
        if nome.is_empty() || contato.is_empty() { return Err("Informe seu nome e um contato. A lei não permite denúncias anônimas neste canal (ECA Digital, Art. 29, § 2º)."); }
        if desc.is_empty() { return Err("Descreva o que aconteceu."); }
        let cat = categoria(b.get("categoria"));
        let id = uid::<8>();
        self.db.reports.push(json!({
            "id": id, "at": agora(), "by": null, "reporter": { "nome": nome, "contato": contato, "relacao": clip(b.get("relacao"), 60) },
            "category": cat, "desc": desc, "target": { "type": "externo", "conteudo": clip(b.get("conteudo"), 1000) }, "status": "aberta", "preserve": grave(cat),
        }));
        self.salvar();
        self.avisar_moderacao();
        Ok(json!({ "ok": true, "protocolo": id }))
    }

    /* ------------------------------------------------ comandos (WebSocket) */
    /// Devolve `false` se o comando não é deste módulo.
    pub fn comando_gov(&mut self, t: &str, eu: &str, d: &Value, ws: &str) -> bool {
        match t {
            "acceptTerms" => { self.aceitar_termos(eu); let me = self.me_view(eu); self.enviar(ws, json!({ "t": "me", "me": me })); }
            "adminActivate" => self.ativar_admin(eu, d, ws),
            "dismissNotice" => {
                let id = texto(d.get("id"));
                if let Some(u) = self.um(eu) { u.notices.retain(|n| campo(n, "id") != id); }
                self.salvar();
                self.mandar_me(eu);
            }
            "linkWard" => self.vincular(eu, d, ws),
            "wards" => self.enviar(ws, json!({ "t": "wards", "wards": self.wards_view(eu) })),
            "wardSettings" => self.ward_ajustes(eu, d),
            "wardApprove" => self.ward_aprovar(eu, d),
            "wardRemoveContact" => {
                let e = texto(d.get("email")).to_lowercase();
                let Some(w) = self.ward_de(eu, d.get("ward")).filter(|_| self.u(&e).is_some()) else { return true };
                self.um(&e).unwrap().contacts.shift_remove(&w);
                let uw = self.um(&w).unwrap();
                uw.contacts.shift_remove(&e);
                uw.approved.retain(|x| *x != e);
                self.salvar();
                self.empurrar_contatos(&w);
                self.empurrar_contatos(&e);
                self.empurrar_wards(eu);
            }
            "wardLeaveServer" => {
                let sid = texto(d.get("server"));
                let Some(w) = self.ward_de(eu, d.get("ward")).filter(|w| self.db.servers.get(&sid).is_some_and(|s| s.tem(w))) else { return true };
                self.ward_sair(&w, &sid);
                self.empurrar_wards(eu);
            }
            "wardDelete" => {
                let Some(w) = self.ward_de(eu, d.get("ward")) else { return true };
                self.excluir_conta(&w, "pedido do responsável legal");
                if let Some(u) = self.um(eu) { u.wards.retain(|x| *x != w); }
                self.salvar();
                self.empurrar_wards(eu);
            }
            "unlinkWard" => {
                let Some(w) = self.ward_de(eu, d.get("ward")) else { return true };
                if Self::precisa_responsavel(&self.db.users[&w]) { self.erro(ws, "Contas de até 16 anos precisam ficar vinculadas a um responsável."); return true; }
                self.um(&w).unwrap().guardian = None;
                self.um(eu).unwrap().wards.retain(|x| *x != w);
                self.salvar();
                self.mandar_me(&w);
                self.empurrar_wards(eu);
            }
            "report" => self.denunciar(eu, d, ws),
            "appeal" => {
                let id = texto(d.get("report"));
                let Some(r) = self.db.reports.iter_mut().find(|r| campo(r, "id") == id) else { return true };
                if sujeito(&r["target"]) != eu || verdade(r.get("appeal")) { return true; }
                r["appeal"] = json!({ "at": agora(), "text": clip(d.get("text"), 2000), "status": "pendente" });
                self.salvar();
                self.avisar_moderacao();
                self.info(ws, "Contestação enviada. Uma pessoa da moderação vai revisar a decisão.");
            }
            "modList" => self.mod_lista(eu, ws),
            "modAction" => self.mod_acao(eu, d, ws),
            _ => return false,
        }
        true
    }
    fn ativar_admin(&mut self, eu: &str, d: &Value, ws: &str) {
        if !self.cfg.admins.contains(eu) { return; }
        if self.lim.admin.atingido(eu, 5, 600_000) { return self.erro(ws, "Muitas tentativas. Aguarde 10 minutos."); }
        if aparar(&texto(d.get("code"))).to_uppercase() != self.codigo_admin { return self.erro(ws, "Código de ativação incorreto."); }
        self.um(eu).unwrap().admin_ok = true;
        self.lim.admin.esquecer(eu);
        self.salvar();
        let me = self.me_view(eu);
        self.enviar(ws, json!({ "t": "me", "me": me }));
        self.info(ws, "Moderação ativada para a sua conta.");
    }
    fn vincular(&mut self, eu: &str, d: &Value, ws: &str) {
        let u = &self.db.users[eu];
        if Self::menor(u) || self.pendente(u) { return self.erro(ws, "Só pessoas maiores de 18 anos podem ser responsáveis por outra conta."); }
        if self.lim.vinculo.atingido(eu, 5, 60_000) { return self.erro(ws, "Muitas tentativas. Aguarde um minuto."); }
        // Também por IP e no servidor todo: várias contas juntas não conseguem chutar códigos.
        let ip = format!("ip:{}", self.conexoes.get(ws).map_or("", |c| &c.ip));
        if self.lim.vinculo.recentes(&ip, HORA) >= 20 || self.lim.vinculo.recentes("*", HORA) >= 500 { return self.erro(ws, "Muitas tentativas. Tente de novo mais tarde."); }
        self.lim.vinculo.anotar(&ip);
        self.lim.vinculo.anotar("*");
        let c = aparar(&clip(d.get("code"), 12)).to_uppercase();
        let achou = (c.len() >= 6).then(|| self.db.users.values().find(|x| x.link_code.as_ref() == Some(&c) && self.pendente(x) && agora() - x.link_code_ts < 7 * DIA)).flatten().map(|x| x.email.clone());
        let Some(w) = achou else { return self.erro(ws, "Código não encontrado. Confira o código que aparece na conta do(a) menor.") };
        if w == eu { return; }
        let uw = self.um(&w).unwrap();
        uw.guardian = Some(eu.into());
        uw.link_code = None;
        uw.supervision = Supervisao { daily_minutes: uw.supervision.daily_minutes, ..Default::default() };
        let u = self.um(eu).unwrap();
        if !u.wards.contains(&w) { u.wards.push(w.clone()); }
        self.salvar();
        self.mandar_me(&w);
        self.info_a(&w, format!("Sua conta foi vinculada a {}. Agora você já pode usar o MSN! 🎉", self.nome(eu)));
        self.mandar_me(eu);
        self.info(ws, format!("{} agora está na sua Supervisão familiar.", self.nome(&w)));
        self.empurrar_wards(eu);
    }
    fn ward_sair(&mut self, w: &str, sid: &str) {
        if self.db.servers.get(sid).is_some_and(|s| s.owner == w) { self.apagar_servidor(sid, "O servidor foi fechado pela supervisão familiar."); } else { self.tirar_do_servidor(sid, w, "srvleave"); }
    }
    fn ward_ajustes(&mut self, eu: &str, d: &Value) {
        let Some(w) = self.ward_de(eu, d.get("ward")) else { return };
        let nova = Supervisao {
            allow_contacts: verdade(d.get("allowContacts")), allow_servers: verdade(d.get("allowServers")),
            daily_minutes: numero0(d.get("dailyMinutes")).round().clamp(0.0, 1440.0) as i64,
        };
        let fechou = !nova.allow_servers && self.db.users[&w].supervision.allow_servers;
        self.um(&w).unwrap().supervision = nova;
        if fechou { for s in self.db.servers.values().filter(|s| s.tem(&w)).map(|s| s.id.clone()).collect::<Vec<_>>() { self.ward_sair(&w, &s); } }
        self.salvar();
        self.mandar_me(&w);
        self.empurrar_wards(eu);
    }
    fn ward_aprovar(&mut self, eu: &str, d: &Value) {
        let id = texto(d.get("id"));
        let Some(i) = self.db.approvals.iter().position(|a| a.id == id) else { return };
        let ward = Value::from(self.db.approvals[i].ward.clone());
        let Some(w) = self.ward_de(eu, Some(&ward)) else { return };
        let a = self.db.approvals.remove(i);
        if verdade(d.get("ok")) && self.u(&a.other).is_some() {
            let uw = self.um(&w).unwrap();
            if !uw.approved.contains(&a.other) { uw.approved.push(a.other.clone()); }
            let g = a.group.as_deref().unwrap_or("");
            if a.dir == "out" { self.adicionar_contato(&w, &a.other, g, "", false); } else { self.adicionar_contato(&a.other, &w, g, "", false); }
            self.info_a(&w, format!("Seu responsável autorizou o contato com {}.", self.nome(&a.other)));
        } else if a.dir == "out" { self.info_a(&w, "Seu responsável não autorizou esse contato."); }
        self.salvar();
        self.empurrar_wards(eu);
    }
    fn denunciar(&mut self, eu: &str, d: &Value, ws: &str) {
        if self.db.users[eu].unfounded >= 10 { return self.erro(ws, "Suas denúncias estão temporariamente bloqueadas por uso indevido. Fale com a moderação pelo canal de contato."); }
        if self.db.reports.iter().filter(|r| campo(r, "by") == eu && agora() - r["at"].as_i64().unwrap_or(0) < DIA).count() >= 15 { return self.erro(ws, "Você atingiu o limite de denúncias por hoje."); }
        let cat = categoria(d.get("category"));
        let alvo = if verdade(d.get("msg")) {
            let conv = texto(d.get("conv"));
            if !self.participa(&conv, eu) { return; }
            let Some(m) = self.mensagem(&conv, &texto(d.get("msg"))).cloned() else { return };
            if let Some(f) = m.get("fileId").and_then(Value::as_str).and_then(|f| self.db.files.get_mut(f)) { f.preserve = true; }
            let mut foto = Obj::new();
            for k in ["type", "text", "fileId", "url", "key", "file", "ts", "from"] { por(&mut foto, k, m.get(k).cloned()); }
            json!({ "type": "msg", "conv": conv, "msg": m["id"], "author": m["from"], "snapshot": foto })
        } else if verdade(d.get("user")) {
            let e = texto(d.get("user")).to_lowercase();
            if self.u(&e).is_none() || e == eu { return; }
            json!({ "type": "user", "email": e })
        } else {
            let Some(s) = self.db.servers.get(&texto(d.get("server"))).filter(|s| s.tem(eu)) else { return };
            json!({ "type": "server", "id": s.id, "name": s.name, "owner": s.owner })
        };
        let id = uid::<8>();
        self.db.reports.push(json!({ "id": id, "at": agora(), "by": eu, "category": cat, "desc": clip(d.get("desc"), 2000), "target": alvo, "status": "aberta", "preserve": grave(cat) }));
        self.salvar();
        self.avisar_moderacao();
        self.info(ws, format!("Denúncia enviada (protocolo {id}). Obrigado por ajudar a manter o MSN seguro."));
    }
    fn mod_lista(&self, eu: &str, ws: &str) {
        if !self.u(eu).is_some_and(|u| self.admin(u)) { return; }
        let l: Vec<_> = self.db.reports.iter().rev().take(300).map(|r| self.report_view(r)).collect();
        self.enviar(ws, json!({ "t": "modList", "reports": l, "categorias": categorias() }));
    }
    fn mod_acao(&mut self, eu: &str, d: &Value, ws: &str) {
        if !self.u(eu).is_some_and(|u| self.admin(u)) { return; }
        let id = texto(d.get("id"));
        let Some(i) = self.db.reports.iter().position(|r| campo(r, "id") == id) else { return };
        let mut r = self.db.reports[i].clone();
        let motivo = Some(aparar(&clip(d.get("reason"), 500)).to_string()).filter(|s| !s.is_empty()).unwrap_or_else(|| "Violação dos Termos de Uso".into());
        let t = r["target"].clone();
        let quem = sujeito(&t);
        let (conv, msg) = (campo(&t, "conv").to_string(), campo(&t, "msg").to_string());
        let existe = self.u(&quem).is_some();
        match texto(d.get("action")).as_str() {
            "remover" => if campo(&t, "type") == "msg" {
                if let Some(m) = self.mensagem_mut(&conv, &msg).and_then(Value::as_object_mut) {
                    for k in ["text", "fileId", "url", "key", "file", "title", "w", "h", "font"] { m.shift_remove(k); }
                    m.insert("removed".into(), json!({ "at": agora(), "reason": motivo }));
                    // Quem respondeu a ela também perde a citação do conteúdo removido.
                    for x in self.db.messages.get_mut(&conv).into_iter().flatten() {
                        if let Some(c) = x.get_mut("reply").and_then(Value::as_object_mut).filter(|c| c.get("id").is_some_and(|i| *i == *msg)) {
                            c.shift_remove("text");
                            c.shift_remove("key");
                            c.insert("removed".into(), true.into());
                        }
                    }
                    for x in self.membros(&conv).unwrap_or_default() { self.enviar_a(&x, json!({ "t": "msgRemoved", "conv": conv, "msg": msg })); }
                }
                r["status"] = "removido".into();
                self.avisar(&quem, json!({ "kind": "remocao", "report": id, "reason": motivo, "what": "Uma mensagem sua foi removida pela moderação." }));
            },
            "suspender" => { self.suspender(&quem, &motivo, &id); r["status"] = "suspenso".into(); }
            "reativar" => { if existe { self.um(&quem).unwrap().suspended = None; } r["status"] = "reativado".into(); }
            "vinculo" => {
                if let Some(u) = self.um(&quem) {
                    u.force_guardian = true;
                    u.guardian = None;
                    self.avisar(&quem, json!({ "kind": "vinculo", "report": id, "reason": "Encontramos indícios de que esta conta é de alguém com até 16 anos. Para continuar, a conta precisa ser vinculada a um responsável. Se houve engano, conteste." }));
                }
                r["status"] = "vinculo-exigido".into();
            }
            "fechar-servidor" => {
                if campo(&t, "type") == "server" { self.apagar_servidor(campo(&t, "id"), "O servidor foi fechado pela moderação."); }
                r["status"] = "servidor-fechado".into();
                self.avisar(&quem, json!({ "kind": "servidor", "report": id, "reason": motivo, "what": format!("O servidor \"{}\" foi fechado pela moderação.", campo(&t, "name")) }));
            }
            "arquivar" => {
                r["status"] = "arquivada".into();
                if verdade(d.get("unfounded")) { if let Some(u) = self.um(campo(&r, "by")) { u.unfounded += 1; } }
            }
            "pf" => {
                r["reportedPF"] = json!({ "at": agora() });
                r["preserve"] = true.into();
                r["preserveUntil"] = (agora() + self.cfg.ret.denuncias).into();
            }
            "restaurar" => {
                if let Some(m) = self.mensagem_mut(&conv, &msg).and_then(Value::as_object_mut).filter(|m| m.contains_key("removed")) {
                    if let Some(foto) = t.get("snapshot").and_then(Value::as_object) {
                        m.shift_remove("removed");
                        for k in ["text", "fileId", "url", "key", "file"] { por(m, k, foto.get(k).cloned()); }
                    }
                }
                if let Some(u) = self.um(&quem) {
                    if campo(&r, "status") == "suspenso" { u.suspended = None; }
                    if campo(&r, "status") == "vinculo-exigido" { u.force_guardian = false; }
                }
                if verdade(r.get("appeal")) { r["appeal"]["status"] = "aceita".into(); }
                r["status"] = "revertida".into();
                self.avisar(&quem, json!({ "kind": "contestacao", "report": id, "reason": "Sua contestação foi aceita e a decisão foi revertida." }));
            }
            "manter" => {
                if verdade(r.get("appeal")) { r["appeal"]["status"] = "negada".into(); }
                self.avisar(&quem, json!({ "kind": "contestacao", "report": id, "reason": format!("Sua contestação foi analisada e a decisão foi mantida. Motivo: {motivo}") }));
            }
            _ => return,
        }
        r["resolvedAt"] = agora().into();
        r["resolvedBy"] = eu.into();
        r["resolution"] = motivo.into();
        if let Some(x) = self.db.reports.iter_mut().find(|x| campo(x, "id") == id) { *x = r; }
        self.salvar();
        if self.u(&quem).is_some() { self.mandar_me(&quem); }
        self.mod_lista(eu, ws);
        self.avisar_moderacao();
    }
}

#[cfg(test)]
mod testes {
    use super::idade;
    #[test]
    fn idades() {
        let ano = chrono::Datelike::year(&chrono::Local::now());
        assert_eq!(idade(&format!("{}-01-01", ano - 14)), Some(14));
        assert_eq!(idade("2000-1-1"), None);
        assert_eq!(idade(""), None);
    }
}
