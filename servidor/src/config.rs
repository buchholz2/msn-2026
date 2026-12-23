//! Configuração: variáveis de ambiente + arquivo .env (as mesmas chaves da versão em Node).
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;

pub const DIA: i64 = 86_400_000;
pub const HORA: i64 = 3_600_000;
pub const TERMOS_VERSAO: &str = "1.1 (dez/2026)";
/// ECA Digital, Art. 24: contas de até 16 anos vinculadas a um responsável.
pub const IDADE_VINCULO: i64 = 16;

pub struct Retencao { pub mensagens: i64, pub arquivos: i64, pub acessos: i64, pub sessao: i64, pub inatividade: i64, pub denuncias: i64 }

pub struct Config {
    pub porta: u16,
    pub porta_https: u16,
    pub giphy: String,
    pub stun_porta: u16,
    pub public_host: String,
    pub trust_proxy: bool,
    pub confiar_cf: bool,
    pub proxies: HashSet<String>,
    pub stun_dominio: String,
    pub stun_publico: bool,
    pub url_publica: String,
    pub turn_urls: Vec<String>,
    pub turn_secret: String,
    pub turn_user: String,
    pub turn_pass: String,
    pub google_id: String,
    pub google_secret: String,
    pub google_token_url: String,
    pub origens: HashSet<String>,
    pub cert_extra: Vec<String>,
    pub cadastros_ip: usize,
    pub tentativas_min: usize,
    pub controlador: String,
    pub contato: String,
    pub admins: HashSet<String>,
    pub idade_minima: i64,
    pub ret: Retencao,
    /// Pasta do site; `None` = usa os arquivos embutidos no executável.
    pub publico: Option<PathBuf>,
    pub dados: PathBuf,
    pub downloads: PathBuf,
    /// Vídeos e miniaturas dos winks 3D (fora do executável, que ficaria enorme).
    pub winks: PathBuf,
}

pub fn sem_v6(a: &str) -> String { let a = a.trim(); a.strip_prefix("::ffff:").unwrap_or(a).to_string() }

