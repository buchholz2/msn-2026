//! Base de todas as janelas (lista, conversa, servidor): moldura própria, vidro do Windows 11 e uma página
//! do servidor dentro, com as regras de segurança do app.
use crate::util::*;
use crate::webview::{campo, enviar, navegar, txt, Web};
use crate::{config, dwm_margens, lista, tela, visor, webview};
use serde_json::{json, Value};
use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::rc::Rc;
use webview2_com::Microsoft::Web::WebView2::Win32::*;
use webview2_com::*;
use windows::core::{w, Interface, BOOL};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Dwm::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::HiDpi::*;
use windows::Win32::UI::Input::KeyboardAndMouse::ReleaseCapture;
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Clone, Copy, PartialEq)]
pub enum Tipo { Lista, Conversa, Servidor }
pub struct Janela {
    pub h: HWND,
    pub tipo: Tipo,
    pub chave: String,
    pub web: RefCell<Option<Web>>,
    url: RefCell<String>,
    encoberta: Cell<bool>,
    vidro_ligado: Cell<bool>,
    antes: Cell<(i32, i32)>,
    tremendo: Cell<bool>,
}
thread_local! {
    static JANELAS: RefCell<HashMap<isize, Rc<Janela>>> = RefCell::default();
    /// Endereço do servidor escolhido pela janela principal (público ou rede local).
    static SERVIDOR: RefCell<String> = RefCell::default();
}
pub fn servidor() -> String { SERVIDOR.with_borrow(String::clone) }
pub fn usar_servidor(s: &str) { SERVIDOR.set(s.into()); }
pub fn mesma_origem(u: &str) -> bool { let o = origem(u); o.is_some() && o == origem(&servidor()) }
fn achar(h: HWND) -> Option<Rc<Janela>> { JANELAS.with_borrow(|m| m.get(&(h.0 as isize)).cloned()) }
pub fn por_chave(c: &str) -> Option<Rc<Janela>> { JANELAS.with_borrow(|m| m.values().find(|j| j.chave == c).cloned()) }
pub fn todas() -> Vec<Rc<Janela>> { JANELAS.with_borrow(|m| m.values().cloned().collect()) }

pub fn dwm(h: HWND, atributo: i32, v: i32) -> bool { unsafe { DwmSetWindowAttribute(h, DWMWINDOWATTRIBUTE(atributo), &v as *const _ as *const _, 4).is_ok() } }
pub fn escala(h: HWND) -> i32 { let d = unsafe { GetDpiForWindow(h) } as i32; if d > 0 { d } else { 96 } }
pub fn escala_principal() -> i32 { unsafe { GetDpiForSystem() as i32 }.max(96) }
pub fn sufixo() -> &'static str { if vidro() { "&vidro=1" } else { "&vidro=0" } }
/// (monitor inteiro, área de trabalho sem a barra de tarefas).
pub fn monitor(m: HMONITOR) -> (RECT, RECT) {
    let mut i = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
    let _ = unsafe { GetMonitorInfoW(m, &mut i) };
    (i.rcMonitor, i.rcWork)
}
pub fn monitor_de(h: HWND) -> HMONITOR { unsafe { MonitorFromWindow(h, MONITOR_DEFAULTTONEAREST) } }
/// Encaixa a janela (x, y, largura, altura) na tela em que ela está.
pub fn caber(x: i32, y: i32, l: i32, a: i32) -> (i32, i32, i32, i32) {
    let t = monitor(unsafe { MonitorFromRect(&RECT { left: x, top: y, right: x + l, bottom: y + a }, MONITOR_DEFAULTTONEAREST) }).1;
    let (l, a) = (l.min(t.right - t.left), a.min(t.bottom - t.top));
    (x.min(t.right - l).max(t.left), y.min(t.bottom - a).max(t.top), l, a)
}
/// Pinta o fundo: preto vira vidro no Windows 11; sem vidro, o azul-escuro do MSN.
fn cor_fundo() -> COLORREF { COLORREF(if vidro() { 0 } else { 0x20100b }) }

