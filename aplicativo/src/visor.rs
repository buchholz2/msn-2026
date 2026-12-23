//! A tela compartilhada em uma janela só dela (dá para pôr em outro monitor) e a "tela cheia" de verdade.
//! Quem desenha é a página da chamada (public/app.js, abrirJanelaTela): aqui só nasce uma janela comum do Windows.
use crate::janela::{dwm, escala, monitor, monitor_de};
use crate::util::*;
use crate::webview::{self, campo, txt, Web};
use std::cell::RefCell;
use std::collections::HashMap;
use webview2_com::Microsoft::Web::WebView2::Win32::*;
use webview2_com::*;
use windows::core::{w, BOOL};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::*;

thread_local! {
    static VISORES: RefCell<HashMap<isize, Web>> = RefCell::default();
    /// Janelas em tela cheia: estilo e posição de antes.
    static CHEIAS: RefCell<HashMap<isize, (i32, WINDOWPLACEMENT)>> = RefCell::default();
}

/// O vídeo pediu tela cheia: a janela cobre o monitor inteiro (e volta para onde estava).
pub fn tela_cheia(h: HWND, sim: bool) {
    let chave = h.0 as isize;
    if sim == CHEIAS.with_borrow(|c| c.contains_key(&chave)) { return; }
    unsafe {
        if sim {
            let mut p = WINDOWPLACEMENT { length: size_of::<WINDOWPLACEMENT>() as u32, ..Default::default() };
            if GetWindowPlacement(h, &mut p).is_err() { return; }
            let e = GetWindowLongW(h, GWL_STYLE);
            CHEIAS.with_borrow_mut(|c| c.insert(chave, (e, p)));
            dwm(h, 33, 1); // sem cantos arredondados
            SetWindowLongW(h, GWL_STYLE, e & !((WS_OVERLAPPEDWINDOW | WS_MAXIMIZE).0 as i32));
            let r = monitor(monitor_de(h)).0;
            let _ = SetWindowPos(h, None, r.left, r.top, r.right - r.left, r.bottom - r.top, SWP_NOZORDER | SWP_FRAMECHANGED | SWP_NOOWNERZORDER);
        } else if let Some((e, p)) = CHEIAS.with_borrow_mut(|c| c.remove(&chave)) {
            dwm(h, 33, 2);
            // O "maximizado" volta pelo SetWindowPlacement, não pelo estilo.
            SetWindowLongW(h, GWL_STYLE, e & !(WS_MAXIMIZE.0 as i32));
            let _ = SetWindowPlacement(h, &p);
            let _ = SetWindowPos(h, None, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED | SWP_NOOWNERZORDER);
        }
    }
}
pub fn em_tela_cheia(h: HWND) -> bool { CHEIAS.with_borrow(|c| c.contains_key(&(h.0 as isize))) }
pub fn vigiar_tela_cheia(h: HWND, w: &Web) -> windows::core::Result<()> {
    let mut t = 0i64;
    unsafe {
        w.web.add_ContainsFullScreenElementChanged(&ContainsFullScreenElementChangedEventHandler::create(Box::new(move |w, _| {
            let Some(w) = w else { return Ok(()) };
            let mut sim = BOOL(0);
            w.ContainsFullScreenElement(&mut sim)?;
            depois(0, move || if IsWindow(Some(h)).as_bool() { tela_cheia(h, sim.as_bool()) });
            Ok(())
        })), &mut t)
    }
}

