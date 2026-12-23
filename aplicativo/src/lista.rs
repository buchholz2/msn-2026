//! A janela principal: a lista de contatos (estreita, encostada à direita, como o MSN). Fica na bandeja e abre
//! as janelas de conversa e de servidor.
use crate::janela::{self, caber, escala, escala_principal, monitor, monitor_de, servidor, sufixo, usar_servidor, Janela, Tipo};
use crate::menu::{Acao, Item};
use crate::util::*;
use crate::webview::campo;
use crate::{atualizador, config, dialogo, google, menu, tocando};
use serde_json::{json, Value};
use std::cell::{Cell, RefCell};
use std::rc::Rc;
use std::time::Duration;
use windows::core::w;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::UI::Shell::*;
use windows::Win32::UI::WindowsAndMessaging::*;

const WM_BANDEJA: u32 = WM_APP + 2;
pub const STATUS: [(&str, &str, u32); 4] = [("online", "Disponível", 0x22c55e), ("busy", "Ocupado", 0xf04452), ("away", "Ausente", 0xf5a524), ("invisible", "Aparecer offline", 0xa1acba)];

#[derive(Default)]
struct Estado { status: String, nome: String, nova: Option<atualizador::Info> }
thread_local! {
    static E: RefCell<Estado> = RefCell::default();
    static SAINDO: Cell<bool> = const { Cell::new(false) };
    static ATUALIZANDO: Cell<bool> = const { Cell::new(false) };
    static CASCATA: Cell<i32> = const { Cell::new(0) };
    static BARRA_CRIADA: Cell<u32> = const { Cell::new(0) };
}
pub fn saindo() -> bool { SAINDO.get() }
fn lista() -> Option<Rc<Janela>> { janela::por_chave("lista") }
fn post(v: Value) { if let Some(j) = lista() { j.post(v); } }
fn url() -> String { format!("{}/?app=lista{}", servidor(), sufixo()) }