fn registrar() {
    thread_local! { static FEITO: Cell<bool> = const { Cell::new(false) }; }
    if FEITO.replace(true) { return; }
    unsafe {
        let c = WNDCLASSEXW {
            cbSize: size_of::<WNDCLASSEXW>() as u32, lpfnWndProc: Some(procedimento), hInstance: GetModuleHandleW(None).unwrap_or_default().into(), lpszClassName: w!("MSN2026"),
            hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(), hIcon: crate::icone(32), hIconSm: crate::icone(16), hbrBackground: CreateSolidBrush(cor_fundo()), ..Default::default()
        };
        RegisterClassExW(&c);
    }
}

/// Abre a janela já carregando `url`. `fundo`: aparece na barra de tarefas piscando, sem roubar o foco.
pub fn abrir(tipo: Tipo, chave: &str, titulo: &str, url: String, (x, y, l, a): (i32, i32, i32, i32), fundo: bool, max: bool) -> Option<Rc<Janela>> {
    registrar();
    // Sem o estilo "barra de título" do Windows (senão ele desenha os botões dele por baixo dos nossos), mas com
    // borda redimensionável, minimizar e maximizar: mantém sombra, cantos arredondados e o "encaixar" nas laterais.
    let estilo = WS_POPUP | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU | WS_CLIPCHILDREN;
    let h = unsafe { CreateWindowExW(WS_EX_APPWINDOW, w!("MSN2026"), wide(titulo).p(), estilo, x, y, l, a, None, None, Some(GetModuleHandleW(None).ok()?.into()), None) }.ok()?;
    let j = Rc::new(Janela { h, tipo, chave: chave.into(), web: RefCell::new(None), url: RefCell::new(url), encoberta: Cell::new(false), vidro_ligado: Cell::new(true), antes: Cell::new((0, 0)), tremendo: Cell::new(false) });
    JANELAS.with_borrow_mut(|m| m.insert(h.0 as isize, j.clone()));
    // A janela nasce "encoberta" (o Windows não desenha, mas para o resto ela está aberta) e só aparece quando a
    // página avisa que já está desenhada — sem retângulo cinza nem tela de login piscando. Se a página não avisar
    // (servidor fora do ar), aparece sozinha depois de 4 s.
    if dwm(h, 13, 1) { j.encoberta.set(true); depois(4000, move || revelar(h)); }
    dwm(h, 33, 2); // cantos arredondados
    if vidro() { dwm_margens(h); dwm(h, 38, 3); }
    dwm(h, 20, 0);
    unsafe {
        let _ = SetWindowPos(h, None, 0, 0, 0, 0, SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
        let _ = ShowWindow(h, if max { SW_SHOWMAXIMIZED } else if fundo { SW_SHOWNOACTIVATE } else { SW_SHOW });
        if !fundo { let _ = SetForegroundWindow(h); }
    }
    let b = std::time::Instant::now();
    webview::criar(h, vidro(), move |r| {
        let Some(j) = achar(h) else { return };
        match r.and_then(|w| { j.preparar(&w)?; Ok(w) }) {
            Ok(w) => {
                *j.web.borrow_mut() = Some(w.clone());
                j.ajustar();
                unsafe { if GetForegroundWindow() == h { let _ = w.ctrl.MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC); } }
                if crate::arg("--dev") { registrar_erro(&format!("(dev) WebView2 pronto em {} ms", b.elapsed().as_millis())); }
                let u = j.url.borrow().clone();
                if !u.is_empty() { navegar(&w.web, &u); }
            }
            Err(e) if j.tipo == Tipo::Lista => lista::sem_webview(&e.message()),
            Err(e) => { registrar_erro(&e.to_string()); mensagem(h, "MSN 2026", &e.message(), MB_ICONERROR); unsafe { let _ = DestroyWindow(h); } }
        }
    });
    Some(j)
}

fn revelar(h: HWND) { if let Some(j) = achar(h) { if j.encoberta.replace(false) { dwm(h, 13, 0); } } }

