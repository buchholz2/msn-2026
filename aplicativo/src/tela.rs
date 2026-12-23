//! Efeitos na tela inteira: os winks e o "chamar atenção" aparecem por cima do monitor todo, mesmo com o MSN
//! minimizado. O mouse passa direto (a camada é transparente para cliques) e nada rouba o foco de quem está
//! digitando. Com jogo ou apresentação em tela cheia o Windows avisa que a pessoa está ocupada: aí não aparece.
use crate::janela::{dwm, mesma_origem, monitor, monitor_de, servidor};
use crate::util::*;
use crate::webview::{self, campo, enviar, txt, Web};
use serde_json::{json, Value};
use std::cell::RefCell;
use std::rc::Rc;
use webview2_com::Microsoft::Web::WebView2::Win32::*;
use webview2_com::*;
use windows::core::{w, Interface};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Shell::{SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN};
use windows::Win32::UI::WindowsAndMessaging::*;

/// Jogo em tela cheia, apresentação ou "não incomodar" do Windows.
pub fn ocupado() -> bool { !crate::arg("--dev") && unsafe { SHQueryUserNotificationState() }.is_ok_and(|e| [QUNS_BUSY, QUNS_RUNNING_D3D_FULL_SCREEN, QUNS_PRESENTATION_MODE].contains(&e)) }

struct Camada { h: HWND, tela: HMONITOR, web: Option<Web>, pronta: bool, visivel: bool, tocando: bool, pendentes: Vec<(String, String)>, limite: usize, sobra: usize }
thread_local! { static CAMADA: RefCell<Option<Camada>> = const { RefCell::new(None) }; }
fn com<T>(f: impl FnOnce(&mut Camada) -> T) -> Option<T> { CAMADA.with_borrow_mut(|c| c.as_mut().map(f)) }
fn alfa(h: HWND, a: u8) { unsafe { let _ = SetLayeredWindowAttributes(h, COLORREF(0), a, LWA_ALPHA); } }

/// Janela do tamanho do monitor: sem barra de tarefas, sem foco, por cima de tudo e sem pegar cliques. Nasce invisível.
fn por_cima(classe: windows::core::PCWSTR, m: HMONITOR, p: WNDPROC) -> Option<(HWND, RECT)> {
    unsafe {
        let i = GetModuleHandleW(None).ok()?;
        RegisterClassW(&WNDCLASSW { lpfnWndProc: p, hInstance: i.into(), lpszClassName: classe, hbrBackground: HBRUSH(GetStockObject(BLACK_BRUSH).0), ..Default::default() });
        let r = monitor(m).0;
        let h = CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TOPMOST | WS_EX_TRANSPARENT | WS_EX_LAYERED, classe, w!("MSN 2026 — efeitos"), WS_POPUP, r.left, r.top, r.right - r.left, r.bottom - r.top, None, None, Some(i.into()), None).ok()?;
        alfa(h, 0);
        Some((h, r))
    }
}
unsafe extern "system" fn proc_camada(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match m { WM_MOUSEACTIVATE => LRESULT(MA_NOACTIVATE as isize), WM_NCHITTEST => LRESULT(HTTRANSPARENT as isize), _ => DefWindowProcW(h, m, w, l) }
}

