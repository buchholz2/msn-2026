//! MSN 2026 — servidor.
//! HTTP (site + API) e WebSocket (presença e mensagens em tempo real). Os dados ficam em data/db.json e os
//! arquivos enviados em data/files, no mesmo formato da versão em Node.
//! Áudio, vídeo, tela e arquivos NÃO passam por aqui: vão direto entre as pessoas (WebRTC).
mod api;
mod banco;
mod cert;
mod comandos;
mod config;
mod estado;
mod google;
mod gov;
mod jogos;
mod js;
mod senha;
mod stun;
mod tempo_real;
mod web;

use api::Negado;
use axum::body::Body;
use axum::extract::{ws::WebSocketUpgrade, FromRequestParts};
use axum::http::{request::Parts, Method, Request, StatusCode};
use axum::response::{IntoResponse, Response};
use bytes::Bytes;
use config::{sem_v6, Config, DIA, HORA};
use estado::Estado;
use serde_json::{json, Value};
use std::net::{Ipv4Addr, SocketAddr};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;
use tokio::net::TcpListener;
use tokio::sync::Notify;

pub struct Nucleo { pub cfg: Arc<Config>, pub site: web::Site, estado: Mutex<Estado>, disco: Mutex<bool> }
#[derive(Clone)]
pub struct App(Arc<Nucleo>);
impl std::ops::Deref for App { type Target = Nucleo; fn deref(&self) -> &Nucleo { &self.0 } }

impl App {
    pub fn est(&self) -> MutexGuard<'_, Estado> { self.estado.lock().unwrap_or_else(|e| e.into_inner()) }
    /// E-mail de quem fez o pedido (cabeçalho Authorization).
    pub fn logado(&self, p: &Ped) -> Result<String, Negado> { self.est().da_sessao(p.cab("authorization")).ok_or_else(|| Negado(401, "Sessão inválida.".into())) }
    /// Grava o banco agora. `fim`: última gravação (nada mais antigo pode passar por cima dela).
    fn gravar(&self, fim: bool) {
        let mut acabou = self.disco.lock().unwrap_or_else(|e| e.into_inner());
        if *acabou { return; }
        *acabou = fim;
        let dados = serde_json::to_vec(&self.est().db);
        if let Err(e) = dados.map_err(std::io::Error::from).and_then(|d| banco::gravar(&self.cfg.dados.join("db.json"), &d)) { eprintln!("não consegui salvar o banco: {e}"); }
    }
}

