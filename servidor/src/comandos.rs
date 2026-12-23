//! Os comandos que chegam pelo WebSocket (um por função do app).
use crate::banco::*;
use crate::config::*;
use crate::estado::*;
use crate::jogos;
use crate::js::*;
use serde_json::{json, Value};

const WINKS: &[&str] = &["toc", "balao", "flechada", "rock", "danca", "bu", "fogos", "unicornio", "dinheiro", "foguete", "gol", "coroa", "beijo", "coracoes", "risada", "chuva", "festa", "sapo", "fogo", "tchau", "flores", "estrelas", "raio", "bolo", "ideia", "ovni", "sorvete", "porquinho", "careta", "balada", "mosca",
    "roqueiro", "et", "sorriso", "gargalhada", "bexigada", "dancarino", "casquinha", "paixao", "espiada", "beijoca", "porco", "reverencia",
    "pum", "arroto", "vomito", "meleca", "coco", "chule", "manivela"];
/// Winks que só circulam entre maiores de 18 anos.
const WINKS_ADULTOS: &[&str] = &["manivela"];
/// Som de assinatura: o que os amigos ouvem quando a pessoa entra (sintetizado no app).
const SONS: &[&str] = &["arpejo", "sininho", "moedinha", "fanfarra", "gotas", "xilofone", "robo", "laser", "batucada", "harpa"];
const MAX_P2P: f64 = 4.0 * 1024.0 * 1024.0 * 1024.0;

fn imagem_embutida(s: &str, max: usize) -> bool {
    s.len() < max && s.strip_prefix("data:image/").is_some_and(|r| ["png", "jpeg", "webp", "gif"].iter().any(|t| r.strip_prefix(t).is_some_and(|r| r.starts_with(";base64,"))))
}
fn icone_valido(v: Option<&Value>) -> Option<String> {
    let s = v?.as_str().filter(|s| !s.is_empty())?;
    ((tam16(s) <= 16 && !s.contains(['<', '>', '"', '\''])) || imagem_embutida(s, 300_000)).then(|| s.into())
}
fn nome_canal(v: Option<&Value>, voz: bool) -> String {
    let n = aparar(&clip(v, 30)).to_string();
    if voz { return n; }
    let n: String = n.to_lowercase().split_whitespace().collect::<Vec<_>>().join("-").chars().filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_')).collect();
    cortar(&n, 30)
}
pub fn nome_arquivo(s: &str) -> String { s.chars().map(|c| if "\\/:*?\"<>|\r\n".contains(c) { '_' } else { c }).collect() }

