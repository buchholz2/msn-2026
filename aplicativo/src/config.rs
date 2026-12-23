//! Configuração simples em texto ("chave=valor"), guardada na pasta de dados (mesmo arquivo da versão anterior).
use crate::util::dados;
use std::sync::Mutex;

static VALORES: Mutex<Vec<(String, String)>> = Mutex::new(vec![]);
fn v() -> std::sync::MutexGuard<'static, Vec<(String, String)>> { VALORES.lock().unwrap_or_else(|e| e.into_inner()) }

pub fn carregar() {
    let t = std::fs::read_to_string(dados().join("config.txt")).unwrap_or_default();
    *v() = t.trim_start_matches('\u{feff}').lines().filter(|l| !l.starts_with('#')).filter_map(|l| l.split_once('=')).map(|(k, x)| (k.trim().into(), x.trim().into())).collect();
}
pub fn get(k: &str) -> String { v().iter().find(|(c, _)| c == k).map(|(_, x)| x.clone()).unwrap_or_default() }
pub fn set(k: &str, x: &str) {
    let mut v = v();
    match v.iter_mut().find(|(c, _)| c == k) { Some(p) => p.1 = x.into(), None => v.push((k.into(), x.into())) }
}
pub fn salvar() {
    let mut t = String::from("# Configuração do MSN 2026 (pode apagar para começar do zero)\r\n");
    for (k, x) in v().iter() { t += &format!("{k}={x}\r\n"); }
    let _ = std::fs::write(dados().join("config.txt"), t);
}
pub fn inteiros(k: &str) -> Vec<i32> { get(k).split(',').map(|x| x.trim().parse().unwrap_or(-1)).collect() }
pub fn servidores() -> Vec<String> { get("servidor").split(' ').filter(|s| !s.is_empty()).map(String::from).collect() }