impl Janela {
    pub fn ir(&self, u: &str) { *self.url.borrow_mut() = u.into(); if let Some(w) = &*self.web.borrow() { navegar(&w.web, u); } }
    pub fn post(&self, v: Value) { if let Some(w) = &*self.web.borrow() { enviar(&w.web, &v); } }
    pub fn maximizada(&self) -> bool { unsafe { IsZoomed(self.h).as_bool() } }
    pub fn com_foco(&self) -> bool { unsafe { GetForegroundWindow() == self.h } }
    /// Posição e tamanho fora do maximizado/minimizado.
    pub fn normal(&self) -> RECT {
        unsafe {
            let mut r = RECT::default();
            if !IsZoomed(self.h).as_bool() && !IsIconic(self.h).as_bool() { let _ = GetWindowRect(self.h, &mut r); return r; }
            let mut p = WINDOWPLACEMENT { length: size_of::<WINDOWPLACEMENT>() as u32, ..Default::default() };
            let _ = GetWindowPlacement(self.h, &mut p);
            // Estas coordenadas não contam a barra de tarefas quando ela fica em cima ou à esquerda.
            let (m, t) = monitor(monitor_de(self.h));
            let (dx, dy, n) = (t.left - m.left, t.top - m.top, p.rcNormalPosition);
            RECT { left: n.left + dx, top: n.top + dy, right: n.right + dx, bottom: n.bottom + dy }
        }
    }
    pub fn trazer(&self) {
        unsafe {
            let _ = ShowWindow(self.h, if IsIconic(self.h).as_bool() { SW_RESTORE } else { SW_SHOW });
            let _ = SetForegroundWindow(self.h);
            let _ = BringWindowToTop(self.h);
        }
    }
    pub fn piscar(&self) { if !self.com_foco() { piscar(self.h, FLASHW_ALL | FLASHW_TIMERNOFG); } }
    pub fn escuro(&self, sim: bool) { dwm(self.h, 20, i32::from(sim)); unsafe { let _ = InvalidateRect(Some(self.h), None, true); } }

    fn ajustar(&self) {
        let Some(w) = self.web.borrow().clone() else { return };
        unsafe {
            let mini = IsIconic(self.h).as_bool();
            let vis = IsWindowVisible(self.h).as_bool();
            if !mini { let mut r = RECT::default(); let _ = GetClientRect(self.h, &mut r); let _ = w.ctrl.SetBounds(r); }
            let mut antes = BOOL(0);
            let _ = w.ctrl.IsVisible(&mut antes);
            if antes.as_bool() != vis { let _ = w.ctrl.SetIsVisible(vis); }
            // Escondida na bandeja ou minimizada: pede ao WebView2 para gastar o mínimo de memória (a página
            // continua rodando e recebendo mensagens; só os caches são enxugados).
            if let Ok(x) = w.web.cast::<ICoreWebView2_19>() {
                let alvo = if vis && !mini { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW };
                let mut atual = COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL;
                if x.MemoryUsageTargetLevel(&mut atual).is_ok() && atual != alvo { let _ = x.SetMemoryUsageTargetLevel(alvo); }
            }
        }
    }

