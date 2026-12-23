//! Entrar com o Google (OAuth 2.0 + PKCE + state em cookie). O Google não deixa fazer login dentro de
//! WebView, então o app abre o navegador do sistema e recebe a resposta num endereço local (127.0.0.1),
//! como manda a RFC 8252.
use crate::api::{cadastro_ok, confere_senha, json_r, muitas, negado, Negado};
use crate::banco::Google as Ligado;
use crate::estado::{email_valido, slug_nick, Estado};
use crate::js::*;
use crate::{App, Ped};
use axum::http::{header as h, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use subtle::ConstantTimeEq;

const MIN: i64 = 60_000;
struct Ida { verifier: String, ts: i64, porta: u16, n: String, vincular: Option<String>, ip: String }
#[derive(Clone)]
pub struct Pessoa { sub: String, email: String, nome: String }
#[derive(Clone)]
enum Resultado { Erro(&'static str), Vincular { email: String, sub: String, g_email: String }, Entrar(String), Pendente { id: String, email: String, nome: String } }
struct Ticket { r: Resultado, amarra: String, ts: i64 }
#[derive(Default)]
pub struct Google { idas: HashMap<String, Ida>, tickets: HashMap<String, Ticket>, pendentes: HashMap<String, (Pessoa, i64)>, vinculos: HashMap<String, (String, i64)> }

impl Estado {
    fn por_google(&self, sub: &str) -> Option<String> { self.db.users.values().find(|u| u.google.as_ref().is_some_and(|g| g.sub == sub)).map(|u| u.email.clone()) }
}

fn aviso(titulo: &str, texto: &str) -> Response {
    let html = format!("<!doctype html><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>MSN 2026</title>\n<body style=\"margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e7eef8;font:16px 'Segoe UI',system-ui,sans-serif;text-align:center\">\n<div style=\"max-width:420px;padding:24px\"><h1 style=\"font-size:22px\">{}</h1><p style=\"color:#9fb0c6\">{}</p></div>", esc_html(titulo), esc_html(texto));
    ([(h::CONTENT_TYPE, "text/html; charset=utf-8"), (h::CACHE_CONTROL, "no-store"), (h::CONTENT_SECURITY_POLICY, "default-src 'none'; style-src 'unsafe-inline'")], html).into_response()
}
fn redirecionar(para: String, cookies: &[String]) -> Response {
    let mut r = (StatusCode::FOUND, [(h::LOCATION, para), (h::CACHE_CONTROL, "no-store".into())]).into_response();
    for c in cookies { if let Ok(v) = c.parse() { r.headers_mut().append(h::SET_COOKIE, v); } }
    r
}

/// Troca o "code" pelos dados da pessoa. O id_token vem direto do Google por HTTPS (sem passar pelo
/// navegador), então basta conferir os campos (OIDC Core 3.1.3.7).
async fn trocar_codigo(app: &App, code: String, verifier: String) -> Option<Pessoa> {
    let cfg = app.cfg.clone();
    let volta = format!("{}/api/google/volta", cfg.url_publica);
    let d: Value = tokio::task::spawn_blocking(move || {
        crate::api::cliente_http().post(&cfg.google_token_url).send_form([
            ("code", code.as_str()), ("client_id", &cfg.google_id), ("client_secret", &cfg.google_secret), ("redirect_uri", &volta), ("grant_type", "authorization_code"), ("code_verifier", &verifier),
        ]).ok()?.body_mut().read_json().ok()
    }).await.ok()??;
    let partes: Vec<_> = d["id_token"].as_str()?.split('.').collect();
    if partes.len() != 3 { return None; }
    use base64::Engine;
    let p: Value = serde_json::from_slice(&base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(partes[1].trim_end_matches('=')).ok()?).ok()?;
    let email = norm_email(p["email"].as_str()?);
    let bom = p["aud"] == *app.cfg.google_id && matches!(p["iss"].as_str(), Some("https://accounts.google.com" | "accounts.google.com"))
        && p["exp"].as_f64()? * 1000.0 > agora() as f64 && p["email_verified"] == true && email_valido(&email);
    let sub = texto(p.get("sub"));
    (bom && !sub.is_empty()).then(|| Pessoa { sub, email, nome: clip(p.get("name").filter(|n| verdade(Some(n))).or(p.get("given_name")), 80) })
}

pub async fn rota(app: &App, p: Ped) -> Result<Response, Negado> {
    if !app.cfg.google_ativo() { return negado(404, "O login com Google não está ligado neste servidor."); }
    let ip = p.ip.clone();
    let post = p.metodo == Method::POST;
    let get = p.metodo == Method::GET;
    match &p.caminho["/api/google/".len()..] {
        "inicio" if get => Ok(inicio(app, &p)),
        "volta" if get => Ok(volta(app, &p).await),
        "trocar" if post => trocar(app, p).await,
        // Primeiro login com o Google: só falta escolher o nick, a data de nascimento e aceitar os termos.
        "concluir" if post => {
            if app.est().lim.tentativas.insistiu(&format!("g:{ip}"), 40, MIN) { return muitas(); }
            let b = p.json().await;
            let id = texto(b.get("pendente"));
            let mut e = app.est();
            let Some((g, _)) = e.google.pendentes.get(&id).filter(|(_, ts)| agora() - ts <= 30 * MIN).cloned() else { return negado(400, "O cadastro venceu. Entre com o Google de novo.") };
            let nome = aparar(&clip(b.get("name"), 80)).to_string();
            let nick = slug_nick(&if verdade(b.get("nick")) { texto(b.get("nick")) } else { nome.clone() });
            if nome.is_empty() { return negado(400, "Escolha um nome de exibição."); }
            if nick.is_empty() { return negado(400, "O nick precisa de pelo menos 2 letras ou números."); }
            let nasc = cadastro_ok(&app.cfg, &b)?;
            e.google.pendentes.remove(&id);
            if e.u(&g.email).is_some() || e.por_google(&g.sub).is_some() { return negado(409, "Esta conta já existe. Entre com o Google de novo."); }
            e.nova_conta(&g.email, nome, None, nasc);
            e.um(&g.email).unwrap().google = Some(Ligado { sub: g.sub, email: g.email.clone() });
            e.dar_codigo(&g.email, nick);
            e.aceitar_termos(&g.email);
            e.registrar_acesso(&g.email, &ip, "cadastro google");
            Ok(json_r(json!({ "token": e.nova_sessao(&g.email), "email": g.email })))
        }
        // Ligar o Google a uma conta que já existe (precisa estar logado).
        "vincular" if post => {
            let eu = app.logado(&p)?;
            if app.est().lim.tentativas.insistiu(&format!("x:{ip}"), 10, MIN) { return muitas(); }
            let b = p.json().await;
            // Pede a senha de novo: quem roubou só a sessão não consegue pendurar o próprio Google na conta.
            let tem = app.est().u(&eu).is_some_and(|u| !u.pass.is_empty());
            if tem && !confere_senha(app, &eu, b.get("password")).await { return negado(403, "Senha incorreta."); }
            let v = uid::<24>();
            let t = agora();
            let mut e = app.est();
            e.google.vinculos.retain(|_, (x, ts)| *x != eu && t - *ts <= 5 * MIN); // um pedido por conta
            e.google.vinculos.insert(v.clone(), (eu, t));
            Ok(json_r(json!({ "vincular": v })))
        }
        "desvincular" if post => {
            let eu = app.logado(&p)?;
            let mut e = app.est();
            let u = e.um(&eu).unwrap();
            if u.pass.is_empty() { return negado(400, "Crie uma senha antes: sem o Google você não teria como entrar."); }
            u.google = None;
            e.salvar();
            Ok(json_r(json!({ "ok": true })))
        }
        _ => negado(404, "Não encontrado."),
    }
}

fn seguro(app: &App) -> &'static str { if app.cfg.url_publica.starts_with("https:") { "; Secure" } else { "" } }

fn inicio(app: &App, p: &Ped) -> Response {
    let mut e = app.est();
    if e.lim.tentativas.insistiu(&format!("g:{}", p.ip), 40, MIN) { return aviso("Calma aí", "Muitas tentativas. Espere um minuto e tente de novo."); }
    let t = agora();
    e.google.idas.retain(|_, x| t - x.ts <= 10 * MIN);
    if e.google.idas.len() > 20_000 || e.google.idas.values().filter(|x| x.ip == p.ip).count() >= 15 { return aviso("Calma aí", "Muitos logins abertos ao mesmo tempo. Espere uns minutos e tente de novo."); }
    let (porta, n) = (p.q("porta"), p.q("n"));
    let porta = if porta.is_empty() || porta == "0" { 0 } else {
        let n_ok = (16..=64).contains(&n.len()) && n.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-');
        match porta.parse::<u16>() { Ok(x) if x >= 1024 && n_ok => x, _ => return aviso("Link inválido", "Abra o login pelo MSN 2026 de novo.") }
    };
    let mut vincular = None;
    let v = p.q("vincular");
    if !v.is_empty() {
        match e.google.vinculos.remove(&v).filter(|(_, ts)| t - ts <= 5 * MIN) { Some((x, _)) => vincular = Some(x), None => return aviso("Link vencido", "Volte ao MSN 2026 e tente ligar o Google de novo.") }
    }
    let (state, verifier) = (uid::<24>(), uid::<32>());
    let desafio = b64url(&Sha256::digest(&verifier));
    e.google.idas.insert(state.clone(), Ida { verifier, ts: t, porta, n, vincular, ip: p.ip.clone() });
    let q = url::form_urlencoded::Serializer::new(String::new()).extend_pairs([
        ("client_id", app.cfg.google_id.as_str()), ("redirect_uri", &format!("{}/api/google/volta", app.cfg.url_publica)), ("response_type", "code"), ("scope", "openid email profile"),
        ("state", &state), ("code_challenge", &desafio), ("code_challenge_method", "S256"), ("prompt", "select_account"),
    ]).finish();
    // O cookie prende o login a ESTE navegador: um link /volta de outra pessoa não funciona aqui (login CSRF).
    redirecionar(format!("https://accounts.google.com/o/oauth2/v2/auth?{q}"), &[format!("msn_g={state}; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=600{}", seguro(app))])
}

async fn volta(app: &App, p: &Ped) -> Response {
    let state = p.q("state");
    let ida = app.est().google.idas.remove(&state);
    let limpa = format!("msn_g=; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=0{}", seguro(app));
    let Some(ida) = ida.filter(|i| agora() - i.ts <= 10 * MIN && p.cookie("msn_g") == state) else {
        let mut r = aviso("Não deu certo", "O login demorou demais ou foi aberto em outro navegador. Volte ao MSN 2026 e tente de novo.");
        r.headers_mut().append(h::SET_COOKIE, limpa.parse().unwrap());
        return r;
    };
    let erro = p.q("error");
    let g = if erro.is_empty() { trocar_codigo(app, p.q("code"), ida.verifier).await } else { None };
    let mut e = app.est();
    let t = agora();
    let r = match (g, ida.vincular) {
        (None, _) => Resultado::Erro(if erro == "access_denied" { "Login com o Google cancelado." } else { "Não consegui confirmar sua conta Google. Tente de novo." }),
        (Some(g), Some(email)) => {
            if e.u(&email).is_none() { Resultado::Erro("Conta não encontrada.") }
            else if e.por_google(&g.sub).is_some_and(|o| o != email) { Resultado::Erro("Essa conta Google já está ligada a outro MSN.") }
            else { Resultado::Vincular { email, sub: g.sub, g_email: g.email } }
        }
        (Some(g), None) => match e.por_google(&g.sub) {
            Some(email) => Resultado::Entrar(email),
            // Já existe conta com senha nesse e-mail: não liga sozinho (quem criou a conta pode não ser o dono do e-mail).
            None if e.u(&g.email).is_some() => Resultado::Erro("Já existe uma conta com este e-mail. Entre com sua senha e depois ligue o Google em Menu › Privacidade e meus dados."),
            None => {
                e.google.pendentes.retain(|_, (_, ts)| t - *ts <= 30 * MIN);
                let id = uid::<24>();
                e.google.pendentes.insert(id.clone(), (g.clone(), t));
                Resultado::Pendente { id, email: g.email, nome: g.nome }
            }
        },
    };
    e.google.tickets.retain(|_, x| t - x.ts <= 2 * MIN);
    // O ticket só vale para quem abriu o login: no navegador, junto com um cookie deste navegador; no app,
    // junto com o "n" secreto que só o app conhece. Um link #google= de outra pessoa não serve (login CSRF).
    let ticket = uid::<24>();
    let no_app = ida.porta != 0;
    let amarra = if no_app { ida.n.clone() } else { uid::<24>() };
    e.google.tickets.insert(ticket.clone(), Ticket { r, amarra: amarra.clone(), ts: t });
    if no_app { return redirecionar(format!("http://127.0.0.1:{}/msn-google?t={ticket}&n={}", ida.porta, ida.n), &[limpa]); }
    redirecionar(format!("/#google={ticket}"), &[limpa, format!("msn_gt={amarra}; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=180{}", seguro(app))])
}

/// O app troca o ticket (uso único) pela sessão. O token nunca aparece em URL.
async fn trocar(app: &App, p: Ped) -> Result<Response, Negado> {
    let (ip, do_cookie, sessao) = (p.ip.clone(), p.cookie("msn_gt"), p.cab("authorization").to_string());
    if app.est().lim.tentativas.insistiu(&format!("g:{ip}"), 40, MIN) { return muitas(); }
    let b = p.json().await;
    let mut e = app.est();
    let Some(t) = e.google.tickets.remove(&texto(b.get("ticket"))).filter(|t| agora() - t.ts <= 2 * MIN) else { return negado(400, "O login venceu. Tente de novo.") };
    let prova = if verdade(b.get("n")) { texto(b.get("n")) } else { do_cookie };
    if !bool::from(prova.as_bytes().ct_eq(t.amarra.as_bytes())) { return negado(400, "Este login não foi aberto aqui. Clique em “Entrar com o Google” de novo."); }
    match t.r {
        Resultado::Erro(x) => negado(400, x),
        Resultado::Vincular { email, sub, g_email } => {
            // Ligar o Google exige a sessão da própria conta que pediu.
            if e.da_sessao(&sessao).as_ref() != Some(&email) { return negado(403, "Entre na sua conta antes de ligar o Google."); }
            if e.por_google(&sub).is_some_and(|o| o != email) { return negado(409, "Essa conta Google já está ligada a outro MSN."); }
            e.um(&email).unwrap().google = Some(Ligado { sub, email: g_email });
            e.registrar_acesso(&email, &ip, "google ligado");
            e.salvar();
            Ok(json_r(json!({ "vinculado": true })))
        }
        Resultado::Pendente { id, email, nome } => Ok(json_r(json!({ "pendente": id, "email": email, "nome": nome }))),
        Resultado::Entrar(email) => {
            let Some(u) = e.u(&email) else { return negado(400, "Conta não encontrada.") };
            if let Some(s) = &u.suspended { return negado(403, format!("Esta conta está suspensa. Motivo: {}.", s.reason)); }
            e.registrar_acesso(&email, &ip, "login google");
            Ok(json_r(json!({ "token": e.nova_sessao(&email), "email": email })))
        }
    }
}
