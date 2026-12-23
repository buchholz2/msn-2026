//! O protocolo nasceu em JavaScript: estas funções dão a valores JSON soltos o mesmo sentido que
//! `String(x || '')`, `Number(x)` e `slice` tinham lá, para os apps antigos continuarem iguais.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde_json::{Map, Value};

pub type Obj = Map<String, Value>;

pub fn verdade(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(Value::Number(n)) => n.as_f64().is_some_and(|x| x != 0.0),
        Some(Value::String(s)) => !s.is_empty(),
        Some(_) => true,
    }
}

/// `String(x ?? '')`
pub fn str_nulo(v: Option<&Value>) -> String {
    match v {
        None | Some(Value::Null) => String::new(),
        Some(Value::String(s)) => s.clone(),
        Some(Value::Bool(b)) => b.to_string(),
        Some(Value::Number(n)) => n.to_string(),
        Some(Value::Array(a)) => a.iter().map(|x| str_nulo(Some(x))).collect::<Vec<_>>().join(","),
        Some(Value::Object(_)) => "[object Object]".into(),
    }
}

/// `String(x || '')`
pub fn texto(v: Option<&Value>) -> String {
    if verdade(v) { str_nulo(v) } else { String::new() }
}

/// `Number(x)` (NaN quando não dá)
pub fn numero(v: Option<&Value>) -> f64 {
    match v {
        None => f64::NAN,
        Some(Value::Null) => 0.0,
        Some(Value::Bool(b)) => f64::from(u8::from(*b)),
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        Some(Value::String(s)) => {
            let s = aparar(s);
            if s.is_empty() { 0.0 } else { s.parse().unwrap_or(f64::NAN) }
        }
        Some(_) => f64::NAN,
    }
}

/// `Number(x) || 0`, sem infinito
pub fn numero0(v: Option<&Value>) -> f64 {
    let n = numero(v);
    if n.is_finite() { n } else { 0.0 }
}

/// Número JSON inteiro quando for inteiro (como o JSON.stringify faz).
pub fn num_json(n: f64) -> Value {
    if n.fract() == 0.0 && n.abs() < 9e15 { Value::from(n as i64) } else { Value::from(n) }
}

/// `s.slice(0, n)`: n conta unidades UTF-16, sem partir um emoji no meio.
pub fn cortar(s: &str, n: usize) -> String {
    if s.len() <= n { return s.to_string(); }
    let mut usados = 0;
    for (i, c) in s.char_indices() {
        usados += c.len_utf16();
        if usados > n { return s[..i].to_string(); }
    }
    s.to_string()
}
pub fn tam16(s: &str) -> usize { s.chars().map(char::len_utf16).sum() }

/// `clip(x, n)`
pub fn clip(v: Option<&Value>, n: usize) -> String {
    match v {
        Some(Value::String(s)) => cortar(s, n),
        _ => cortar(&str_nulo(v), n),
    }
}

pub fn aparar(s: &str) -> &str { s.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}') }

pub fn norm_email(s: &str) -> String { aparar(s).to_lowercase() }

pub fn agora() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

pub fn aleatorios<const N: usize>() -> [u8; N] {
    let mut b = [0u8; N];
    getrandom::fill(&mut b).expect("sem fonte de números aleatórios");
    b
}
pub fn b64url(b: &[u8]) -> String { URL_SAFE_NO_PAD.encode(b) }
pub fn uid<const N: usize>() -> String { b64url(&aleatorios::<N>()) }

/// Inteiro sorteado em [min, max), sem viés.
pub fn sortear(min: u32, max: u32) -> u32 {
    let faixa = max - min;
    let limite = u32::MAX - u32::MAX % faixa;
    loop {
        let n = u32::from_le_bytes(aleatorios::<4>());
        if n < limite { return min + n % faixa; }
    }
}

/// Código com letras de `abc` (convites e vínculo de responsável), sem viés.
pub fn codigo(abc: &[u8], n: usize) -> String {
    (0..n).map(|_| abc[sortear(0, abc.len() as u32) as usize] as char).collect()
}

pub fn encode_uri(s: &str) -> String {
    use percent_encoding::{utf8_percent_encode, AsciiSet, NON_ALPHANUMERIC};
    const SET: &AsciiSet = &NON_ALPHANUMERIC.remove(b'-').remove(b'_').remove(b'.').remove(b'!').remove(b'~').remove(b'*').remove(b'\'').remove(b'(').remove(b')');
    utf8_percent_encode(s, SET).to_string()
}

pub fn esc_html(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => o.push_str("&amp;"),
            '<' => o.push_str("&lt;"),
            '>' => o.push_str("&gt;"),
            '"' => o.push_str("&quot;"),
            '\'' => o.push_str("&#39;"),
            c => o.push(c),
        }
    }
    o
}

pub fn iso(ms: i64) -> String {
    chrono::DateTime::from_timestamp_millis(ms).map(|d| d.to_rfc3339_opts(chrono::SecondsFormat::Millis, true)).unwrap_or_default()
}

/// Monta um objeto JSON deixando de fora o que for `None` (o "undefined" do JavaScript).
pub fn por(o: &mut Obj, k: &str, v: Option<impl Into<Value>>) {
    if let Some(v) = v { o.insert(k.into(), v.into()); }
}

#[cfg(test)]
mod testes {
    use super::*;
    use serde_json::json;
    #[test]
    fn corta_sem_partir_emoji() {
        assert_eq!(cortar("a😀b", 2), "a");
        assert_eq!(cortar("a😀b", 3), "a😀");
        assert_eq!(cortar("ação", 3), "açã");
    }
    #[test]
    fn valores_como_no_js() {
        assert_eq!(texto(Some(&json!(0))), "");
        assert_eq!(str_nulo(Some(&json!(0))), "0");
        assert_eq!(numero(Some(&json!(" 12 "))), 12.0);
        assert!(numero(None).is_nan());
        assert_eq!(encode_uri("a b#1é"), "a%20b%231%C3%A9");
    }
}
