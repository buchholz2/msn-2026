//! API HTTP: contas, sessões, envio de imagens, GIFs, dados pessoais (LGPD) e versão do app.
use crate::config::*;
use crate::estado::*;
use crate::js::*;
use crate::{gov, senha, web, App, Ped};
use axum::http::{header as h, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::{json, Value};
use std::sync::LazyLock;
use subtle::ConstantTimeEq;

const MIN: i64 = 60_000;
const MAX_BYTES_DIA: u64 = 300 * 1024 * 1024;

pub struct Negado(pub u16, pub String);
impl IntoResponse for Negado {
    fn into_response(self) -> Response { com_status(self.0, &json!({ "error": self.1 })) }
}
pub fn negado<T>(s: u16, t: impl Into<String>) -> Result<T, Negado> { Err(Negado(s, t.into())) }
pub fn muitas<T>() -> Result<T, Negado> { negado(429, "Muitas tentativas. Aguarde um minuto.") }
fn com_status(s: u16, v: &Value) -> Response {
    (StatusCode::from_u16(s).unwrap(), [(h::CONTENT_TYPE, "application/json; charset=utf-8"), (h::CACHE_CONTROL, "no-store")], v.to_string()).into_response()
}
pub fn json_r(v: Value) -> Response { com_status(200, &v) }

pub fn cliente_http() -> &'static ureq::Agent {
    static A: LazyLock<ureq::Agent> = LazyLock::new(|| ureq::Agent::config_builder().timeout_global(Some(std::time::Duration::from_secs(10))).max_redirects(0).build().into());
    &A
}

/* scrypt com os mesmos parâmetros do Node (N=16384, r=8, p=1, 64 bytes): as senhas atuais continuam valendo.
   Cada conta usa 16 MB por uns 40 ms, então só alguns por vez (muitos logins juntos não enchem a memória). */
async fn scrypt64(pw: String, sal: String) -> [u8; 64] {
    static VAGAS: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(4);
    let _vaga = VAGAS.acquire().await;
    tokio::task::spawn_blocking(move || {
        let mut k = [0; 64];
        scrypt::scrypt(pw.as_bytes(), sal.as_bytes(), &scrypt::Params::new(14, 8, 1, 64).expect("parâmetros"), &mut k).expect("scrypt");
        k
    }).await.expect("scrypt")
}
/// Mesmo custo quando a conta não existe (não dá para descobrir quem tem conta pelo tempo de resposta).
/// Conta criada pelo Google não tem senha: aí a senha nunca confere.
pub async fn confere_senha(app: &App, email: &str, pw: Option<&Value>) -> bool {
    let conta = app.est().u(email).filter(|u| !u.pass.is_empty()).map(|u| (u.salt.clone(), hex::decode(&u.pass).unwrap_or_default()));
    let pw = pw.and_then(Value::as_str).map(|p| cortar(p, 1024));
    let tem = conta.is_some() && pw.is_some();
    let (sal, certa) = conta.filter(|_| tem).unwrap_or_else(|| ("sal-falso-para-tempo-igual".into(), vec![]));
    let k = scrypt64(pw.unwrap_or_default(), sal).await;
    tem && bool::from(k.ct_eq(&certa))
}

/// Idade e aceite dos termos (cadastro normal e pelo Google). Devolve a data de nascimento.
pub fn cadastro_ok(cfg: &Config, b: &Value) -> Result<String, Negado> {
    let nasc = texto(b.get("birth"));
    let Some(idade) = gov::idade(&nasc).filter(|a| (0..=120).contains(a)) else { return negado(400, "Informe sua data de nascimento.") };
    if idade < cfg.idade_minima { return negado(400, format!("O MSN 2026 é para pessoas a partir de {} anos.", cfg.idade_minima)); }
    if !verdade(b.get("terms")) { return negado(400, "Para criar a conta, aceite os Termos de Uso e confirme que leu a Política de Privacidade."); }
    Ok(nasc)
}

