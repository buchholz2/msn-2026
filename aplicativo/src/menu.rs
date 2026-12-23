//! Menu da bandeja no estilo do Windows 11 (desenhado aqui mesmo: leve, sem navegador): cantos arredondados,
//! linha selecionada em "pílula", bolinhas de status e tema claro/escuro igual ao do app.
use crate::janela::{dwm, monitor};
use crate::util::*;
use std::cell::{Cell, RefCell};
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::Graphics::GdiPlus::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use std::result::Result::Ok;
use windows::Win32::UI::Controls::WM_MOUSELEAVE;
use windows::Win32::UI::HiDpi::GetDpiForMonitor;
use windows::Win32::UI::HiDpi::MDT_EFFECTIVE_DPI;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Clone, Copy)]
pub enum Acao { Abrir, Status(&'static str), Atualizar, Trocar, Sair, Apagar }
pub enum Item { Cabecalho(String, String), Linha, Opcao { texto: String, icone: &'static str, cor: Option<u32>, anel: bool, marcado: bool, perigo: bool, acao: Acao } }
impl Item {
    fn altura(&self) -> i32 { match self { Item::Cabecalho(..) => 54, Item::Linha => 11, _ => 34 } }
    fn acao(&self) -> Option<Acao> { match self { Item::Cabecalho(..) => Some(Acao::Abrir), Item::Linha => None, Item::Opcao { acao, .. } => Some(*acao) } }
}
struct Aberto { h: HWND, itens: Vec<Item>, sel: Option<usize>, dpi: i32 }
thread_local! {
    static ABERTO: RefCell<Option<Aberto>> = const { RefCell::new(None) };
    static ESCURO: Cell<bool> = const { Cell::new(false) };
}
pub fn usar_escuro(e: bool) { ESCURO.set(e); }
const LARGURA: i32 = 290;

struct Cores { fundo: u32, linha: u32, selecao: u32, texto: u32, suave: u32, perigo: u32, destaque: u32 }
fn cores() -> Cores {
    if ESCURO.get() { Cores { fundo: 0x27282c, linha: 0x3e4046, selecao: 0x3a3c43, texto: 0xf2f4f8, suave: 0x9ea4b0, perigo: 0xff7676, destaque: 0x6e95ff } }
    else { Cores { fundo: 0xfbfbfd, linha: 0xe4e6ec, selecao: 0xeceff6, texto: 0x161920, suave: 0x68707e, perigo: 0xc42b32, destaque: 0x2f6bff } }
}
fn bgr(c: u32) -> u32 { (c & 0xff) << 16 | (c & 0xff00) | c >> 16 }

/// Escreve numa linha só, centralizado na vertical, com "…" se não couber. `cor` em BGR (como o GDI usa).
pub fn texto(dc: HDC, t: &str, mut r: RECT, px: i32, negrito: bool, cor: u32) { escrever(dc, t, &mut r, px, negrito, cor, w!("Segoe UI"), DT_LEFT); }
#[allow(clippy::too_many_arguments)]
fn escrever(dc: HDC, t: &str, r: &mut RECT, px: i32, negrito: bool, cor: u32, fonte: PCWSTR, onde: DRAW_TEXT_FORMAT) {
    unsafe {
        let f = CreateFontW(-px, 0, 0, 0, if negrito { 700 } else { 400 }, 0, 0, 0, DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, 0, fonte);
        let antes = SelectObject(dc, f.into());
        SetBkMode(dc, TRANSPARENT);
        SetTextColor(dc, COLORREF(cor));
        let mut v: Vec<u16> = t.encode_utf16().collect();
        DrawTextW(dc, &mut v, r, onde | DT_SINGLELINE | DT_VCENTER | DT_END_ELLIPSIS | DT_NOPREFIX);
        SelectObject(dc, antes);
        let _ = DeleteObject(f.into());
    }
}
fn iniciar_gdiplus() {
    thread_local! { static FEITO: Cell<bool> = const { Cell::new(false) }; }
    if FEITO.replace(true) { return; }
    let mut t = 0;
    unsafe { GdiplusStartup(&mut t, &GdiplusStartupInput { GdiplusVersion: 1, ..Default::default() }, std::ptr::null_mut()); }
}
/// Formas com bordas suaves (GDI+).
struct Pincel(*mut GpGraphics);
impl Pincel {
    fn novo(dc: HDC) -> Pincel { let mut g = std::ptr::null_mut(); unsafe { GdipCreateFromHDC(dc, &mut g); GdipSetSmoothingMode(g, SmoothingModeAntiAlias); } Pincel(g) }
    fn pilula(&self, x: f32, y: f32, l: f32, a: f32, r: f32, cor: u32) {
        let d = r * 2.0;
        unsafe {
            let (mut p, mut b) = (std::ptr::null_mut(), std::ptr::null_mut());
            GdipCreatePath(FillModeAlternate, &mut p);
            GdipAddPathArc(p, x, y, d, d, 180.0, 90.0);
            GdipAddPathArc(p, x + l - d, y, d, d, 270.0, 90.0);
            GdipAddPathArc(p, x + l - d, y + a - d, d, d, 0.0, 90.0);
            GdipAddPathArc(p, x, y + a - d, d, d, 90.0, 90.0);
            GdipClosePathFigure(p);
            GdipCreateSolidFill(0xff00_0000 | cor, &mut b);
            GdipFillPath(self.0, b as *mut _, p);
            GdipDeleteBrush(b as *mut _);
            GdipDeletePath(p);
        }
    }
    fn bolinha(&self, x: f32, y: f32, d: f32, cor: u32, anel: Option<f32>) {
        unsafe {
            if let Some(e) = anel {
                let mut p = std::ptr::null_mut();
                GdipCreatePen1(0xff00_0000 | cor, e, UnitPixel, &mut p);
                GdipDrawEllipse(self.0, p, x, y, d, d);
                GdipDeletePen(p);
            } else {
                let mut b = std::ptr::null_mut();
                GdipCreateSolidFill(0xff00_0000 | cor, &mut b);
                GdipFillEllipse(self.0, b as *mut _, x, y, d, d);
                GdipDeleteBrush(b as *mut _);
            }
        }
    }
}
impl Drop for Pincel { fn drop(&mut self) { unsafe { GdipDeleteGraphics(self.0); } } }

fn desenhar(dc: HDC, itens: &[Item], sel: Option<usize>, dpi: i32) {
    let (c, p) = (cores(), |x: i32| x * dpi / 96);
    let f = |x: f32| x * dpi as f32 / 96.0;
    let largura = p(LARGURA);
    let total: i32 = itens.iter().map(|i| p(i.altura())).sum::<i32>() + p(10);
    unsafe { let b = CreateSolidBrush(COLORREF(bgr(c.fundo))); FillRect(dc, &RECT { left: 0, top: 0, right: largura, bottom: total }, b); let _ = DeleteObject(b.into()); }
    let mut y = p(5);
    for (n, it) in itens.iter().enumerate() {
        let a = p(it.altura());
        let g = Pincel::novo(dc);
        let perigo = matches!(it, Item::Opcao { perigo: true, .. });
        if sel == Some(n) {
            g.pilula(f(5.0), y as f32 + f(1.0), largura as f32 - f(10.0), a as f32 - f(2.0), f(6.0), c.selecao);
            // Tracinho de destaque à esquerda, como no Windows 11
            g.pilula(f(5.0), y as f32 + a as f32 / 2.0 - f(8.0), f(3.0), f(16.0), f(1.5), if perigo { c.perigo } else { c.destaque });
        }
        let linha = |x: i32, t: i32, b: i32, d: i32| RECT { left: p(x), top: y + p(t), right: largura - p(d), bottom: y + p(b) };
        match it {
            Item::Linha => { let m = (y + a / 2) as f32; g.pilula(f(14.0), m, largura as f32 - f(28.0), 1.0, 0.5, c.linha); }
            Item::Cabecalho(t, s) => {
                drop(g);
                unsafe { let _ = DrawIconEx(dc, p(16), y + p(13), crate::icone(p(28)), p(28), p(28), 0, None, DI_NORMAL); }
                texto(dc, t, linha(54, 8, 28, 12), p(14), true, bgr(c.texto));
                texto(dc, s, linha(54, 27, 45, 12), p(12), false, bgr(c.suave));
            }
            Item::Opcao { texto: t, icone, cor, anel, marcado, .. } => {
                if let Some(k) = cor { let m = y as f32 + a as f32 / 2.0; if *anel { g.bolinha(f(22.0), m - f(4.0), f(8.0), *k, Some(f(2.0))); } else { g.bolinha(f(21.0), m - f(5.0), f(10.0), *k, None); } }
                drop(g);
                if cor.is_none() { let mut r = linha(14, 0, 34, LARGURA - 38); escrever(dc, icone, &mut r, p(15), false, bgr(if perigo { c.perigo } else { c.suave }), w!("Segoe MDL2 Assets"), DT_CENTER); }
                texto(dc, t, linha(46, 0, 34, if *marcado { 40 } else { 12 }), p(13), false, bgr(if perigo { c.perigo } else { c.texto }));
                if *marcado { let mut r = linha(LARGURA - 40, 0, 34, 16); escrever(dc, "\u{e73e}", &mut r, p(14), false, bgr(c.destaque), w!("Segoe MDL2 Assets"), DT_CENTER); }
            }
        }
        y += a;
    }
}

pub fn abrir(itens: Vec<Item>) {
    fechar();
    iniciar_gdiplus();
    unsafe {
        let i = GetModuleHandleW(None).unwrap_or_default();
        let c = WNDCLASSW { style: CS_DROPSHADOW, lpfnWndProc: Some(procedimento), hInstance: i.into(), lpszClassName: w!("MSN2026-menu"), hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(), ..Default::default() };
        RegisterClassW(&c);
        let mut p = POINT::default();
        let _ = GetCursorPos(&mut p);
        let m = MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST);
        let (mut dx, mut dy) = (96, 96);
        let _ = GetDpiForMonitor(m, MDT_EFFECTIVE_DPI, &mut dx, &mut dy);
        let (dpi, t) = (dx as i32, monitor(m).1);
        let (l, a) = (LARGURA * dpi / 96, itens.iter().map(|i| i.altura() * dpi / 96).sum::<i32>() + 10 * dpi / 96);
        let (x, y) = ((p.x - l).max(t.left + 4).min(t.right - l - 4), (p.y - a).max(t.top + 4).min(t.bottom - a - 4));
        let Ok(h) = CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_TOPMOST, c.lpszClassName, w!("MSN 2026"), WS_POPUP, x, y, l, a, None, None, Some(i.into()), None) else { return };
        ABERTO.set(Some(Aberto { h, itens, sel: None, dpi }));
        dwm(h, 33, 2);
        dwm(h, 20, i32::from(ESCURO.get()));
        let _ = ShowWindow(h, SW_SHOW);
        let _ = SetForegroundWindow(h);
    }
}
fn fechar() { if let Some(a) = ABERTO.take() { unsafe { let _ = DestroyWindow(a.h); } } }
fn escolher(n: Option<usize>) {
    let a = ABERTO.with_borrow(|a| a.as_ref().and_then(|a| a.itens.get(n?)?.acao()));
    if let Some(a) = a { fechar(); depois(0, move || crate::lista::acao(a)); }
}
fn selecionar(n: Option<usize>) { ABERTO.with_borrow_mut(|a| if let Some(a) = a { if a.sel != n { a.sel = n; unsafe { let _ = InvalidateRect(Some(a.h), None, false); } } }); }
fn em(y: i32) -> Option<usize> {
    ABERTO.with_borrow(|a| {
        let a = a.as_ref()?;
        let mut t = 5 * a.dpi / 96;
        a.itens.iter().position(|i| { let d = t; t += i.altura() * a.dpi / 96; y >= d && y < t }).filter(|n| a.itens[*n].acao().is_some())
    })
}
fn andar(passo: isize) {
    let novo = ABERTO.with_borrow(|a| {
        let a = a.as_ref()?;
        let n = a.itens.len() as isize;
        let mut i = a.sel.map_or(if passo > 0 { -1 } else { n }, |s| s as isize);
        for _ in 0..n { i = (i + passo).rem_euclid(n); if a.itens[i as usize].acao().is_some() { return Some(i as usize); } }
        None
    });
    selecionar(novo);
}
unsafe extern "system" fn procedimento(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match m {
        WM_ERASEBKGND => return LRESULT(1),
        WM_PAINT => {
            let mut ps = PAINTSTRUCT::default();
            let dc = BeginPaint(h, &mut ps);
            let mut r = RECT::default();
            let _ = GetClientRect(h, &mut r);
            // Desenha fora da tela e copia de uma vez (sem piscar).
            let mem = CreateCompatibleDC(Some(dc));
            let b = CreateCompatibleBitmap(dc, r.right, r.bottom);
            let antes = SelectObject(mem, b.into());
            ABERTO.with_borrow(|a| if let Some(a) = a { desenhar(mem, &a.itens, a.sel, a.dpi); });
            let _ = BitBlt(dc, 0, 0, r.right, r.bottom, Some(mem), 0, 0, SRCCOPY);
            SelectObject(mem, antes);
            let _ = DeleteObject(b.into());
            let _ = DeleteDC(mem);
            let _ = EndPaint(h, &ps);
            return LRESULT(0);
        }
        WM_MOUSEMOVE => {
            selecionar(em(i32::from((l.0 >> 16) as i16)));
            let _ = TrackMouseEvent(&mut TRACKMOUSEEVENT { cbSize: size_of::<TRACKMOUSEEVENT>() as u32, dwFlags: TME_LEAVE, hwndTrack: h, dwHoverTime: 0 });
        }
        WM_MOUSELEAVE => selecionar(None),
        WM_LBUTTONUP => escolher(em(i32::from((l.0 >> 16) as i16))),
        WM_KEYDOWN => match VIRTUAL_KEY(w.0 as u16) {
            VK_ESCAPE => fechar(), VK_DOWN => andar(1), VK_UP => andar(-1),
            VK_RETURN | VK_SPACE => escolher(ABERTO.with_borrow(|a| a.as_ref().and_then(|a| a.sel))),
            _ => {}
        },
        WM_ACTIVATE if w.0 & 0xffff == 0 => { depois(0, move || if ABERTO.with_borrow(|a| a.as_ref().is_some_and(|a| a.h == h)) { fechar(); }); }
        _ => return DefWindowProcW(h, m, w, l),
    }
    LRESULT(0)
}

/// Só para conferir o visual: grava uma imagem do menu (MSN2026.exe --previa-menu=arquivo.png [--escuro]).
pub fn previa(arquivo: &str, escuro: bool) {
    iniciar_gdiplus();
    usar_escuro(escuro);
    let itens = crate::lista::itens();
    let (dpi, png) = (144, windows::core::GUID::from_u128(0x557cf406_1a04_11d3_9a73_0000f81ef32e));
    unsafe {
        let tela = GetDC(None);
        let (l, a) = (LARGURA * dpi / 96, itens.iter().map(|i| i.altura() * dpi / 96).sum::<i32>() + 10 * dpi / 96);
        let (mem, b) = (CreateCompatibleDC(Some(tela)), CreateCompatibleBitmap(tela, l, a));
        let antes = SelectObject(mem, b.into());
        desenhar(mem, &itens, Some(3.min(itens.len() - 1)), dpi);
        SelectObject(mem, antes);
        let mut img = std::ptr::null_mut();
        GdipCreateBitmapFromHBITMAP(b, HPALETTE::default(), &mut img);
        GdipSaveImageToFile(img as *mut _, wide(arquivo).p(), &png, std::ptr::null());
        GdipDisposeImage(img as *mut _);
        let _ = DeleteObject(b.into());
        let _ = DeleteDC(mem);
        ReleaseDC(None, tela);
    }
}
