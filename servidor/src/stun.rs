//! STUN mínimo (RFC 5389, só "Binding"): responde "seu IP e porta vistos daqui são X" para as chamadas
//! e os arquivos irem direto entre os computadores. Nenhum áudio, vídeo ou arquivo passa por aqui.
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};

const MAGIC: [u8; 4] = [0x21, 0x12, 0xa4, 0x42];

fn atributo(saida: &mut Vec<u8>, tipo: u16, valor: &[u8]) {
    saida.extend(tipo.to_be_bytes());
    saida.extend((valor.len() as u16).to_be_bytes());
    saida.extend(valor);
    saida.resize(saida.len().div_ceil(4) * 4, 0);
}

/// Resposta para um pedido Binding; `None` se a mensagem não for um pedido válido.
pub fn resposta(msg: &[u8], de: SocketAddr) -> Option<Vec<u8>> {
    if msg.len() < 20 || msg[..2] != [0, 1] || msg[4..8] != MAGIC { return None; }
    let tid = &msg[8..20];
    let porta = de.port() ^ 0x2112;
    let mut v = vec![0];
    match de.ip().to_canonical() {
        IpAddr::V4(ip) => {
            v.push(1);
            v.extend(porta.to_be_bytes());
            v.extend(ip.octets().iter().zip(MAGIC).map(|(a, b)| a ^ b));
        }
        IpAddr::V6(ip) => {
            v.push(2);
            v.extend(porta.to_be_bytes());
            v.extend(ip.octets().iter().zip(MAGIC.iter().chain(tid)).map(|(a, b)| a ^ b));
        }
    }
    let mut corpo = vec![];
    atributo(&mut corpo, 0x0020, &v);
    atributo(&mut corpo, 0x8022, b"MSN 2026");
    let mut out = vec![1, 1];
    out.extend((corpo.len() as u16).to_be_bytes());
    out.extend(MAGIC);
    out.extend(tid);
    out.extend(corpo);
    Some(out)
}

fn abrir(addr: SocketAddr) -> std::io::Result<tokio::net::UdpSocket> {
    use socket2::{Domain, Socket, Type};
    let s = Socket::new(Domain::for_address(addr), Type::DGRAM, None)?;
    if addr.is_ipv6() { s.set_only_v6(true)?; }
    s.set_nonblocking(true)?;
    s.bind(&addr.into())?;
    tokio::net::UdpSocket::from_std(s.into())
}

pub fn iniciar(porta: u16) {
    for ip in [IpAddr::V4(Ipv4Addr::UNSPECIFIED), IpAddr::V6(Ipv6Addr::UNSPECIFIED)] {
        let s = match abrir(SocketAddr::new(ip, porta)) {
            Ok(s) => s,
            Err(e) => {
                if ip.is_ipv4() { eprintln!("  (STUN na porta UDP {porta} não iniciou: {e})"); }
                continue;
            }
        };
        tokio::spawn(async move {
            let mut buf = [0u8; 1500];
            loop {
                match s.recv_from(&mut buf).await {
                    Ok((n, de)) => if let Some(r) = resposta(&buf[..n], de) { let _ = s.send_to(&r, de).await; },
                    // No Windows, um "porta inacessível" do outro lado chega aqui como erro: segue ouvindo.
                    Err(_) => tokio::time::sleep(std::time::Duration::from_millis(20)).await,
                }
            }
        });
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn devolve_o_endereco_visto() {
        let mut m = vec![0, 1, 0, 0];
        m.extend(MAGIC);
        m.extend([7u8; 12]);
        let r = resposta(&m, "192.0.2.1:32853".parse().unwrap()).unwrap();
        // valores do exemplo da RFC 5769 (mesmo IP e porta)
        assert_eq!(&r[20..32], &[0, 0x20, 0, 8, 0, 1, 0xa1, 0x47, 0xe1, 0x12, 0xa6, 0x43]);
        assert!(resposta(b"oi", "192.0.2.1:1".parse().unwrap()).is_none());
    }
}