    /// Regras de segurança e avisos da página.
    fn preparar(&self, w: &Web) -> windows::core::Result<()> {
        let h = self.h;
        let mut t = 0i64;
        unsafe {
            let s = w.web.Settings()?;
            s.SetAreDevToolsEnabled(crate::arg("--dev"))?;
            s.SetIsStatusBarEnabled(false)?;
            s.SetIsZoomControlEnabled(true)?;
            if let Ok(s) = s.cast::<ICoreWebView2Settings4>() { s.SetIsGeneralAutofillEnabled(false)?; s.SetIsPasswordAutosaveEnabled(false)?; }
            // "app-region: drag" na barra de título desenhada pela página
            if let Ok(s) = s.cast::<ICoreWebView2Settings9>() { let _ = s.SetIsNonClientRegionSupportEnabled(true); }
            // Câmera, microfone, notificações e área de transferência: só para o servidor do MSN.
            w.web.add_PermissionRequested(&PermissionRequestedEventHandler::create(Box::new(|_, a| {
                let Some(a) = a else { return Ok(()) };
                let mut k = COREWEBVIEW2_PERMISSION_KIND::default();
                a.PermissionKind(&mut k)?;
                let pode = [COREWEBVIEW2_PERMISSION_KIND_CAMERA, COREWEBVIEW2_PERMISSION_KIND_MICROPHONE, COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS, COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ,
                    COREWEBVIEW2_PERMISSION_KIND_MULTIPLE_AUTOMATIC_DOWNLOADS, COREWEBVIEW2_PERMISSION_KIND_AUTOPLAY].contains(&k) && mesma_origem(&txt(|p| a.Uri(p)));
                a.SetState(if pode { COREWEBVIEW2_PERMISSION_STATE_ALLOW } else { COREWEBVIEW2_PERMISSION_STATE_DENY })
            })), &mut t)?;
            w.web.add_NewWindowRequested(&NewWindowRequestedEventHandler::create(Box::new(move |_, a| {
                let Some(a) = a else { return Ok(()) };
                let u = txt(|p| a.Uri(p));
                // Janela em branco: é a tela compartilhada indo para uma janela só dela.
                if u.is_empty() || u == "about:blank" { return visor::abrir(h, a); }
                a.SetHandled(true)?;
                abrir_fora(&u);
                Ok(())
            })), &mut t)?;
            // Links para outros sites abrem no navegador normal, não dentro do app.
            w.web.add_NavigationStarting(&NavigationStartingEventHandler::create(Box::new(|_, a| {
                let Some(a) = a else { return Ok(()) };
                let u = txt(|p| a.Uri(p));
                if mesma_origem(&u) || u.starts_with("about:") || u.starts_with("data:") { return Ok(()); }
                a.SetCancel(true)?;
                abrir_fora(&u);
                Ok(())
            })), &mut t)?;
            w.web.add_WebMessageReceived(&WebMessageReceivedEventHandler::create(Box::new(move |_, a| {
                let Some(a) = a else { return Ok(()) };
                let de = txt(|p| a.Source(p));
                let nosso = mesma_origem(&de);
                if !nosso && !de.starts_with("about:") && !de.starts_with("data:") { return Ok(()); }
                let Ok(v) = serde_json::from_str::<Value>(&txt(|p| a.WebMessageAsJson(p))) else { return Ok(()) };
                let tipo = campo(&v, "type");
                // A página de erro local só pode pedir "tentar de novo" ou "trocar servidor".
                if !nosso && tipo != "retry" && tipo != "trocar" { return Ok(()); }
                // Fora do aviso do WebView2: o que abrir janela ou diálogo aqui não trava o motor.
                depois(0, move || if let Some(j) = achar(h) { j.pedido(&tipo, &v); });
                Ok(())
            })), &mut t)?;
            w.web.add_DocumentTitleChanged(&DocumentTitleChangedEventHandler::create(Box::new(move |w, _| {
                let (Some(w), Some(j)) = (w, achar(h)) else { return Ok(()) };
                let n = txt(|p| w.DocumentTitle(p));
                if j.tipo != Tipo::Lista && !n.trim().is_empty() && !n.starts_with("data:") && !n.starts_with("about:") { let _ = SetWindowTextW(h, wide(&n).p()); }
                Ok(())
            })), &mut t)?;
            if let Ok(w14) = w.web.cast::<ICoreWebView2_14>() {
                w14.add_ServerCertificateErrorDetected(&ServerCertificateErrorDetectedEventHandler::create(Box::new(move |_, a| { if let Some(a) = a { certificado(h, a)?; } Ok(()) })), &mut t)?;
            }
            visor::vigiar_tela_cheia(h, w)?;
            if self.tipo == Tipo::Lista {
                w.web.add_NavigationCompleted(&NavigationCompletedEventHandler::create(Box::new(move |w, a| {
                    let (Some(w), Some(a)) = (w, a) else { return Ok(()) };
                    let (mut ok, mut e) = (BOOL(0), COREWEBVIEW2_WEB_ERROR_STATUS::default());
                    a.IsSuccess(&mut ok)?;
                    a.WebErrorStatus(&mut e)?;
                    if ok.as_bool() { lista::carregou(); return Ok(()); }
                    let onde = txt(|p| w.Source(p));
                    if e == COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED || (!mesma_origem(&onde) && !onde.starts_with("about:")) { return Ok(()); }
                    webview::mostrar_html(&w, &lista::pagina_erro(e.0));
                    revelar(h);
                    Ok(())
                })), &mut t)?;
            }
        }
        Ok(())
    }