pub async fn rota(app: &App, p: Ped) -> Result<Response, Negado> {
    let r = p.caminho["/api/".len()..].to_string();
    if r.starts_with("google/") { return crate::google::rota(app, p).await; }
    match (p.metodo.clone(), r.as_str()) {
        (Method::POST, "register") => cadastrar(app, p).await,
        (Method::POST, "login") => entrar(app, p).await,
        (Method::POST, "senha") => criar_senha(app, p).await,
        (Method::POST, "logout") => {
            let mut e = app.est();
            e.db.tokens.shift_remove(p.cab("authorization"));
            e.salvar();
            Ok(json_r(json!({ "ok": true })))
        }
        (Method::POST, "upload") => receber(app, p).await,
        (Method::GET, "sounds") => Ok(json_r(json!({ "files": web::sons(&app.cfg) }))),
        (Method::GET, "gifs") => gifs(app, p).await,
        // LGPD: informações públicas, portabilidade e exclusão
        (Method::GET, "info") => {
            let c = &app.cfg;
            Ok(json_r(json!({
                "controlador": c.controlador, "contato": c.contato, "termos": TERMOS_VERSAO, "idadeMinima": c.idade_minima, "idadeVinculo": IDADE_VINCULO,
                "retencaoDias": { "mensagens": c.ret.mensagens / DIA, "arquivos": c.ret.arquivos / DIA, "acessos": c.ret.acessos / DIA, "inatividade": c.ret.inatividade / DIA },
                "gifs": !c.giphy.is_empty(), "categorias": gov::categorias(), "google": c.google_ativo(),
            })))
        }
        (Method::GET, "me/dados") => {
            let eu = app.logado(&p)?;
            let mut e = app.est();
            let k = e.chave_arquivos(p.cab("authorization"));
            let d = e.ocultar(&eu, e.exportar(&eu, &p.origem(&app.cfg), &k), None);
            let corpo = serde_json::to_string_pretty(&d).unwrap_or_default();
            Ok(([(h::CONTENT_TYPE, "application/json; charset=utf-8"), (h::CONTENT_DISPOSITION, "attachment; filename=\"meus-dados-msn2026.json\""), (h::CACHE_CONTROL, "no-store")], corpo).into_response())
        }
        (Method::POST, "me/excluir") => {
            let eu = app.logado(&p)?;
            if app.est().lim.tentativas.insistiu(&format!("x:{}", p.ip), 10, MIN) { return muitas(); }
            let b = p.json().await;
            let tem = app.est().u(&eu).is_some_and(|u| !u.pass.is_empty());
            if tem && !confere_senha(app, &eu, b.get("password")).await { return negado(403, "Senha incorreta."); }
            if !tem && aparar(&texto(b.get("confirmar"))).to_uppercase() != "EXCLUIR" { return negado(403, "Digite EXCLUIR para confirmar."); }
            app.est().excluir_conta(&eu, "pedido do titular");
            Ok(json_r(json!({ "ok": true })))
        }
        // Quantas pessoas estão no MSN agora (aparece na tela de entrar)
        (Method::GET, "estatisticas") => Ok(json_r(app.est().estatisticas())),
        // Atualização do app de Windows
        (Method::GET, "app/versao") => app.site.versao_do_app(&app.cfg).map(json_r).ok_or_else(|| Negado(404, "Sem app de Windows neste servidor.".into())),
        // ECA Digital, Arts. 28-29: canal público de denúncia (não anônimo)
        (Method::POST, "denuncia") => {
            {
                let l = &mut app.est().lim;
                if l.tentativas.insistiu(&p.ip, app.cfg.tentativas_min, MIN) { return muitas(); }
                if l.denuncias.atingido(&p.ip, 10, DIA) || l.denuncias.atingido("*", 500, DIA) { return negado(429, "Recebemos denúncias demais agora. Tente de novo amanhã ou escreva para o contato da Política de Privacidade."); }
            }
            let b = p.json().await;
            app.est().denuncia_publica(&b).map(json_r).map_err(|e| Negado(400, e.into()))
        }
        _ => negado(404, "Não encontrado"),
    }
}

