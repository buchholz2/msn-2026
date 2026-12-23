//! MSN 2026 — aplicativo portátil para Windows.
//!
//!  * Abre o MSN 2026 do seu servidor como o MSN antigo: a lista de contatos numa janela estreita e cada conversa
//!    (e cada servidor) na sua própria janela do Windows. Motor do Edge/WebView2, que já vem no Windows.
//!  * Fica na bandeja do relógio como o MSN antigo, com balões de "nova mensagem".
//!  * Não instala nada: tudo que grava fica em "MSN2026-dados", ao lado do .exe. Apagou a pasta, apagou tudo.
//!  * Câmera, microfone e notificações são liberados só para o seu servidor.
//!
//! O endereço do servidor vem (nesta ordem): --servidor=URL, configuração salva, servidor.txt ao lado do .exe,
//! endereço padrão gravado no build ou uma pergunta na primeira vez.
#![cfg_attr(not(test), windows_subsystem = "windows")]
#![cfg(windows)]
mod atualizador;
mod config;
mod dialogo;
mod google;
mod http;
mod janela;
mod lista;
mod menu;
mod tela;
mod tocando;
mod util;
mod visor;
mod webview;

use std::path::PathBuf;
use std::time::Duration;
use util::*;
use windows::core::PCWSTR;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Dwm::DwmExtendFrameIntoClientArea;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Ole::OleInitialize;
use windows::Win32::System::Threading::*;
use windows::Win32::UI::Controls::MARGINS;
use windows::Win32::UI::WindowsAndMessaging::*;

pub const VERSAO: &str = env!("MSN_VERSAO");
/// O servidor e o atualizador leem a versão daqui (em UTF-16, dentro do próprio .exe).
static MARCA: [u16; 48] = {
    let (t, mut v, mut i) = (concat!("MSN2026-VERSAO:", env!("MSN_VERSAO")).as_bytes(), [0u16; 48], 0);
    while i < t.len() { v[i] = t[i] as u16; i += 1; }
    v
};

pub fn arg(a: &str) -> bool { std::env::args().skip(1).any(|x| x == a) }
fn valor(a: &str) -> Option<String> { std::env::args().skip(1).find_map(|x| x.strip_prefix(a).map(String::from)) }
pub fn icone(px: i32) -> HICON {
    unsafe { LoadImageW(Some(GetModuleHandleW(None).unwrap_or_default().into()), PCWSTR(1 as _), IMAGE_ICON, px, px, LR_SHARED).map(|h| HICON(h.0)).unwrap_or_default() }
}
/// Preto vira "vidro" na janela inteira.
pub fn dwm_margens(h: HWND) { unsafe { let _ = DwmExtendFrameIntoClientArea(h, &MARGINS { cxLeftWidth: -1, cxRightWidth: -1, cyTopHeight: -1, cyBottomHeight: -1 }); } }

fn main() {
    std::hint::black_box(unsafe { std::ptr::read_volatile(&MARCA) });
    // Qualquer erro aparece numa mensagem e fica em MSN2026-dados\erros.txt.
    std::panic::set_hook(Box::new(|e| {
        registrar_erro(&e.to_string());
        mensagem(HWND::default(), "MSN 2026", &format!("O MSN 2026 precisou fechar por causa de um erro:\n\n{e}\n\nOs detalhes ficaram em MSN2026-dados\\erros.txt (ao lado do MSN2026.exe). Mande esse arquivo para quem te convidou."), MB_ICONERROR);
    }));
    if let Some(pid) = valor("--apagar-dados=") { return apagar_dados(&pid); }
    if arg("--teste-tocando") { return tocando::teste(); }
    unsafe { let _ = OleInitialize(None); } // arrastar arquivos para a conversa precisa disto
    iniciar_despacho();
    if arg("--teste-tela") { tela::teste(); return laco(); }
    if let Some(f) = valor("--previa-menu=") { lista::pedido("perfil", &serde_json::json!({ "nome": "Ana Souza", "status": "online" })); return menu::previa(&f, arg("--escuro")); }

    let chave = &hex_mai(&sha256(dados().to_string_lossy().to_lowercase().as_bytes()))[..16];
    let mostrar = unsafe {
        let mutex = CreateMutexW(None, true, wide(&format!("MSN2026-{chave}")).p()).unwrap_or_default();
        let mut primeiro = GetLastError() != ERROR_ALREADY_EXISTS;
        let ev = CreateEventW(None, false, false, wide(&format!("MSN2026-mostrar-{chave}")).p()).unwrap_or_default();
        // Recém-atualizado: espera a versão antiga terminar de fechar.
        if !primeiro && arg("--atualizado") { primeiro = matches!(WaitForSingleObject(mutex, 15_000), WAIT_OBJECT_0 | WAIT_ABANDONED); }
        if !primeiro { let _ = SetEvent(ev); return; } // já está aberto: só traz a janela para frente
        ev.0 as isize
    };
    config::carregar();
    if !escolher_servidor() { return; }
    // Abriu do zero: se o servidor tem versão nova, atualiza antes de mostrar a lista.
    if arg("--atualizado") { atualizador::limpar(); } else if !arg("--dev") && !VERSAO.is_empty() && atualizador::na_abertura() { return; }
    lista::abrir();
    std::thread::spawn(move || while unsafe { WaitForSingleObject(HANDLE(mostrar as _), INFINITE) } == WAIT_OBJECT_0 { na_ui(lista::mostrar); });
    laco();
}