pub fn abrir() {
    let (pos, max) = posicao();
    let Some(j) = janela::abrir(Tipo::Lista, "lista", "MSN 2026", String::new(), pos, false, max) else { mensagem(HWND::default(), "MSN 2026", "O Windows não deixou abrir a janela.", MB_ICONERROR); return sair_mesmo() };
    BARRA_CRIADA.set(unsafe { RegisterWindowMessageW(w!("TaskbarCreated")) });
    icone_bandeja(j.h, NIM_ADD, "MSN 2026");
    conectar();
    // Procura versão nova 20 s depois de abrir e depois a cada 3 horas.
    if !crate::arg("--dev") && !crate::VERSAO.is_empty() { depois(20_000, procurar); }
}
fn posicao() -> ((i32, i32, i32, i32), bool) {
    let (t, e) = (monitor(unsafe { MonitorFromPoint(POINT::default(), MONITOR_DEFAULTTOPRIMARY) }).1, escala_principal());
    let p = config::inteiros("listaWlm");
    if p.len() >= 4 && p[..4].iter().any(|v| *v != -1) && p[2] > 0 {
        let r = RECT { left: p[0], top: p[1], right: p[0] + p[2].max(250), bottom: p[1] + p[3].max(420) };
        if !unsafe { MonitorFromRect(&r, MONITOR_DEFAULTTONULL) }.is_invalid() { return (caber(r.left, r.top, r.right - r.left, r.bottom - r.top), p.get(4) == Some(&1)); }
    }
    let (l, a) = (300 * e / 96, (600 * e / 96).min(t.bottom - t.top - 60));
    ((t.right - l - 40, t.top + ((t.bottom - t.top - a) / 3).max(20), l, a), false)
}
/// Testa os endereços ao mesmo tempo (até 2,5 s) e usa o primeiro da lista que responder. Assim o mesmo .exe
/// funciona fora de casa (endereço público) e dentro dela (rede local).
fn conectar() {
    std::thread::spawn(|| {
        let l = config::servidores();
        let testa = |u: &String| {
            use std::net::ToSocketAddrs;
            let Some((_, h, p)) = origem(u) else { return false };
            (h.trim_matches(['[', ']']), p).to_socket_addrs().is_ok_and(|mut a| a.any(|a| std::net::TcpStream::connect_timeout(&a, Duration::from_millis(2500)).is_ok()))
        };
        let ok = if l.len() < 2 { 0 } else { std::thread::scope(|s| { let t: Vec<_> = l.iter().map(|u| s.spawn(move || testa(u))).collect(); t.into_iter().position(|t| t.join().unwrap_or(false)).unwrap_or(0) }) };
        let escolhido = l.get(ok).cloned().unwrap_or_default();
        na_ui(move || { usar_servidor(&escolhido); if let Some(j) = lista() { j.ir(&url()); } });
    });
}
/// A página terminou de carregar.
pub fn carregou() { if let Some(v) = E.with_borrow(|e| e.nova.as_ref().map(|i| i.versao)) { post(json!({ "type": "atualizacao", "versao": v.to_string() })); } }
pub fn pagina_erro(cod: i32) -> String {
    format!("<!doctype html><meta charset=utf-8><body style=\"margin:0;height:100vh;display:grid;place-items:center;background:#0b1020;color:#e7eef8;font:15px 'Segoe UI',sans-serif;text-align:center\">\
<div style=\"max-width:440px;padding:24px\"><div style=\"font-size:54px\">📡</div><h2 style=\"margin:8px 0\">Não consegui falar com o servidor</h2>\
<p style=\"color:#9fb0c6\">{}<br><small>(código {cod})</small></p><p style=\"color:#9fb0c6\">Confira sua internet e se o servidor está ligado.</p>\
<button onclick=\"chrome.webview.postMessage({{type:'retry'}})\" style=\"font:inherit;font-weight:700;padding:10px 18px;border:0;border-radius:999px;background:linear-gradient(135deg,#4f8bff,#6a5cff);color:#fff;cursor:pointer\">Tentar de novo</button> \
<button onclick=\"chrome.webview.postMessage({{type:'trocar'}})\" style=\"font:inherit;padding:10px 18px;border:1px solid #33405e;border-radius:999px;background:transparent;color:#e7eef8;cursor:pointer\">Trocar servidor</button></div>", escapar_html(&servidor()))
}

/* ----------------------------------------------------------- pedidos da página */
pub fn pedido(tipo: &str, v: &Value) {
    match tipo {
        "badge" => { let n: i64 = campo(v, "count").parse().unwrap_or(0); dica(&if n > 0 { format!("MSN 2026 — {n} mensagem(ns) nova(s)") } else { "MSN 2026".into() }); }
        "logout" => { fechar_conversas(); E.with_borrow_mut(|e| e.status.clear()); tocando::ligar(false); }
        "perfil" => E.with_borrow_mut(|e| {
            let s = campo(v, "status");
            e.status = if STATUS.iter().any(|x| x.0 == s) { s } else { String::new() };
            e.nome = trim(&campo(v, "nome").split_whitespace().collect::<Vec<_>>().join(" "), 34);
        }),
        "retry" => conectar(),
        "trocar" => trocar_servidor(),
        "atualizar" => atualizar_agora(),
        "google" => google::entrar(&servidor(), &campo(v, "vincular")),
        "musicaAuto" => tocando::ligar(campo(v, "on") == "true"),
        _ => {}
    }
}
pub fn tocando_agora(t: &str) { post(json!({ "type": "tocando", "texto": t })); }
pub fn google_voltou(ticket: &str, n: &str) { post(json!({ "type": "googleTicket", "ticket": ticket, "n": n })); mostrar(); }
pub fn mostrar() { if let Some(j) = lista() { j.trazer(); } }

