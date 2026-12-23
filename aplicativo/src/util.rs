//! Pequenas ajudas: textos do Windows, tarefas na thread da interface, erros, endereços.
use sha2::{Digest, Sha256};
use std::cell::RefCell;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicIsize, Ordering};
use std::sync::OnceLock;
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::*;
use windows::Win32::Security::Cryptography::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::*;

/// Texto em UTF-16 terminado em zero, vivo enquanto a variável existir.
pub struct W(Vec<u16>);
impl W { pub fn p(&self) -> PCWSTR { PCWSTR(self.0.as_ptr()) } }
pub fn wide(s: &str) -> W { W(s.encode_utf16().filter(|c| *c != 0).chain([0]).collect()) }
/// Copia para um campo de tamanho fixo (sempre terminado em zero).
pub fn copiar(dest: &mut [u16], s: &str) {
    let n = dest.len() - 1;
    let v: Vec<u16> = s.encode_utf16().take(n).collect();
    dest[..v.len()].copy_from_slice(&v);
    dest[v.len()] = 0;
}
pub fn trim(s: &str, n: usize) -> String { if s.chars().count() <= n { s.into() } else { s.chars().take(n - 1).chain(['…']).collect() } }

pub fn exe() -> PathBuf { std::env::current_exe().unwrap_or_default() }
pub fn pasta_exe() -> PathBuf { exe().parent().map(Path::to_path_buf).unwrap_or_default() }
static DADOS: OnceLock<PathBuf> = OnceLock::new();
pub fn dados() -> &'static Path { DADOS.get_or_init(escolher_dados) }
pub fn pasta_perfil() -> PathBuf { std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_default().join("MSN2026") }
/// Pasta portátil ao lado do .exe; se não der para gravar lá (pasta protegida), usa o perfil do usuário.
fn escolher_dados() -> PathBuf {
    let d = pasta_exe().join("MSN2026-dados");
    let sonda = d.join(".teste");
    if std::fs::create_dir_all(&d).is_ok() && std::fs::write(&sonda, "ok").is_ok() { let _ = std::fs::remove_file(sonda); return d; }
    let d = pasta_perfil();
    let _ = std::fs::create_dir_all(&d);
    d
}

pub fn agora_txt() -> String {
    let t = unsafe { windows::Win32::System::SystemInformation::GetLocalTime() };
    format!("{:04}-{:02}-{:02} {:02}:{:02}:{:02}", t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond)
}
/// Anota em MSN2026-dados\erros.txt.
pub fn registrar_erro(e: &str) {
    use std::io::Write;
    let p = dados().join("erros.txt");
    if std::fs::metadata(&p).is_ok_and(|m| m.len() > 200_000) { let _ = std::fs::remove_file(&p); }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(p) { let _ = write!(f, "{}  versão {}  Windows {}\r\n{e}\r\n\r\n", agora_txt(), crate::VERSAO, build_windows()); }
}
pub fn mensagem(dono: HWND, titulo: &str, texto: &str, tipo: MESSAGEBOX_STYLE) -> MESSAGEBOX_RESULT {
    unsafe { MessageBoxW((!dono.is_invalid()).then_some(dono), wide(texto).p(), wide(titulo).p(), tipo) }
}

pub fn build_windows() -> u32 {
    static B: OnceLock<u32> = OnceLock::new();
    *B.get_or_init(|| {
        let mut i = windows::Win32::System::SystemInformation::OSVERSIONINFOW { dwOSVersionInfoSize: 276, ..Default::default() };
        let _ = unsafe { windows::Wdk::System::SystemServices::RtlGetVersion(&mut i) };
        i.dwBuildNumber
    })
}
/// Windows 11 22H2+ tem o fundo de vidro (Acrylic) nativo.
pub fn vidro() -> bool { build_windows() >= 22621 }