/// Toca um wink por cima do monitor onde está a janela `origem`.
pub fn wink(origem: HWND, chave: &str, sessao: &str) -> bool {
    if ocupado() || servidor().is_empty() { return false; }
    tocar(monitor_de(origem), chave, sessao, None)
}
fn tocar(m: HMONITOR, chave: &str, sessao: &str, html: Option<&'static str>) -> bool {
    if com(|c| c.tela != m).unwrap_or(false) { soltar(); }
    let nova = CAMADA.with_borrow(Option::is_none);
    if nova {
        let Some((h, _)) = por_cima(w!("MSN2026-efeitos"), m, Some(proc_camada)) else { return false };
        // Preto = transparente (o fundo da página também é); sem o "vidro" do Windows 11 por trás.
        crate::dwm_margens(h);
        dwm(h, 38, 1);
        CAMADA.set(Some(Camada { h, tela: m, web: None, pronta: false, visivel: false, tocando: false, pendentes: Vec::new(), limite: 0, sobra: 0 }));
    }
    // A camada fica pronta por um tempo (o próximo wink sai na hora) e depois é liberada da memória.
    let sobra = depois(90_000, soltar);
    let Some((h, web, pronta, velho)) = com(|c| {
        c.tocando = true;
        if c.pendentes.len() < 12 { c.pendentes.push((chave.into(), sessao.into())); }
        let v = std::mem::replace(&mut c.sobra, sobra);
        (c.h, c.web.clone(), c.pronta, v)
    }) else { return false };
    cancelar(velho);
    prazo(chave.starts_with("u-"));
    unsafe { let _ = ShowWindow(h, SW_SHOWNOACTIVATE); } // ainda 100% transparente
    if let Some(w) = web { unsafe { let _ = w.ctrl.SetIsVisible(true); } }
    if nova { carregar(h, html); } else if pronta { mandar(); }
    true
}
/// Segurança: a camada nunca fica presa na tela. Wink próprio (vídeo) pode durar até 15 s.
fn prazo(longo: bool) {
    let novo = depois(if longo { 17_000 } else { 9_000 }, esconder);
    if let Some(velho) = com(|c| std::mem::replace(&mut c.limite, novo)) { cancelar(velho); }
}
/// Esc na conversa: para tudo o que está tocando.
pub fn parar() {
    if let Some(Some(w)) = com(|c| { c.pendentes.clear(); c.web.clone() }) { enviar(&w.web, &json!({ "type": "parar" })); }
}
/// Manda o wink para a página e mostra a camada só depois que ela já desenhou (nada de tela piscando antes).
fn mandar() {
    let Some((h, web, p, ja)) = com(|c| (c.h, c.web.clone(), std::mem::take(&mut c.pendentes), std::mem::replace(&mut c.visivel, true))) else { return };
    if let Some(w) = web { for (k, t) in p { enviar(&w.web, &json!({ "type": "wink", "key": k, "token": t })); } }
    if !ja { depois(90, move || if com(|c| c.visivel && c.h == h).unwrap_or(false) { alfa(h, 255); }); }
}
fn esconder() {
    let Some((h, web, l)) = com(|c| { c.tocando = false; c.visivel = false; (c.h, c.web.clone(), std::mem::take(&mut c.limite)) }) else { return };
    cancelar(l);
    alfa(h, 0);
    unsafe { let _ = ShowWindow(h, SW_HIDE); if let Some(w) = web { let _ = w.ctrl.SetIsVisible(false); } }
}
fn soltar() {
    let Some(c) = CAMADA.take() else { return };
    cancelar(c.limite);
    cancelar(c.sobra);
    unsafe { if let Some(w) = c.web { let _ = w.ctrl.Close(); } let _ = DestroyWindow(c.h); }
}
fn carregar(h: HWND, html: Option<&'static str>) {
    webview::criar(h, true, move |r| {
        let r = r.and_then(|w| { preparar(&w, html.is_some())?; Ok(w) });
        match r {
            Ok(w) if com(|c| c.h == h).unwrap_or(false) => {
                unsafe { let mut r = RECT::default(); let _ = GetClientRect(h, &mut r); let _ = w.ctrl.SetBounds(r); }
                com(|c| c.web = Some(w.clone()));
                match html { Some(x) => webview::mostrar_html(&w.web, x), None => webview::navegar(&w.web, &format!("{}/?app=tela", servidor())) }
            }
            Ok(w) => unsafe { let _ = w.ctrl.Close(); },
            Err(e) => { registrar_erro(&e.to_string()); esconder(); }
        }
    });
}
/// Só a página de efeitos do próprio servidor; nada de abrir outros endereços nem pedir permissões.
fn preparar(w: &Web, teste: bool) -> windows::core::Result<()> {
    let mut t = 0i64;
    unsafe {
        let s = w.web.Settings()?;
        s.SetAreDevToolsEnabled(false)?;
        s.SetAreDefaultContextMenusEnabled(false)?;
        s.SetIsStatusBarEnabled(false)?;
        s.SetIsZoomControlEnabled(false)?;
        if let Ok(s) = s.cast::<ICoreWebView2Settings3>() { s.SetAreBrowserAcceleratorKeysEnabled(false)?; }
        w.web.add_NavigationStarting(&NavigationStartingEventHandler::create(Box::new(move |_, a| { if let Some(a) = a { if !teste && !mesma_origem(&txt(|p| a.Uri(p))) { a.SetCancel(true)?; } } Ok(()) })), &mut t)?;
        w.web.add_NewWindowRequested(&NewWindowRequestedEventHandler::create(Box::new(|_, a| a.map_or(Ok(()), |a| a.SetHandled(true)))), &mut t)?;
        w.web.add_PermissionRequested(&PermissionRequestedEventHandler::create(Box::new(|_, a| a.map_or(Ok(()), |a| a.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)))), &mut t)?;
        w.web.add_WebMessageReceived(&WebMessageReceivedEventHandler::create(Box::new(move |_, a| {
            let Some(a) = a else { return Ok(()) };
            if !teste && !mesma_origem(&txt(|p| a.Source(p))) { return Ok(()); }
            let v: Value = serde_json::from_str(&txt(|p| a.WebMessageAsJson(p))).unwrap_or_default();
            match campo(&v, "type").as_str() {
                "telaPronta" => { depois(0, || if com(|c| { c.pronta = true; !c.pendentes.is_empty() }).unwrap_or(false) { mandar(); }); }
                // Vários em seguida: a cada um que começa, o prazo de segurança recomeça.
                "telaViva" => prazo(campo(&v, "longo") == "true"),
                "telaFim" => { depois(0, esconder); }
                _ => {}
            }
            Ok(())
        })), &mut t)?;
    }
    Ok(())
}