/// Um pedido HTTP.
pub struct Ped { pub metodo: Method, pub caminho: String, consulta: Vec<(String, String)>, partes: Parts, corpo: Mutex<Body>, pub ip: String, tls: bool }
impl Ped {
    fn novo(app: &App, r: Request<Body>, de: SocketAddr, tls: bool) -> Ped {
        let (partes, corpo) = r.into_parts();
        let consulta = url::form_urlencoded::parse(partes.uri.query().unwrap_or("").as_bytes()).into_owned().collect();
        let mut p = Ped { metodo: partes.method.clone(), caminho: partes.uri.path().into(), consulta, partes, corpo: Mutex::new(corpo), ip: String::new(), tls };
        p.ip = p.ip_real(&app.cfg, sem_v6(&de.ip().to_string()));
        p
    }
    pub fn cab(&self, k: &str) -> &str { self.partes.headers.get(k).and_then(|v| v.to_str().ok()).unwrap_or("") }
    pub fn q(&self, k: &str) -> String { self.consulta.iter().find(|(c, _)| c == k).map(|(_, v)| v.clone()).unwrap_or_default() }
    pub fn cookie(&self, k: &str) -> String { self.cab("cookie").split(';').filter_map(|p| p.split_once('=')).find(|(c, _)| c.trim() == k).map(|(_, v)| v.trim().to_string()).unwrap_or_default() }
    pub async fn corpo(self, max: usize) -> Option<Bytes> {
        if self.cab("content-length").parse::<usize>().is_ok_and(|n| n > max) { return None; }
        axum::body::to_bytes(self.corpo.into_inner().ok()?, max).await.ok()
    }
    pub async fn json(self) -> Value { self.corpo(64 * 1024).await.and_then(|b| serde_json::from_slice(&b).ok()).filter(Value::is_object).unwrap_or_else(|| json!({})) }
    pub fn origem(&self, cfg: &Config) -> String {
        let proto = self.cab("x-forwarded-proto");
        format!("{}://{}", if cfg.trust_proxy && !proto.is_empty() { proto } else if self.tls { "https" } else { "http" }, self.cab("host"))
    }
    /// IP de quem acessa. X-Forwarded-For / CF-Connecting-IP só valem quando a conexão vem de um proxy
    /// confiável (a própria máquina ou PROXIES_CONFIAVEIS). Senão qualquer um poderia falsificar o IP registrado.
    fn ip_real(&self, cfg: &Config, remoto: String) -> String {
        let local = matches!(remoto.as_str(), "127.0.0.1" | "::1");
        if !cfg.trust_proxy || !(local || cfg.proxies.contains(&remoto)) { return remoto; }
        // CF-Connecting-IP só vale com CONFIAR_CLOUDFLARE=1 (túnel da Cloudflare): fora disso, qualquer um mandaria
        // esse cabeçalho por outro caminho (ex.: Tailscale Funnel, que também chega pelo loopback).
        let cf = if cfg.confiar_cf { sem_v6(self.cab("cf-connecting-ip")) } else { String::new() };
        if local && !cf.is_empty() { return cf; }
        let salto = [sem_v6(self.cab("x-forwarded-for").rsplit(',').next().unwrap_or("")), sem_v6(self.cab("x-real-ip"))].into_iter().find(|s| !s.is_empty()).unwrap_or_default();
        if !cf.is_empty() && da_cloudflare(&salto) { return cf; }
        if salto.is_empty() { remoto } else { salto }
    }
}

/// Faixas IPv4 da Cloudflare (https://www.cloudflare.com/ips-v4).
fn da_cloudflare(ip: &str) -> bool {
    const FAIXAS: [([u8; 4], u32); 15] = [
        ([173, 245, 48, 0], 20), ([103, 21, 244, 0], 22), ([103, 22, 200, 0], 22), ([103, 31, 4, 0], 22), ([141, 101, 64, 0], 18), ([108, 162, 192, 0], 18), ([190, 93, 240, 0], 20), ([188, 114, 96, 0], 20),
        ([197, 234, 240, 0], 22), ([198, 41, 128, 0], 17), ([162, 158, 0, 0], 15), ([104, 16, 0, 0], 13), ([104, 24, 0, 0], 14), ([172, 64, 0, 0], 13), ([131, 0, 72, 0], 22),
    ];
    ip.parse::<Ipv4Addr>().is_ok_and(|ip| FAIXAS.iter().any(|(b, n)| (u32::from(ip) ^ u32::from_be_bytes(*b)) >> (32 - n) == 0))
}

