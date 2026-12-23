//! Jogos dentro da conversa: o servidor guarda o tabuleiro e confere cada jogada.
use crate::js::sortear;

const VELHA: [[usize; 3]; 8] = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/// `Some("x"|"o")` ganhou, `Some("empate")` acabou, `None` continua.
pub fn fim_da_velha(t: &[u8]) -> Option<&'static str> {
    for [a, b, c] in VELHA { if t[a] != b'.' && t[a] == t[b] && t[b] == t[c] { return Some(if t[a] == b'x' { "x" } else { "o" }); } }
    if t.contains(&b'.') { None } else { Some("empate") }
}

// Caça-Bandeiras: 12×12 casas, 25 bandeiras escondidas; quem achar 13 primeiro ganha.
// Achou bandeira = ponto e joga de novo; casa vazia = mostra o número e passa a vez.
const LADO: usize = 12;
pub const CASAS: usize = LADO * LADO;
const MINAS: usize = 25;
pub const VENCE: i64 = 13;
fn vizinhos(i: usize) -> impl Iterator<Item = usize> {
    let (r, c) = ((i / LADO) as i32, (i % LADO) as i32);
    (-1..=1).flat_map(move |dr| (-1..=1).map(move |dc| (r + dr, c + dc, dr != 0 || dc != 0)))
        .filter(|&(r, c, outro)| outro && (0..LADO as i32).contains(&r) && (0..LADO as i32).contains(&c)).map(|(r, c, _)| (r as usize) * LADO + c as usize)
}
pub fn novas_minas() -> String {
    let mut casas: Vec<usize> = (0..CASAS).collect();
    for i in (1..CASAS).rev() { casas.swap(i, sortear(0, i as u32 + 1) as usize); }
    let mut m = vec![b'0'; CASAS];
    for i in &casas[..MINAS] { m[*i] = b'1'; }
    String::from_utf8(m).unwrap()
}
/// Abre uma casa. Devolve `true` se era bandeira.
pub fn abrir(abertas: &mut [u8], minas: &[u8], pos: usize, quem: u8) -> bool {
    if minas[pos] == b'1' { abertas[pos] = quem; return true; }
    let mut fila = vec![pos];
    while let Some(i) = fila.pop() {
        if abertas[i] != b'.' { continue; }
        let n = vizinhos(i).filter(|v| minas[*v] == b'1').count() as u8;
        abertas[i] = b'0' + n;
        if n == 0 { fila.extend(vizinhos(i).filter(|v| abertas[*v] == b'.')); }
    }
    false
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn velha() {
        assert_eq!(fim_da_velha(b"xxx.o.o.."), Some("x"));
        assert_eq!(fim_da_velha(b"xoxxoxoxo"), Some("empate"));
        assert_eq!(fim_da_velha(b"........."), None);
    }
    #[test]
    fn bandeiras() {
        assert_eq!(novas_minas().bytes().filter(|b| *b == b'1').count(), MINAS);
        assert_eq!(vizinhos(0).count(), 3);
        let mut m = vec![b'0'; CASAS];
        m[0] = b'1';
        let mut ab = vec![b'.'; CASAS];
        assert!(!abrir(&mut ab, &m, 143, b'x'));
        assert_eq!((ab[0], ab[1], ab[143]), (b'.', b'1', b'0'));
        assert!(abrir(&mut ab, &m, 0, b'o'));
    }
}