impl Estado {
    pub fn comando(&mut self, eu: &str, d: &Value, ws: &str) {
        let Some(t) = d.get("t").and_then(Value::as_str) else { return };
        if self.u(eu).is_none() { return; }
        let conv = || texto(d.get("conv"));
        match t {
            "status" => {
                let s = texto(d.get("status"));
                if !STATUSES.contains(&s.as_str()) { return; }
                self.um(eu).unwrap().status = s.clone();
                if let Some(o) = self.online.get_mut(eu) { o.status = s; }
                self.salvar();
                self.mandar_me(eu);
                self.avisar_presenca(eu);
            }
            "profile" => self.perfil(eu, d),
            "addContact" => self.c_adicionar(eu, d, ws),
            // Troca o nick do código (o número fica, a não ser que o novo já esteja em uso).
            "setNick" => {
                let nick = slug_nick(&texto(d.get("nick")));
                if nick.is_empty() { return self.erro(ws, "O nick precisa ter de 2 a 16 letras ou números (pode usar . e _)."); }
                if nick == self.db.users[eu].nick { return; }
                self.dar_codigo(eu, nick);
                self.salvar();
                self.mandar_me(eu);
                self.info(ws, format!("Seu código agora é {}.", self.db.users[eu].codigo()));
            }
            "respond" => {
                let e = norm_email(&texto(d.get("email")));
                let existe = self.u(&e).is_some();
                let u = self.um(eu).unwrap();
                if !u.requests.contains(&e) { return; }
                u.requests.retain(|r| *r != e);
                let aceita = verdade(d.get("accept"));
                if existe && (aceita || verdade(d.get("block"))) {
                    let g = Self::grupo_padrao(u);
                    u.contacts.insert(e.clone(), Contato { group: g, blocked: !aceita, por_email: false });
                }
                self.salvar();
                self.empurrar_contatos(eu);
                if self.tem_contato(&e, eu) { self.empurrar_contatos(&e); }
            }
            "remove" => {
                let e = norm_email(&texto(d.get("email")));
                if self.um(eu).unwrap().contacts.shift_remove(&e).is_none() { return; }
                self.salvar();
                self.empurrar_contatos(eu);
                if self.tem_contato(&e, eu) { self.empurrar_contatos(&e); }
            }
            "block" => {
                let e = norm_email(&texto(d.get("email")));
                let Some(c) = self.um(eu).unwrap().contacts.get_mut(&e) else { return };
                c.blocked = verdade(d.get("blocked"));
                self.salvar();
                self.empurrar_contato(eu, &e);
                self.empurrar_contato(&e, eu);
            }
            "move" => {
                let (e, g) = (norm_email(&texto(d.get("email"))), texto(d.get("group")));
                let u = self.um(eu).unwrap();
                if !u.groups.iter().any(|x| x.id == g) { return; }
                let Some(c) = u.contacts.get_mut(&e) else { return };
                c.group = Some(g);
                self.salvar();
                self.empurrar_contato(eu, &e);
            }
            "groupCreate" => {
                let name = aparar(&clip(d.get("name"), 40)).to_string();
                let u = self.um(eu).unwrap();
                if name.is_empty() || u.groups.len() >= 30 { return; }
                u.groups.push(GrupoContatos { id: uid::<6>(), name });
                self.salvar();
                self.empurrar_contatos(eu);
            }
            "groupRename" => {
                let (id, name) = (texto(d.get("id")), aparar(&clip(d.get("name"), 40)).to_string());
                let Some(g) = self.um(eu).unwrap().groups.iter_mut().find(|g| g.id == id).filter(|_| !name.is_empty()) else { return };
                g.name = name;
                self.salvar();
                self.empurrar_contatos(eu);
            }
            "groupDelete" => {
                let id = texto(d.get("id"));
                let u = self.um(eu).unwrap();
                if !u.groups.iter().any(|g| g.id == id) { return; }
                if u.groups.len() <= 1 { return self.erro(ws, "Você precisa ter pelo menos um grupo."); }
                u.groups.retain(|g| g.id != id);
                if !u.groups.iter().any(|g| g.id == u.default_group) { u.default_group = u.groups[0].id.clone(); }
                for c in u.contacts.values_mut() { if c.group.as_ref() == Some(&id) { c.group = Some(u.default_group.clone()); } }
                self.salvar();
                self.empurrar_contatos(eu);
            }
            "open" => {
                let id = if verdade(d.get("with")) {
                    let e = norm_email(&texto(d.get("with")));
                    if self.u(&e).is_none() || e == eu { return; }
                    if !self.tem_contato(eu, &e) || !self.tem_contato(&e, eu) { return self.erro(ws, "Vocês precisam estar na lista de contatos um do outro para conversar."); }
                    dm_id(eu, &e)
                } else { texto(d.get("id")) };
                if !self.participa(&id, eu) { return; }
                let foco = verdade(d.get("focus"));
                self.enviar(ws, json!({ "t": "conv", "conv": self.conv_info(&id, eu), "history": self.historico(&id, eu), "focus": foco, "reveal": foco || verdade(d.get("reveal")) }));
            }
            "read" => {
                let id = conv();
                if self.um(eu).unwrap().unread.shift_remove(&id).is_some() { self.salvar(); self.enviar_a(eu, json!({ "t": "unread", "conv": id, "n": 0 })); }
            }
            "msg" => {
                let (id, txt) = (conv(), clip(d.get("text"), 4000));
                if aparar(&txt).is_empty() || !self.pode_postar(eu, &id) { return; }
                let fonte = self.db.users[eu].font.clone();
                self.com_resposta(&id, eu, d, json!({ "type": "text", "text": txt, "font": fonte }));
            }
            "typing" => {
                let id = conv();
                if !self.pode_postar(eu, &id) { return; }
                for x in self.membros(&id).unwrap_or_default() { if x != eu && !self.bloqueou(&x, eu) { self.enviar_a(&x, json!({ "t": "typing", "conv": id, "from": eu })); } }
            }
            "nudge" => {
                let id = conv();
                if id.starts_with("ch:") || !self.pode_postar(eu, &id) { return; }
                if self.lim.nudge.atingido(&format!("{eu} {id}"), 1, 5000) { return self.enviar(ws, json!({ "t": "nudgeLimit", "conv": id })); }
                self.entregar(&id, eu, json!({ "type": "nudge" }));
            }
            "wink" => self.c_wink(eu, d, ws),
            // "Meus winks": os que a pessoa subiu e os que ela guardou dos amigos.
            "winkAdd" => {
                let f = texto(d.get("fileId"));
                if self.db.files.get(&f).is_none_or(|x| x.kind != "wink") { return; }
                let Banco { users, files, .. } = &mut self.db;
                let w = &mut users[eu].winks;
                w.retain(|x| *x != f && files.contains_key(x));
                w.insert(0, f);
                w.truncate(40);
                self.salvar();
                self.mandar_me(eu);
            }
            "winkDel" => { let f = texto(d.get("fileId")); self.um(eu).unwrap().winks.retain(|x| *x != f); self.salvar(); self.mandar_me(eu); }
            "sticker" => {
                let id = conv();
                if !self.pode_postar(eu, &id) { return; }
                let f = texto(d.get("fileId"));
                if f.is_empty() { self.com_resposta(&id, eu, d, json!({ "type": "sticker", "key": clip(d.get("key"), 40) })); }
                else if self.db.files.get(&f).is_some_and(|x| x.kind == "sticker" || x.kind == "image") { self.com_resposta(&id, eu, d, json!({ "type": "sticker", "fileId": f })); }
            }
            "gif" => {
                let id = conv();
                let Some(u) = url::Url::parse(&texto(d.get("url"))).ok().filter(|u| u.scheme() == "https" && u.host_str().is_some_and(|h| h == "giphy.com" || h.ends_with(".giphy.com"))) else { return };
                if self.pode_postar(eu, &id) { self.com_resposta(&id, eu, d, json!({ "type": "gif", "url": u.as_str(), "w": num_json(numero0(d.get("w"))), "h": num_json(numero0(d.get("h"))), "title": clip(d.get("title"), 120) })); }
            }
            "image" => {
                let (id, f) = (conv(), texto(d.get("fileId")));
                if !self.pode_postar(eu, &id) || !self.db.files.get(&f).is_some_and(|x| x.owner == eu && x.kind == "image") { return; }
                self.com_resposta(&id, eu, d, json!({ "type": "image", "fileId": f, "w": num_json(numero0(d.get("w"))), "h": num_json(numero0(d.get("h"))), "meme": verdade(d.get("meme")) }));
            }
            // Clipe de voz (até 15 s), gravado no app e enviado como mensagem.
            "voz" => {
                let (id, f) = (conv(), texto(d.get("fileId")));
                if !self.pode_postar(eu, &id) || !self.db.files.get(&f).is_some_and(|x| x.owner == eu && x.kind == "voz" && x.conv == id) { return; }
                self.com_resposta(&id, eu, d, json!({ "type": "voz", "fileId": f, "dur": numero0(d.get("dur")).round().clamp(0.0, 16.0) as i64 }));
            }
            "jogo" => self.c_jogo(eu, d),
            "jogada" => self.c_jogada(eu, d, ws),
            // Roda da decisão: o servidor sorteia (ninguém consegue "roubar" no resultado).
            "roda" => {
                let id = conv();
                let Some(ops) = d.get("opcoes").and_then(Value::as_array) else { return };
                if id.starts_with("ch:") || !self.pode_postar(eu, &id) { return; }
                let ops: Vec<_> = ops.iter().map(|x| cortar(aparar(&str_nulo(Some(x))), 40)).filter(|x| !x.is_empty()).take(8).collect();
                if ops.len() >= 2 { let r = sortear(0, ops.len() as u32); self.entregar(&id, eu, json!({ "type": "roda", "opcoes": ops, "res": r })); }
            }
            "forward" => self.c_encaminhar(eu, d, ws),
            // Transferência de arquivo DIRETA (P2P): o servidor só avisa que existe um arquivo; o conteúdo vai
            // do computador de quem envia direto para quem aceitar.
            "file" => {
                let id = conv();
                if !self.pode_postar(eu, &id) { return; }
                let nome = Some(nome_arquivo(&clip(d.get("name"), 200))).filter(|n| !n.is_empty()).unwrap_or_else(|| "arquivo".into());
                let tam = numero0(d.get("size")).floor();
                if tam <= 0.0 || tam > MAX_P2P { return self.erro(ws, "Arquivos podem ter até 4 GB."); }
                self.entregar(&id, eu, json!({ "type": "file", "file": { "id": uid::<10>(), "name": nome, "size": tam as i64, "p2p": true }, "peer": ws }));
            }
            "ft" => self.c_ft(eu, d, ws),
            "fileReply" => {
                let id = conv();
                if self.pode_postar(eu, &id) { self.entregar(&id, eu, json!({ "type": "filereply", "ref": clip(d.get("ref"), 30), "accepted": verdade(d.get("accepted")), "name": clip(d.get("name"), 200) })); }
            }
            "react" => self.c_reagir(eu, d),
            "invite" => self.c_convidar(eu, d, ws),
            "leave" => {
                let id = conv();
                let Some(c) = self.db.convs.get_mut(&id).filter(|c| c.members.iter().any(|m| m == eu)) else { return };
                c.members.retain(|m| m != eu);
                let vazia = c.members.is_empty();
                self.um(eu).unwrap().unread.shift_remove(&id);
                if vazia { self.db.convs.shift_remove(&id); self.db.messages.shift_remove(&id); return self.salvar(); }
                self.guardar(&id, json!({ "id": uid::<8>(), "from": eu, "ts": agora(), "type": "sys", "event": "leave", "who": eu }));
                self.mandar_conversa(&id, None, false);
            }
            "stickerAdd" => {
                let f = texto(d.get("fileId"));
                if !self.db.files.get(&f).is_some_and(|x| x.owner == eu && x.kind == "sticker") { return; }
                let s = &mut self.um(eu).unwrap().stickers;
                s.retain(|x| *x != f);
                s.insert(0, f);
                s.truncate(80);
                self.salvar();
                self.mandar_me(eu);
            }
            "stickerDel" => { let f = texto(d.get("fileId")); self.um(eu).unwrap().stickers.retain(|x| *x != f); self.salvar(); self.mandar_me(eu); }
            "callJoin" => self.c_entrar_chamada(eu, d, ws),
            "callLeave" => self.sair_da_sala(ws),
            "callState" => {
                let Some(sala) = self.conexoes.get(ws).and_then(|c| c.sala.clone()) else { return };
                let Some(p) = self.salas.get_mut(&sala).and_then(|r| r.gente.get_mut(ws)) else { return };
                let b = |k: &str| verdade(d.get(k));
                (p.mic, p.cam, p.screen, p.deaf) = (b("mic"), b("cam"), b("screen"), b("deaf"));
                let p = p.clone();
                for o in self.gente(&sala) { if o.peer_id != ws { self.enviar(&o.peer_id, json!({ "t": "callPeerState", "room": sala, "peer": p })); } }
                self.avisar_sala(&sala);
            }
            "rtc" => {
                let para = texto(d.get("to"));
                let minha = self.conexoes.get(ws).and_then(|c| c.sala.as_ref());
                if minha.is_none() || self.conexoes.get(&para).and_then(|c| c.sala.as_ref()) != minha { return; }
                self.enviar(&para, json!({ "t": "rtc", "from": ws, "data": d.get("data") }));
            }
            "callDecline" => {
                let id = conv();
                if !self.pode_postar(eu, &id) { return; }
                for m in self.membros(&id).unwrap_or_default() { if m != eu { self.enviar_a(&m, json!({ "t": "callDeclined", "conv": id, "from": eu })); } }
            }
            _ => if !self.comando_servidor(t, eu, d, ws) { self.comando_gov(t, eu, d, ws); },
        }
    }

