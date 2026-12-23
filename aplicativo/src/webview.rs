//! O motor do Edge (WebView2, que já vem no Windows). Todas as janelas dividem o mesmo "navegador" interno:
//! mesma sessão, mesmo login, um processo só.
use crate::util::*;
use std::cell::RefCell;
use webview2_com::Microsoft::Web::WebView2::Win32::*;
use webview2_com::*;
use windows::core::{Interface, Result, PWSTR};
use windows::Win32::Foundation::*;

/// * autoplay: os sons do MSN tocam sem precisar clicar antes.
/// * CalculateNativeWinOcclusion desligado: a página continua desenhando com a janela ainda escondida (ela já
///   aparece pronta) e a chamada não para quando outra janela fica por cima.
const ARGUMENTOS: &str = "--autoplay-policy=no-user-gesture-required --disable-features=CalculateNativeWinOcclusion";

type Espera = Box<dyn FnOnce(Result<ICoreWebView2Environment>)>;
thread_local! { static AMBIENTE: RefCell<(Option<ICoreWebView2Environment>, Vec<Espera>)> = RefCell::default(); }

fn ambiente(f: impl FnOnce(Result<ICoreWebView2Environment>) + 'static) {
    if let Some(e) = AMBIENTE.with_borrow(|a| a.0.clone()) { return f(Ok(e)); }
    let primeiro = AMBIENTE.with_borrow_mut(|a| { a.1.push(Box::new(f)); a.1.len() == 1 });
    if !primeiro { return; }
    let entregar = |r: Result<ICoreWebView2Environment>| {
        let fila = AMBIENTE.with_borrow_mut(|a| { a.0 = r.as_ref().ok().cloned(); std::mem::take(&mut a.1) });
        for f in fila { f(r.clone()); }
    };
    let op = CoreWebView2EnvironmentOptions::default();
    let extras = if crate::arg("--dev") { std::env::var("MSN_ARGS").unwrap_or_default() } else { String::new() };
    unsafe {
        op.set_additional_browser_arguments(format!("{ARGUMENTOS} {extras}").trim().into());
        op.set_language("pt-BR".into());
        let h = CreateCoreWebView2EnvironmentCompletedHandler::create(Box::new(move |r, e| { entregar(r.and(e.ok_or_else(|| E_FAIL.into()))); Ok(()) }));
        if let Err(e) = CreateCoreWebView2EnvironmentWithOptions(None, wide(&dados().join("perfil").to_string_lossy()).p(), &ICoreWebView2EnvironmentOptions::from(op), &h) { entregar(Err(e)); }
    }
}

#[derive(Clone)]
pub struct Web { pub ctrl: ICoreWebView2Controller, pub web: ICoreWebView2 }
/// Cria a página dentro da janela `j` (fundo transparente quando pedido).
pub fn criar(j: HWND, transparente: bool, f: impl FnOnce(Result<Web>) + 'static) {
    ambiente(move |e| {
        let e = match e { Ok(e) => e, Err(x) => return f(Err(x)) };
        let guardado = std::rc::Rc::new(std::cell::Cell::new(Some(f)));
        let g = guardado.clone();
        let h = CreateCoreWebView2ControllerCompletedHandler::create(Box::new(move |r, c| {
            let r = r.and_then(|()| c.ok_or_else(|| E_FAIL.into())).and_then(|ctrl| unsafe {
                let fundo = if transparente { COREWEBVIEW2_COLOR::default() } else { COREWEBVIEW2_COLOR { A: 255, R: 11, G: 16, B: 32 } };
                if let Ok(c2) = ctrl.cast::<ICoreWebView2Controller2>() { let _ = c2.SetDefaultBackgroundColor(fundo); }
                Ok(Web { web: ctrl.CoreWebView2()?, ctrl })
            });
            if let Some(f) = g.take() { f(r); }
            Ok(())
        }));
        if let Err(x) = unsafe { e.CreateCoreWebView2Controller(j, &h) } { if let Some(f) = guardado.take() { f(Err(x)); } }
    });
}

/// Lê um texto de uma propriedade do WebView2.
pub fn txt(f: impl FnOnce(*mut PWSTR) -> Result<()>) -> String {
    let mut p = PWSTR::null();
    if f(&mut p).is_err() || p.is_null() { return String::new(); }
    take_pwstr(p)
}
pub fn enviar(w: &ICoreWebView2, v: &serde_json::Value) { unsafe { let _ = w.PostWebMessageAsJson(wide(&v.to_string()).p()); } }
pub fn navegar(w: &ICoreWebView2, u: &str) { unsafe { let _ = w.Navigate(wide(u).p()); } }
pub fn mostrar_html(w: &ICoreWebView2, h: &str) { unsafe { let _ = w.NavigateToString(wide(h).p()); } }
/// Texto de um campo da mensagem da página ("true"/"false" e números também viram texto).
pub fn campo(v: &serde_json::Value, k: &str) -> String {
    match &v[k] { serde_json::Value::String(s) => s.clone(), serde_json::Value::Null => String::new(), x => x.to_string() }
}
