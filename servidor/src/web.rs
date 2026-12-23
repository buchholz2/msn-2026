//! Site: arquivos estáticos (comprimidos e guardados na memória), downloads dos apps, página do
//! convite e arquivos enviados nas conversas.
use crate::config::Config;
use crate::js::*;
use crate::{App, Ped};
use axum::body::Body;
use axum::http::{header as h, HeaderMap, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use bytes::Bytes;
use include_dir::{include_dir, Dir};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, LazyLock, Mutex, OnceLock};
use std::time::{Instant, SystemTime};
use tokio::io::{AsyncReadExt, AsyncSeekExt};

static EMBUTIDO: Dir = include_dir!("$CARGO_MANIFEST_DIR/../public");
const COM_VERSAO: &[&str] = &["app.js", "style.css", "icones.js", "boot.js", "senha.js"];
const CSP: &str = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.giphy.com; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' ws: wss:; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

fn mime(ext: &str) -> &'static str {
    match ext {
        "html" => "text/html; charset=utf-8", "js" => "text/javascript; charset=utf-8", "css" => "text/css; charset=utf-8",
        "svg" => "image/svg+xml", "png" => "image/png", "jpg" | "jpeg" => "image/jpeg", "gif" => "image/gif", "webp" => "image/webp",
        "ico" => "image/x-icon", "json" => "application/json", "mp3" => "audio/mpeg", "wav" => "audio/wav", "ogg" => "audio/ogg",
        "webmanifest" => "application/manifest+json", _ => "application/octet-stream",
    }
}
fn comprimivel(ext: &str) -> bool { matches!(ext, "html" | "js" | "css" | "svg" | "json" | "webmanifest" | "txt") }
fn duravel(ext: &str) -> bool { matches!(ext, "png" | "jpg" | "jpeg" | "gif" | "webp" | "ico" | "svg" | "mp3" | "wav" | "ogg") }

pub fn cabecalhos_seguros(m: &mut HeaderMap) {
    for (k, v) in [
        ("x-content-type-options", "nosniff"), ("referrer-policy", "no-referrer"), ("x-frame-options", "DENY"), ("content-security-policy", CSP),
        ("permissions-policy", "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=()"), ("cross-origin-opener-policy", "same-origin"),
    ] { m.entry(k).or_insert(h::HeaderValue::from_static(v)); }
}
pub fn texto_simples(s: StatusCode, t: impl Into<String>) -> Response { (s, [(h::CONTENT_TYPE, "text/plain; charset=utf-8")], t.into()).into_response() }

type Marca = (SystemTime, u64);
struct Pronto { marca: Option<Marca>, buf: Bytes, gz: Option<Bytes>, br: OnceLock<Bytes>, etag: String }
#[derive(Default)]
pub struct Site {
    cache: Mutex<HashMap<String, Arc<Pronto>>>,
    versao: Mutex<Option<(Instant, Vec<Option<Marca>>, String)>>,
    app: Mutex<Option<([Option<Marca>; 2], Option<Value>)>>,
}

fn marca(p: &Path) -> Option<Marca> { let m = std::fs::metadata(p).ok().filter(|m| m.is_file())?; Some((m.modified().ok()?, m.len())) }