    /// Pedidos da página.
    fn pedido(&self, tipo: &str, v: &Value) {
        let h = self.h;
        match tipo {
            "arrastar" => segurar(h, HTCAPTION),
            "redimensionar" => if !self.maximizada() {
                if let Some(l) = [("w", HTLEFT), ("e", HTRIGHT), ("n", HTTOP), ("nw", HTTOPLEFT), ("ne", HTTOPRIGHT), ("s", HTBOTTOM), ("sw", HTBOTTOMLEFT), ("se", HTBOTTOMRIGHT)].iter().find(|x| x.0 == campo(v, "lado")) { segurar(h, l.1); }
            },
            "minimizar" => unsafe { let _ = ShowWindow(h, SW_MINIMIZE); },
            "maximizar" => unsafe { let _ = ShowWindow(h, if self.maximizada() { SW_RESTORE } else { SW_MAXIMIZE }); },
            "fecharJanela" | "fechar" => unsafe { let _ = PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0)); },
            // Dá tempo de o quadro da página chegar à tela antes de mostrar a janela.
            "pronta" => { depois(60, move || revelar(h)); }
            "tema" => {
                let escuro = campo(v, "escuro") == "true";
                self.escuro(escuro);
                if self.tipo == Tipo::Lista { crate::menu::usar_escuro(escuro); }
                // Tema "Sólido": desliga o vidro do Windows (economiza GPU); a página pinta o fundo.
                let liga = campo(v, "vidro") != "false";
                if vidro() && self.vidro_ligado.replace(liga) != liga { dwm(h, 38, if liga { 3 } else { 1 }); }
            }
            // Efeitos por cima do monitor inteiro (winks e "chamar a atenção"), de qualquer janela do app.
            "tremer" => if campo(v, "tela") == "true" && !tela::ocupado() {
                self.aparecer();
                self.piscar();
                depois(160, move || tela::tremer(h)); // dá tempo da janela aparecer na "foto" da tela
            } else { self.tremer(); },
            "telaWink" => {
                let (k, tk) = (campo(v, "key"), campo(v, "token"));
                let tk = if simples(&tk, 0..=64, "") { tk } else { String::new() };
                if !simples(&k, 1..=44, "") || !tela::wink(h, &k, &tk) { self.post(json!({ "type": "telaRecusou", "key": k })); }
                self.piscar();
            }
            "telaParar" => tela::parar(),
            "telaCheia" => visor::tela_cheia(h, campo(v, "sim") == "true"),
            "attention" => self.piscar(),
            "notify" => lista::balao(&campo(v, "title"), &campo(v, "body")),
            "janela" => lista::abrir_janela(&campo(v, "tipo"), &campo(v, "id"), campo(v, "fundo") == "true", &campo(v, "extra")),
            "trazer" => self.trazer(),
            "chamada" => self.chamada(campo(v, "ativa") == "true"),
            _ => if self.tipo == Tipo::Lista { lista::pedido(tipo, v); },
        }
    }
    fn aparecer(&self) { unsafe { if IsIconic(self.h).as_bool() { let _ = ShowWindow(self.h, SW_RESTORE); } else if !IsWindowVisible(self.h).as_bool() { let _ = ShowWindow(self.h, SW_SHOW); } } }

    /// Nudge: sacode a janela de verdade, como o MSN antigo (~0,9 s, diminuindo aos poucos).
    pub fn tremer(&self) {
        self.aparecer();
        if self.maximizada() || self.tremendo.replace(true) { return; }
        let mut r = RECT::default();
        let _ = unsafe { GetWindowRect(self.h, &mut r) };
        passo_tremer(self.h, r.left, r.top, 0);
    }
    /// Em chamada, a janela da conversa alarga para caber o vídeo ao lado (como a webcam do MSN).
    fn chamada(&self, ativa: bool) {
        if self.tipo != Tipo::Conversa || self.maximizada() { return; }
        let (r, e) = (self.normal(), escala(self.h));
        let antes = self.antes.get();
        let (x, y, l, a) = if ativa && antes.0 == 0 {
            self.antes.set((r.right - r.left, r.bottom - r.top));
            (r.left - 220 * e / 96, r.top, r.right - r.left + 440 * e / 96, (r.bottom - r.top).max(560 * e / 96))
        } else if !ativa && antes.0 > 0 {
            self.antes.set((0, 0));
            (r.left + 220 * e / 96, r.top, antes.0, antes.1)
        } else { return };
        let (x, y, l, a) = caber(x, y, l, a);
        let _ = unsafe { SetWindowPos(self.h, None, x, y, l, a, SWP_NOZORDER | SWP_NOACTIVATE) };
    }
    fn guardar_tamanho(&self) {
        let r = self.normal();
        match self.tipo {
            Tipo::Lista => config::set("listaWlm", &format!("{},{},{},{},{}", r.left, r.top, r.right - r.left, r.bottom - r.top, i32::from(self.maximizada()))),
            t => {
                let (l, a) = if self.antes.get().0 > 0 { self.antes.get() } else { (r.right - r.left, r.bottom - r.top) };
                config::set(if t == Tipo::Servidor { "janelaServidor" } else { "conversaWlm" }, &format!("{l},{a}"));
            }
        }
        config::salvar();
    }
    fn minimo(&self) -> (i32, i32) { match self.tipo { Tipo::Lista => (250, 420), Tipo::Conversa => (340, 360), Tipo::Servidor => (420, 420) } }
}

