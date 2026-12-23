//! WebSocket: uma tarefa por janela conectada, que lê os pedidos e escreve a fila de respostas.
use crate::estado::*;
use crate::js::*;
use crate::App;
use axum::extract::ws::{CloseFrame, Message, WebSocket};
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::panic::AssertUnwindSafe;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{mpsc, Notify};
use tokio::time::{interval_at, sleep, timeout, Instant};

/// Só aceita conexões vindas do próprio site (evita que outro site use a sessão de alguém). Apps nativos
/// e testes não mandam Origin; a sessão ainda exige token.
pub fn origem_ok(app: &App, origem: &str, host: &str) -> bool {
    if origem.is_empty() || app.cfg.origens.contains(origem) { return true; }
    let Ok(u) = url::Url::parse(origem) else { return false };
    let Some(h) = u.host_str() else { return false };
    u.port().map_or_else(|| h.to_string(), |p| format!("{h}:{p}")).eq_ignore_ascii_case(host)
}

pub async fn conexao(app: App, socket: WebSocket, host: String, ip: String) {
    let id = uid::<8>();
    let (tx, mut rx) = mpsc::unbounded_channel();
    let (fila, matar) = (Arc::new(AtomicUsize::new(0)), Arc::new(Notify::new()));
    app.est().conexoes.insert(id.clone(), Conexao { tx: tx.clone(), fila: fila.clone(), matar: matar.clone(), user: None, host, ip, fk: String::new(), sala: None, aberta: true });
    let (mut saida, mut entrada) = socket.split();

    let escrever = async {
        while let Some(m) = rx.recv().await {
            let r = match m {
                Saida::Texto(s) => { let n = s.len(); let r = saida.send(Message::Text(s.into())).await; fila.fetch_sub(n, Ordering::Relaxed); r }
                Saida::Ping => saida.send(Message::Ping(Default::default())).await,
                Saida::Fechar(code, m) => { let _ = saida.send(Message::Close(Some(CloseFrame { code, reason: m.into() }))).await; return; }
            };
            if r.is_err() { return; }
        }
    };
    let ler = async {
        let mut eu: Option<String> = None;
        // Quem conecta e não entra na conta em 20 s é desconectado.
        let limite = Instant::now() + Duration::from_secs(20);
        let mut batida = interval_at(Instant::now() + Duration::from_secs(30), Duration::from_secs(30));
        let mut viva = true;
        // Balde de fichas: até 300 mensagens de uma vez (chamada em grupo troca muitas) e 50 por segundo em média.
        // Quem insiste acima disso cai.
        let (mut fichas, mut ultima, mut excessos) = (300f64, Instant::now(), 0);
        loop {
            let m = tokio::select! {
                m = entrada.next() => m,
                _ = tokio::time::sleep_until(limite), if eu.is_none() => return,
                _ = batida.tick() => { if !viva { return; } viva = false; let _ = tx.send(Saida::Ping); continue; }
            };
            let Some(Ok(m)) = m else { return };
            viva = true;
            let bruto = match &m { Message::Text(t) => t.as_bytes(), Message::Binary(b) => b, Message::Close(_) => return, _ => continue };
            fichas = (fichas + ultima.elapsed().as_secs_f64() * 50.0).min(300.0);
            ultima = Instant::now();
            if fichas < 1.0 {
                excessos += 1;
                if excessos > 300 { app.est().fechar(&id, 1008, "flood"); }
                continue;
            }
            fichas -= 1.0;
            let Ok(d @ Value::Object(_)) = serde_json::from_slice::<Value>(bruto) else { continue };
            // Um defeito num comando não derruba a conexão de ninguém.
            let r = std::panic::catch_unwind(AssertUnwindSafe(|| {
                let versao = eu.is_none().then(|| app.site.versao(&app.cfg));
                let mut e = app.est();
                if !e.conexoes.get(&id).is_some_and(|c| c.aberta) { return; }
                match &eu { None => eu = autenticar(&mut e, &id, &d, versao.unwrap()), Some(x) => { let mut d = d; e.chegou_apelido = false; e.revelar(&mut d); e.comando(x, &d, &id); } }
            }));
            if r.is_err() { eprintln!("erro num comando do WebSocket (ignorado)"); }
        }
    };
    {
        tokio::pin!(ler);
        tokio::select! {
            _ = &mut ler => {}
            _ = matar.notified() => {}
            // Fechamos nós: dá um instante para o outro lado responder, senão o motivo se perde.
            _ = escrever => { let _ = timeout(Duration::from_secs(2), &mut ler).await; }
        }
    }
    desligar(&mut app.est(), &id);
    sleep(Duration::ZERO).await;
}

fn autenticar(e: &mut Estado, id: &str, d: &Value, versao: String) -> Option<String> {
    if campo(d, "t") != "auth" { return None; }
    let token = texto(d.get("token"));
    let Some(eu) = e.da_sessao(&token) else { e.enviar(id, json!({ "t": "authFail" })); e.fechar(id, 1000, ""); return None };
    if e.acabou_o_tempo(&e.db.users[&eu]) { e.enviar(id, json!({ "t": "timeUp" })); e.fechar(id, 1000, ""); return None; }
    let fk = e.chave_arquivos(&token);
    let pedido = campo(d, "status");
    let u = e.um(&eu)?;
    u.last_seen = agora();
    if STATUSES.contains(&pedido) { u.status = pedido.into(); }
    let status = u.status.clone();
    let c = e.conexoes.get_mut(id)?;
    c.user = Some(eu.clone());
    c.fk = fk.clone();
    let (ip, host) = (c.ip.clone(), c.host.clone());
    e.registrar_acesso(&eu, &ip, "conexao");
    let antes = e.online.get(&eu).map(|o| o.status.clone());
    let o = e.online.entry(eu.clone()).or_default();
    o.sockets.insert(id.into());
    o.status = status.clone();
    e.salvar();
    let me = e.me_view(&eu);
    let u = &e.db.users[&eu];
    let ola = json!({
        "t": "hello", "me": me, "contacts": e.lista_contatos(&eu), "requests": e.lista_pedidos(&eu), "unread": u.unread,
        "gifs": !e.cfg.giphy.is_empty(), "servers": e.lista_servidores(&eu), "calls": e.chamadas_de(&eu), "peerId": id,
        "https": e.cfg.porta_https, "ice": e.ice_para(&host, &eu), "relay": e.cfg.tem_turn(),
        "needTerms": u.terms.as_ref().is_none_or(|t| t.version != crate::config::TERMOS_VERSAO),
        "info": { "contato": e.cfg.contato, "controlador": e.cfg.controlador }, "versaoWeb": versao, "stats": e.estatisticas(), "fk": fk,
    });
    e.enviar(id, ola);
    if antes.as_ref() != Some(&status) { e.avisar_presenca(&eu); }
    Some(eu)
}

fn desligar(e: &mut Estado, id: &str) {
    e.sair_da_sala(id);
    let Some(eu) = e.conexoes.remove(id).and_then(|c| c.user) else { return };
    let Some(o) = e.online.get_mut(&eu) else { return };
    o.sockets.shift_remove(id);
    if o.sockets.is_empty() { e.online.shift_remove(&eu); e.avisar_presenca(&eu); }
}