impl Site {
    fn preparar(&self, chave: &str, marca: Option<Marca>, ext: &str, ler: impl FnOnce() -> Option<Bytes>) -> Option<Arc<Pronto>> {
        if let Some(c) = self.cache.lock().unwrap().get(chave).filter(|c| c.marca == marca) { return Some(c.clone()); }
        let buf = ler()?;
        let comprimir = comprimivel(ext) && buf.len() > 600;
        let gz = comprimir.then(|| {
            let mut e = flate2::write::GzEncoder::new(vec![], flate2::Compression::new(6));
            let _ = std::io::Write::write_all(&mut e, &buf);
            Bytes::from(e.finish().unwrap_or_default())
        });
        let c = Arc::new(Pronto { marca, etag: format!("\"{}\"", &b64url(&Sha256::digest(&buf))[..22]), buf, gz, br: OnceLock::new() });
        if comprimir {
            // O brotli no máximo demora: fica pronto em segundo plano; até lá vai o gzip.
            let c = c.clone();
            std::thread::spawn(move || {
                let mut out = vec![];
                let p = brotli::enc::BrotliEncoderParams { quality: 11, lgwin: 22, size_hint: c.buf.len(), ..Default::default() };
                if brotli::BrotliCompress(&mut &c.buf[..], &mut out, &p).is_ok() { let _ = c.br.set(out.into()); }
            });
        }
        let mut m = self.cache.lock().unwrap();
        if m.len() > 400 { m.clear(); }
        m.insert(chave.into(), c.clone());
        Some(c)
    }
    /// Um arquivo do site: da pasta public/ (se existir) ou de dentro do executável.
    fn ler(&self, cfg: &Config, rel: &str) -> Option<Arc<Pronto>> {
        let ext = extensao(rel);
        match &cfg.publico {
            Some(p) => { let p = p.join(rel); let m = marca(&p)?; self.preparar(rel, Some(m), &ext, || std::fs::read(&p).ok().map(Bytes::from)) }
            None => self.preparar(rel, None, &ext, || EMBUTIDO.get_file(rel).map(|f| Bytes::from_static(f.contents()))),
        }
    }
    /// Ao subir, já deixa os arquivos principais comprimidos: a primeira pessoa não espera.
    pub fn aquecer(&self, cfg: &Config) { for f in COM_VERSAO { self.ler(cfg, f); } }

    /// "Versão" do site: muda quando o conteúdo muda. Vai no hello; se mudar depois de uma reconexão,
    /// a página avisa "O MSN foi atualizado — Recarregar".
    pub fn versao(&self, cfg: &Config) -> String {
        let mut c = self.versao.lock().unwrap();
        if let Some((t, _, v)) = &*c { if t.elapsed().as_secs() < 2 { return v.clone(); } }
        let nomes = || COM_VERSAO.iter().chain(&["index.html"]);
        let marcas: Vec<_> = nomes().map(|f| cfg.publico.as_ref().and_then(|p| marca(&p.join(f)))).collect();
        let v = match &*c {
            Some((_, m, v)) if *m == marcas => v.clone(),
            _ => {
                let mut s = Sha256::new();
                for f in nomes() { if let Some(p) = self.ler(cfg, f) { s.update(f); s.update(&p.buf); } }
                hex::encode(s.finalize())[..12].to_string()
            }
        };
        *c = Some((Instant::now(), marcas, v.clone()));
        v
    }
    /// Versão do app de Windows em /baixar (o .exe guarda "MSN2026-VERSAO:aaaammddhhmm" em UTF-16).
    pub fn versao_do_app(&self, cfg: &Config) -> Option<Value> {
        let p = cfg.downloads.join("MSN2026.exe");
        let ps = cfg.downloads.join("MSN2026.exe.sig");
        let marcas = [marca(&p), marca(&ps)];
        marcas[0]?;
        let mut c = self.app.lock().unwrap();
        if let Some((m, i)) = &*c { if *m == marcas { return i.clone(); } }
        let info = std::fs::read(&p).ok().and_then(|b| {
            let agulha: Vec<u8> = "MSN2026-VERSAO:".encode_utf16().flat_map(u16::to_le_bytes).collect();
            let digitos = b.windows(agulha.len()).enumerate().filter(|(_, w)| *w == agulha).find_map(|(i, _)| {
                let d: String = b[i + agulha.len()..].chunks_exact(2).take(14).map_while(|x| (x[1] == 0 && x[0].is_ascii_digit()).then_some(x[0] as char)).collect();
                (d.len() >= 8).then_some(d)
            })?;
            let mut o = json!({ "versao": digitos, "sha256": hex::encode(Sha256::digest(&b)), "tamanho": b.len() });
            // Assinatura de quem compilou (.sig ao lado). Os apps 1.0+ só se atualizam com ela.
            let sig = std::fs::read_to_string(&ps).unwrap_or_default();
            let sig = sig.trim();
            if (200..=1400).contains(&sig.len()) && sig.bytes().all(|c| c.is_ascii_alphanumeric() || b"+/=".contains(&c)) { o["assinatura"] = sig.into(); }
            Some(o)
        });
        *c = Some((marcas, info.clone()));
        info
    }
}

fn extensao(p: &str) -> String { p.rsplit('/').next().and_then(|n| n.rsplit_once('.')).map(|(_, e)| e.to_lowercase()).unwrap_or_default() }