async fn atender(app: App, r: Request<Body>, de: SocketAddr, tls: bool) -> Response {
    let mut p = Ped::novo(&app, r, de, tls);
    let leitura = matches!(p.metodo, Method::GET | Method::HEAD);
    let c = p.caminho.clone();
    let mut r = if c == "/ws" {
        if !tempo_real::origem_ok(&app, p.cab("origin"), p.cab("host")) { StatusCode::FORBIDDEN.into_response() } else {
            let (host, ip) = (p.cab("host").to_string(), p.ip.clone());
            match WebSocketUpgrade::from_request_parts(&mut p.partes, &()).await {
                Ok(u) => { let app = app.clone(); u.max_message_size(1 << 20).max_frame_size(1 << 20).on_upgrade(move |s| tempo_real::conexao(app, s, host, ip)) }
                Err(e) => e.into_response(),
            }
        }
    } else if c.starts_with("/api/") { api::rota(&app, p).await.unwrap_or_else(|e| e.into_response()) }
    else if !leitura { StatusCode::METHOD_NOT_ALLOWED.into_response() }
    else if c.starts_with("/files/") { web::arquivo(&app, &p).await }
    else if matches!(c.as_str(), "/baixar" | "/baixar/MSN2026.exe") { web::baixar(&app, &p, false).await }
    else if matches!(c.as_str(), "/baixar/mac" | "/baixar/MSN2026-Mac.zip") { web::baixar(&app, &p, true).await }
    else if c.starts_with("/winks/") { web::wink(&app, &p).await }
    else if c.starts_with("/c/") { web::convite(&app, &p) }
    else { web::estatico(&app, &p) };
    web::cabecalhos_seguros(r.headers_mut());
    r
}

async fn servir(app: App, porta: TcpListener, tls: Option<tokio_rustls::TlsAcceptor>) {
    loop {
        let (s, de) = match porta.accept().await { Ok(x) => x, Err(e) => { eprintln!("accept: {e}"); tokio::time::sleep(Duration::from_millis(100)).await; continue; } };
        let _ = s.set_nodelay(true);
        let (app, tls) = (app.clone(), tls.clone());
        tokio::spawn(async move {
            match tls {
                None => http(app, s, de, false).await,
                Some(t) => if let Ok(Ok(s)) = tokio::time::timeout(Duration::from_secs(10), t.accept(s)).await { http(app, s, de, true).await },
            }
        });
    }
}
async fn http(app: App, s: impl tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin + Send + 'static, de: SocketAddr, tls: bool) {
    let servico = hyper::service::service_fn(move |r: Request<hyper::body::Incoming>| {
        let app = app.clone();
        async move { Ok::<_, std::convert::Infallible>(atender(app, r.map(Body::new), de, tls).await) }
    });
    // Quem abre a conexão e fica sem mandar o pedido é desligado em 30 s.
    let _ = hyper::server::conn::http1::Builder::new().timer(hyper_util::rt::TokioTimer::new()).header_read_timeout(Duration::from_secs(30))
        .serve_connection(hyper_util::rt::TokioIo::new(s), servico).with_upgrades().await;
}

/// Repete `f` a cada `ms` (a primeira vez depois de `antes` ms).
fn a_cada(app: &App, antes: i64, ms: i64, mut f: impl FnMut(&mut Estado) + Send + 'static) {
    let app = app.clone();
    tokio::spawn(async move {
        let d = |ms: i64| Duration::from_millis(ms as u64);
        let mut t = tokio::time::interval_at(tokio::time::Instant::now() + d(antes), d(ms));
        loop { t.tick().await; f(&mut app.est()); }
    });
}

/// Abre o MSN numa janela própria (sem barra de navegador), usando o Edge/Chrome que já existe no computador.
fn abrir_janela(url: &str) {
    use std::process::Command;
    let app = format!("--app={url}");
    let r = if cfg!(windows) { Command::new("cmd").args(["/c", "start", "", "msedge", &app, "--window-size=1280,820"]).spawn() }
        else if cfg!(target_os = "macos") { Command::new("open").args(["-na", "Google Chrome", "--args", &app]).spawn() }
        else { Command::new("xdg-open").arg(url).spawn() };
    if r.is_err() { println!("  Abra no navegador: {url}"); }
}

async fn pediram_para_sair() {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{signal, SignalKind};
        let mut t = signal(SignalKind::terminate()).expect("sinal");
        tokio::select! { _ = t.recv() => {}, _ = tokio::signal::ctrl_c() => {} }
    }
    #[cfg(not(unix))]
    let _ = tokio::signal::ctrl_c().await;
}