pub fn sha256(d: &[u8]) -> [u8; 32] { Sha256::digest(d).into() }
pub fn hex_mai(d: &[u8]) -> String { d.iter().map(|b| format!("{b:02X}")).collect::<Vec<_>>().join(":") }
const B64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
pub fn de_b64(s: &str) -> Option<Vec<u8>> {
    let (mut o, mut acc, mut n) = (vec![], 0u32, 0);
    for c in s.bytes().filter(|c| !c.is_ascii_whitespace() && *c != b'=') {
        let v = B64.iter().position(|x| *x == match c { b'-' => b'+', b'_' => b'/', c => c })?;
        acc = acc << 6 | v as u32;
        n += 6;
        if n >= 8 { n -= 8; o.push((acc >> n) as u8); }
    }
    Some(o)
}
/// Texto aleatório seguro para endereços (24 bytes em base64url).
pub fn aleatorio() -> String {
    let mut b = [0u8; 24];
    let ok = unsafe { BCryptGenRandom(None, &mut b, BCRYPT_USE_SYSTEM_PREFERRED_RNG) };
    assert!(ok.is_ok(), "sem números aleatórios");
    b.chunks(3).flat_map(|c| { let n = u32::from(c[0]) << 16 | u32::from(c[1]) << 8 | u32::from(c[2]); [18, 12, 6, 0].map(|s| match B64[(n >> s & 63) as usize] { b'+' => '-', b'/' => '_', c => c as char }) }).collect()
}
/// Só letras, números, "-", "_" (e os extras), com o tamanho pedido.
pub fn simples(s: &str, tam: std::ops::RangeInclusive<usize>, extras: &str) -> bool { tam.contains(&s.len()) && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || extras.contains(c)) }
pub fn escapar_url(s: &str) -> String { s.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect() }
pub fn escapar_html(s: &str) -> String { s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;") }

/* ------------------------------------------------------------ endereços */
/// (https?, host, porta). Endereço com usuário/senha ("https://servidor@outro.com") não vale.
pub fn origem(u: &str) -> Option<(bool, String, u16)> {
    let (esq, resto) = u.split_once("://")?;
    let tls = match esq.to_ascii_lowercase().as_str() { "https" => true, "http" => false, _ => return None };
    let aut = resto.split(['/', '?', '#', '\\']).next()?;
    if aut.is_empty() || aut.contains('@') || aut.chars().any(|c| c.is_whitespace() || c.is_control() || "\"'<>".contains(c)) { return None; }
    let (host, porta) = match aut.rsplit_once(':') { Some((h, p)) if !p.contains(']') => (h, p.parse().ok()?), _ => (aut, if tls { 443 } else { 80 }) };
    (!host.is_empty()).then(|| (tls, host.to_ascii_lowercase(), porta))
}
pub fn normalizar(s: &str) -> String {
    let s = s.trim().trim_end_matches('/');
    if s.is_empty() { return String::new(); }
    let s = if s.contains("://") { s.to_string() } else { format!("https://{s}") };
    let Some((tls, h, p)) = origem(&s) else { return String::new() };
    let padrao = p == if tls { 443 } else { 80 };
    format!("{}://{h}{}", if tls { "https" } else { "http" }, if padrao { String::new() } else { format!(":{p}") })
}
/// Vários endereços separados por espaço, vírgula ou linha (ex.: o público e o da rede local).
pub fn normalizar_lista(s: &str) -> String {
    let mut v: Vec<String> = vec![];
    for u in s.split([' ', ',', ';', '|', '\r', '\n', '\t']).map(normalizar) { if !u.is_empty() && !v.contains(&u) { v.push(u); } }
    v.join(" ")
}
/// Abre no navegador do sistema (só http, https e mailto).
pub fn abrir_fora(u: &str) {
    if crate::arg("--dev") { return registrar_erro(&format!("(dev) abriria {u}")); }
    let b = u.trim_start().to_ascii_lowercase();
    if !["https://", "http://", "mailto:"].iter().any(|p| b.starts_with(p)) || u.chars().any(|c| c.is_control() || c == '"') { return; }
    unsafe { ShellExecuteW(None, w!("open"), wide(u).p(), None, None, SW_SHOWNORMAL); }
}

/* ------------------------------------------- tarefas na thread da interface */
type Tarefa = Box<dyn FnOnce()>;
const WM_TAREFA: u32 = WM_APP + 1;
static DESPACHO: AtomicIsize = AtomicIsize::new(0);
thread_local! { static ESPERAS: RefCell<(usize, HashMap<usize, Tarefa>)> = RefCell::default(); }

pub fn iniciar_despacho() {
    unsafe {
        let h = GetModuleHandleW(None).unwrap_or_default();
        let c = WNDCLASSW { lpfnWndProc: Some(proc_despacho), hInstance: h.into(), lpszClassName: w!("MSN2026-despacho"), ..Default::default() };
        RegisterClassW(&c);
        if let Ok(j) = CreateWindowExW(Default::default(), c.lpszClassName, None, Default::default(), 0, 0, 0, 0, Some(HWND_MESSAGE), None, Some(h.into()), None) { DESPACHO.store(j.0 as isize, Ordering::SeqCst); }
    }
}
fn despacho() -> HWND { HWND(DESPACHO.load(Ordering::SeqCst) as _) }
/// De qualquer thread: roda `f` na thread da interface.
pub fn na_ui(f: impl FnOnce() + Send + 'static) {
    let p = Box::into_raw(Box::new(Box::new(f) as Box<dyn FnOnce() + Send>));
    if unsafe { PostMessageW(Some(despacho()), WM_TAREFA, WPARAM(p as usize), LPARAM(0)) }.is_err() { drop(unsafe { Box::from_raw(p) }); }
}
/// Roda `f` daqui a `ms` (na thread da interface). Devolve um número para `cancelar`.
pub fn depois(ms: u32, f: impl FnOnce() + 'static) -> usize {
    let id = ESPERAS.with_borrow_mut(|(n, m)| { *n += 1; m.insert(*n, Box::new(f)); *n });
    unsafe { SetTimer(Some(despacho()), id, ms, None) };
    id
}
pub fn cancelar(id: usize) {
    unsafe { let _ = KillTimer(Some(despacho()), id); }
    let f = ESPERAS.with_borrow_mut(|(_, m)| m.remove(&id));
    drop(f);
}
unsafe extern "system" fn proc_despacho(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match m {
        WM_TAREFA => { let f = Box::from_raw(w.0 as *mut Box<dyn FnOnce() + Send>); f(); LRESULT(0) }
        WM_TIMER => { let _ = KillTimer(Some(h), w.0); if let Some(f) = ESPERAS.with_borrow_mut(|(_, x)| x.remove(&w.0)) { f(); } LRESULT(0) }
        _ => DefWindowProcW(h, m, w, l),
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn enderecos() {
        assert_eq!(normalizar(" Exemplo.com/ "), "https://exemplo.com");
        assert_eq!(normalizar("http://10.0.0.2:3000/x?y"), "http://10.0.0.2:3000");
        assert_eq!(normalizar("https://a.com:443"), "https://a.com");
        assert_eq!(normalizar("ftp://a.com"), "");
        assert_eq!(origem("https://servidor.com@malvado.com/"), None);
        assert_ne!(origem("https://servidor.com.malvado.com/"), origem("https://servidor.com/"));
        assert_eq!(normalizar_lista("a.com, b.com;a.com"), "https://a.com https://b.com");
    }
    #[test]
    fn base64() {
        assert_eq!(de_b64("T2zDoSE=").unwrap(), "Olá!".as_bytes());
        let a = aleatorio();
        assert_eq!((a.len(), de_b64(&a).unwrap().len()), (32, 24));
        assert_ne!(a, aleatorio());
    }
}
