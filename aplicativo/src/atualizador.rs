//! Atualização automática. O servidor informa a versão do .exe que ele tem (/api/app/versao). Se for mais nova:
//!  - ao abrir: baixa, confere e já abre a versão nova (a pessoa só vê "Atualizando…");
//!  - com o app aberto: mostra "Atualizar agora" na lista e no menu da bandeja.
//! Conferências antes de trocar: tamanho, SHA-256 informado pelo servidor, ASSINATURA de quem compilou (chave
//! pública embutida), "MZ" do executável e a versão gravada (nunca volta para uma mais velha).
//! O Windows deixa renomear um .exe em uso: o atual vira MSN2026.exe.antigo e o novo entra no lugar.
use crate::util::*;
use crate::{config, http, VERSAO};
use std::path::{Path, PathBuf};
use std::time::Duration;
use windows::core::w;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::Security::Cryptography::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Clone, Debug)]
pub struct Info { pub versao: u64, sha: String, tam: usize, pub servidor: String, assinatura: String }
fn atual() -> u64 { VERSAO.parse().unwrap_or(0) }

/// Pergunta a versão para cada servidor da lista (o primeiro que responder vale).
pub fn checar(ms: i32) -> Option<Info> {
    config::servidores().into_iter().find_map(|srv| {
        let j: serde_json::Value = serde_json::from_slice(&http::pegar(&srv, "/api/app/versao", 4096, ms)?).ok()?;
        let t = |k: &str| j[k].as_str().unwrap_or("").to_string();
        let (v, sha) = (t("versao"), t("sha256"));
        if !(8..=14).contains(&v.len()) || sha.len() != 64 { return None; }
        Some(Info { versao: v.parse().ok()?, sha, tam: j["tamanho"].as_u64()? as usize, servidor: srv, assinatura: t("assinatura") })
    })
}
pub fn nova(i: &Option<Info>) -> bool { i.as_ref().is_some_and(|i| i.versao > atual()) }
pub fn pasta_gravavel() -> bool {
    let p = pasta_exe().join(format!(".msn-teste-{}", std::process::id()));
    let ok = std::fs::write(&p, "ok").is_ok();
    let _ = std::fs::remove_file(p);
    ok
}