/// Abre (ou traz para frente) a janela de uma conversa ou de um servidor.
pub fn abrir_janela(tipo: &str, id: &str, fundo: bool, extra: &str) {
    let t = match tipo { "conversa" => Tipo::Conversa, "servidor" => Tipo::Servidor, _ => return };
    if id.is_empty() || id.len() > 300 { return; }
    let extra = if simples(extra, 0..=80, "=&") { extra } else { "" };
    let chave = format!("{tipo}:{id}");
    if let Some(j) = janela::por_chave(&chave) {
        if fundo { j.piscar(); } else { j.trazer(); }
        for (k, x) in extra.split('&').filter_map(|p| p.split_once('=')) {
            match k { "tremer" if x == "1" => j.post(json!({ "type": "tremerAgora" })), "atender" => j.post(json!({ "type": "atender", "video": x.starts_with("video") })), "wink" => j.post(json!({ "type": "wink", "wink": x })), _ => {} }
        }
        return;
    }
    let u = format!("{}/?app={tipo}&id={}{}{extra}{}", servidor(), escapar_url(id), if extra.is_empty() { "" } else { "&" }, sufixo());
    let n = CASCATA.replace(CASCATA.get() + 1) % 6;
    let titulo = if t == Tipo::Servidor { "Servidor — MSN 2026" } else { "Conversa — MSN 2026" };
    if let Some(j) = janela::abrir(t, &chave, titulo, u, proxima_posicao(t, n), fundo, false) { if fundo { j.piscar(); } }
    avisar_janelas();
}
fn proxima_posicao(t: Tipo, n: i32) -> (i32, i32, i32, i32) {
    let Some(j) = lista() else { return (100, 100, 520, 470) };
    let (a, e, eu) = (monitor(monitor_de(j.h)).1, escala(j.h), j.normal());
    let tam = config::inteiros(if t == Tipo::Servidor { "janelaServidor" } else { "conversaWlm" });
    let padrao = if t == Tipo::Servidor { (1020, 660) } else { (520, 470) };
    let (l, h) = if tam.len() >= 2 && tam[0] > 0 && tam[1] > 0 { (tam[0], tam[1]) } else { (padrao.0 * e / 96, padrao.1 * e / 96) };
    caber((a.left + 20).max(eu.left - l - 24) - n * 26, a.top + 60 + n * 26, l, h)
}
/// Conta para a lista quais conversas já estão abertas em janela (para não tocar som em dobro).
pub fn avisar_janelas() { let l: Vec<String> = janela::todas().iter().filter_map(|j| j.chave.strip_prefix("conversa:").map(String::from)).collect(); post(json!({ "type": "janelas", "abertas": l })); }
fn fechar_conversas() { for j in janela::todas() { if j.tipo != Tipo::Lista { unsafe { SendMessageW(j.h, WM_CLOSE, None, None); } } } }
fn trocar_servidor() {
    mostrar();
    let Some(s) = dialogo::perguntar_servidor(&servidor()).filter(|s| *s != servidor()) else { return };
    fechar_conversas();
    config::set("servidor", &s);
    config::set("certificado", "");
    config::set("servidorOrigem", "manual");
    config::salvar();
    usar_servidor(&s);
    if let Some(j) = lista() { j.ir(&url()); }
}