    /* ------------------------------------------------- perfil e contatos */
    fn perfil(&mut self, eu: &str, d: &Value) {
        let u = self.um(eu).unwrap();
        if d.get("name").is_some() { let n = aparar(&clip(d.get("name"), 80)).to_string(); if !n.is_empty() { u.name = n; } }
        if d.get("pm").is_some() { u.pm = clip(d.get("pm"), 140); }
        match d.get("avatar") {
            Some(Value::Null) => u.avatar = None,
            Some(Value::String(s)) if imagem_embutida(s, 400_000) => u.avatar = Some(s.clone()),
            _ => {}
        }
        if d.get("accent").is_some() { u.accent = clip(d.get("accent"), 40); }
        if let Some(f) = d.get("font").filter(|f| f.is_object()) {
            let cor = texto(f.get("color"));
            let cor_ok = cor.len() == 7 && cor.starts_with('#') && cor[1..].bytes().all(|c| c.is_ascii_hexdigit());
            let fam = clip(f.get("family"), 40);
            u.font = Fonte { family: if fam.is_empty() { "Segoe UI".into() } else { fam }, color: if cor_ok { cor } else { "#1b2a3a".into() }, bold: verdade(f.get("bold")), italic: verdade(f.get("italic")) };
        }
        if let Some(m) = d.get("music").filter(|m| m.is_object()) { u.music = Musica { on: verdade(m.get("on")), text: clip(m.get("text"), 100) }; }
        if let Some(s) = d.get("som") { u.som = s.as_str().filter(|s| SONS.contains(s)).unwrap_or("").into(); }
        self.salvar();
        self.mandar_me(eu);
        self.avisar_presenca(eu);
    }
    fn grupo_padrao(u: &Usuario) -> Option<String> { Some(u.default_group.clone()).filter(|g| !g.is_empty()).or_else(|| u.groups.first().map(|g| g.id.clone())) }