impl Config {
    pub fn ler() -> Self {
        // Raiz: a pasta atual (ou MSN_RAIZ) se tiver o site; senão, a pasta do executável com os arquivos embutidos.
        let atual = std::env::var_os("MSN_RAIZ").map(PathBuf::from).or_else(|| std::env::current_dir().ok()).unwrap_or_default();
        let (raiz, publico) = if atual.join("public/index.html").is_file() {
            (atual.clone(), Some(atual.join("public")))
        } else {
            (std::env::current_exe().ok().and_then(|p| p.parent().map(Into::into)).unwrap_or(atual), None)
        };
        let mut env: HashMap<String, String> = std::env::vars().filter(|(_, v)| !v.is_empty()).collect();
        // Variáveis postas de propósito como vazias valem para as que diferenciam "vazio" de "não definido".
        let arq = env.get("MSN_ENV_FILE").map(PathBuf::from).unwrap_or_else(|| raiz.join(".env"));
        for linha in std::fs::read_to_string(arq).unwrap_or_default().lines() {
            let l = linha.trim();
            if l.starts_with('#') { continue; }
            let Some((k, v)) = l.split_once('=') else { continue };
            let k = k.trim();
            if k.is_empty() || !k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') { continue; }
            let v = v.trim();
            let v = v.strip_prefix(['"', '\'']).unwrap_or(v);
            let v = v.strip_suffix(['"', '\'']).unwrap_or(v);
            env.entry(k.to_string()).or_insert_with(|| v.to_string());
        }
        let t = |k: &str| env.get(k).map(|v| v.trim().to_string()).unwrap_or_default();
        let n = |k: &str, d: i64| t(k).parse::<f64>().map(|x| x as i64).unwrap_or(d);
        let lista = |k: &str, sep: &[char]| t(k).split(sep).map(|x| x.trim().to_string()).filter(|x| !x.is_empty()).collect::<Vec<_>>();
        let sim = |k: &str| t(k) == "1";
        let sem_ruim = |s: &str| !s.chars().any(|c| c.is_whitespace() || "\"'<>".contains(c));
        let esquema = |s: &str, es: &[&str]| { let b = s.to_lowercase(); es.iter().any(|e| b.starts_with(e) && b.len() > e.len()) && sem_ruim(s) };
        let stun_dominio = Some(t("STUN_DOMINIO")).filter(|s| esquema(s, &["stun:", "stuns:"])).unwrap_or_else(|| "stun:stun.cloudflare.com:3478".into());
        Config {
            porta: n("PORT", 3000) as u16,
            porta_https: n("HTTPS_PORT", 3443) as u16,
            giphy: t("GIPHY_API_KEY"),
            stun_porta: n("STUN_PORT", 3478) as u16,
            public_host: t("PUBLIC_HOST"),
            trust_proxy: sim("TRUST_PROXY"),
            confiar_cf: sim("CONFIAR_CLOUDFLARE"),
            proxies: lista("PROXIES_CONFIAVEIS", &[' ', ',', ';', '\t']).iter().map(|x| sem_v6(x)).collect(),
            stun_dominio,
            stun_publico: sim("STUN_PUBLICO"),
            url_publica: Some(t("URL_PUBLICA")).filter(|s| esquema(s, &["http://", "https://"])).map(|s| s.trim_end_matches('/').to_string()).unwrap_or_default(),
            turn_urls: lista("TURN_URL", &[',']).into_iter().filter(|s| esquema(s, &["turn:", "turns:"])).collect(),
            turn_secret: t("TURN_SECRET"),
            turn_user: t("TURN_USER"),
            turn_pass: t("TURN_PASS"),
            google_id: t("GOOGLE_CLIENT_ID"),
            google_secret: t("GOOGLE_CLIENT_SECRET"),
            google_token_url: Some(t("GOOGLE_TOKEN_URL")).filter(|s| !s.is_empty()).unwrap_or_else(|| "https://oauth2.googleapis.com/token".into()),
            origens: lista("ALLOWED_ORIGINS", &[',']).into_iter().collect(),
            cert_extra: lista("CERT_EXTRA", &[',']),
            cadastros_ip: n("CADASTROS_POR_IP_HORA", 5).max(1) as usize,
            tentativas_min: n("TENTATIVAS_POR_MINUTO", 20).max(1) as usize,
            controlador: Some(t("CONTROLADOR_NOME")).filter(|s| !s.is_empty()).unwrap_or_else(|| "Administrador do MSN 2026".into()),
            contato: t("CONTATO_PRIVACIDADE"),
            admins: lista("ADMIN_EMAILS", &[',']).iter().map(|x| x.to_lowercase()).collect(),
            idade_minima: n("IDADE_MINIMA", 12),
            ret: Retencao {
                mensagens: n("RETENCAO_MENSAGENS_DIAS", 180) * DIA,
                arquivos: n("RETENCAO_ARQUIVOS_DIAS", 180) * DIA,
                acessos: n("RETENCAO_ACESSOS_DIAS", 183) * DIA, // ~6 meses (Marco Civil, Art. 15)
                sessao: n("SESSAO_DIAS", 30) * DIA,
                inatividade: n("INATIVIDADE_DIAS", 730) * DIA,
                denuncias: 183 * DIA,
            },
            dados: env.get("MSN_DATA").map(PathBuf::from).unwrap_or_else(|| raiz.join("data")),
            winks: env.get("MSN_WINKS").map(PathBuf::from).unwrap_or_else(|| raiz.join("winks")),
            downloads: env.get("MSN_DOWNLOADS").map(PathBuf::from).unwrap_or_else(|| raiz.join("downloads")),
            publico,
        }
    }
    pub fn tem_turn(&self) -> bool { !self.turn_urls.is_empty() && (!self.turn_secret.is_empty() || !self.turn_user.is_empty()) }
    pub fn google_ativo(&self) -> bool { !self.google_id.is_empty() && !self.google_secret.is_empty() && !self.url_publica.is_empty() }
    pub fn arquivos(&self) -> PathBuf { self.dados.join("files") }
}
