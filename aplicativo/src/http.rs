//! Pedidos HTTP pelo próprio Windows (WinHTTP): sem levar uma biblioteca de TLS dentro do .exe.
//! Certificado válido passa; certificado próprio só se for o fixado no app (servidor da rede local).
use crate::util::*;
use windows::core::{w, PCWSTR};
use windows::Win32::Networking::WinHttp::*;
use windows::Win32::Security::Cryptography::{CertFreeCertificateContext, CERT_CONTEXT};

struct Alca(*mut core::ffi::c_void);
impl Drop for Alca { fn drop(&mut self) { if !self.0.is_null() { unsafe { let _ = WinHttpCloseHandle(self.0); } } } }
impl Alca { fn nova(p: *mut core::ffi::c_void) -> Option<Alca> { (!p.is_null()).then_some(Alca(p)) } }

pub fn pegar(servidor: &str, caminho: &str, max: usize, ms: i32) -> Option<Vec<u8>> {
    let r = pedir(servidor, caminho, max, ms, false);
    if r.is_some() || crate::config::get("certificado").is_empty() { return r; }
    pedir(servidor, caminho, max, ms, true)
}
fn pedir(servidor: &str, caminho: &str, max: usize, ms: i32, fixado: bool) -> Option<Vec<u8>> {
    let (tls, host, porta) = origem(servidor)?;
    if fixado && !tls { return None; }
    unsafe {
        let s = Alca::nova(WinHttpOpen(wide(&format!("MSN2026/{}", crate::VERSAO)).p(), WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, None, None, 0))?;
        WinHttpSetTimeouts(s.0, ms, ms, ms, ms.max(20_000)).ok()?;
        let c = Alca::nova(WinHttpConnect(s.0, wide(&host).p(), porta, 0))?;
        let r = Alca::nova(WinHttpOpenRequest(c.0, w!("GET"), wide(caminho).p(), None, None, std::ptr::null::<PCWSTR>(), if tls { WINHTTP_FLAG_SECURE } else { Default::default() }))?;
        // Sem seguir redirecionamentos: a resposta vem do próprio servidor ou não vale.
        WinHttpSetOption(Some(r.0), WINHTTP_OPTION_REDIRECT_POLICY, Some(&WINHTTP_OPTION_REDIRECT_POLICY_NEVER.to_ne_bytes())).ok()?;
        if fixado {
            let f = SECURITY_FLAG_IGNORE_UNKNOWN_CA | SECURITY_FLAG_IGNORE_CERT_CN_INVALID | SECURITY_FLAG_IGNORE_CERT_DATE_INVALID | SECURITY_FLAG_IGNORE_CERT_WRONG_USAGE;
            WinHttpSetOption(Some(r.0), WINHTTP_OPTION_SECURITY_FLAGS, Some(&f.to_ne_bytes())).ok()?;
        }
        WinHttpSendRequest(r.0, None, None, 0, 0, 0).ok()?;
        WinHttpReceiveResponse(r.0, std::ptr::null_mut()).ok()?;
        if fixado {
            let mut ctx: *mut CERT_CONTEXT = std::ptr::null_mut();
            let mut n = size_of::<*mut CERT_CONTEXT>() as u32;
            WinHttpQueryOption(r.0, WINHTTP_OPTION_SERVER_CERT_CONTEXT, Some(&mut ctx as *mut _ as *mut _), &mut n).ok()?;
            if ctx.is_null() { return None; }
            let fp = hex_mai(&sha256(std::slice::from_raw_parts((*ctx).pbCertEncoded, (*ctx).cbCertEncoded as usize)));
            let _ = CertFreeCertificateContext(Some(ctx));
            if fp != crate::config::get("certificado") { return None; }
        }
        let (mut cod, mut n) = (0u32, 4u32);
        WinHttpQueryHeaders(r.0, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, None, Some(&mut cod as *mut _ as *mut _), &mut n, std::ptr::null_mut()).ok()?;
        if cod != 200 { return None; }
        let (mut dados, mut buf) = (vec![], vec![0u8; 65536]);
        loop {
            let mut lidos = 0;
            WinHttpReadData(r.0, buf.as_mut_ptr() as *mut _, buf.len() as u32, &mut lidos).ok()?;
            if lidos == 0 { return Some(dados); }
            dados.extend_from_slice(&buf[..lidos as usize]);
            if dados.len() > max { return None; }
        }
    }
}