/// O .exe novo precisa estar assinado pela chave de quem compilou este. Sem isso, quem invadisse o servidor
/// poderia distribuir um .exe falso para todo mundo.
fn assinatura_confere(dados: &[u8], b64: &str, n: &str, e: &str) -> bool {
    let (Some(sig), Some(n), Some(e)) = (de_b64(b64), de_b64(n), de_b64(e)) else { return false };
    if n.len() < 256 || e.is_empty() || sig.len() != n.len() { return false; }
    let mut chave = vec![];
    for x in [BCRYPT_RSAPUBLIC_MAGIC.0, n.len() as u32 * 8, e.len() as u32, n.len() as u32, 0, 0] { chave.extend(x.to_le_bytes()); }
    chave.extend(&e);
    chave.extend(&n);
    unsafe {
        let mut alg = BCRYPT_ALG_HANDLE::default();
        if BCryptOpenAlgorithmProvider(&mut alg, BCRYPT_RSA_ALGORITHM, None, Default::default()).is_err() { return false; }
        let mut k = BCRYPT_KEY_HANDLE::default();
        let ok = BCryptImportKeyPair(alg, None, BCRYPT_RSAPUBLIC_BLOB, &mut k, &chave, 0).is_ok() && {
            let p = BCRYPT_PKCS1_PADDING_INFO { pszAlgId: BCRYPT_SHA256_ALGORITHM };
            let r = BCryptVerifySignature(k, Some(&p as *const _ as *const _), &sha256(dados), &sig, BCRYPT_PAD_PKCS1).is_ok();
            let _ = BCryptDestroyKey(k);
            r
        };
        let _ = BCryptCloseAlgorithmProvider(alg, 0);
        ok
    }
}
/// Versão gravada dentro de um .exe do MSN 2026 (em UTF-16, logo depois de "MSN2026-VERSAO:").
fn versao_do_arquivo(exe: &[u8]) -> u64 {
    let marca: Vec<u8> = "MSN2026-VERSAO:".encode_utf16().flat_map(u16::to_le_bytes).collect();
    let mut i = 0;
    while let Some(p) = exe[i..].windows(marca.len()).position(|w| w == marca) {
        i += p + marca.len();
        let d: String = exe[i..].chunks(2).take(14).map_while(|c| (c.len() == 2 && c[1] == 0 && c[0].is_ascii_digit()).then_some(c[0] as char)).collect();
        if d.len() >= 8 { return d.parse().unwrap_or(0); }
    }
    0
}
/// Baixa e confere. Devolve o caminho do .exe novo (ao lado do atual).
pub fn baixar(i: &Info) -> Option<PathBuf> {
    if !(100_000..=60_000_000).contains(&i.tam) { return None; }
    let d = http::pegar(&i.servidor, "/baixar", i.tam, 20_000)?;
    let ok = d.len() == i.tam && d.starts_with(b"MZ") && hex_mai(&sha256(&d)).replace(':', "").eq_ignore_ascii_case(&i.sha)
        && assinatura_confere(&d, &i.assinatura, env!("MSN_CHAVE_N"), env!("MSN_CHAVE_E")) && versao_do_arquivo(&d) == i.versao && i.versao > atual();
    if !ok { return None; }
    let novo = pasta_exe().join("MSN2026.exe.novo");
    std::fs::write(&novo, d).ok().map(|()| novo)
}
/// Troca o .exe e abre a versão nova. Quem chama fecha este processo logo em seguida.
pub fn instalar(novo: &Path) -> bool {
    let exe = exe();
    let nome = |s: String| exe.with_file_name(format!("{}{s}", exe.file_name().unwrap_or_default().to_string_lossy()));
    let mut antigo = nome(".antigo".into());
    if antigo.exists() && std::fs::remove_file(&antigo).is_err() { antigo = nome(format!(".{}.antigo", std::process::id())); }
    let ok = std::fs::rename(&exe, &antigo).is_ok() && {
        let r = std::fs::rename(novo, &exe).is_ok();
        if !r { let _ = std::fs::rename(&antigo, &exe); }
        r
    } && std::process::Command::new(&exe).arg("--atualizado").current_dir(pasta_exe()).spawn().is_ok();
    if !ok { let _ = std::fs::remove_file(novo); }
    ok
}
/// Apaga as sobras de atualizações anteriores (o processo antigo pode demorar uns segundos para fechar).
pub fn limpar() {
    std::thread::spawn(|| {
        // A versão antiga (em .NET) extraía DLLs para cá; esta não precisa delas.
        let velhas = dados().join("bin");
        for _ in 0..6 {
            let mut sobrou = velhas.is_dir() && std::fs::remove_dir_all(&velhas).is_err();
            for f in std::fs::read_dir(pasta_exe()).into_iter().flatten().flatten() {
                let n = f.file_name().to_string_lossy().to_string();
                if n.starts_with("MSN2026.exe") && (n.ends_with(".antigo") || n.ends_with(".novo")) { sobrou |= std::fs::remove_file(f.path()).is_err(); }
            }
            if !sobrou { return; }
            std::thread::sleep(Duration::from_secs(3));
        }
    });
}
/// Ao abrir: se tem versão nova, atualiza antes de mostrar qualquer janela. Devolve `true` se a nova foi aberta.
pub fn na_abertura() -> bool {
    limpar();
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || { let _ = tx.send(checar(3000)); });
    let Ok(Some(info)) = rx.recv_timeout(Duration::from_secs(7)) else { return false };
    if info.versao <= atual() || !pasta_gravavel() { return false; }
    let aviso = Aviso::abrir();
    let baixa = std::thread::spawn(move || baixar(&info));
    while !baixa.is_finished() { bombear(); std::thread::sleep(Duration::from_millis(20)); }
    let r = baixa.join().ok().flatten().is_some_and(|n| instalar(&n));
    drop(aviso);
    r
}
fn bombear() { unsafe { let mut m = MSG::default(); while PeekMessageW(&mut m, None, 0, 0, PM_REMOVE).as_bool() { let _ = TranslateMessage(&m); DispatchMessageW(&m); } } }

