//! Regras de senha: as mesmas de public/senha.js (lá é o medidor ao vivo, aqui é quem decide).
use unicode_normalization::UnicodeNormalization;

const COMUNS: &[&str] = &[
    "12345678", "123456789", "1234567890", "87654321", "11111111", "00000000", "12341234", "11223344",
    "password", "password1", "password123", "senha123", "senha1234", "senhasenha", "mudar123", "teste123",
    "qwerty123", "qwertyuiop", "asdfghjkl", "abc12345", "abcd1234", "iloveyou", "admin123", "welcome1",
    "brasil123", "flamengo1", "corinthians", "palmeiras", "msn2026", "msn12345", "msnmessenger", "hotmail123",
];

pub fn sem_acento(s: &str) -> String {
    s.nfd().filter(|c| !('\u{300}'..='\u{36f}').contains(c)).collect::<String>().to_lowercase()
}
fn so_az09(s: &str) -> String { s.chars().filter(|c| c.is_ascii_lowercase() || c.is_ascii_digit()).collect() }

/// `None` = senha boa; `Some(texto)` = o motivo da recusa.
pub fn checar(pw: &str, email: &str, nome: &str) -> Option<String> {
    let tam = crate::js::tam16(pw);
    if tam > 128 { return Some("A senha pode ter no máximo 128 caracteres.".into()); }
    if tam < 16 {
        let mut faltam = vec![];
        if tam < 8 { faltam.push("8 caracteres ou mais".to_string()); }
        for (ok, txt) in [
            (pw.chars().any(char::is_uppercase), "letra maiúscula"),
            (pw.chars().any(char::is_lowercase), "letra minúscula"),
            (pw.chars().any(char::is_numeric), "número"),
            (pw.chars().any(|c| !c.is_alphanumeric()), "caractere especial (! @ # $ % & * …)"),
        ] {
            if !ok { faltam.push(format!("pelo menos 1 {txt}")); }
        }
        if let Some(ultimo) = faltam.pop() {
            let lista = if faltam.is_empty() { ultimo } else { format!("{} e {ultimo}", faltam.join(", ")) };
            return Some(format!("A senha precisa ter {lista}."));
        }
    }
    let limpa = sem_acento(pw);
    let base = so_az09(&limpa);
    if COMUNS.contains(&limpa.as_str()) || COMUNS.contains(&base.as_str()) { return Some("Essa senha é muito comum. Escolha outra.".into()); }
    let cs: Vec<char> = pw.chars().collect();
    if cs.windows(4).any(|w| w.iter().all(|c| *c == w[0])) { return Some("A senha não pode repetir o mesmo caractere 4 vezes seguidas.".into()); }
    let usuario = so_az09(&sem_acento(email.split('@').next().unwrap_or("")));
    let nome = sem_acento(nome);
    let tem_nome = nome.split(|c: char| !(c.is_ascii_lowercase() || c.is_ascii_digit())).any(|p| p.len() >= 4 && base.contains(p));
    if (usuario.len() >= 4 && base.contains(&usuario)) || tem_nome { return Some("A senha não pode conter o seu nome ou o seu e-mail.".into()); }
    None
}

#[cfg(test)]
mod testes {
    use super::checar;
    #[test]
    fn regras() {
        assert!(checar("Senha-forte-1", "a@t.com", "A").is_none());
        assert!(checar("minha frase bem comprida", "p@t.com", "F").is_none());
        assert_eq!(checar("curta", "", "").unwrap(), "A senha precisa ter 8 caracteres ou mais, pelo menos 1 letra maiúscula, pelo menos 1 número e pelo menos 1 caractere especial (! @ # $ % & * …).");
        assert!(checar("Abcd1234!", "", "").unwrap().contains("comum"));
        assert!(checar("Zezinho!2026", "zezinho@t.com", "").unwrap().contains("e-mail"));
        assert!(checar("Baaaaa-1x", "", "").unwrap().contains("4 vezes"));
    }
}