async fn cadastrar(app: &App, p: Ped) -> Result<Response, Negado> {
    let ip = p.ip.clone();
    {
        let l = &mut app.est().lim;
        if l.tentativas.insistiu(&ip, app.cfg.tentativas_min, MIN) { return muitas(); }
        // Contas em massa: poucas por IP por hora (CADASTROS_POR_IP_HORA) e 300 no servidor todo por hora.
        if l.cadastros.atingido(&ip, app.cfg.cadastros_ip, HORA) || l.cadastros.atingido("*", 300, HORA) { return negado(429, "Muitas contas novas criadas agora. Tente de novo mais tarde."); }
    }
    let b = p.json().await;
    let email = norm_email(&texto(b.get("email")));
    let nome = aparar(&clip(b.get("name"), 80)).to_string();
    let pw = texto(b.get("password"));
    if !email_valido(&email) { return negado(400, "Digite um e-mail válido."); }
    if nome.is_empty() { return negado(400, "Escolha um nome de exibição."); }
    if let Some(m) = senha::checar(&pw, &email, &nome) { return negado(400, m); }
    let nasc = cadastro_ok(&app.cfg, &b)?;
    const JA: &str = "Este e-mail já está cadastrado.";
    if app.est().u(&email).is_some() { return negado(409, JA); }
    let sal = uid::<16>();
    let k = scrypt64(pw, sal.clone()).await;
    let mut e = app.est();
    if e.u(&email).is_some() { return negado(409, JA); }
    let nick = Estado::nick_padrao(&nome, &email);
    e.nova_conta(&email, nome, Some((sal, hex::encode(k))), nasc);
    e.dar_codigo(&email, nick);
    e.aceitar_termos(&email);
    e.registrar_acesso(&email, &ip, "cadastro");
    Ok(json_r(json!({ "token": e.nova_sessao(&email), "email": email })))
}

/// Confere e-mail e senha, com os limites de tentativas e a suspensão. Devolve a conta.
async fn autenticar(app: &App, b: &Value) -> Result<String, Negado> {
    let email = norm_email(&texto(b.get("email")));
    // Por conta: 10 senhas erradas em 15 min travam a conta por um tempo (mesmo trocando de IP).
    if app.est().lim.login.recentes(&email, 15 * MIN) >= 10 { return negado(429, "Muitas tentativas erradas nesta conta. Espere 15 minutos."); }
    let certa = confere_senha(app, &email, b.get("password")).await;
    let mut e = app.est();
    if !certa {
        if e.u(&email).is_some() { e.lim.login.anotar(&email); }
        return negado(401, "O endereço de e-mail ou a senha não estão corretos.");
    }
    e.lim.login.esquecer(&email);
    let Some(u) = e.u(&email) else { return negado(401, "O endereço de e-mail ou a senha não estão corretos.") };
    if let Some(s) = &u.suspended {
        let como = if app.cfg.contato.is_empty() { String::new() } else { format!(" Para contestar, escreva para {} informando o protocolo {}.", app.cfg.contato, s.report.as_deref().unwrap_or("")) };
        return negado(403, format!("Esta conta está suspensa. Motivo: {}.{como}", s.reason));
    }
    if u.provisoria != 0 && agora() > u.provisoria { return negado(403, "Sua senha provisória venceu. Peça outra para quem cuida do servidor."); }
    Ok(email)
}

