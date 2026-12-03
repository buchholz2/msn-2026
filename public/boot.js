// Roda no <head>, antes da primeira pintura: cada janela já nasce com o jeito certo
// (modo da janela, tema claro/escuro, estilo e vidro). Sem isso, toda janela nova do app
// mostrava por um instante a tela de login antes de virar conversa, servidor ou camada de efeitos.
(function () {
  var h = document.documentElement;
  var q = new URLSearchParams(location.search);
  var ler = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  var app = q.get('app');
  if (['lista', 'conversa', 'servidor', 'tela'].indexOf(app) >= 0) {
    h.classList.add('modo-app', 'modo-' + app, q.get('vidro') === '1' ? 'vidro' : 'sem-vidro');
    // Conversa e servidor entram sozinhos com a sessão da lista: enquanto conectam, nada de tela de login.
    if (app !== 'lista') h.classList.add('carregando');
  }
  var t = ler('theme', 'auto');
  if (t === 'light' || t === 'dark') h.dataset.theme = t;
  // App de Windows: na primeira vez a lista começa clara (o app.js grava essa escolha).
  if (app === 'lista' && !ler('temaAppDefinido', false)) h.dataset.theme = 'light';
  var e = ler('estilo', 'vidro');
  h.dataset.estilo = ['vidro', 'solido', 'aurora'].indexOf(e) >= 0 ? e : 'vidro';
  // Janela de conversa ou de servidor do app: a conexão com o servidor começa JÁ, enquanto o resto da
  // página ainda está carregando, e já pede a conversa junto com o login (menos idas e vindas).
  // O app.js assume esta conexão quando chega (connect()).
  var tk = ler('token', null);
  if (!tk) { try { tk = sessionStorage.getItem('token'); } catch (x) { tk = null; } }
  if ((app === 'conversa' || app === 'servidor') && tk && window.WebSocket) {
    try {
      var w = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      var cedo = window.__wsCedo = { ws: w, fila: [], pediuConversa: app === 'conversa' && !!q.get('id') };
      w.onopen = function () {
        w.send(JSON.stringify({ t: 'auth', token: tk }));
        if (cedo.pediuConversa) w.send(JSON.stringify({ t: 'open', id: q.get('id'), focus: true }));
      };
      w.onmessage = function (ev) { cedo.fila.push(ev); };
    } catch (x) { window.__wsCedo = null; }
  }
})();