fn laco() { unsafe { let mut m = MSG::default(); while GetMessageW(&mut m, None, 0, 0).0 > 0 { let _ = TranslateMessage(&m); DispatchMessageW(&m); } } }

/// Decide o endereço do servidor. `false`: a pessoa cancelou a pergunta.
fn escolher_servidor() -> bool {
    let usar = |s: &str, de: &str| { config::set("servidor", s); config::set("servidorOrigem", de); };
    let (padrao, cert) = (normalizar_lista(env!("MSN_SERVIDOR_PADRAO")), env!("MSN_CERTIFICADO_PADRAO"));
    if let Some(s) = valor("--servidor=").map(|s| normalizar_lista(&s)).filter(|s| !s.is_empty()) { usar(&s, "manual"); }
    else {
        // Endereço que veio de um build antigo (ex.: o IP com certificado próprio): troca pelo deste build.
        let (de, atual) = (config::get("servidorOrigem"), config::get("servidor"));
        if (de == "build" || (de.is_empty() && atual.contains(":30911"))) && !padrao.is_empty() && atual != padrao { usar(&padrao, "build"); config::set("certificado", cert); }
    }
    if config::get("servidor").is_empty() {
        match std::fs::read_to_string(pasta_exe().join("servidor.txt")).map(|t| normalizar_lista(t.trim_start_matches('\u{feff}'))) { Ok(s) if !s.is_empty() => usar(&s, "manual"), _ => if !padrao.is_empty() { usar(&padrao, "build"); } }
    }
    // Impressão digital do certificado gravada no build: ninguém precisa "confiar" na mão.
    if config::get("certificado").is_empty() && !cert.is_empty() { config::set("certificado", cert); }
    if config::get("servidor").is_empty() {
        let Some(s) = dialogo::perguntar_servidor("") else { return false };
        usar(&s, "manual");
    }
    config::salvar();
    true
}

/// "Sair e apagar os dados": espera a outra cópia fechar e apaga a pasta. Só uma das duas pastas que o MSN usa,
/// nunca um caminho qualquer vindo da linha de comando.
fn apagar_dados(pid: &str) {
    let pasta = valor("--pasta=").unwrap_or_default().trim_end_matches('\\').to_lowercase();
    let permitidas: [PathBuf; 2] = [pasta_exe().join("MSN2026-dados"), pasta_perfil()];
    let Some(alvo) = permitidas.into_iter().find(|p| p.is_absolute() && p.to_string_lossy().to_lowercase() == pasta) else { return };
    if let Ok(pid) = pid.parse() { unsafe { if let Ok(p) = OpenProcess(PROCESS_SYNCHRONIZE, false, pid) { WaitForSingleObject(p, 20_000); let _ = CloseHandle(p); } } }
    // O motor do Edge ainda segura arquivos por alguns segundos depois que o app fecha.
    for _ in 0..20 { if !alvo.exists() { return; } std::thread::sleep(Duration::from_secs(1)); let _ = std::fs::remove_dir_all(&alvo); }
}