async fn entrar(app: &App, p: Ped) -> Result<Response, Negado> {
    let ip = p.ip.clone();
    if app.est().lim.tentativas.insistiu(&ip, app.cfg.tentativas_min, MIN) { return muitas(); }
    let b = p.json().await;
    let email = autenticar(app, &b).await?;
    let mut e = app.est();
    // Senha provisória não abre sessão: só serve para criar a senha nova (POST /api/senha).
    if e.u(&email).is_some_and(|u| u.provisoria != 0) {
        // O texto só aparece em página aberta desde antes desta versão, que não tem a tela de criar a senha.
        return Ok(com_status(403, &json!({ "error": "Sua senha foi redefinida. Para criar a nova, atualize a página (F5) ou feche o MSN por completo e abra de novo.", "trocarSenha": true })));
    }
    e.registrar_acesso(&email, &ip, "login");
    Ok(json_r(json!({ "token": e.nova_sessao(&email), "email": email })))
}

/// Troca a senha provisória por uma escolhida pela pessoa e já entra.
async fn criar_senha(app: &App, p: Ped) -> Result<Response, Negado> {
    let ip = p.ip.clone();
    if app.est().lim.tentativas.insistiu(&ip, app.cfg.tentativas_min, MIN) { return muitas(); }
    let b = p.json().await;
    let email = autenticar(app, &b).await?;
    let nova = texto(b.get("nova"));
    const USADA: &str = "Esta conta não está com senha provisória.";
    let antes = {
        let e = app.est();
        let Some(u) = e.u(&email).filter(|u| u.provisoria != 0) else { return negado(400, USADA) };
        if nova == texto(b.get("password")) { return negado(400, "Escolha uma senha diferente da provisória."); }
        if let Some(m) = senha::checar(&nova, &email, &u.name) { return negado(400, m); }
        u.pass.clone()
    };
    let sal = uid::<16>();
    let k = scrypt64(nova, sal.clone()).await;
    let mut e = app.est();
    // Dois pedidos ao mesmo tempo: só o primeiro troca.
    let Some(u) = e.um(&email).filter(|u| u.provisoria != 0 && u.pass == antes) else { return negado(400, USADA) };
    (u.salt, u.pass, u.provisoria) = (sal, hex::encode(k), 0);
    e.encerrar_sessoes(&email);
    e.registrar_acesso(&email, &ip, "senha nova");
    Ok(json_r(json!({ "token": e.nova_sessao(&email), "email": email })))
}

/// `--redefinir=<e-mail ou código>`: põe uma senha provisória na conta e encerra as sessões dela.
pub async fn redefinir(app: &App, quem: &str, provisoria: String) -> Result<String, &'static str> {
    if provisoria.is_empty() { return Err("a senha provisória está vazia"); }
    let email = app.est().db.users.values().find(|u| u.email == quem || u.codigo() == quem).map(|u| u.email.clone()).ok_or("não achei essa conta")?;
    let sal = uid::<16>();
    let k = scrypt64(provisoria, sal.clone()).await;
    let mut e = app.est();
    let u = e.um(&email).ok_or("não achei essa conta")?;
    (u.salt, u.pass, u.provisoria) = (sal, hex::encode(k), agora() + 7 * DIA);
    let codigo = u.codigo();
    e.encerrar_sessoes(&email);
    Ok(codigo)
}