fn passo_tremer(h: HWND, x: i32, y: i32, i: i32) {
    const PASSOS: i32 = 30;
    let Some(j) = achar(h) else { return };
    let f = 1.0 - f64::from(i) / f64::from(PASSOS);
    let (dx, dy) = if i >= PASSOS { (0, 0) } else { ((if i % 2 == 0 { -14.0 } else { 14.0 } * f).round() as i32, (if i % 4 < 2 { -6.0 } else { 6.0 } * f).round() as i32) };
    let _ = unsafe { SetWindowPos(h, None, x + dx, y + dy, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE) };
    if i < PASSOS { depois(30, move || passo_tremer(h, x, y, i + 1)); } else { j.tremendo.set(false); }
}
fn piscar(h: HWND, f: FLASHWINFO_FLAGS) { unsafe { let _ = FlashWindowEx(&FLASHWINFO { cbSize: size_of::<FLASHWINFO>() as u32, hwnd: h, dwFlags: f, uCount: 0, dwTimeout: 0 }); } }
/// Entrega o mouse ao Windows para arrastar ou redimensionar a janela.
fn segurar(h: HWND, onde: u32) {
    unsafe {
        let _ = ReleaseCapture();
        let mut p = POINT::default();
        let _ = GetCursorPos(&mut p);
        SendMessageW(h, WM_NCLBUTTONDOWN, Some(WPARAM(onde as usize)), Some(LPARAM(((p.y << 16) | (p.x & 0xffff)) as isize)));
    }
}

/// Servidor sem domínio usa certificado próprio: aceita só a impressão digital fixada (ou pergunta uma vez).
fn certificado(h: HWND, a: ICoreWebView2ServerCertificateErrorDetectedEventArgs) -> windows::core::Result<()> {
    unsafe {
        if !mesma_origem(&txt(|p| a.RequestUri(p))) { return a.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_CANCEL); }
        let c = a.ServerCertificate()?;
        let pem = txt(|p| c.ToPemEncoding(p));
        let b64: String = pem.lines().filter(|l| !l.starts_with("-----")).collect();
        let fp = hex_mai(&sha256(&de_b64(&b64).unwrap_or_default()));
        let fixo = config::get("certificado");
        if fixo == fp { return a.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_ALWAYS_ALLOW); }
        if !fixo.is_empty() { return a.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_CANCEL); } // diferente do fixado: não confia
        let d = a.GetDeferral()?;
        depois(0, move || {
            let nome = origem(&servidor()).map(|o| o.1).unwrap_or_default();
            let r = mensagem(h, "MSN 2026 — certificado do servidor", &format!("O servidor {nome} usa um certificado próprio (é normal quando ele não tem domínio registrado).\n\nSó confie se foi você ou alguém de confiança que montou esse servidor.\n\nImpressão digital (SHA-256):\n{fp}\n\nConfiar neste servidor?"), MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2);
            if r == IDYES { config::set("certificado", &fp); config::salvar(); }
            let _ = a.SetAction(if r == IDYES { COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_ALWAYS_ALLOW } else { COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_CANCEL });
            let _ = d.Complete();
        });
        Ok(())
    }
}