/* ----------------------------------------------------------------- atualização */
fn procurar() {
    std::thread::spawn(|| { let i = atualizador::checar(4000); na_ui(move || if atualizador::nova(&i) { avisar_atualizacao(i.unwrap()); }); });
    depois(3 * 3600 * 1000, procurar);
}
fn avisar_atualizacao(i: atualizador::Info) {
    let v = i.versao;
    let inedita = E.with_borrow_mut(|e| { let n = e.nova.as_ref().is_none_or(|a| a.versao != v); e.nova = Some(i); n });
    carregou();
    if inedita { mostrar_balao("MSN 2026", "Tem versão nova do MSN! Clique em \"Atualizar agora\" na lista.", NIIF_NONE); }
}
fn atualizar_agora() {
    if ATUALIZANDO.replace(true) { return; }
    let fim = |m: &'static str| na_ui(move || { ATUALIZANDO.set(false); post(json!({ "type": "atualizacaoFim", "ok": false, "motivo": m })); });
    let sabida = E.with_borrow(|e| e.nova.clone());
    std::thread::spawn(move || {
        let i = sabida.or_else(|| atualizador::checar(4000));
        if !atualizador::nova(&i) { return fim("Você já está na versão mais nova."); }
        let i = i.unwrap();
        if !atualizador::pasta_gravavel() { abrir_fora(&format!("{}/baixar", i.servidor)); return fim("A pasta do MSN está protegida. Abri o download no navegador: troque o MSN2026.exe antigo pelo novo."); }
        // Pergunta de novo: entre o aviso e o clique pode ter saído outra versão.
        let i = atualizador::checar(4000).filter(|n| n.versao >= i.versao).unwrap_or(i);
        match atualizador::baixar(&i) { Some(n) if atualizador::instalar(&n) => na_ui(sair_mesmo), _ => fim("Não consegui baixar agora. Tente de novo daqui a pouco.") }
    });
}

/* --------------------------------------------------------------------- bandeja */
fn dados_icone(h: HWND) -> NOTIFYICONDATAW { NOTIFYICONDATAW { cbSize: size_of::<NOTIFYICONDATAW>() as u32, hWnd: h, uID: 1, ..Default::default() } }
fn icone_bandeja(h: HWND, m: NOTIFY_ICON_MESSAGE, tip: &str) {
    let mut n = dados_icone(h);
    n.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
    n.uCallbackMessage = WM_BANDEJA;
    n.hIcon = crate::icone(unsafe { GetSystemMetrics(SM_CXSMICON) });
    copiar(&mut n.szTip, tip);
    unsafe { let _ = Shell_NotifyIconW(m, &n); }
}
fn dica(t: &str) { if let Some(j) = lista() { icone_bandeja(j.h, NIM_MODIFY, t); } }
/// Balão perto do relógio (só quando a lista não está na frente).
pub fn balao(titulo: &str, corpo: &str) { if !lista().is_some_and(|j| j.com_foco()) { mostrar_balao(titulo, corpo, NIIF_NONE); } }
fn mostrar_balao(titulo: &str, corpo: &str, tipo: NOTIFY_ICON_INFOTIP_FLAGS) {
    let Some(j) = lista() else { return };
    let mut n = dados_icone(j.h);
    n.uFlags = NIF_INFO;
    n.dwInfoFlags = tipo | NIIF_NOSOUND; // o som é o do próprio MSN
    copiar(&mut n.szInfoTitle, &trim(titulo, 60));
    copiar(&mut n.szInfo, &trim(if corpo.is_empty() { " " } else { corpo }, 200));
    unsafe { let _ = Shell_NotifyIconW(NIM_MODIFY, &n); }
}
/// Mensagens do ícone da bandeja.
pub fn bandeja(m: u32, l: LPARAM) -> Option<LRESULT> {
    if m == BARRA_CRIADA.get() && m != 0 { icone_bandeja(lista()?.h, NIM_ADD, "MSN 2026"); return Some(LRESULT(0)); } // o Explorer reiniciou
    if m != WM_BANDEJA { return None; }
    match l.0 as u32 { WM_LBUTTONDBLCLK | NIN_BALLOONUSERCLICK => mostrar(), WM_RBUTTONUP => menu::abrir(itens()), _ => {} }
    Some(LRESULT(0))
}
pub fn itens() -> Vec<Item> {
    E.with_borrow(|e| {
        let rotulo = STATUS.iter().find(|s| s.0 == e.status).map_or("", |s| s.1);
        let sub = if rotulo.is_empty() { "Não conectado".into() } else if e.nome.is_empty() { rotulo.into() } else { format!("{} · {rotulo}", e.nome) };
        let mut v = vec![Item::Cabecalho("MSN 2026".into(), sub), Item::Linha];
        if !rotulo.is_empty() {
            for s in STATUS { v.push(Item::Opcao { texto: s.1.into(), icone: "", cor: Some(s.2), anel: s.0 == "invisible", marcado: s.0 == e.status, perigo: false, acao: Acao::Status(s.0) }); }
            v.push(Item::Linha);
        }
        let op = |t: &str, icone, cor, perigo, acao| Item::Opcao { texto: t.into(), icone, cor, anel: false, marcado: false, perigo, acao };
        if e.nova.is_some() { v.push(op("Atualizar o MSN agora", "", Some(0x3b82f6), false, Acao::Atualizar)); }
        v.push(op("Trocar servidor…", "\u{e774}", None, false, Acao::Trocar));
        v.push(op("Sair", "\u{e7e8}", None, false, Acao::Sair));
        v.push(op("Sair e apagar os dados deste PC…", "\u{e74d}", None, true, Acao::Apagar));
        v
    })
}
pub fn acao(a: Acao) {
    match a { Acao::Abrir => mostrar(), Acao::Status(s) => post(json!({ "type": "status", "status": s })), Acao::Atualizar => atualizar_agora(), Acao::Trocar => trocar_servidor(), Acao::Sair => sair_mesmo(), Acao::Apagar => sair_e_apagar() }
}
pub fn foi_para_bandeja() {
    if config::get("avisoBandeja") == "1" { return; }
    mostrar_balao("O MSN 2026 continua aberto", "Ele fica aqui na bandeja para avisar de mensagens. Para sair, clique com o botão direito no ícone.", NIIF_INFO);
    config::set("avisoBandeja", "1");
    config::salvar();
}