/// O macOS guarda blocos grandes já liberados (~60 MB à toa) a não ser que o programa nasça com isto desligado.
fn main() {
    #[cfg(target_os = "macos")]
    if std::env::var_os("MallocLargeCache").is_none() {
        use std::os::unix::process::CommandExt;
        if let Ok(eu) = std::env::current_exe() { let _ = std::process::Command::new(eu).args(std::env::args_os().skip(1)).env("MallocLargeCache", "0").exec(); }
    }
    servir_tudo();
}

#[tokio::main]
async fn servir_tudo() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let tem = |a: &str| args.iter().any(|x| x == a);
    if tem("--versao") { return println!("{}", env!("CARGO_PKG_VERSION")); }
    // "--connect=https://endereco:3443" só abre a janela apontando para o servidor de outra pessoa.
    if let Some(u) = args.iter().find_map(|a| a.strip_prefix("--connect=")) { return abrir_janela(u); }
    let cfg = Arc::new(Config::ler());
    let abrir = !tem("--no-open") && (cfg.publico.is_none() || tem("--open"));
    let local = format!("http://localhost:{}", cfg.porta);
    // A porta primeiro: se já tem um MSN rodando aqui, não encosta nos dados dele.
    let porta = match TcpListener::bind((Ipv4Addr::UNSPECIFIED, cfg.porta)).await {
        Ok(l) => l,
        Err(e) if e.kind() == std::io::ErrorKind::AddrInUse => {
            println!("\n  O MSN 2026 já está rodando neste computador (porta {}).", cfg.porta);
            if args.iter().any(|a| a.starts_with("--redefinir=")) { eprintln!("Nada foi alterado: pare o servidor antes de redefinir uma senha."); std::process::exit(1); }
            if abrir { abrir_janela(&local); }
            return;
        }
        Err(e) => { eprintln!("Não consegui abrir a porta {}: {e}", cfg.porta); std::process::exit(1); }
    };
    if let Err(e) = std::fs::create_dir_all(cfg.arquivos()) { eprintln!("Não consegui criar {}: {e}", cfg.arquivos().display()); std::process::exit(1); }
    let db = banco::ler(&cfg.dados.join("db.json")).unwrap_or_else(|e| { eprintln!("  {e}"); std::process::exit(1); });
    let sujo = Arc::new(Notify::new());
    let mut estado = Estado::novo(cfg.clone(), db, sujo.clone());
    let redefinir = args.iter().find_map(|a| a.strip_prefix("--redefinir="));
    if redefinir.is_none() { estado.retencao(); }
    let app = App(Arc::new(Nucleo { cfg: cfg.clone(), site: Default::default(), estado: Mutex::new(estado), disco: Mutex::new(false) }));

    // "--redefinir=nome#1234" (ou e-mail), com o servidor parado: a senha provisória vem pela entrada padrão.
    if let Some(quem) = redefinir {
        let mut pw = String::new();
        let _ = std::io::stdin().read_line(&mut pw);
        match api::redefinir(&app, quem, pw.trim().into()).await {
            Ok(c) => { app.gravar(true); println!("Senha provisória de {c} pronta. Vale por 7 dias, só para criar a senha nova."); }
            Err(e) => { eprintln!("Nada foi alterado: {e}."); std::process::exit(1); }
        }
        return;
    }

    // Grava 400 ms depois da mudança (junta várias numa gravação só).
    let a = app.clone();
    tokio::spawn(async move { loop { sujo.notified().await; tokio::time::sleep(Duration::from_millis(400)).await; let a = a.clone(); let _ = tokio::task::spawn_blocking(move || a.gravar(false)).await; } });
    let a = app.clone();
    std::thread::spawn(move || {
        a.site.aquecer(&a.cfg);
        // O macOS e o Linux seguram a memória que o programa já liberou (comprimir o site usa ~60 MB): devolve.
        loop { std::thread::sleep(Duration::from_secs(10)); devolver_memoria(); std::thread::sleep(Duration::from_secs(290)); }
    });

    a_cada(&app, 6 * HORA, 6 * HORA, |e| { e.retencao(); e.limpar_minas(); });
    a_cada(&app, 60_000, 60_000, Estado::contar_uso);
    a_cada(&app, 600_000, 600_000, Estado::limpar_limites);
    // Credenciais da retransmissão valem 24 h: quem fica conectado dias seguidos recebe novas.
    a_cada(&app, DIA / 4, DIA / 4, |e| e.a_todos(|email, c| json!({ "t": "ice", "ice": e.ice_para(&c.host, email) })));
    let mut antes = Value::Null;
    a_cada(&app, 30_000, 30_000, move |e| {
        let mut s = e.estatisticas();
        if s == antes { return; }
        antes = s.clone();
        s["t"] = "stats".into();
        e.a_todos(|_, _| s.clone());
    });

    if cfg.stun_porta != 0 { stun::iniciar(cfg.stun_porta); }
    let mut https = false;
    if cfg.porta_https != 0 {
        match (cert::tls(&cfg), TcpListener::bind((Ipv4Addr::UNSPECIFIED, cfg.porta_https)).await) {
            (Ok(t), Ok(l)) => { https = true; tokio::spawn(servir(app.clone(), l, Some(t.into()))); }
            (Err(e), _) => eprintln!("  (Não foi possível iniciar o HTTPS: {e})"),
            (_, Err(e)) => eprintln!("  (Não foi possível iniciar o HTTPS: {e})"),
        }
    }
    tokio::spawn(servir(app.clone(), porta, None));
    apresentar(&cfg, &local, https);
    if abrir { abrir_janela(&local); }
    pediram_para_sair().await;
    app.gravar(true);
}

