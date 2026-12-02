'use strict';
// Formulário público de denúncia (fica em arquivo separado por causa da política de segurança de conteúdo).
(async () => {
  const form = document.getElementById('form');
  const out = document.getElementById('out');
  try {
    const info = await fetch('/api/info').then(r => r.json());
    const sel = document.getElementById('cat');
    for (const [k, v] of Object.entries(info.categorias || {})) {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = v;
      sel.append(o);
    }
  } catch { /* segue sem a lista */ }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    out.className = '';
    out.textContent = 'Enviando…';
    const body = Object.fromEntries(new FormData(form));
    try {
      const r = await fetch('/api/denuncia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Não foi possível enviar.');
      form.reset();
      out.className = 'ok';
      out.textContent = `Denúncia recebida. Protocolo: ${d.protocolo}. Guarde esse número. Vamos analisar e responder pelo contato informado.`;
    } catch (err) {
      out.className = 'err';
      out.textContent = err.message;
    }
  });
})();