/* ------------------------------------------------------------------------ sair */
fn sair_mesmo() {
    SAINDO.set(true);
    fechar_conversas();
    match lista() { Some(j) => unsafe { SendMessageW(j.h, WM_CLOSE, None, None); }, None => fim() }
}
fn sair_e_apagar() {
    let d = dados().display().to_string();
    let r = mensagem(lista().map(|j| j.h).unwrap_or_default(), "MSN 2026", &format!("Isso fecha o MSN 2026 e apaga deste computador a pasta:\n{d}\n\n(sessão, configurações e cache). Sua conta e suas conversas no servidor não são apagadas.\n\nContinuar?"), MB_YESNO | MB_ICONQUESTION);
    if r != IDYES { return; }
    // Outra cópia do próprio MSN espera esta fechar e apaga a pasta.
    if let Err(e) = std::process::Command::new(exe()).arg(format!("--apagar-dados={}", std::process::id())).arg(format!("--pasta={d}")).current_dir(pasta_exe()).spawn() { registrar_erro(&e.to_string()); }
    sair_mesmo();
}
pub fn fim() {
    if let Some(j) = lista() { unsafe { let _ = Shell_NotifyIconW(NIM_DELETE, &dados_icone(j.h)); } }
    tocando::ligar(false);
    unsafe { PostQuitMessage(0); }
}
/// Plano B: Windows sem WebView2 abre o MSN no Edge em modo aplicativo (mesma pasta de dados).
pub fn sem_webview(motivo: &str) {
    registrar_erro(&format!("Não consegui abrir o WebView2: {motivo}"));
    let args = format!("--app={} \"--user-data-dir={}\" --no-first-run --no-default-browser-check", config::servidores().first().cloned().unwrap_or_default(), dados().join("edge").display());
    let r = unsafe { ShellExecuteW(None, w!("open"), w!("msedge"), wide(&args).p(), None, SW_SHOWNORMAL) };
    if r.0 as isize <= 32 { mensagem(HWND::default(), "MSN 2026", &format!("Não consegui abrir o MSN 2026: {motivo}\n\nInstale o \"Microsoft Edge WebView2 Runtime\" (gratuito, da Microsoft) e tente de novo:\nhttps://go.microsoft.com/fwlink/p/?LinkId=2124703"), MB_ICONERROR); }
    sair_mesmo();
}