/* ------------------------------------------------- "chamar atenção": o monitor inteiro sacode */
struct Foto { h: HWND, dc: HDC, bmp: HBITMAP, antes: HGDIOBJ, mx: i32, my: i32, l: i32, a: i32 }
impl Drop for Foto { fn drop(&mut self) { unsafe { let _ = DestroyWindow(self.h); SelectObject(self.dc, self.antes); let _ = DeleteObject(self.bmp.into()); let _ = DeleteDC(self.dc); } } }
pub fn tremer(origem: HWND) {
    if ocupado() { return; }
    let Some((h, r)) = por_cima(w!("MSN2026-foto"), monitor_de(origem), Some(proc_camada)) else { return };
    let (l, a) = (r.right - r.left, r.bottom - r.top);
    // Foto 3% maior: ao sacudir, as beiradas nunca aparecem vazias.
    let (mx, my) = (l * 15 / 1000 + 2, a * 15 / 1000 + 2);
    let f = unsafe {
        let tela = GetDC(None);
        let (dc, bmp) = (CreateCompatibleDC(Some(tela)), CreateCompatibleBitmap(tela, l + 2 * mx, a + 2 * my));
        let antes = SelectObject(dc, bmp.into());
        SetStretchBltMode(dc, HALFTONE);
        let ok = StretchBlt(dc, 0, 0, l + 2 * mx, a + 2 * my, Some(tela), r.left, r.top, l, a, SRCCOPY).as_bool();
        ReleaseDC(None, tela);
        let f = Foto { h, dc, bmp, antes, mx, my, l, a };
        if !ok { return; } // tela bloqueada, sessão remota etc.
        f
    };
    unsafe { let _ = ShowWindow(h, SW_SHOWNOACTIVATE); }
    f.desenhar(0, 0);
    alfa(h, 255);
    passo(Rc::new(f), 0);
}
impl Foto { fn desenhar(&self, dx: i32, dy: i32) { unsafe { let d = GetDC(Some(self.h)); let _ = BitBlt(d, 0, 0, self.l, self.a, Some(self.dc), self.mx - dx, self.my - dy, SRCCOPY); ReleaseDC(Some(self.h), d); } } }
fn passo(f: Rc<Foto>, i: i32) {
    const PASSOS: i32 = 26;
    if i >= PASSOS { return; } // soltar a foto fecha a janela
    let forca = 1.0 - f64::from(i) / f64::from(PASSOS);
    let dx = (if i % 2 == 0 { -18.0 } else { 18.0 } * forca).round() as i32;
    let dy = (if i % 4 < 2 { -9.0 } else { 9.0 } * forca).round() as i32;
    f.desenhar(dx.clamp(-f.mx, f.mx), dy.clamp(-f.my, f.my));
    depois(28, move || passo(f, i + 1));
}

/// Diagnóstico: MSN2026.exe --teste-tela mostra a camada de efeitos por 6 s com uma animação simples.
pub fn teste() {
    tocar(unsafe { MonitorFromPoint(POINT::default(), MONITOR_DEFAULTTOPRIMARY) }, "teste", "", Some("<!doctype html><html><body style='margin:0;background:transparent;overflow:hidden'><div id=b style='position:fixed;left:0;top:40%;width:260px;height:260px;border-radius:50%;background:radial-gradient(#ff3d7f,#ff3d7f00 70%);font:bold 60px sans-serif;color:#fff;display:grid;place-items:center'>MSN</div><script>b.animate([{transform:'translateX(0)'},{transform:'translateX(calc(100vw - 260px))'}],{duration:5000,fill:'both'});chrome.webview.postMessage({type:'telaPronta'});setTimeout(()=>chrome.webview.postMessage({type:'telaFim'}),5500)</script></body></html>"));
    depois(6500, || { soltar(); unsafe { PostQuitMessage(0); } });
}
