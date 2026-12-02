// Regras de senha do MSN 2026 — o mesmo arquivo vale no navegador (medidor ao vivo) e no servidor (quem decide).
// Senha "normal": 8+ caracteres com maiúscula, minúscula, número e caractere especial.
// Frase-senha longa (16+ caracteres) dispensa os tipos, porque o tamanho já a deixa forte.
(function (g) {
  'use strict';
  const COMUNS = new Set([
    '12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', '12341234', '11223344',
    'password', 'password1', 'password123', 'senha123', 'senha1234', 'senhasenha', 'mudar123', 'teste123',
    'qwerty123', 'qwertyuiop', 'asdfghjkl', 'abc12345', 'abcd1234', 'iloveyou', 'admin123', 'welcome1',
    'brasil123', 'flamengo1', 'corinthians', 'palmeiras', 'msn2026', 'msn12345', 'msnmessenger', 'hotmail123',
  ]);
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function checarSenha(senha, quem) {
    const pw = String(senha || '');
    quem = quem || {};
    const longa = pw.length >= 16;
    const itens = [
      { id: 'tam', ok: pw.length >= 8, txt: '8 caracteres ou mais' },
      { id: 'mai', ok: /\p{Lu}/u.test(pw), txt: 'letra maiúscula' },
      { id: 'min', ok: /\p{Ll}/u.test(pw), txt: 'letra minúscula' },
      { id: 'num', ok: /\p{N}/u.test(pw), txt: 'número' },
      { id: 'esp', ok: /[^\p{L}\p{N}]/u.test(pw), txt: 'caractere especial (! @ # $ % & * …)' },
    ];
    const faltam = longa ? [] : itens.filter(i => !i.ok);
    let erro = '';
    const base = semAcento(pw).replace(/[^a-z0-9]/g, '');
    const usuario = semAcento(String(quem.email || '').split('@')[0]).replace(/[^a-z0-9]/g, '');
    const nomes = semAcento(quem.nome).split(/[^a-z0-9]+/).filter(p => p.length >= 4);
    if (pw.length > 128) erro = 'A senha pode ter no máximo 128 caracteres.';
    else if (faltam.length) erro = 'A senha precisa ter ' + faltam.map(i => i.id === 'tam' ? i.txt : 'pelo menos 1 ' + i.txt).join(', ').replace(/, ([^,]*)$/, ' e $1') + '.';
    else if (COMUNS.has(semAcento(pw)) || COMUNS.has(base)) erro = 'Essa senha é muito comum. Escolha outra.';
    else if (/(.)\1{3,}/u.test(pw)) erro = 'A senha não pode repetir o mesmo caractere 4 vezes seguidas.';
    else if ((usuario.length >= 4 && base.includes(usuario)) || nomes.some(n => base.includes(n))) erro = 'A senha não pode conter o seu nome ou o seu e-mail.';
    // Força de 0 a 4 (só para o medidor)
    const tipos = itens.slice(1).filter(i => i.ok).length;
    let forca = pw.length === 0 ? 0 : Math.min(4, Math.max(0, Math.floor((pw.length - 6) / 4)) + (tipos >= 4 ? 2 : tipos >= 3 ? 1 : 0));
    if (erro) forca = Math.min(forca, pw.length >= 8 ? 1 : 0);
    else forca = Math.max(forca, 2);
    return { ok: !erro, erro, itens, longa, forca: Math.max(0, forca) };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { checarSenha };
  else g.checarSenha = checarSenha;
})(this);