    fn c_adicionar(&mut self, eu: &str, d: &Value, ws: &str) {
        // Aceita o e-mail ou o código "nick#1234".
        let bruto = aparar(&texto(d.get("email"))).to_string();
        let mut e = norm_email(&bruto);
        let por_codigo = !bruto.contains('@');
        // Digitou o e-mail de verdade (já sabia): pode ver o e-mail mesmo antes de a pessoa aceitar.
        let sabia = !por_codigo && !self.chegou_apelido;
        if por_codigo {
            let c: String = bruto.to_lowercase().split_whitespace().collect();
            let bom = c.split_once('#').is_some_and(|(n, t)| (2..=16).contains(&n.len()) && n.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '_' | '.')) && t.len() == 4 && t.bytes().all(|c| c.is_ascii_digit()));
            if !bom { return self.erro(ws, "Digite o e-mail ou o código da pessoa, no formato nick#1234."); }
            if self.lim.codigos.recentes(eu, 600_000) >= 15 { return self.erro(ws, "Muitas tentativas com códigos errados. Espere alguns minutos e confira o código com seu amigo."); }
            match self.codigos.get(&c).filter(|e| self.u(e).is_some()) {
                Some(x) => e = x.clone(),
                None => { self.lim.codigos.anotar(eu); return self.erro(ws, format!("Não encontramos ninguém com o código {c}. Confira com seu amigo.")); }
            }
        }
        if e == eu { return self.erro(ws, "Você não pode adicionar a si mesmo. 😅"); }
        let Some(t) = self.u(&e) else { return self.erro(ws, format!("Não encontramos nenhuma conta com o e-mail {e}.")) };
        let u = &self.db.users[eu];
        if u.contacts.contains_key(&e) { return self.erro(ws, format!("{} já está na sua lista de contatos.", t.name)); }
        if self.pendente(u) { return self.erro(ws, "Sua conta precisa ser vinculada a um responsável antes de adicionar contatos."); }
        if self.pendente(t) || t.suspended.is_some() { return self.erro(ws, "Não foi possível enviar o pedido para essa conta agora."); }
        // ECA Digital, Arts. 17-18: contas supervisionadas só fazem contato novo com autorização do responsável.
        let g = d.get("group");
        if self.precisa_aprovar(u, &e) { return self.pedir_aprovacao(eu, &e, "out", g, ws); }
        if !t.contacts.contains_key(eu) && self.precisa_aprovar(t, eu) { return self.pedir_aprovacao(&e, eu, "in", g, ws); }
        self.adicionar_contato(eu, &e, &texto(g), ws, sabia);
    }
    pub fn adicionar_contato(&mut self, eu: &str, e: &str, grupo: &str, ws: &str, por_email: bool) {
        if self.u(e).is_none() || self.tem_contato(eu, e) { return; }
        let Some(u) = self.um(eu) else { return };
        let group = if u.groups.iter().any(|g| g.id == grupo) { Some(grupo.into()) } else { Self::grupo_padrao(u) };
        u.contacts.insert(e.into(), Contato { group, blocked: false, por_email });
        u.requests.retain(|r| r != e);
        let pedido = json!({ "email": u.email, "name": u.name, "avatar": u.avatar, "accent": u.accent });
        let t = self.um(e).unwrap();
        let ja = t.contacts.contains_key(eu);
        if !ja && !t.requests.iter().any(|r| r == eu) {
            t.requests.push(eu.into());
            self.enviar_a(e, json!({ "t": "request", "request": pedido }));
        }
        self.salvar();
        self.empurrar_contatos(eu);
        self.empurrar_contato(e, eu);
        let nome = self.nome(e);
        self.info(ws, if ja { format!("{nome} foi adicionado(a) à sua lista.") } else { format!("Convite enviado para {nome}. Assim que aceitar, vocês poderão conversar.") });
    }

    /* ------------------------------------------------------- mensagens */
    /// Entrega com o resumo da mensagem citada (quem, tipo, começo do texto), se for uma resposta.
    fn com_resposta(&mut self, conv: &str, eu: &str, d: &Value, mut corpo: Value) {
        let id = texto(d.get("reply"));
        if let Some(o) = Some(id).filter(|i| !i.is_empty()).and_then(|i| self.mensagem(conv, &i)).filter(|o| !verdade(o.get("removed")) && !escondido_de(o, eu)) {
            let tipo = campo(o, "type");
            if matches!(tipo, "text" | "image" | "sticker" | "gif" | "file" | "voz") {
                let mut r = json!({ "id": o["id"], "from": o["from"], "type": tipo });
                if tipo == "text" { r["text"] = clip(o.get("text"), 160).into(); }
                if tipo == "sticker" && verdade(o.get("key")) { r["key"] = o["key"].clone(); }
                if tipo == "file" { r["text"] = clip(o.pointer("/file/name"), 80).into(); }
                corpo["reply"] = r;
            }
        }
        self.entregar(conv, eu, corpo);
    }
    fn c_wink(&mut self, eu: &str, d: &Value, ws: &str) {
        let (id, k) = (texto(d.get("conv")), texto(d.get("wink")));
        if id.starts_with("ch:") || !self.pode_postar(eu, &id) { return; }
        // Wink próprio ("u-<arquivo>"): um GIF/vídeo que alguém subiu como wink.
        let prop = k.strip_prefix("u-").and_then(|f| self.db.files.get(f).filter(|x| x.kind == "wink").map(|x| (f.to_string(), cortar(&x.name, 40))));
        if prop.is_none() && !WINKS.contains(&k.as_str()) { return; }
        if WINKS_ADULTOS.contains(&k.as_str()) && self.membros(&id).unwrap_or_default().iter().any(|m| self.u(m).is_none_or(Self::menor)) {
            return self.erro(ws, "Esse wink é só para conversas entre maiores de 18 anos.");
        }
        // Dá para mandar vários em seguida (na tela eles tocam um atrás do outro), mas sem soterrar ninguém: 10 a cada 20 s.
        if self.lim.wink.atingido(&format!("{eu} {id}"), 10, 20_000) { return self.erro(ws, "Calma! Espere um pouquinho para mandar mais winks."); }
        self.entregar(&id, eu, match prop { Some((f, n)) => json!({ "type": "wink", "wink": k, "fileId": f, "wn": n }), None => json!({ "type": "wink", "wink": k }) });
    }
    fn c_jogo(&mut self, eu: &str, d: &Value) {
        let (id, jogo) = (texto(d.get("conv")), texto(d.get("jogo")));
        if id.starts_with("ch:") || !self.pode_postar(eu, &id) { return; }
        let outros: Vec<_> = self.membros(&id).unwrap_or_default().into_iter().filter(|x| x != eu).collect();
        let o = (outros.len() == 1).then(|| outros[0].clone());
        match jogo.as_str() {
            "velha" => { self.entregar(&id, eu, json!({ "type": "jogo", "jogo": "velha", "x": eu, "o": o, "tab": ".........", "vez": "x", "fim": null })); }
            "bandeiras" => {
                let m = self.entregar(&id, eu, json!({ "type": "jogo", "jogo": "bandeiras", "x": eu, "o": o, "abertas": ".".repeat(jogos::CASAS), "pontos": { "x": 0, "o": 0 }, "vez": "x", "fim": null, "ultima": -1 }));
                // Onde estão as bandeiras fica só no servidor, nunca vai para os aparelhos.
                if let Some(m) = m { self.db.minas.insert(m, jogos::novas_minas()); self.salvar(); }
            }
            _ => {}
        }
    }
    fn c_jogada(&mut self, eu: &str, d: &Value, ws: &str) {
        let (id, mid) = (texto(d.get("conv")), texto(d.get("msg")));
        if !self.pode_postar(eu, &id) { return; }
        let Some(mut m) = self.mensagem(&id, &mid).cloned() else { return };
        if campo(&m, "type") != "jogo" || verdade(m.get("removed")) || verdade(m.get("fim")) || escondido_de(&m, eu) { return; }
        let band = campo(&m, "jogo") == "bandeiras";
        let chave = if band { "abertas" } else { "tab" };
        let mut tab = campo(&m, chave).as_bytes().to_vec();
        let pos = numero(d.get("pos"));
        if pos.fract() != 0.0 || pos < 0.0 || pos >= tab.len() as f64 || tab[pos as usize] != b'.' { return; }
        let pos = pos as usize;
        if !verdade(m.get("o")) && campo(&m, "x") != eu { m["o"] = eu.into(); } // em grupo: quem jogar primeiro vira o "O"
        let vez = campo(&m, "vez").to_string();
        if campo(&m, &vez) != eu { return self.info(ws, "Calma! Agora é a vez do outro jogador."); }
        let outro = if vez == "x" { "o" } else { "x" };
        if band {
            let Some(minas) = self.db.minas.get(&mid) else { return };
            if jogos::abrir(&mut tab, minas.as_bytes(), pos, vez.as_bytes()[0]) {
                let p = m["pontos"][&vez].as_i64().unwrap_or(0) + 1;
                m["pontos"][&vez] = p.into();
                if p >= jogos::VENCE { m["fim"] = vez.into(); self.db.minas.shift_remove(&mid); }
            } else { m["vez"] = outro.into(); }
            m["ultima"] = pos.into();
        } else {
            tab[pos] = vez.as_bytes()[0];
            match jogos::fim_da_velha(&tab) { Some(f) => m["fim"] = f.into(), None => m["vez"] = outro.into() }
        }
        m[chave] = String::from_utf8_lossy(&tab).into_owned().into();
        let publica = sem_escondidos(&m);
        for x in self.membros(&id).unwrap_or_default() { if !escondido_de(&m, &x) { self.enviar_a(&x, json!({ "t": "msgAtualizada", "conv": id, "m": publica })); } }
        if let Some(x) = self.mensagem_mut(&id, &mid) { *x = m; }
        self.salvar();
    }
    /// Encaminhar: copia uma mensagem que a pessoa pode ver para outra conversa em que ela pode escrever.
    fn c_encaminhar(&mut self, eu: &str, d: &Value, ws: &str) {
        let (de, para) = (texto(d.get("conv")), texto(d.get("to")));
        if !self.participa(&de, eu) || !self.pode_postar(eu, &para) { return; }
        let Some(o) = self.mensagem(&de, &texto(d.get("msg"))).filter(|o| !verdade(o.get("removed")) && !escondido_de(o, eu)) else { return };
        let campos: &[&str] = match campo(o, "type") {
            "text" => &["text"],
            "sticker" if verdade(o.get("fileId")) => &["fileId"],
            "sticker" => &["key"],
            "gif" => &["url", "w", "h", "title"],
            "image" => &["fileId", "w", "h"],
            _ => return,
        };
        let mut p = Obj::new();
        p.insert("type".into(), o["type"].clone());
        for k in campos { por(&mut p, k, o.get(*k).cloned()); }
        if campo(o, "type") == "text" { p.insert("font".into(), json!(self.db.users[eu].font)); }
        p.insert("fwd".into(), true.into());
        self.entregar(&para, eu, p.into());
        self.info(ws, "Mensagem encaminhada.");
    }
    /// Sinalização da conexão direta do arquivo.
    fn c_ft(&self, eu: &str, d: &Value, ws: &str) {
        let (para, conv) = (texto(d.get("to")), texto(d.get("conv")));
        let Some(alvo) = self.conexoes.get(&para).and_then(|c| c.user.as_ref()) else { return };
        if para == ws || !self.pode_postar(eu, &conv) || !self.participa(&conv, alvo) { return; }
        // Só para um arquivo anunciado nesta conversa, e sempre com a janela que anunciou numa das pontas.
        let dados = d.get("data").cloned().unwrap_or_default();
        let fid = campo(&dados, "id");
        let oferta = self.db.messages.get(&conv).and_then(|l| l.iter().find(|m| !fid.is_empty() && campo(m, "type") == "file" && m.pointer("/file/p2p").is_some_and(|p| p == true) && m.pointer("/file/id").is_some_and(|i| i == fid)));
        if oferta.is_none_or(|o| campo(o, "peer") != ws && campo(o, "peer") != para) { return; }
        if !matches!(campo(&dados, "type"), "req" | "gone" | "sdp" | "ice") || dados.to_string().len() > 16000 { return; }
        self.enviar(&para, json!({ "t": "ft", "from": ws, "conv": conv, "data": dados }));
    }
    fn c_reagir(&mut self, eu: &str, d: &Value) {
        let (id, mid) = (texto(d.get("conv")), texto(d.get("msg")));
        let Some(emoji) = d.get("emoji").and_then(Value::as_str).map(|e| cortar(e, 16)).filter(|e| !e.is_empty()) else { return };
        if !self.pode_postar(eu, &id) { return; }
        let Some(m) = self.mensagem_mut(&id, &mid).and_then(Value::as_object_mut) else { return };
        let r = m.entry("reactions").or_insert_with(|| json!({}));
        let Some(r) = r.as_object_mut() else { return };
        if !r.contains_key(&emoji) && r.len() >= 40 { return; }
        let l = r.entry(emoji.clone()).or_insert_with(|| json!([]));
        let Some(l) = l.as_array_mut() else { return };
        match l.iter().position(|x| x == eu) { Some(i) => { l.remove(i); } None => l.push(eu.into()) }
        if l.is_empty() { r.shift_remove(&emoji); }
        let r = Value::Object(r.clone());
        self.salvar();
        for x in self.membros(&id).unwrap_or_default() { self.enviar_a(&x, json!({ "t": "react", "conv": id, "msg": mid, "reactions": r })); }
    }
    fn c_convidar(&mut self, eu: &str, d: &Value, ws: &str) {
        let (id, e) = (texto(d.get("conv")), norm_email(&texto(d.get("email"))));
        if id.starts_with("ch:") || !self.pode_postar(eu, &id) { return; }
        let ms = self.membros(&id).unwrap_or_default();
        let Some(t) = self.u(&e).filter(|_| !ms.contains(&e)) else { return };
        // Só dá para chamar quem é seu contato dos dois lados (e ninguém bloqueou ninguém).
        if !self.tem_contato(eu, &e) || self.bloqueou(eu, &e) || !self.tem_contato(&e, eu) || self.bloqueou(&e, eu) { return; }
        if self.pendente(t) || t.suspended.is_some() { return self.erro(ws, "Essa pessoa não pode entrar em conversas agora."); }
        // Conta supervisionada: só entra em grupo onde já conhece (ou o responsável aprovou) todo mundo.
        if ms.iter().any(|m| !t.contacts.contains_key(m) && self.precisa_aprovar(t, m)) { return self.erro(ws, "Essa pessoa tem supervisão familiar e não conhece todo mundo desta conversa."); }
        if ms.len() >= 20 { return self.erro(ws, "Uma conversa pode ter no máximo 20 pessoas."); }
        let mut gid = id.clone();
        if id.starts_with("dm:") {
            if self.lim.grupos.atingido(eu, 30, DIA) { return self.erro(ws, "Você criou grupos demais hoje. Tente amanhã."); }
            gid = format!("g:{}", uid::<9>());
            let mut members = ms;
            members.push(e.clone());
            self.db.convs.insert(gid.clone(), Grupo { id: gid.clone(), members, created: agora() });
        } else if let Some(c) = self.db.convs.get_mut(&gid) { c.members.push(e.clone()); }
        self.guardar(&gid, json!({ "id": uid::<8>(), "from": eu, "ts": agora(), "type": "sys", "event": "join", "who": e }));
        self.mandar_conversa(&gid, Some(eu), true);
    }

    /* ------------------------------------------------- chamadas (WebRTC) */
    fn c_entrar_chamada(&mut self, eu: &str, d: &Value, ws: &str) {
        let sala = texto(d.get("room"));
        if !self.acesso_sala(&sala, eu) || self.conexoes.get(ws).is_none_or(|c| c.sala.as_ref() == Some(&sala)) { return; }
        self.sair_da_sala(ws);
        let outros = self.gente(&sala);
        if outros.len() >= 12 { return self.erro(ws, "Essa sala está cheia (máximo de 12 pessoas)."); }
        let nova = !self.salas.contains_key(&sala);
        let cam = verdade(d.get("cam"));
        let p = Participante { peer_id: ws.into(), email: eu.into(), mic: verdade(d.get("mic")), cam, screen: false, deaf: false };
        let r = self.salas.entry(sala.clone()).or_insert_with(|| Sala { gente: Default::default(), inicio: agora(), pico: 0, quem: eu.into() });
        r.gente.insert(ws.into(), p.clone());
        r.pico = r.pico.max(r.gente.values().map(|p| &p.email).collect::<std::collections::HashSet<_>>().len());
        let c = self.conexoes.get_mut(ws).unwrap();
        c.sala = Some(sala.clone());
        let host = c.host.clone();
        self.enviar(ws, json!({ "t": "callJoined", "room": sala, "self": ws, "peers": outros, "ice": self.ice_para(&host, eu), "relay": self.precisa_relay(&sala) }));
        for o in &outros { self.enviar(&o.peer_id, json!({ "t": "callPeer", "room": sala, "peer": p })); }
        self.avisar_sala(&sala);
        if let Some(conv) = sala.strip_prefix("conv:").filter(|_| nova) {
            self.entregar(conv, eu, json!({ "type": "call", "event": "start", "video": cam }));
            for m in self.membros(conv).unwrap_or_default() { if m != eu && !self.bloqueou(&m, eu) { self.enviar_a(&m, json!({ "t": "ring", "conv": conv, "from": eu, "video": cam })); } }
        }
    }

    /* ------------------------------------------------------ servidores */
    fn comando_servidor(&mut self, t: &str, eu: &str, d: &Value, ws: &str) -> bool {
        let id = texto(d.get(if matches!(t, "channelCreate" | "channelRename" | "channelDelete" | "serverInviteSend") { "server" } else { "id" }));
        let dono = self.db.servers.get(&id).is_some_and(|s| s.owner == eu);
        match t {
            "serverCreate" => self.c_criar_servidor(eu, d, ws),
            "serverJoin" => self.c_entrar_servidor(eu, d, ws),
            "serverLeave" => {
                if !self.db.servers.get(&id).is_some_and(|s| s.tem(eu)) { return true; }
                if dono { self.erro(ws, "Você é o dono deste servidor. Para sair, exclua o servidor."); } else { self.tirar_do_servidor(&id, eu, "srvleave"); }
            }
            "serverKick" => { let e = norm_email(&texto(d.get("email"))); if dono && e != eu && self.db.servers[&id].tem(&e) { self.tirar_do_servidor(&id, &e, "srvkick"); } }
            "serverDelete" => if dono { let n = format!("O servidor \"{}\" foi excluído pelo dono.", self.db.servers[&id].name); self.apagar_servidor(&id, &n); },
            "serverUpdate" => if dono {
                let s = &mut self.db.servers[&id];
                if d.get("name").is_some() { let n = aparar(&clip(d.get("name"), 40)).to_string(); if !n.is_empty() { s.name = n; } }
                if let Some(i) = icone_valido(d.get("icon")) { s.icon = i; }
                if d.get("accent").is_some() { s.accent = clip(d.get("accent"), 20); }
                self.salvar();
                self.empurrar_servidor(&id);
            },
            "inviteRegen" => if dono { let c = self.novo_convite(); self.db.servers[&id].invite = c; self.salvar(); self.empurrar_servidor(&id); },
            "channelCreate" => if dono {
                let voz = texto(d.get("type")) == "voice";
                let name = nome_canal(d.get("name"), voz);
                let s = &mut self.db.servers[&id];
                if s.channels.len() >= 50 { self.erro(ws, "Limite de 50 canais por servidor."); return true; }
                if name.is_empty() { return true; }
                let c = uid::<5>();
                s.channels.push(Canal { id: c.clone(), name, tipo: if voz { "voice" } else { "text" }.into() });
                self.salvar();
                self.empurrar_servidor(&id);
                if !voz { self.enviar(ws, json!({ "t": "channelOpen", "server": id, "channel": c })); }
            },
            "channelRename" => if dono {
                let cid = texto(d.get("channel"));
                let Some(c) = self.db.servers[&id].channels.iter_mut().find(|c| c.id == cid) else { return true };
                let n = nome_canal(d.get("name"), c.tipo == "voice");
                if n.is_empty() { return true; }
                c.name = n;
                self.salvar();
                self.empurrar_servidor(&id);
            },
            "channelDelete" => if dono {
                let cid = texto(d.get("channel"));
                let s = &mut self.db.servers[&id];
                let Some(c) = s.canal(&cid) else { return true };
                if c.tipo == "text" && s.channels.iter().filter(|c| c.tipo == "text").count() <= 1 { self.erro(ws, "O servidor precisa ter pelo menos um canal de texto."); return true; }
                s.channels.retain(|c| c.id != cid);
                self.fechar_sala(&format!("vc:{id}:{cid}"));
                self.db.messages.shift_remove(&format!("ch:{id}:{cid}"));
                self.salvar();
                self.empurrar_servidor(&id);
            },
            "serverInviteSend" => {
                let dm = dm_id(eu, &norm_email(&texto(d.get("email"))));
                let Some(s) = self.db.servers.get(&id).filter(|s| s.tem(eu)) else { return true };
                if !self.pode_postar(eu, &dm) { return true; }
                let icon = if tam16(&s.icon) < 20 { &s.icon } else { "🌐" };
                let m = json!({ "type": "srvinvite", "server": { "id": s.id, "name": s.name, "icon": icon, "accent": s.accent }, "code": s.invite });
                self.entregar(&dm, eu, m);
            }
            _ => return false,
        }
        true
    }
    /// Se a conta não pode usar servidores, avisa e devolve `true`.
    fn barrado(&self, eu: &str, ws: &str) -> bool {
        let u = &self.db.users[eu];
        if !self.sem_servidores(u) { return false; }
        self.erro(ws, if self.pendente(u) { "Sua conta precisa ser vinculada a um responsável primeiro." } else { "Servidores estão desativados pela sua supervisão familiar." });
        true
    }
    fn c_criar_servidor(&mut self, eu: &str, d: &Value, ws: &str) {
        if self.barrado(eu, ws) { return; }
        if self.db.servers.values().filter(|s| s.owner == eu).count() >= 20 { return self.erro(ws, "Você já criou servidores demais (máximo 20)."); }
        let ou = |s: String, p: String| if s.is_empty() { p } else { s };
        let canal = |n: &str, t: &str| Canal { id: uid::<5>(), name: n.into(), tipo: t.into() };
        let s = Servidor {
            id: uid::<6>(), name: ou(aparar(&clip(d.get("name"), 40)).into(), format!("Servidor de {}", self.nome(eu))),
            icon: icone_valido(d.get("icon")).unwrap_or_else(|| "🌐".into()), accent: ou(clip(d.get("accent"), 20), "aurora".into()),
            owner: eu.into(), members: vec![eu.into()], invite: self.novo_convite(), created: agora(),
            channels: vec![canal("geral", "text"), canal("memes", "text"), canal("Sala de voz", "voice"), canal("Jogatina", "voice")],
        };
        let id = s.id.clone();
        self.db.servers.insert(id.clone(), s);
        self.salvar();
        self.empurrar_servidor(&id);
        self.enviar(ws, json!({ "t": "serverOpen", "id": id }));
    }
    fn c_entrar_servidor(&mut self, eu: &str, d: &Value, ws: &str) {
        if self.barrado(eu, ws) { return; }
        let mut c = aparar(&clip(d.get("code"), 200)).to_lowercase();
        if let Some((_, r)) = c.split_once("convite=") { c = r.chars().take_while(char::is_ascii_alphanumeric).collect(); }
        // Ninguém fica chutando códigos: 10 erros em 10 min por conta e 30 por hora por IP.
        let ip = format!("ip:{}", self.conexoes.get(ws).map_or("", |c| &c.ip));
        if self.lim.convites.recentes(eu, 600_000) >= 10 || self.lim.convites.recentes(&ip, HORA) >= 30 { return self.erro(ws, "Muitos convites errados. Espere alguns minutos e confira o código."); }
        let Some(s) = self.db.servers.values_mut().find(|s| c.len() >= 6 && s.invite == c) else {
            self.lim.convites.anotar(eu);
            self.lim.convites.anotar(&ip);
            return self.erro(ws, "Convite inválido ou expirado. Peça um código novo para quem te convidou.");
        };
        let id = s.id.clone();
        if !s.tem(eu) {
            if s.members.len() >= 200 { return self.erro(ws, "Esse servidor está lotado."); }
            s.members.push(eu.into());
            let ch = s.primeiro_texto();
            self.salvar();
            if let Some(ch) = ch { self.entregar(&ch, eu, json!({ "type": "sys", "event": "srvjoin", "who": eu })); }
            self.empurrar_servidor(&id);
        }
        self.enviar(ws, json!({ "t": "serverOpen", "id": id }));
    }
}