fn enviar(p: &Ped, c: &Pronto, tipo: &'static str, cache: &'static str) -> Response {
    let aceita = p.cab("accept-encoding");
    let aceita = |x: &str| aceita.split(',').any(|a| a.split(';').next().unwrap_or("").trim() == x);
    let mut r = Response::builder().header(h::CONTENT_TYPE, tipo).header(h::CACHE_CONTROL, cache).header(h::ETAG, &c.etag).header(h::VARY, "Accept-Encoding");
    if p.cab("if-none-match").split(',').any(|e| e.trim().trim_start_matches("W/") == c.etag) { return r.status(304).body(Body::empty()).unwrap(); }
    let corpo = match (c.br.get(), &c.gz) {
        (Some(b), _) if aceita("br") => { r = r.header(h::CONTENT_ENCODING, "br"); b }
        (_, Some(g)) if aceita("gzip") => { r = r.header(h::CONTENT_ENCODING, "gzip"); g }
        _ => &c.buf,
    };
    r.header(h::CONTENT_LENGTH, corpo.len()).body(if p.metodo == Method::HEAD { Body::empty() } else { corpo.clone().into() }).unwrap()
}

/// Páginas: recebem os dados de quem opera o servidor e a versão dos arquivos (`app.js?v=…`): enquanto a
/// versão bate, o navegador nem pergunta de novo (cada janela de conversa abre sem baixar nada).
fn pagina(app: &App, p: &Ped, html: &str) -> Response {
    static VARS: LazyLock<regex_lite::Regex> = LazyLock::new(|| regex_lite::Regex::new(r"\{\{([A-Z_]+)\}\}").unwrap());
    static ARQS: LazyLock<regex_lite::Regex> = LazyLock::new(|| regex_lite::Regex::new(r#"((?:href|src)=")(style\.css|boot\.js|senha\.js|icones\.js|app\.js)(")"#).unwrap());
    let c = &app.cfg;
    let dias = |ms: i64| (ms / crate::config::DIA).to_string();
    let html = VARS.replace_all(html, |m: &regex_lite::Captures| match &m[1] {
        "CONTROLADOR" => esc_html(&c.controlador),
        "CONTATO" => if c.contato.is_empty() { "(contato ainda não configurado)".into() } else { esc_html(&c.contato) },
        "TERMOS_VERSAO" => crate::config::TERMOS_VERSAO.into(),
        "IDADE_MINIMA" => c.idade_minima.to_string(),
        "IDADE_VINCULO" => crate::config::IDADE_VINCULO.to_string(),
        "RET_MSG" => dias(c.ret.mensagens),
        "RET_ARQ" => dias(c.ret.arquivos),
        "RET_ACESSOS" => dias(c.ret.acessos),
        "INATIVIDADE" => dias(c.ret.inatividade),
        "GIFS" => if c.giphy.is_empty() { "desativada".into() } else { "ativada".into() },
        _ => m[0].to_string(),
    });
    let v = app.site.versao(c);
    let html = ARQS.replace_all(&html, |m: &regex_lite::Captures| format!("{}{}?v={v}{}", &m[1], &m[2], &m[3])).into_owned();
    let chave = format!("html:{}", hex::encode(&Sha256::digest(&html)[..16]));
    let c = app.site.preparar(&chave, None, "html", || Some(html.into())).unwrap();
    enviar(p, &c, "text/html; charset=utf-8", "no-cache")
}

pub fn estatico(app: &App, p: &Ped) -> Response {
    let Ok(rel) = percent_encoding::percent_decode_str(&p.caminho).decode_utf8() else { return StatusCode::BAD_REQUEST.into_response() };
    let rel = rel.trim_start_matches('/');
    let rel = if rel.is_empty() { "index.html" } else { rel };
    // Nada de "..", barra invertida, unidade do Windows ou arquivo oculto: só o que está em public/.
    if rel.split('/').any(|s| s.is_empty() || s.starts_with('.')) || rel.contains(['\\', ':', '\0']) { return StatusCode::FORBIDDEN.into_response(); }
    let Some(c) = app.site.ler(&app.cfg, rel) else { return texto_simples(StatusCode::NOT_FOUND, "404") };
    let ext = extensao(rel);
    if ext == "html" { return pagina(app, p, &String::from_utf8_lossy(&c.buf)); }
    let v = p.q("v");
    let cache = if !v.is_empty() && v == app.site.versao(&app.cfg) { "public, max-age=31536000, immutable" } else if duravel(&ext) { "public, max-age=86400" } else { "no-cache" };
    enviar(p, &c, mime(&ext), cache)
}

/// Manda um arquivo do disco aos poucos (sem carregar na memória), aceitando pedidos de um trecho
/// (`Range`): o vídeo do Mac/iPhone só toca com isso, e um download interrompido pode continuar.
async fn do_disco(p: &Ped, caminho: PathBuf, tipo: &str, disposicao: String, cache: &str) -> Option<Response> {
    let mut f = tokio::fs::File::open(&caminho).await.ok()?;
    let m = f.metadata().await.ok().filter(|m| m.is_file())?;
    let tam = m.len();
    let mut r = Response::builder().header(h::CONTENT_TYPE, tipo).header(h::CONTENT_DISPOSITION, disposicao).header(h::CACHE_CONTROL, cache).header(h::ACCEPT_RANGES, "bytes");
    let (mut ini, mut n) = (0, tam);
    let faixa = p.cab("range");
    if let Some((a, b)) = faixa.strip_prefix("bytes=").filter(|f| !f.contains(',') && p.cab("if-range").is_empty()).and_then(|f| f.split_once('-')) {
        let (a, b) = (a.trim().parse::<u64>().ok(), b.trim().parse::<u64>().ok());
        let alvo = match (a, b) { (Some(a), b) => Some((a, b.unwrap_or(u64::MAX).min(tam.saturating_sub(1)))), (None, Some(u)) => Some((tam.saturating_sub(u), tam.saturating_sub(1))), _ => None };
        if let Some((a, b)) = alvo {
            if a >= tam || a > b { return Some(r.status(416).header(h::CONTENT_RANGE, format!("bytes */{tam}")).body(Body::empty()).unwrap()); }
            (ini, n) = (a, b - a + 1);
            r = r.status(206).header(h::CONTENT_RANGE, format!("bytes {a}-{b}/{tam}"));
        }
    }
    r = r.header(h::CONTENT_LENGTH, n);
    if p.metodo == Method::HEAD { return r.body(Body::empty()).ok(); }
    f.seek(std::io::SeekFrom::Start(ini)).await.ok()?;
    r.body(Body::from_stream(tokio_util::io::ReaderStream::with_capacity(f.take(n), 64 * 1024))).ok()
}

/// Os apps para os amigos baixarem: basta deixar o arquivo na pasta "downloads".
pub async fn baixar(app: &App, p: &Ped, mac: bool) -> Response {
    let (nome, so, tipo) = if mac { ("MSN2026-Mac.zip", "Mac", "application/zip") } else { ("MSN2026.exe", "Windows", "application/vnd.microsoft.portable-executable") };
    do_disco(p, app.cfg.downloads.join(nome), tipo, format!("attachment; filename=\"{nome}\""), "no-cache").await
        .unwrap_or_else(|| texto_simples(StatusCode::NOT_FOUND, format!("O app de {so} ainda não foi colocado neste servidor. Peça o {nome} para quem te convidou.")))
}

/// Winks 3D: vídeo (/winks/toc.mp4), versão leve (/winks/toc.leve.mp4) e miniatura (/winks/toc.webp).
pub async fn wink(app: &App, p: &Ped) -> Response {
    let nome = &p.caminho["/winks/".len()..];
    let tipo = match nome.split_once('.') {
        Some((n, "mp4" | "leve.mp4")) if n.bytes().all(|c| c.is_ascii_lowercase()) => "video/mp4",
        Some((n, "webp")) if n.bytes().all(|c| c.is_ascii_lowercase()) => "image/webp",
        _ => return StatusCode::NOT_FOUND.into_response(),
    };
    let cache = if p.q("v").is_empty() { "public, max-age=3600" } else { "public, max-age=31536000, immutable" };
    do_disco(p, app.cfg.winks.join(nome), tipo, "inline".into(), cache).await.unwrap_or_else(|| StatusCode::NOT_FOUND.into_response())
}

/// Imagens, figurinhas, winks e clipes de voz das conversas (/files/<id>?k=<chave de arquivos>).
pub async fn arquivo(app: &App, p: &Ped) -> Response {
    let id = p.caminho["/files/".len()..].to_string();
    let f = {
        let mut e = app.est();
        let quem = e.da_chave_arquivos(&p.q("k"));
        let (Some(f), Some(quem)) = (e.db.files.get(&id).cloned(), quem) else { return StatusCode::NOT_FOUND.into_response() };
        if matches!(f.kind.as_str(), "file" | "voz") && !e.participa(&f.conv, &quem) { return StatusCode::FORBIDDEN.into_response(); }
        f
    };
    let dentro = f.kind != "file";
    let tipo = if dentro { f.tipo.as_str() } else { "application/octet-stream" };
    let disp = format!("{}; filename*=UTF-8''{}", if dentro { "inline" } else { "attachment" }, encode_uri(&f.name));
    do_disco(p, app.cfg.arquivos().join(&id), tipo, disp, "private, max-age=31536000, immutable").await.unwrap_or_else(|| StatusCode::NOT_FOUND.into_response())
}

/// Página do convite (/c/nick-1234): mostra só o código (não diz se a conta existe nem o nome da pessoa)
/// e dá os caminhos: baixar o app ou abrir no navegador.
pub fn convite(app: &App, p: &Ped) -> Response {
    static CAMINHO: LazyLock<regex_lite::Regex> = LazyLock::new(|| regex_lite::Regex::new(r"(?i)^/c/([a-z0-9_.]{2,16})[-#~]([0-9]{4})/?$").unwrap());
    let caminho = percent_encoding::percent_decode_str(&p.caminho).decode_utf8_lossy();
    let Some(m) = CAMINHO.captures(&caminho) else { return (StatusCode::FOUND, [(h::LOCATION, "/")]).into_response() };
    let (nick, tag) = (m[1].to_lowercase(), &m[2]);
    let codigo = format!("{nick}#{tag}");
    let base = esc_html(&app.cfg.url_publica);
    let tam = |n: &str| marca(&app.cfg.downloads.join(n)).map(|m| format!("{:.1} MB", m.1 as f64 / 1_048_576.0).replace('.', ","));
    let mut baixar = String::new();
    let exe = tam("MSN2026.exe");
    if let Some(t) = &exe {
        let sha = app.site.versao_do_app(&app.cfg).map(|i| format!("<p>Código de verificação (SHA-256) desta versão: <code>{}</code></p>", i["sha256"].as_str().unwrap_or(""))).unwrap_or_default();
        baixar += &include_str!("convite-windows.html").replace("{{TAM}}", t).replace("{{SHA}}", &sha);
    }
    let p2 = if exe.is_some() { "" } else { " p" };
    if let Some(t) = tam("MSN2026-Mac.zip") { baixar += &include_str!("convite-mac.html").replace("{{TAM}}", &t).replace("{{P}}", p2); }
    let og = if base.is_empty() { String::new() } else { format!("<meta property=\"og:image\" content=\"{base}/icons/icon-512.png\"><meta property=\"og:url\" content=\"{base}/c/{nick}-{tag}\">") };
    let html = include_str!("convite.html").replace("{{BAIXAR}}", &baixar).replace("{{OG}}", &og).replace("{{P}}", p2).replace("{{CODIGO_URL}}", &encode_uri(&codigo)).replace("{{CODIGO}}", &codigo);
    let r = (StatusCode::OK, [(h::CONTENT_TYPE, "text/html; charset=utf-8"), (h::CACHE_CONTROL, "no-cache")], if p.metodo == Method::HEAD { String::new() } else { html });
    r.into_response()
}

/// Sons enviados por quem hospeda (public/assets/sounds).
pub fn sons(cfg: &Config) -> Vec<String> {
    let nomes: Vec<String> = match &cfg.publico {
        Some(p) => std::fs::read_dir(p.join("assets/sounds")).into_iter().flatten().flatten().filter_map(|e| e.file_name().into_string().ok()).collect(),
        None => EMBUTIDO.get_dir("assets/sounds").into_iter().flat_map(|d| d.files()).filter_map(|f| f.path().file_name()?.to_str().map(String::from)).collect(),
    };
    let mut v: Vec<_> = nomes.into_iter().filter(|n| matches!(extensao(n).as_str(), "mp3" | "wav" | "ogg")).collect();
    v.sort();
    v
}