/// A página abriu uma janela em branco (window.open): vira uma janela do app, ligada à página que a abriu.
pub fn abrir(de: HWND, a: ICoreWebView2NewWindowRequestedEventArgs) -> windows::core::Result<()> {
    let (mut l, mut c) = (960u32, 540u32);
    unsafe {
        a.SetHandled(true)?;
        if let Ok(f) = a.WindowFeatures() {
            let mut tem = BOOL(0);
            if f.HasSize(&mut tem).is_ok() && tem.as_bool() { let _ = f.Width(&mut l); let _ = f.Height(&mut c); }
        }
        let espera = a.GetDeferral()?;
        let i = GetModuleHandleW(None)?;
        RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(proc_visor), hInstance: i.into(), lpszClassName: w!("MSN2026-visor"), hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(), hIcon: crate::icone(32), hbrBackground: HBRUSH(GetStockObject(BLACK_BRUSH).0), ..Default::default() });
        let (t, e) = (monitor(monitor_de(de)).1, escala(de));
        let mut r = RECT { left: 0, top: 0, right: l.clamp(320, 7680) as i32 * e / 96, bottom: c.clamp(200, 4320) as i32 * e / 96 };
        let _ = AdjustWindowRectEx(&mut r, WS_OVERLAPPEDWINDOW, false, WINDOW_EX_STYLE::default());
        let (l, c) = ((r.right - r.left).min(t.right - t.left), (r.bottom - r.top).min(t.bottom - t.top));
        let h = match CreateWindowExW(WS_EX_APPWINDOW, w!("MSN2026-visor"), w!("Tela compartilhada — MSN 2026"), WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN, t.left + (t.right - t.left - l) / 2, t.top + (t.bottom - t.top - c) / 2, l, c, None, None, Some(i.into()), None) {
            Ok(h) => h,
            Err(x) => { let _ = espera.Complete(); return Err(x); }
        };
        dwm(h, 20, 1); // barra de título escura
        let _ = ShowWindow(h, SW_SHOW);
        webview::criar(h, false, move |r| {
            let pronto = r.and_then(|w| { preparar(h, &w)?; a.SetNewWindow(&w.web)?; Ok(w) });
            match pronto {
                Ok(w) => { VISORES.with_borrow_mut(|v| v.insert(h.0 as isize, w)); ajustar(h); }
                Err(x) => { registrar_erro(&x.to_string()); let _ = DestroyWindow(h); }
            }
            let _ = espera.Complete();
        });
    }
    Ok(())
}
fn preparar(h: HWND, w: &Web) -> windows::core::Result<()> {
    let mut t = 0i64;
    unsafe {
        let s = w.web.Settings()?;
        s.SetAreDevToolsEnabled(crate::arg("--dev"))?;
        s.SetAreDefaultContextMenusEnabled(false)?;
        s.SetIsStatusBarEnabled(false)?;
        s.SetIsZoomControlEnabled(false)?;
        // Só a página em branco que a chamada preenche: nada de navegar, abrir outras janelas ou pedir permissões.
        w.web.add_NavigationStarting(&NavigationStartingEventHandler::create(Box::new(|_, a| { let Some(a) = a else { return Ok(()) }; if txt(|p| a.Uri(p)).starts_with("about:blank") { Ok(()) } else { a.SetCancel(true) } })), &mut t)?;
        w.web.add_NewWindowRequested(&NewWindowRequestedEventHandler::create(Box::new(|_, a| a.map_or(Ok(()), |a| a.SetHandled(true)))), &mut t)?;
        w.web.add_PermissionRequested(&PermissionRequestedEventHandler::create(Box::new(|_, a| a.map_or(Ok(()), |a| a.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)))), &mut t)?;
        w.web.add_DocumentTitleChanged(&DocumentTitleChangedEventHandler::create(Box::new(move |w, _| {
            let n = w.map(|w| txt(|p| w.DocumentTitle(p))).unwrap_or_default();
            if !n.trim().is_empty() && !n.starts_with("about:") { let _ = SetWindowTextW(h, wide(&n).p()); }
            Ok(())
        })), &mut t)?;
        w.web.add_WebMessageReceived(&WebMessageReceivedEventHandler::create(Box::new(move |_, a| {
            let Some(Ok(v)) = a.map(|a| serde_json::from_str::<serde_json::Value>(&txt(|p| a.WebMessageAsJson(p)))) else { return Ok(()) };
            let sim = campo(&v, "sim") == "true";
            if campo(&v, "type") == "telaCheia" { depois(0, move || if IsWindow(Some(h)).as_bool() { tela_cheia(h, sim) }); }
            if campo(&v, "type") == "noTopo" { let _ = SetWindowPos(h, Some(if sim { HWND_TOPMOST } else { HWND_NOTOPMOST }), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE); }
            Ok(())
        })), &mut t)?;
        w.web.add_WindowCloseRequested(&WindowCloseRequestedEventHandler::create(Box::new(move |_, _| { depois(0, move || { let _ = DestroyWindow(h); }); Ok(()) })), &mut t)?;
    }
    vigiar_tela_cheia(h, w)
}
fn web(h: HWND) -> Option<Web> { VISORES.with_borrow(|v| v.get(&(h.0 as isize)).cloned()) }
fn ajustar(h: HWND) {
    let Some(w) = web(h) else { return };
    unsafe {
        if IsIconic(h).as_bool() { return; }
        let mut r = RECT::default();
        let _ = GetClientRect(h, &mut r);
        let _ = w.ctrl.SetBounds(r);
        let _ = w.ctrl.SetIsVisible(true);
    }
}
unsafe extern "system" fn proc_visor(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match m {
        WM_SIZE => ajustar(h),
        WM_MOVE => if let Some(x) = web(h) { let _ = x.ctrl.NotifyParentWindowPositionChanged(); },
        WM_SETFOCUS => { if let Some(x) = web(h) { let _ = x.ctrl.MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC); } return LRESULT(0); }
        WM_GETMINMAXINFO if !em_tela_cheia(h) => { let e = escala(h); (*(l.0 as *mut MINMAXINFO)).ptMinTrackSize = POINT { x: 340 * e / 96, y: 220 * e / 96 }; return LRESULT(0); }
        WM_DPICHANGED if !em_tela_cheia(h) => { let r = &*(l.0 as *const RECT); let _ = SetWindowPos(h, None, r.left, r.top, r.right - r.left, r.bottom - r.top, SWP_NOZORDER | SWP_NOACTIVATE); return LRESULT(0); }
        WM_DESTROY => {
            CHEIAS.with_borrow_mut(|c| c.remove(&(h.0 as isize)));
            let x = VISORES.with_borrow_mut(|v| v.remove(&(h.0 as isize)));
            if let Some(x) = x { let _ = x.ctrl.Close(); }
            return LRESULT(0);
        }
        _ => {}
    }
    DefWindowProcW(h, m, w, l)
}