/// Janelinha "Atualizando o MSN 2026…" enquanto baixa a versão nova.
struct Aviso(HWND);
impl Aviso {
    fn abrir() -> Aviso {
        unsafe {
            let h = GetModuleHandleW(None).unwrap_or_default();
            let c = WNDCLASSW { lpfnWndProc: Some(proc_aviso), hInstance: h.into(), lpszClassName: w!("MSN2026-aviso"), hIcon: crate::icone(32), hCursor: LoadCursorW(None, IDC_WAIT).unwrap_or_default(), ..Default::default() };
            RegisterClassW(&c);
            let e = crate::janela::escala_principal();
            let (l, a) = (320 * e / 96, 96 * e / 96);
            let (x, y) = ((GetSystemMetrics(SM_CXSCREEN) - l) / 2, (GetSystemMetrics(SM_CYSCREEN) - a) / 2);
            let j = CreateWindowExW(WS_EX_TOPMOST, c.lpszClassName, w!("MSN 2026"), WS_POPUP, x, y, l, a, None, None, Some(h.into()), None).unwrap_or_default();
            crate::janela::dwm(j, 33, 2);
            let _ = ShowWindow(j, SW_SHOWNORMAL);
            let _ = UpdateWindow(j);
            Aviso(j)
        }
    }
}
impl Drop for Aviso { fn drop(&mut self) { unsafe { let _ = DestroyWindow(self.0); } } }
unsafe extern "system" fn proc_aviso(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    if m != WM_PAINT { return DefWindowProcW(h, m, w, l); }
    let mut ps = PAINTSTRUCT::default();
    let dc = BeginPaint(h, &mut ps);
    let mut r = RECT::default();
    let _ = GetClientRect(h, &mut r);
    let e = r.right as f32 / 320.0;
    let p = |x: i32| (x as f32 * e) as i32;
    let fundo = CreateSolidBrush(COLORREF(0x2c1c16));
    FillRect(dc, &r, fundo);
    let _ = DeleteObject(fundo.into());
    let _ = DrawIconEx(dc, p(20), p(28), crate::icone(p(40)), p(40), p(40), 0, None, DI_NORMAL);
    crate::menu::texto(dc, "Atualizando o MSN 2026…", RECT { left: p(72), top: p(24), right: r.right, bottom: p(50) }, p(15), true, 0xf8eee7);
    crate::menu::texto(dc, "Só um instante, já vai abrir.", RECT { left: p(72), top: p(50), right: r.right, bottom: p(72) }, p(12), false, 0xc6b09f);
    let _ = EndPaint(h, &ps);
    LRESULT(0)
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn acha_a_versao() {
        let u = |s: &str| s.encode_utf16().flat_map(u16::to_le_bytes).collect::<Vec<_>>();
        let mut b = vec![1, 2, 3];
        b.extend(u("MSN2026-VERSAO:"));
        b.extend([0, 0, 9]);
        b.extend(u("MSN2026-VERSAO:202612222130"));
        b.push(0);
        assert_eq!(versao_do_arquivo(&b), 202612222130);
        assert_eq!(versao_do_arquivo(b"nada"), 0);
    }
    /// Assinatura feita pelo Node (scripts/build-app.js) com uma chave de teste.
    #[test]
    fn so_aceita_assinado() {
        let (n, e, sig) = include!("assinatura_teste.in");
        assert!(assinatura_confere(b"MZ teste", sig, n, e));
        assert!(!assinatura_confere(b"MZ testE", sig, n, e));
        assert!(!assinatura_confere(b"MZ teste", "", n, e));
        assert!(!assinatura_confere(b"MZ teste", sig, "", ""));
    }
}
