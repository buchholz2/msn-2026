//! Certificado próprio para a rede local. Câmera e microfone só funcionam em https (ou em localhost).
use crate::config::{Config, DIA};
use crate::js::{agora, str_nulo};
use serde_json::{json, Value};
use std::error::Error;
use std::sync::Arc;
use tokio_rustls::rustls::{crypto::ring, pki_types::CertificateDer, pki_types::PrivateKeyDer, ServerConfig};

pub fn ips_locais() -> Vec<String> {
    let mut v: Vec<_> = if_addrs::get_if_addrs().unwrap_or_default().into_iter().filter(|i| !i.is_loopback() && i.ip().is_ipv4()).map(|i| i.ip().to_string()).collect();
    v.sort();
    v.dedup();
    v
}

pub fn tls(cfg: &Config) -> Result<Arc<ServerConfig>, Box<dyn Error>> {
    let dir = cfg.dados.join("cert");
    let extra = cfg.cert_extra.join(",");
    let meta: Value = std::fs::read(dir.join("meta.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    // Só refaz se vencer ou se os nomes extras mudarem. Mudança de IP da rede local NÃO refaz: o app de
    // Windows fixa a impressão digital, então o certificado precisa ser estável.
    let serve = str_nulo(meta.get("extra")) == extra && meta["expires"].as_f64().unwrap_or(0.0) > (agora() + 30 * DIA) as f64;
    if !serve || !dir.join("key.pem").is_file() || !dir.join("cert.pem").is_file() { gerar(cfg, &dir, &extra)?; }
    let certs: Vec<CertificateDer> = rustls_pemfile::certs(&mut &std::fs::read(dir.join("cert.pem"))?[..]).collect::<Result<_, _>>()?;
    let chave: PrivateKeyDer = rustls_pemfile::private_key(&mut &std::fs::read(dir.join("key.pem"))?[..])?.ok_or("chave do certificado ilegível")?;
    #[allow(deprecated)] // rede local, certificado próprio: o ring é menor e compila em qualquer lugar
    let mut c = ServerConfig::builder_with_provider(Arc::new(ring::default_provider())).with_safe_default_protocol_versions()?.with_no_client_auth().with_single_cert(certs, chave)?;
    c.alpn_protocols = vec![b"http/1.1".to_vec()];
    Ok(Arc::new(c))
}

fn gerar(cfg: &Config, dir: &std::path::Path, extra: &str) -> Result<(), Box<dyn Error>> {
    use chrono::Datelike;
    use rcgen::{CertificateParams, DnType, ExtendedKeyUsagePurpose, KeyPair, KeyUsagePurpose};
    let ips = ips_locais();
    let mut nomes = vec!["localhost".to_string(), "127.0.0.1".into()];
    nomes.extend(ips.iter().chain(&cfg.cert_extra).cloned());
    let mut p = CertificateParams::new(nomes)?;
    p.distinguished_name.push(DnType::CommonName, "MSN 2026 (local)");
    p.key_usages = vec![KeyUsagePurpose::DigitalSignature];
    p.extended_key_usages = vec![ExtendedKeyUsagePurpose::ServerAuth];
    let (hoje, fim) = (chrono::Utc::now() - chrono::Days::new(1), chrono::Utc::now() + chrono::Days::new(730));
    p.not_before = rcgen::date_time_ymd(hoje.year(), hoje.month() as u8, hoje.day() as u8);
    p.not_after = rcgen::date_time_ymd(fim.year(), fim.month() as u8, fim.day() as u8);
    let k = KeyPair::generate()?;
    let c = p.self_signed(&k)?;
    std::fs::create_dir_all(dir)?;
    crate::estado::gravar_segredo(&dir.join("key.pem"), k.serialize_pem().as_bytes());
    std::fs::write(dir.join("cert.pem"), c.pem())?;
    std::fs::write(dir.join("meta.json"), json!({ "ips": ips, "extra": extra, "expires": fim.timestamp_millis() }).to_string())?;
    Ok(())
}