/// Imagem, figurinha, wink ou clipe de voz. Os outros arquivos vão direto entre as pessoas (P2P).
async fn receber(app: &App, p: Ped) -> Result<Response, Negado> {
    let eu = app.logado(&p)?;
    let kind = p.q("kind");
    let max = match kind.as_str() { "voz" => 1, "wink" => 6, "image" | "sticker" => 8, _ => return negado(400, "Arquivos vão direto entre as pessoas (P2P), sem passar pelo servidor.") } * 1024 * 1024;
    let conv = p.q("conv");
    let tipo = cortar(p.cab("content-type"), 100).split(';').next().unwrap_or("").trim().to_lowercase();
    let img = matches!(tipo.as_str(), "image/png" | "image/jpeg" | "image/gif" | "image/webp");
    {
        let mut e = app.est();
        if e.pendente(&e.db.users[&eu]) { return negado(403, "Sua conta precisa ser vinculada a um responsável primeiro."); }
        if kind == "voz" && !e.participa(&conv, &eu) { return negado(403, "Conversa inválida."); }
        match kind.as_str() {
            "voz" if !matches!(tipo.as_str(), "audio/webm" | "audio/ogg" | "audio/mp4" | "audio/mpeg") => return negado(400, "Formato de áudio não suportado."),
            "wink" if !img && !matches!(tipo.as_str(), "video/mp4" | "video/webm") => return negado(400, "O wink pode ser um GIF, WEBP, PNG, JPG, MP4 ou WEBM."),
            "image" | "sticker" if !img => return negado(400, "Envie uma imagem PNG, JPG, GIF ou WEBP."),
            _ => {}
        }
        // Cotas: ninguém enche o disco do servidor sozinho.
        if e.lim.envios_conta.atingido(&eu, 60, HORA) || e.lim.envios_ip.atingido(&p.ip, 120, HORA) { return negado(429, "Muitos envios em pouco tempo. Espere um pouco."); }
        let desde = agora() - DIA;
        if e.db.files.values().filter(|f| f.owner == eu && f.ts > desde).map(|f| f.size).sum::<u64>() > MAX_BYTES_DIA { return negado(429, "Você já enviou muita coisa hoje. Tente amanhã."); }
    }
    if fs4::available_space(app.cfg.arquivos()).is_ok_and(|n| n < 1 << 30) { return negado(507, "O servidor está sem espaço agora. Tente mais tarde."); }
    let nome = Some(p.q("name")).filter(|n| !n.is_empty()).unwrap_or_else(|| "arquivo".into());
    let nome = crate::comandos::nome_arquivo(&cortar(&nome, 200));
    let Some(corpo) = p.corpo(max).await else { return negado(413, "O arquivo é grande demais.") };
    let id = uid::<16>();
    if let Err(e) = tokio::fs::write(app.cfg.arquivos().join(&id), &corpo).await { eprintln!("upload: {e}"); return negado(500, "Não consegui guardar o arquivo. Tente de novo."); }
    let mut e = app.est();
    e.db.files.insert(id.clone(), crate::banco::Arquivo { name: nome, size: corpo.len() as u64, owner: eu, conv, kind, tipo, ts: agora(), preserve: false });
    e.salvar();
    Ok(json_r(json!({ "id": id })))
}

async fn gifs(app: &App, p: Ped) -> Result<Response, Negado> {
    let eu = app.logado(&p)?;
    if app.cfg.giphy.is_empty() { return Ok(json_r(json!({ "disabled": true, "results": [] }))); }
    let menor = app.est().u(&eu).is_none_or(Estado::menor); // ECA Digital: conteúdo adequado à idade
    let q = cortar(&p.q("q"), 80);
    let tipo = if p.q("type") == "stickers" { "stickers" } else { "gifs" };
    let mut u = format!("https://api.giphy.com/v1/{tipo}/{}?api_key={}&limit=24&rating={}", if q.is_empty() { "trending" } else { "search" }, app.cfg.giphy, if menor { "g" } else { "pg-13" });
    if !q.is_empty() { u += &format!("&lang=pt&q={}", encode_uri(&q)); }
    let d: Option<Value> = tokio::task::spawn_blocking(move || cliente_http().get(&u).call().ok()?.body_mut().read_json().ok()).await.ok().flatten();
    let Some(d) = d else { return negado(502, "Não foi possível buscar GIFs agora.") };
    let l: Vec<_> = d["data"].as_array().into_iter().flatten().filter_map(|g| {
        let f = &g["images"]["fixed_height"];
        let url = f["url"].as_str()?;
        Some(json!({ "title": g["title"], "url": url, "preview": g["images"]["fixed_height_small"]["url"].as_str().unwrap_or(url), "w": num_json(numero0(f.get("width"))), "h": num_json(numero0(f.get("height"))) }))
    }).collect();
    Ok(json_r(json!({ "results": l })))
}