fn devolver_memoria() {
    #[cfg(target_os = "macos")]
    unsafe {
        extern "C" { fn malloc_zone_pressure_relief(zona: *mut std::ffi::c_void, meta: usize) -> usize; }
        malloc_zone_pressure_relief(std::ptr::null_mut(), 0);
    }
    #[cfg(all(target_os = "linux", target_env = "gnu"))]
    unsafe {
        extern "C" { fn malloc_trim(sobra: usize) -> i32; }
        malloc_trim(0);
    }
}

fn apresentar(cfg: &Config, local: &str, https: bool) {
    println!("\n  MSN 2026 rodando!\n  → Neste computador:  {local}");
    for ip in cert::ips_locais() {
        if https { println!("  → Na rede local:     https://{ip}:{}   (use este para chamadas com câmera/microfone)", cfg.porta_https); }
        else { println!("  → Na rede local:     http://{ip}:{}   (chamadas de vídeo/voz exigem HTTPS)", cfg.porta); }
    }
    if https { println!("    Na primeira vez o navegador avisa que o site \"não é seguro\": clique em Avançado → Continuar."); }
    if cfg.giphy.is_empty() { println!("\n  (Busca de GIFs desativada — defina GIPHY_API_KEY no .env para ativar)"); }
    let stun = if cfg.stun_porta != 0 { format!("STUN próprio na porta UDP {}", cfg.stun_porta) } else { format!("STUN {}", cfg.stun_dominio) };
    println!("  → Chamadas e arquivos: P2P direto entre as pessoas · {stun}{}", if cfg.tem_turn() { " · retransmissão (TURN) para esconder o IP de quem não é contato" } else { "" });
    if cfg.contato.is_empty() { println!("  (LGPD: defina CONTATO_PRIVACIDADE no .env — é o canal obrigatório com os titulares)"); }
    if cfg.admins.is_empty() { println!("  (Moderação: defina ADMIN_EMAILS no .env para alguém poder analisar denúncias)"); }
    else { println!("  → Moderação: o código de ativação está em {} (digite no app em ☰ → Ativar moderação)", cfg.dados.join("codigo-moderacao.txt").display()); }
    if cfg.publico.is_none() { println!("\n  Deixe esta janela aberta enquanto usa o MSN. Para encerrar, feche-a.\n"); }
}
