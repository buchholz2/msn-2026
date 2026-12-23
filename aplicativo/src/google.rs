//! Entrar com o Google: o Google não aceita login dentro de WebView, então abrimos o navegador do sistema e
//! esperamos a resposta num endereço só deste PC (127.0.0.1, porta aleatória) — RFC 8252. O "n" aleatório
//! garante que só o pedido que ESTE app abriu é aceito.
use crate::util::*;
use std::io::{Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{Duration, Instant};

static VEZ: AtomicU32 = AtomicU32::new(0);
pub fn entrar(servidor: &str, vincular: &str) {
    let vez = VEZ.fetch_add(1, Ordering::SeqCst) + 1; // um pedido novo encerra o anterior
    let Ok(escuta) = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)) else { return };
    let Ok(porta) = escuta.local_addr().map(|a| a.port()) else { return };
    if escuta.set_nonblocking(true).is_err() { return; }
    let n = aleatorio();
    let extra = if simples(vincular, 8..=64, "") { format!("&vincular={vincular}") } else { String::new() };
    abrir_fora(&format!("{servidor}/api/google/inicio?porta={porta}&n={n}{extra}"));
    std::thread::spawn(move || {
        let inicio = Instant::now();
        while inicio.elapsed() < Duration::from_secs(300) && VEZ.load(Ordering::SeqCst) == vez {
            match escuta.accept() {
                Ok((c, _)) => if let Some(t) = atender(c, &n) { na_ui(move || crate::lista::google_voltou(&t, &n)); return; },
                Err(_) => std::thread::sleep(Duration::from_millis(100)),
            }
        }
    });
}
fn atender(mut c: TcpStream, n: &str) -> Option<String> {
    c.set_nonblocking(false).ok()?;
    c.set_read_timeout(Some(Duration::from_secs(5))).ok()?;
    c.set_write_timeout(Some(Duration::from_secs(5))).ok()?;
    let (mut b, mut lidos) = ([0u8; 4096], 0);
    while lidos < b.len() && !b[..lidos].contains(&b'\n') { match c.read(&mut b[lidos..]) { Ok(0) | Err(_) => break, Ok(k) => lidos += k } }
    let linha = String::from_utf8_lossy(&b[..lidos]);
    let volta = ler_volta(linha.lines().next().unwrap_or(""));
    let ticket = volta.as_ref().filter(|(_, x)| x == n).map(|(t, _)| t.clone());
    let corpo = format!("<!doctype html><meta charset=utf-8><title>MSN 2026</title><body style=\"margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e7eef8;font:16px 'Segoe UI',sans-serif;text-align:center\"><div>{}</div>",
        if ticket.is_some() { "<h1 style=\"font-size:22px\">Pronto! ✔</h1><p style=\"color:#9fb0c6\">Pode fechar esta aba e voltar para o MSN 2026.</p>" } else { "<h1 style=\"font-size:22px\">Hmm…</h1><p style=\"color:#9fb0c6\">Este link não é deste MSN 2026.</p>" });
    let _ = write!(c, "HTTP/1.1 {}\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{corpo}", if volta.is_some() { "200 OK" } else { "404 Not Found" }, corpo.len());
    ticket
}
/// "GET /msn-google?t=<ticket>&n=<n> HTTP/1.1" → (ticket, n)
fn ler_volta(l: &str) -> Option<(String, String)> {
    let (t, n) = l.strip_prefix("GET /msn-google?t=")?.split_once(" HTTP/1.")?.0.split_once("&n=")?;
    (simples(t, 8..=64, "") && simples(n, 16..=64, "")).then(|| (t.into(), n.into()))
}
#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn so_a_volta_certa() {
        assert_eq!(ler_volta("GET /msn-google?t=abcdefgh&n=0123456789abcdef HTTP/1.1"), Some(("abcdefgh".into(), "0123456789abcdef".into())));
        assert_eq!(ler_volta("GET /outra?t=abcdefgh&n=0123456789abcdef HTTP/1.1"), None);
        assert_eq!(ler_volta("GET /msn-google?t=<x>&n=0123456789abcdef HTTP/1.1"), None);
    }
}