unsafe extern "system" fn procedimento(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    // A moldura vale desde a criação, antes de a janela estar na nossa lista.
    match m {
        // Tira a barra de título e a borda do Windows, mas mantém sombra, cantos e "encaixar".
        WM_NCCALCSIZE if w.0 != 0 => {
            if IsZoomed(h).as_bool() {
                // Maximizar ocupa a área de trabalho (sem cobrir a barra de tarefas, nem a que se esconde sozinha).
                let p = &mut *(l.0 as *mut NCCALCSIZE_PARAMS);
                let (tudo, t) = monitor(MonitorFromRect(&p.rgrc[0], MONITOR_DEFAULTTONEAREST));
                p.rgrc[0] = t;
                if tudo == t { p.rgrc[0].bottom -= 1; }
            }
            return LRESULT(0);
        }
        // O Windows ainda tenta pintar a barra de título antiga por cima do vidro ao ativar a janela, trocar o
        // título ou o ícone. Como não há moldura, não deixamos.
        WM_NCPAINT => return LRESULT(0),
        WM_NCACTIVATE => return DefWindowProcW(h, m, w, LPARAM(-1)),
        WM_SETTEXT | WM_SETICON if IsWindowVisible(h).as_bool() => {
            let e = GetWindowLongW(h, GWL_STYLE);
            SetWindowLongW(h, GWL_STYLE, e & !(WS_VISIBLE.0 as i32));
            let r = DefWindowProcW(h, m, w, l);
            SetWindowLongW(h, GWL_STYLE, e);
            return r;
        }
        WM_NCHITTEST if !IsZoomed(h).as_bool() && !visor::em_tela_cheia(h) => {
            let mut r = RECT::default();
            let _ = GetWindowRect(h, &mut r);
            let (x, y, b) = (i32::from(l.0 as i16), i32::from((l.0 >> 16) as i16), 7 * escala(h) / 96);
            let (e, d, c, f) = (x < r.left + b, x >= r.right - b, y < r.top + b, y >= r.bottom - b);
            let q = if c && e { HTTOPLEFT } else if c && d { HTTOPRIGHT } else if f && e { HTBOTTOMLEFT } else if f && d { HTBOTTOMRIGHT } else if e { HTLEFT } else if d { HTRIGHT } else if c { HTTOP } else if f { HTBOTTOM } else { HTCLIENT };
            return LRESULT(q as isize);
        }
        _ => {}
    }
    let Some(j) = achar(h) else { return DefWindowProcW(h, m, w, l) };
    match m {
        WM_GETMINMAXINFO => {
            let (i, e, (a, b)) = (&mut *(l.0 as *mut MINMAXINFO), escala(h), j.minimo());
            i.ptMinTrackSize = POINT { x: a * e / 96, y: b * e / 96 };
            return LRESULT(0);
        }
        WM_SIZE => j.ajustar(),
        WM_SHOWWINDOW => { depois(0, move || if let Some(j) = achar(h) { j.ajustar(); }); }
        WM_MOVE => if let Some(w) = &*j.web.borrow() { let _ = w.ctrl.NotifyParentWindowPositionChanged(); },
        WM_DPICHANGED => {
            let r = &*(l.0 as *const RECT);
            let _ = SetWindowPos(h, None, r.left, r.top, r.right - r.left, r.bottom - r.top, SWP_NOZORDER | SWP_NOACTIVATE);
            return LRESULT(0);
        }
        WM_ACTIVATE if w.0 & 0xffff != 0 => piscar(h, FLASHW_STOP),
        WM_SETFOCUS => { let x = j.web.borrow().clone(); if let Some(x) = x { let _ = x.ctrl.MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC); } return LRESULT(0); }
        WM_CLOSE => {
            // Fechar a lista no X manda para a bandeja, como o MSN antigo. Sair de verdade é pelo menu da bandeja.
            if j.tipo == Tipo::Lista && !lista::saindo() { let _ = ShowWindow(h, SW_HIDE); lista::foi_para_bandeja(); return LRESULT(0); }
            visor::tela_cheia(h, false);
            j.guardar_tamanho();
            let _ = DestroyWindow(h);
            return LRESULT(0);
        }
        WM_ENDSESSION if w.0 != 0 => j.guardar_tamanho(),
        WM_DESTROY => {
            let x = j.web.borrow_mut().take();
            if let Some(x) = x { let _ = x.ctrl.Close(); }
            JANELAS.with_borrow_mut(|m| m.remove(&(h.0 as isize)));
            if j.tipo == Tipo::Lista { lista::fim(); } else { lista::avisar_janelas(); }
            return LRESULT(0);
        }
        _ => if let Some(r) = (j.tipo == Tipo::Lista).then(|| lista::bandeja(m, l)).flatten() { return r; },
    }
    DefWindowProcW(h, m, w, l)
}
