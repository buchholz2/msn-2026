//! Pergunta o endereço do servidor (primeira vez ou "Trocar servidor").
use crate::janela::escala_principal;
use crate::util::*;
use std::cell::Cell;
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Input::KeyboardAndMouse::SetFocus;
use windows::Win32::UI::WindowsAndMessaging::*;

thread_local! { static RESPOSTA: Cell<Option<bool>> = const { Cell::new(None) }; }
unsafe extern "system" fn procedimento(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match m {
        WM_COMMAND if w.0 & 0xffff == 1 => RESPOSTA.set(Some(true)),
        WM_COMMAND if w.0 & 0xffff == 2 => RESPOSTA.set(Some(false)),
        WM_CLOSE => RESPOSTA.set(Some(false)),
        WM_CTLCOLORSTATIC => { SetBkMode(HDC(w.0 as _), TRANSPARENT); return LRESULT(GetSysColorBrush(COLOR_WINDOW).0 as isize); }
        _ => return DefWindowProcW(h, m, w, l),
    }
    LRESULT(0)
}
pub fn perguntar_servidor(atual: &str) -> Option<String> {
    unsafe {
        let i: HINSTANCE = GetModuleHandleW(None).ok()?.into();
        let e = escala_principal();
        let p = |x: i32| x * e / 96;
        RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(procedimento), hInstance: i, lpszClassName: w!("MSN2026-pergunta"), hIcon: crate::icone(32), hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(), hbrBackground: GetSysColorBrush(COLOR_WINDOW), ..Default::default() });
        let estilo = WS_CAPTION | WS_SYSMENU | WS_POPUP;
        let mut r = RECT { left: 0, top: 0, right: p(460), bottom: p(166) };
        let _ = AdjustWindowRect(&mut r, estilo, false);
        let (l, a) = (r.right - r.left, r.bottom - r.top);
        let h = CreateWindowExW(WS_EX_DLGMODALFRAME, w!("MSN2026-pergunta"), w!("MSN 2026 — servidor"), estilo, (GetSystemMetrics(SM_CXSCREEN) - l) / 2, (GetSystemMetrics(SM_CYSCREEN) - a) / 2, l, a, None, None, Some(i), None).ok()?;
        let fonte = CreateFontW(-p(13), 0, 0, 0, 400, 0, 0, 0, DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, 0, w!("Segoe UI"));
        let por = |classe: PCWSTR, t: &str, st: WINDOW_STYLE, ex, x: i32, y: i32, l: i32, a: i32, id: usize| {
            let c = CreateWindowExW(ex, classe, wide(t).p(), WS_CHILD | WS_VISIBLE | st, p(x), p(y), p(l), p(a), Some(h), Some(HMENU(id as _)), Some(i), None).unwrap_or_default();
            SendMessageW(c, WM_SETFONT, Some(WPARAM(fonte.0 as usize)), Some(LPARAM(1)));
            c
        };
        let nada = WINDOW_EX_STYLE::default();
        por(w!("STATIC"), "Qual é o endereço do servidor do MSN 2026?\nEx.: https://203-0-113-10.sslip.io (quem montou o servidor te passa)", Default::default(), nada, 16, 14, 430, 44, 10);
        let caixa = por(w!("EDIT"), if atual.is_empty() { "https://" } else { atual }, WS_TABSTOP | WINDOW_STYLE(ES_AUTOHSCROLL as u32), WS_EX_CLIENTEDGE, 16, 66, 428, 26, 11);
        por(w!("BUTTON"), "Conectar", WS_TABSTOP | WINDOW_STYLE(BS_DEFPUSHBUTTON as u32), nada, 258, 116, 90, 32, 1);
        por(w!("BUTTON"), "Cancelar", WS_TABSTOP, nada, 354, 116, 90, 32, 2);
        let _ = ShowWindow(h, SW_SHOW);
        let _ = SetForegroundWindow(h);
        let _ = SetFocus(Some(caixa));
        SendMessageW(caixa, 0xB1, Some(WPARAM(0)), Some(LPARAM(-1))); // EM_SETSEL: tudo selecionado
        RESPOSTA.set(None);
        let mut m = MSG::default();
        let r = loop {
            if !GetMessageW(&mut m, None, 0, 0).as_bool() { PostQuitMessage(0); break None; }
            if !IsDialogMessageW(h, &m).as_bool() { let _ = TranslateMessage(&m); DispatchMessageW(&m); }
            match RESPOSTA.take() {
                None => {}
                Some(false) => break None,
                Some(true) => {
                    let mut b = [0u16; 400];
                    let n = GetWindowTextW(caixa, &mut b) as usize;
                    let u = normalizar(&String::from_utf16_lossy(&b[..n]));
                    if !u.is_empty() { break Some(u); }
                    mensagem(h, "MSN 2026", "Esse endereço não parece válido.", MB_ICONWARNING);
                }
            }
        };
        let _ = DestroyWindow(h);
        let _ = DeleteObject(fonte.into());
        r
    }
}
