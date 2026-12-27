//! O banco: um db.json com o mesmo formato da versão em Node (dá para ir e voltar entre as duas).
//! Campos desconhecidos são guardados em `extra` e regravados, nunca perdidos.
use crate::js::Obj;
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use serde_json::Value;

type Mapa<T> = IndexMap<String, T>;
fn vazio<T: Default + PartialEq>(t: &T) -> bool { *t == T::default() }

#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
pub struct Banco {
    pub users: Mapa<Usuario>,
    pub tokens: Mapa<Sessao>,
    pub convs: Mapa<Grupo>,
    pub messages: Mapa<Vec<Value>>,
    pub files: Mapa<Arquivo>,
    pub servers: Mapa<Servidor>,
    pub approvals: Vec<Aprovacao>,
    pub reports: Vec<Value>,
    pub aceites: Vec<Value>,
    pub acessos: Vec<Acesso>,
    pub minas: Mapa<String>,
    #[serde(flatten)]
    pub extra: Obj,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Fonte { pub family: String, pub color: String, pub bold: bool, pub italic: bool }
impl Default for Fonte {
    fn default() -> Self { Fonte { family: "Segoe UI".into(), color: "#1b2a3a".into(), bold: false, italic: false } }
}
#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Musica { pub on: bool, pub text: String }
#[derive(Serialize, Deserialize, Clone)]
pub struct GrupoContatos { pub id: String, pub name: String }
#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Contato {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group: Option<String>,
    pub blocked: bool,
    #[serde(skip_serializing_if = "vazio")]
    pub por_email: bool,
}
#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Supervisao { pub allow_contacts: bool, pub allow_servers: bool, pub daily_minutes: i64 }
#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Uso { pub day: String, pub minutes: i64 }
#[derive(Serialize, Deserialize, Clone)]
pub struct Google { pub sub: String, pub email: String }
#[derive(Serialize, Deserialize, Clone)]
pub struct Termos { pub version: String, pub at: i64 }
#[derive(Serialize, Deserialize, Clone)]
pub struct Suspensao { pub reason: String, pub at: i64, #[serde(default)] pub report: Option<String> }

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Usuario {
    pub email: String,
    pub name: String,
    pub salt: String,
    pub pass: String,
    /// Senha provisória (quem cuida do servidor redefiniu): vale até esta hora e só serve para criar outra.
    #[serde(skip_serializing_if = "vazio")]
    pub provisoria: i64,
    pub pm: String,
    pub avatar: Option<String>,
    pub accent: String,
    pub font: Fonte,
    pub music: Musica,
    #[serde(skip_serializing_if = "vazio")]
    pub som: String,
    pub status: String,
    pub groups: Vec<GrupoContatos>,
    pub default_group: String,
    pub contacts: Mapa<Contato>,
    pub requests: Vec<String>,
    pub unread: Mapa<i64>,
    pub stickers: Vec<String>,
    #[serde(skip_serializing_if = "vazio")]
    pub winks: Vec<String>,
    pub created: i64,
    pub birth: Option<String>,
    pub guardian: Option<String>,
    pub wards: Vec<String>,
    pub link_code: Option<String>,
    #[serde(skip_serializing_if = "vazio")]
    pub link_code_ts: i64,
    pub approved: Vec<String>,
    pub notices: Vec<Value>,
    pub supervision: Supervisao,
    pub usage: Uso,
    pub last_seen: i64,
    pub suspended: Option<Suspensao>,
    pub force_guardian: bool,
    pub nick: String,
    pub tag: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub google: Option<Google>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub terms: Option<Termos>,
    #[serde(skip_serializing_if = "vazio")]
    pub admin_ok: bool,
    #[serde(skip_serializing_if = "vazio")]
    pub unfounded: i64,
    #[serde(flatten)]
    pub extra: Obj,
}
impl Usuario {
    pub fn codigo(&self) -> String { format!("{}#{}", self.nick, self.tag) }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Sessao {
    pub email: String,
    pub ts: i64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub used: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fk: Option<String>,
}
#[derive(Serialize, Deserialize, Clone)]
pub struct Grupo { pub id: String, pub members: Vec<String>, #[serde(default)] pub created: i64 }
#[derive(Serialize, Deserialize, Clone)]
pub struct Arquivo {
    pub name: String,
    pub size: u64,
    pub owner: String,
    #[serde(default)]
    pub conv: String,
    pub kind: String,
    #[serde(rename = "type")]
    pub tipo: String,
    pub ts: i64,
    #[serde(default, skip_serializing_if = "vazio")]
    pub preserve: bool,
}
#[derive(Serialize, Deserialize, Clone)]
pub struct Canal { pub id: String, pub name: String, #[serde(rename = "type")] pub tipo: String }
#[derive(Serialize, Deserialize, Clone)]
pub struct Servidor {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub accent: String,
    pub owner: String,
    pub members: Vec<String>,
    pub invite: String,
    #[serde(default)]
    pub created: i64,
    pub channels: Vec<Canal>,
}
impl Servidor {
    pub fn canal(&self, id: &str) -> Option<&Canal> { self.channels.iter().find(|c| c.id == id) }
    pub fn primeiro_texto(&self) -> Option<String> { self.channels.iter().find(|c| c.tipo == "text").map(|c| format!("ch:{}:{}", self.id, c.id)) }
    pub fn tem(&self, e: &str) -> bool { self.members.iter().any(|m| m == e) }
}
#[derive(Serialize, Deserialize, Clone)]
pub struct Aprovacao { pub id: String, pub ward: String, pub other: String, pub dir: String, #[serde(default)] pub group: Option<String>, pub at: i64 }
#[derive(Serialize, Deserialize, Clone)]
pub struct Acesso { pub e: String, #[serde(default)] pub ip: String, pub ts: i64, #[serde(default)] pub ev: String }

/// Lê o banco. Se o arquivo existe mas não dá para entender, o servidor NÃO sobe: começar vazio e
/// salvar por cima apagaria todo mundo.
pub fn ler(caminho: &std::path::Path) -> Result<Banco, String> {
    match std::fs::read(caminho) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Banco::default()),
        Err(e) => Err(format!("não consegui ler {}: {e}", caminho.display())),
        Ok(b) => serde_json::from_slice(&b).map_err(|e| format!("{} está ilegível ({e}); nada foi alterado", caminho.display())),
    }
}

/// Grava sem risco de deixar o arquivo pela metade: escreve ao lado, confirma no disco e troca.
pub fn gravar(caminho: &std::path::Path, dados: &[u8]) -> std::io::Result<()> {
    use std::io::Write;
    let tmp = caminho.with_extension("json.tmp");
    let mut op = std::fs::OpenOptions::new();
    op.write(true).create(true).truncate(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut op, 0o600);
    let mut f = op.open(&tmp)?;
    f.write_all(dados)?;
    f.sync_all()?;
    drop(f);
    std::fs::rename(&tmp, caminho)
}

#[cfg(test)]
mod testes {
    use super::*;
    /// Tudo que está em `a` continua igual em `b` (b pode ter campos a mais, com o valor padrão).
    fn contido(a: &Value, b: &Value, onde: &str, faltas: &mut Vec<String>) {
        match (a, b) {
            (Value::Object(x), Value::Object(y)) => for (k, v) in x {
                match y.get(k) { Some(w) => contido(v, w, &format!("{onde}.{}", if k.contains('@') { "<e-mail>" } else { k }), faltas), None if v.is_null() || *v == false || *v == 0 || *v == "" || *v == serde_json::json!([]) => {}, None => faltas.push(format!("{onde}.{k}")) }
            },
            (Value::Array(x), Value::Array(y)) if x.len() == y.len() => for (v, w) in x.iter().zip(y) { contido(v, w, onde, faltas); },
            _ => if a != b { faltas.push(onde.into()); },
        }
    }
    /// Lê e regrava um banco da versão em Node sem perder nada. MSN_DB_TESTE=<db.json> confere um banco de verdade.
    #[test]
    fn nada_se_perde_na_ida_e_volta() {
        let bruto = std::env::var("MSN_DB_TESTE").ok().and_then(|p| std::fs::read_to_string(p).ok()).unwrap_or_else(|| r##"{"users":{"a@t.com":{"email":"a@t.com","name":"A","salt":"s","pass":"","pm":"","avatar":null,"accent":"aurora","font":{"family":"Segoe UI","color":"#1b2a3a","bold":false,"italic":false},"music":{"on":false,"text":""},"status":"online","groups":[{"id":"g","name":"Amigos"}],"defaultGroup":"g","contacts":{"b@t.com":{"group":"g","blocked":false,"porEmail":true}},"requests":[],"unread":{"dm:a|b":2},"stickers":[],"created":1,"birth":"2000-01-01","guardian":null,"wards":[],"linkCode":null,"approved":[],"notices":[],"supervision":{"allowContacts":false,"allowServers":false,"dailyMinutes":0},"usage":{"day":"","minutes":0},"lastSeen":5,"suspended":null,"forceGuardian":false,"nick":"a","tag":"1234","campoDoFuturo":[1]}},"tokens":{"t":{"email":"a@t.com","ts":1,"used":2,"fk":"k"}},"convs":{},"messages":{"dm:a|b":[{"id":"m","from":"a","ts":1,"type":"text","qualquer":{"x":1.5}}]},"files":{"f":{"name":"n","size":3,"owner":"a","conv":"","kind":"image","type":"image/png","ts":1}},"servers":{},"approvals":[],"reports":[],"aceites":[],"acessos":[],"minas":{},"outraTabela":{"z":1}}"##.into());
        let antes: Value = serde_json::from_str(&bruto).unwrap();
        let banco: Banco = serde_json::from_str(&bruto).unwrap();
        let depois = serde_json::to_value(&banco).unwrap();
        let mut faltas = vec![];
        contido(&antes, &depois, "db", &mut faltas);
        assert!(faltas.is_empty(), "{faltas:?}");
    }
}
