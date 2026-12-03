'use strict';
/* =========================================================================
   MSN 2026 — cliente
   ========================================================================= */

/* ------------------------------------------------------------------ utils */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isMobile = () => innerWidth < 760;
const isCoarse = () => matchMedia('(pointer: coarse)').matches;
// Qual janela é esta no app de Windows (vazio = navegador/celular, tudo numa página só).
const MODO = ['lista', 'conversa', 'servidor', 'tela'].includes(new URLSearchParams(location.search).get('app')) ? new URLSearchParams(location.search).get('app') : '';
const MODO_ID = new URLSearchParams(location.search).get('id') || '';
if (MODO) document.documentElement.classList.add('modo-app', 'modo-' + MODO);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
const SS = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
  del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
};
const pad = n => String(n).padStart(2, '0');
const fmtTime = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fmtDate = ts => { const d = new Date(ts); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
function dayLabel(ts) {
  const d = new Date(ts); const t = new Date();
  const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Hoje';
  if (d.toDateString() === y.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}
const fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
// Inicial para a foto padrão: sem os códigos do nick colorido ([b], [c=…]) e sem cortar emoji ao meio.
const initials = s => (Array.from(nomeLimpo(s || '?').trim())[0] || '?').toUpperCase();

/* -------------------------------------------------------------- dados */
const STATUS = {
  online: 'Disponível', busy: 'Ocupado', brb: 'Volto já', away: 'Ausente',
  phone: 'Ao telefone', lunch: 'Saí para almoçar', invisible: 'Aparecer offline', offline: 'Offline',
};
const STATUS_ORDER = ['online', 'busy', 'brb', 'away', 'phone', 'lunch', 'invisible'];
const stClass = s => ({ online: 'on', busy: 'busy', brb: 'away', away: 'away', phone: 'away', lunch: 'away' }[s] || 'off');

const ACCENTS = {
  aurora: ['Aurora', '#6fd3ff', '#7b6cff'], lima: ['Lima', '#b6f56b', '#19c48a'], sunset: ['Pôr do sol', '#ffb36b', '#ff5e8a'],
  oceano: ['Oceano', '#3aa0ff', '#1e4fd8'], uva: ['Uva', '#c27bff', '#6a4cff'], chiclete: ['Chiclete', '#ff9ac2', '#ff5f9e'],
  menta: ['Menta', '#7af0cf', '#38b6ff'], grafite: ['Grafite', '#8a94a6', '#2f3747'], ouro: ['Ouro', '#ffe17a', '#ff9d2e'],
  cereja: ['Cereja', '#ff7a7a', '#c3123d'], neon: ['Neon', '#00ffd1', '#ff00e5'], floresta: ['Floresta', '#9be15d', '#0f7b4f'],
};
// Cena = cor + desenho de fundo (como as cenas do Messenger 8.5). Vai no mesmo campo do perfil: "aurora|estrelas".
const CENAS = {
  '': 'Só a cor', bolhas: 'Bolhas', estrelas: 'Estrelas', coracoes: 'Corações', flores: 'Flores', notas: 'Música',
  confete: 'Confete', ondas: 'Ondas', xadrez: 'Xadrez', listras: 'Listras', raios: 'Raios de sol', pixels: 'Pixels',
};
const corDe = k => String(k || '').split('|')[0];
const cenaDe = k => { const c = String(k || '').split('|')[1] || ''; return c in CENAS ? c : ''; };
const accentCss = k => { const a = ACCENTS[corDe(k)] || ACCENTS.aurora; return `linear-gradient(135deg, ${a[1]}, ${a[2]})`; };
function aplicarCena(el, k) { if (!el) return; el.style.setProperty('--acc', accentCss(k)); const c = cenaDe(k); if (c) el.dataset.cena = c; else delete el.dataset.cena; }

const FONTS = ['Segoe UI', 'Comic Sans MS', 'Arial', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Courier New', 'Consolas', 'Segoe Print', 'Segoe Script', 'Impact'];
const FONT_COLORS = ['#1b2a3a', '#000000', '#5b6472', '#1e4fd8', '#0f7b4f', '#c3123d', '#ff5e8a', '#7b3ff2', '#e07000', '#008b8b', '#8b4513', '#d4a000'];

// Os mesmos códigos de emoticon do MSN clássico, desenhados com emojis modernos.
const EMOTICONS = [
  [':)', '🙂', 'Sorriso'], [':D', '😃', 'Sorriso aberto'], [';)', '😉', 'Piscadela'], [':O', '😮', 'Surpreso'],
  [':P', '😛', 'Língua de fora'], ['(H)', '😎', 'Óculos escuros'], [':@', '😠', 'Bravo'], [':$', '😳', 'Envergonhado'],
  [':S', '😕', 'Confuso'], [':(', '🙁', 'Triste'], [":'(", '😢', 'Chorando'], [':|', '😐', 'Desapontado'],
  ['(6)', '😈', 'Diabinho'], ['(A)', '😇', 'Anjo'], ['8o|', '😬', 'Dentes à mostra'], ['8-|', '🤓', 'Nerd'],
  ['+o(', '🤢', 'Enjoado'], ['*-)', '🤔', 'Pensando'], ['^o)', '🤨', 'Sarcástico'], [':-#', '🤐', 'Boca fechada'],
  ['|-)', '😴', 'Com sono'], ['(lol)', '😂', 'Rindo muito'], ['(heart)', '😍', 'Apaixonado'], ['(party)', '🥳', 'Festa'],
  ['(L)', '❤️', 'Coração'], ['(U)', '💔', 'Coração partido'], ['(K)', '💋', 'Beijo'], ['({)', '🫂', 'Abraço'],
  ['(F)', '🌹', 'Rosa'], ['(W)', '🥀', 'Rosa murcha'], ['(Y)', '👍', 'Legal'], ['(N)', '👎', 'Não curti'],
  ['(B)', '🍺', 'Cerveja'], ['(D)', '🍸', 'Drinque'], ['(C)', '☕', 'Café'], ['(^)', '🎂', 'Bolo'],
  ['(pi)', '🍕', 'Pizza'], ['(G)', '🎁', 'Presente'], ['(8)', '🎵', 'Música'], ['(~)', '🎬', 'Filme'],
  ['(P)', '📷', 'Câmera'], ['(T)', '📞', 'Telefone'], ['(mp)', '📱', 'Celular'], ['(co)', '💻', 'Computador'],
  ['(E)', '✉️', 'E-mail'], ['(M)', '💬', 'Messenger'], ['(I)', '💡', 'Ideia'], ['(O)', '🕐', 'Relógio'],
  ['(S)', '🌙', 'Lua'], ['(*)', '⭐', 'Estrela'], ['(#)', '☀️', 'Sol'], ['(R)', '🌈', 'Arco-íris'],
  ['(st)', '🌧️', 'Chuva'], ['(li)', '⚡', 'Raio'], ['(um)', '☂️', 'Guarda-chuva'], ['(ip)', '🏝️', 'Ilha'],
  ['(@)', '🐱', 'Gato'], ['(&)', '🐶', 'Cachorro'], ['(sn)', '🐌', 'Caracol'], ['(bah)', '🐑', 'Ovelha'],
  ['(tu)', '🐢', 'Tartaruga'], ['(so)', '⚽', 'Futebol'], ['(au)', '🚗', 'Carro'], ['(ap)', '✈️', 'Avião'],
  ['(Z)', '👦', 'Menino'], ['(X)', '👧', 'Menina'], ['(fire)', '🔥', 'Fogo'], ['(brb)', '🔜', 'Volto já'],
  // variações com nariz
  [':-)', '🙂'], [':-D', '😃'], [';-)', '😉'], [':-O', '😮'], [':-P', '😛'], [':-@', '😠'], [':-$', '😳'], [':-S', '😕'], [':-(', '🙁'], [':-|', '😐'],
];
const EMOJIS = '😀 😁 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😋 😜 🤪 🤗 🤭 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 😌 😔 😪 😴 😷 🤒 🥵 🥶 🥴 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 😮 😲 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 💀 ☠️ 💩 🤡 👻 👽 👾 🤖 😺 😹 😻 🙈 🙉 🙊 💌 💘 💝 💖 💗 💓 💞 💕 ❣️ 💔 ❤️‍🔥 ❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💯 💢 💥 💫 💦 💨 💬 💭 💤 👋 🤚 ✋ 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 👍 👎 ✊ 👊 👏 🙌 🫶 👐 🤝 🙏 💪 🧠 👀 👁️ 👅 👄 🫦 🐶 🐱 🐸 🐐 🦄 🐧 🦋 🌹 🌸 🌈 ⭐ 🔥 ✨ 🎉 🎊 🎈 🎁 🎂 🍕 🍔 🍟 🍿 🍺 🍻 🥂 ☕ 🧋 ⚽ 🏀 🎮 🎧 🎸 🎵 📱 💻 📸 🚀 ✈️ 🏖️ 🇧🇷'.split(' ');

const WINKS = {
  toc: { n: 'Toc-toc', e: '👊', fx: 'toc', cor: '#ffb020' },
  balao: { n: 'Bexiga d’água', e: '💦', fx: 'balao', cor: '#3d8bff' },
  flechada: { n: 'Flechada', e: '💘', fx: 'flechada', cor: '#ff4d8d' },
  rock: { n: 'Rock!', e: '🎸', fx: 'rock', cor: '#ff3b3b' },
  danca: { n: 'Dancinha', e: '🪩', fx: 'danca' },
  bu: { n: 'Susto', e: '👻', fx: 'bu' },
  fogos: { n: 'Fogos', e: '🎆', fx: 'fogos' },
  unicornio: { n: 'Arco-íris', e: '🦄', fx: 'unicornio' },
  dinheiro: { n: 'Chuva de grana', e: '🤑', fx: 'dinheiro', cor: '#3ddc84' },
  foguete: { n: 'Decolar', e: '🚀', fx: 'foguete', cor: '#ff9f1a' },
  gol: { n: 'Gol!', e: '⚽', fx: 'gol', cor: '#2bd46a' },
  coroa: { n: 'Lenda', e: '👑', fx: 'coroa' },
  ideia: { n: 'Ideia!', e: '💡', fx: 'ideia', novo: 1 },
  ovni: { n: 'Abdução', e: '🛸', fx: 'ovni', cor: '#3dffa0', novo: 1 },
  sorvete: { n: 'Sorvete caiu', e: '🍦', fx: 'sorvete', cor: '#7ab8ff', novo: 1 },
  porquinho: { n: 'Forró do porquinho', e: '🐷', fx: 'porquinho', cor: '#ff8fc2', novo: 1 },
  careta: { n: 'Careta', e: '😜', fx: 'careta', novo: 1 },
  balada: { n: 'Balada', e: '🕺', fx: 'balada', novo: 1 },
  mosca: { n: 'Sapo guloso', e: '🪰', fx: 'mosca', cor: '#2bd46a', novo: 1 },
  beijo: { n: 'Beijo', e: '💋', fx: 'burst', set: ['💋', '💋', '😘'], cor: '#ff4d8d' },
  coracoes: { n: 'Corações', e: '💖', fx: 'rise', set: ['❤️', '💖', '💕', '💗', '💘'], cor: '#ff4d8d' },
  risada: { n: 'Gargalhada', e: '🤣', fx: 'bounce', cor: '#ffc233' },
  chuva: { n: 'Chuva', e: '🌧️', fx: 'fall', set: ['💧', '💧', '💦'], cor: '#3d8bff' },
  festa: { n: 'Festa', e: '🎉', fx: 'confetti', set: ['🎉', '🎊', '✨', '🥳', '🎈'], cor: '#ff9f1a' },
  sapo: { n: 'Sapinho', e: '🐸', fx: 'hop', cor: '#2bd46a' },
  fogo: { n: 'Pegando fogo', e: '🔥', fx: 'rise', set: ['🔥'], cor: '#ff5a00' },
  tchau: { n: 'Tchauzinho', e: '👋', fx: 'wave', cor: '#ffc233' },
  flores: { n: 'Flores', e: '🌹', fx: 'fall', set: ['🌹', '🌸', '🌷', '💐', '🌺'], cor: '#ff6fb1' },
  estrelas: { n: 'Estrelas', e: '🌟', fx: 'burst', set: ['⭐', '🌟', '✨', '💫'], cor: '#ffd23f' },
  raio: { n: 'Trovão', e: '⚡', fx: 'flash', set: ['⚡'], cor: '#6f8cff' },
  bolo: { n: 'Parabéns', e: '🎂', fx: 'cake', set: ['🎉', '🎊', '🎈', '✨'], cor: '#ff7ac8' },
};

// Figurinhas animadas próprias, no estilo "meme com legenda" de hoje em dia.
// x = enfeite que aparece em volta (xa: sobe, cai, pisca, orbita); c = cor do fundo (senão vem da paleta).
const STICKERS = [
  { key: 'oi', e: '👋', an: 'wave', cap: 'oiii', x: '✨', xa: 'pisca' }, { key: 'joinha', e: '👍', an: 'bounce', cap: 'show', x: '⭐', xa: 'pisca' },
  { key: 'amei', e: '🥰', an: 'pulse', cap: 'amei', x: '💕', xa: 'sobe' }, { key: 'kkk', e: '🤣', an: 'wobble', cap: 'kkkkk', x: '💦', xa: 'pisca' },
  { key: 'morri', e: '💀', an: 'shake', cap: 'morri', x: '⚰️', xa: 'pisca' }, { key: 'chorei', e: '😭', an: 'shake', cap: 'chorei', x: '💧', xa: 'cai' },
  { key: 'sextou', e: '🍻', an: 'wobble', cap: 'sextou', x: '🎉', xa: 'pisca', c: '#ffb020' },
  { key: 'rico', e: '🤑', an: 'bounce', cap: 'tô rico', x: '💸', xa: 'cai', c: '#3ddc84' },
  { key: 'apaixonei', e: '😍', an: 'pulse', cap: 'apaixonei', x: '💖', xa: 'sobe', c: '#ff6b9a' },
  { key: 'pistola', e: '😡', an: 'shake', cap: 'pistola', x: '💢', xa: 'pisca', c: '#ff4a3d' },
  { key: 'mimir', e: '😴', an: 'float', cap: 'mimir', x: '💤', xa: 'sobe', c: '#8b6cff' },
  { key: 'socorro', e: '😱', an: 'shake', cap: 'socorro', x: '❗', xa: 'pisca', c: '#ff6b4a' },
  { key: 'gg', e: '🏆', an: 'bounce', cap: 'gg', x: '✨', xa: 'pisca', c: '#ffd84d' },
  { key: 'partiu', e: '🏃', an: 'corre', cap: 'partiu', x: '💨', xa: 'sobe', c: '#4dd0ff' },
  { key: 'parabens', e: '🎂', an: 'pop', cap: 'parabéns', x: '🎉', xa: 'pisca', c: '#ff7ac8' },
  { key: 'fome', e: '🤤', an: 'wobble', cap: 'fome', x: '🍔', xa: 'orbita', c: '#ffb020' },
  { key: 'frio', e: '🥶', an: 'shake', cap: 'que frio', x: '❄️', xa: 'cai', c: '#4dd0ff' },
  { key: 'calor', e: '🥵', an: 'pulse', cap: 'que calor', x: '💦', xa: 'cai', c: '#ff6b4a' },
  { key: 'valeu', e: '🙏', an: 'pulse', cap: 'valeu', x: '✨', xa: 'pisca', c: '#ffd84d' },
  { key: 'beijos', e: '😘', an: 'pulse', cap: 'beijos', x: '💋', xa: 'sobe', c: '#ff6b9a' },
  { key: 'oque', e: '😳', an: 'pop', cap: 'oi??', x: '❓', xa: 'pisca', c: '#8b6cff' },
  { key: 'jogar', e: '🎮', an: 'wobble', cap: 'bora jogar', x: '👾', xa: 'orbita', c: '#7c5cff' },
  { key: 'palmas', e: '👏', an: 'shake', cap: 'aplausos', x: '✨', xa: 'pisca', c: '#2ec4b6' },
  { key: 'tobem', e: '🥲', an: 'tilt', cap: 'tô bem', x: '💧', xa: 'cai', c: '#4dd0ff' },
  { key: 'diva', e: '💅', an: 'tilt', cap: 'diva', x: '✨', xa: 'pisca', c: '#ff7ac8' },
  { key: 'sorte', e: '🍀', an: 'spin', cap: 'boa sorte', x: '✨', xa: 'pisca', c: '#3ddc84' },
  { key: 'fato', e: '🗿', an: 'tilt', cap: 'fato' }, { key: 'vi', e: '👀', an: 'look', cap: 'vi isso aí', x: '❗', xa: 'pisca' },
  { key: 'mds', e: '🤯', an: 'pop', cap: 'mds', x: '💥', xa: 'pisca' }, { key: 'eu', e: '🤡', an: 'wobble', cap: 'eu', x: '🎈', xa: 'sobe' },
  { key: 'suspeito', e: '🤨', an: 'tilt', cap: 'suspeito', x: '🔍', xa: 'orbita' }, { key: 'brabo', e: '🐐', an: 'bounce', cap: 'o brabo', x: '🔥', xa: 'sobe' },
  { key: 'taon', e: '🔥', an: 'flicker', cap: 'tá on', x: '🔥', xa: 'sobe' }, { key: 'bomdia', e: '☕', an: 'float', cap: 'bom dia', x: '☀️', xa: 'orbita' },
  { key: 'boanoite', e: '😴', an: 'float', cap: 'boa noite', x: '⭐', xa: 'pisca' }, { key: 'saudade', e: '🫶', an: 'pulse', cap: 'saudade', x: '💗', xa: 'sobe' },
  { key: 'bora', e: '🥳', an: 'jump', cap: 'bora', x: '🎊', xa: 'pisca' }, { key: 'nerd', e: '🤓', an: 'tilt', cap: 'na verdade…', x: '📚', xa: 'orbita' },
  { key: 'pfv', e: '🥺', an: 'wobble', cap: 'pfv', x: '✨', xa: 'pisca' }, { key: 'deboa', e: '😎', an: 'bounce', cap: 'de boa', x: '🌴', xa: 'pisca' },
  { key: 'pix', e: '🤑', an: 'bounce', cap: 'faz o pix', x: '💸', xa: 'cai' }, { key: 'brasil', e: '🇧🇷', an: 'wave', cap: 'é o brasil', x: '⚽', xa: 'orbita' },
  { key: 'fechou', e: '👌', an: 'pop', cap: 'fechou', x: '✅', xa: 'pisca' }, { key: 'tmj', e: '🫡', an: 'tilt', cap: 'tmj', x: '💪', xa: 'pisca' },
  { key: 'hmm', e: '🤔', an: 'tilt', cap: 'hmm', x: '❔', xa: 'sobe' }, { key: 'affs', e: '😤', an: 'shake', cap: 'affs', x: '💨', xa: 'pisca' },
  { key: 'gato', e: '😹', an: 'wobble', cap: '', x: '🐟', xa: 'orbita' }, { key: 'coracao', e: '💖', an: 'pulse', cap: '', x: '✨', xa: 'pisca' },
  { key: 'sapo', e: '🐸', an: 'jump', cap: '', x: '🪰', xa: 'orbita' }, { key: 'pizza', e: '🍕', an: 'spin', cap: '', x: '🧀', xa: 'cai' },
];
const CORES_STK = ['#ff6b9a', '#ffb020', '#4dd0ff', '#8b6cff', '#3ddc84', '#ff6b4a', '#ffd84d', '#2ec4b6'];
STICKERS.forEach((s, i) => { s.c ||= CORES_STK[i % CORES_STK.length]; });
const STICKER_MAP = new Map(STICKERS.map(s => [s.key, s]));
const REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍', '🔥', '🎉'];
const DP_EMOJIS = ['🐶', '🐱', '🦊', '🐼', '🐸', '🦄', '⚽', '🎸', '🌸', '🚀', '🌴', '🎮', '🦋', '🍕', '🎧', '🐧', '🌈', '👾'];
const TIPS = [
  ['🌈', 'Deixe seu <b>nick colorido</b>: clique no seu nome → Alterar nome de exibição e escolha as cores.'],
  ['🚩', 'Desafie alguém no <b>Caça-Bandeiras</b>: botão 🎮 Jogos da conversa.'],
  ['✏️', 'Mande um <b>desenho à mão</b> pelo botão ✏️ da conversa.'],
  ['🔔', 'Escolha seu <b>som de assinatura</b>: é o que seus amigos ouvem quando você entra.'],
  ['🎨', 'Sua <b>cena</b> agora pode ter desenho: estrelas, corações, ondas, xadrez…'],
  ['💡', 'Digite <b>(L)</b> para mandar um ❤️ e <b>(H)</b> para um 😎 — os códigos clássicos funcionam!'],
  ['📳', 'Alguém sumiu? Use o <b>nudge</b> para chamar a atenção (e sacudir a janela).'],
  ['🗿', 'Crie <b>figurinhas</b> com suas fotos no botão 🗿 da conversa.'],
  ['🖼️', 'Arraste ou cole (<b>Ctrl+V</b>) uma imagem direto na conversa.'],
  ['🎭', 'Faça um <b>meme</b> na hora com o botão "Criar meme".'],
  ['😉', 'Mande um <b>wink</b> animado na tela inteira do seu contato.'],
  ['🎵', 'Mostre <b>o que você está ouvindo</b> no menu do seu nome.'],
  ['👥', 'Chame mais gente para a conversa com <b>Convidar</b>.'],
];

/* ---------------------------------------------------------- emoticons */
const emoMap = new Map(EMOTICONS.map(([c, e]) => [c.toLowerCase(), e]));
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const emoRe = new RegExp('(https?:\\/\\/[^\\s<]+[^\\s<.,;:!?)\\]\'"])|(' + [...emoMap.keys()].sort((a, b) => b.length - a.length).map(reEsc).join('|') + ')', 'gi');
function richText(text, { links = true } = {}) {
  text = String(text ?? '');
  let out = '';
  let last = 0;
  text.replace(emoRe, (m, url, emo, idx) => {
    out += esc(text.slice(last, idx));
    if (url) out += links ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>` : esc(url);
    else out += `<span class="emo" title="${esc(m)}">${emoMap.get(m.toLowerCase())}</span>`;
    last = idx + m.length;
    return m;
  });
  out += esc(text.slice(last));
  return out.replace(/\n/g, '<br>');
}
function isJumbo(text) {
  let count = 0;
  const rest = String(text).replace(emoRe, (m, url) => { if (url) return m; count++; return ''; });
  if (count && count <= 3 && !rest.trim()) return true;
  const t = String(text).trim();
  return t.length <= 12 && /^(\p{Extended_Pictographic}|\p{Emoji_Modifier}|‍|️|\s|\p{Regional_Indicator})+$/u.test(t);
}
// Nick colorido (como no Messenger Plus): [c=vermelho]…[/c], degradê [c=azul]…[/c=rosa], [arco]…[/arco],
// [b] [i] [u] [s] e fundo [a=amarelo]…[/a]. Cores: nome, número 0–15 ou #hex. Tag inválida fica como texto.
const CORES_NICK = {
  preto: '#1d1d1f', branco: '#ffffff', vermelho: '#e5243b', verde: '#1fa055', azul: '#2f6fe0', amarelo: '#f2c200',
  laranja: '#ff7a1a', rosa: '#ff4fa3', roxo: '#8a4dff', ciano: '#14b8c4', cinza: '#8a8f98', marrom: '#8b5a2b',
  vinho: '#8e1b3a', lima: '#7ed321', dourado: '#d4a017', prata: '#b8c0cc',
  black: '#1d1d1f', white: '#ffffff', red: '#e5243b', green: '#1fa055', blue: '#2f6fe0', yellow: '#f2c200',
  orange: '#ff7a1a', pink: '#ff4fa3', purple: '#8a4dff', cyan: '#14b8c4', gray: '#8a8f98', grey: '#8a8f98',
};
const NUM_NICK = ['branco', 'preto', 'azul', 'verde', 'vermelho', 'marrom', 'roxo', 'laranja', 'amarelo', 'lima', 'ciano', 'ciano', 'azul', 'rosa', 'cinza', 'prata'];
function corNick(v) {
  v = String(v || '').toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(v)) return v;
  if (/^\d{1,2}$/.test(v) && +v < 16) return CORES_NICK[NUM_NICK[+v]];
  return CORES_NICK[v] || null;
}
const TAG_NICK = /\[(\/?)(b|i|u|s|c|a|arco)(?:=([#\w]{1,12}))?\]/gi;
// Tira os códigos (título da janela, notificações do Windows, busca).
const nomeLimpo = n => String(n ?? '').replace(TAG_NICK, (m, f, t, v) => (t.toLowerCase() === 'c' || t.toLowerCase() === 'a') && v && !f && !corNick(v) ? m : '');
function nameHtml(n) {
  n = String(n ?? '');
  if (!n.includes('[')) return richText(n, { links: false });
  // Monta a árvore das tags (fecha sozinho o que ficou aberto).
  const raiz = { kids: [] };
  const pilha = [raiz];
  let last = 0;
  n.replace(TAG_NICK, (m, fecha, tag, val, idx) => {
    tag = tag.toLowerCase();
    const topo = pilha[pilha.length - 1];
    if (idx > last) topo.kids.push(n.slice(last, idx));
    last = idx + m.length;
    if (!fecha) {
      if ((tag === 'c' || tag === 'a') && !corNick(val)) { topo.kids.push(m); return m; }
      if (pilha.length > 8) return m;
      const no = { tag, cor: corNick(val), kids: [] };
      topo.kids.push(no);
      pilha.push(no);
    } else {
      const i = pilha.findLastIndex((x, k) => k > 0 && x.tag === tag);
      if (i < 0) { topo.kids.push(m); return m; }
      if (tag === 'c' && val && corNick(val)) pilha[i].fim = corNick(val);
      pilha.length = i;
    }
    return m;
  });
  if (last < n.length) pilha[pilha.length - 1].kids.push(n.slice(last));
  const html = no => no.kids.map(k => {
    if (typeof k === 'string') return richText(k, { links: false });
    const dentro = html(k);
    switch (k.tag) {
      case 'b': return `<b>${dentro}</b>`;
      case 'i': return `<i>${dentro}</i>`;
      case 'u': return `<u>${dentro}</u>`;
      case 's': return `<s>${dentro}</s>`;
      case 'a': return `<span class="nk-fundo" style="background:${k.cor}">${dentro}</span>`;
      case 'arco': return `<span class="nk-grad nk-arco">${dentro}</span>`;
      default: return k.fim ? `<span class="nk-grad" style="--a:${k.cor};--b:${k.fim}">${dentro}</span>` : `<span style="color:${k.cor}">${dentro}</span>`;
    }
  }).join('');
  return html(raiz);
}

/* --------------------------------------------------------------- sons */
const Sound = {
  ctx: null,
  on: LS.get('sound', true),
  custom: {},
  files: { signin: 'entrar', msg: 'mensagem', nudge: 'nudge', alert: 'alerta', ring: 'chamada' },
  ringTimer: null,
  ringStart() { this.ringStop(); this.play('ring'); this.ringTimer = setInterval(() => this.play('ring'), 2600); },
  ringStop() { clearInterval(this.ringTimer); this.ringTimer = null; },
  init() {
    fetch('/api/sounds').then(r => r.json()).then(({ files }) => {
      for (const [kind, name] of Object.entries(this.files)) {
        const f = files.find(x => x.toLowerCase().replace(/\.(mp3|wav|ogg)$/, '') === name);
        if (f) this.custom[kind] = `assets/sounds/${encodeURIComponent(f)}`;
      }
    }).catch(() => {});
  },
  // Saída com reforço de volume e um limitador na frente (bem mais alto, sem estourar/distorcer).
  saida() {
    const c = this.ctx;
    if (!this.mestre || this.mestre.context !== c) {
      const lim = c.createDynamicsCompressor();
      lim.threshold.value = -3;
      lim.knee.value = 4;
      lim.ratio.value = 20;
      lim.attack.value = 0.002;
      lim.release.value = 0.12;
      this.mestre = c.createGain();
      this.mestre.gain.value = 6;
      this.mestre.connect(lim).connect(c.destination);
    }
    return this.mestre;
  },
  tone(freq, start, dur, type = 'sine', gain = 0.16) {
    const c = this.ctx;
    const t0 = c.currentTime + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.saida());
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  },
  play(kind) {
    if (!this.on) return;
    if (this.custom[kind]) { const a = new Audio(this.custom[kind]); a.volume = 1; a.play().catch(() => {}); return; }
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { return; }
    if (kind === 'signin') { this.tone(659, 0, 0.45); this.tone(988, 0.11, 0.6); this.tone(1319, 0.22, 0.9, 'sine', 0.09); }
    else if (kind === 'msg') { this.tone(1046, 0, 0.16, 'triangle', 0.13); this.tone(1568, 0.07, 0.32, 'sine', 0.11); }
    // Chamar a atenção: zumbido de celular vibrando + dois toques agudos ("trrr-tim-tim")
    else if (kind === 'nudge') {
      for (let i = 0; i < 10; i++) this.tone(i % 2 ? 168 : 132, i * 0.05, 0.07, 'square', 0.05);
      this.tone(1318, 0.52, 0.16, 'triangle', 0.14);
      this.tone(1760, 0.64, 0.34, 'triangle', 0.13);
    }
    else if (kind === 'join') { this.tone(587, 0, 0.12, 'sine', 0.1); this.tone(880, 0.09, 0.2, 'sine', 0.1); }
    else if (kind === 'leave') { this.tone(880, 0, 0.12, 'sine', 0.1); this.tone(523, 0.09, 0.22, 'sine', 0.1); }
    else if (kind === 'mute') { this.tone(440, 0, 0.09, 'triangle', 0.08); }
    else if (kind === 'unmute') { this.tone(660, 0, 0.09, 'triangle', 0.08); }
    else if (kind === 'ring') { for (let i = 0; i < 2; i++) { this.tone(784, i * 0.5, 0.2, 'sine', 0.13); this.tone(988, i * 0.5 + 0.16, 0.26, 'sine', 0.13); } }
    else if (kind === 'alert') { this.tone(523, 0, 0.25); this.tone(784, 0.13, 0.35); this.tone(659, 0.26, 0.4, 'sine', 0.1); }
  },
  // ---- Para os winks: tom que desliza e ruído filtrado (água, fogo, batida, trovão).
  pronto() {
    if (!this.on) return false;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    } catch { return false; }
  },
  glide(f0, f1, start, dur, type = 'sine', gain = 0.12) {
    const c = this.ctx;
    const t0 = c.currentTime + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.saida());
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  },
  noise(start, dur, gain = 0.15, freq = 1200, tipo = 'lowpass', freq1 = 0) {
    const c = this.ctx;
    const t0 = c.currentTime + start;
    if (!this.ruido) {
      this.ruido = c.createBuffer(1, c.sampleRate * 5, c.sampleRate);
      const d = this.ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const f = c.createBiquadFilter();
    f.type = tipo;
    f.frequency.setValueAtTime(freq, t0);
    if (freq1) f.frequency.exponentialRampToValueAtTime(freq1, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(this.saida());
    s.start(t0, Math.random() * 1.5);
    s.stop(t0 + dur + 0.05);
  },
  wink(key) {
    if (this.pronto() && SONS_WINK[key]) try { SONS_WINK[key](this); } catch { /* sem áudio */ }
  },
  assinatura(key) {
    if (!SONS_ASSIN[key]) return this.play('signin');
    if (this.pronto()) try { SONS_ASSIN[key][1](this); } catch { /* sem áudio */ }
  },
};
// Som de assinatura (como no Messenger 8.5): cada um escolhe o som que os amigos ouvem quando ele entra.
const SONS_ASSIN = {
  arpejo: ['Arpejo', s => [523, 659, 784, 1046].forEach((f, i) => s.tone(f, i * 0.09, 0.5, 'sine', 0.12))],
  sininho: ['Sininho', s => { [1568, 2093, 2637].forEach((f, i) => { s.tone(f, i * 0.12, 0.9, 'triangle', 0.08); s.tone(f * 2, i * 0.12, 0.4, 'sine', 0.03); }); }],
  moedinha: ['Moedinha 8-bit', s => { s.tone(988, 0, 0.08, 'square', 0.06); s.tone(1319, 0.08, 0.42, 'square', 0.06); }],
  fanfarra: ['Fanfarra', s => { [[523, 0, .12], [523, .13, .12], [523, .26, .12], [698, .4, .55]].forEach(([f, t, d]) => { s.tone(f, t, d, 'sawtooth', 0.05); s.tone(f * 1.5, t, d, 'triangle', 0.04); }); }],
  gotas: ['Gotas', s => [0, 0.16, 0.36].forEach((t, i) => s.glide(1400 - i * 200, 500 - i * 60, t, 0.14, 'sine', 0.14))],
  xilofone: ['Xilofone', s => [1319, 1175, 988, 784, 988].forEach((f, i) => { s.tone(f, i * 0.08, 0.25, 'triangle', 0.13); s.tone(f * 4, i * 0.08, 0.05, 'sine', 0.03); })],
  robo: ['Robô', s => { s.glide(220, 660, 0, 0.18, 'square', 0.05); s.glide(660, 330, 0.2, 0.14, 'square', 0.05); s.tone(880, 0.38, 0.2, 'square', 0.05); }],
  laser: ['Laser', s => { s.glide(2400, 300, 0, 0.32, 'sawtooth', 0.05); s.glide(1800, 240, 0.18, 0.3, 'sawtooth', 0.04); }],
  batucada: ['Batucada', s => { [0, .14, .21, .35, .49].forEach((t, i) => { s.tone(i % 2 ? 180 : 110, t, 0.12, 'triangle', 0.25); s.noise(t, 0.05, 0.12, i % 2 ? 4000 : 900, i % 2 ? 'highpass' : 'lowpass'); }); s.tone(784, 0.6, 0.3, 'sine', 0.1); }],
  harpa: ['Harpa', s => [392, 494, 587, 698, 784, 988, 1175].forEach((f, i) => s.tone(f, i * 0.05, 0.7, 'triangle', 0.07))],
};
// Som de cada wink (sintetizado na hora, nada de arquivo).
const SONS_WINK = {
  toc(s) {
    [0.44, 0.97, 1.5].forEach((t, k) => {
      s.tone(115, t, 0.14, 'triangle', 0.32);
      s.noise(t, 0.06, 0.22, 700);
      s.noise(t + 0.02, 0.1 + k * 0.08, 0.06 + k * 0.05, 2600, 'highpass');
    });
    for (let i = 0; i < 7; i++) s.tone(3000 + Math.random() * 1800, 1.56 + i * 0.05, 0.12, 'sine', 0.03);
  },
  balao(s) {
    s.noise(0, 0.72, 0.09, 350, 'bandpass', 1800);
    s.noise(0.74, 0.7, 0.32, 2600, 'lowpass', 280);
    s.tone(90, 0.74, 0.2, 'sine', 0.2);
    [1.3, 1.7, 2.2].forEach(t => s.glide(1500, 800, t, 0.12, 'sine', 0.06));
  },
  flechada(s) {
    s.glide(330, 170, 0.86, 0.3, 'sawtooth', 0.05);
    s.noise(0.86, 0.4, 0.05, 900, 'bandpass', 2500);
    s.tone(85, 1.3, 0.18, 'sine', 0.28);
    s.noise(1.3, 0.05, 0.15, 1500);
    [1046, 1318, 1568, 2093].forEach((f, i) => s.tone(f, 1.42 + i * 0.1, 0.5, 'sine', 0.07));
  },
  rock(s) {
    [0.94, 1.15, 1.37, 1.58].forEach((t, k) => {
      const base = k === 3 ? 98 : 82.4;
      [1, 1.5, 2, 3].forEach(m => s.tone(base * m, t, k === 3 ? 0.6 : 0.3, 'sawtooth', 0.03));
    });
    s.noise(2.23, 0.9, 0.35, 6000, 'lowpass', 400);
    s.tone(55, 2.23, 0.5, 'sine', 0.3);
    for (let i = 0; i < 5; i++) s.tone(1800 + Math.random() * 2500, 2.3 + i * 0.06, 0.15, 'triangle', 0.03);
  },
  danca(s) {
    const baixo = [110, 110, 147, 131, 110, 110, 165, 147];
    const solo = [440, 554, 659, 554, 494, 587, 740, 659];
    baixo.forEach((f, i) => {
      const t = 0.3 + i * 0.4;
      s.tone(f, t, 0.18, 'square', 0.05);
      s.tone(solo[i], t + 0.2, 0.16, 'triangle', 0.07);
      s.noise(t + 0.2, 0.04, 0.03, 7000, 'highpass');
      s.noise(t, 0.08, 0.08, 160);
    });
    s.tone(880, 3.5, 0.35, 'triangle', 0.07);
  },
  bu(s) {
    [[520, 700], [700, 480], [480, 640], [640, 420]].forEach(([a, b], i) => s.glide(a, b, 0.1 + i * 0.5, 0.5, 'sine', 0.05));
    s.glide(240, 60, 2.24, 0.55, 'sawtooth', 0.16);
    s.noise(2.24, 0.4, 0.2, 900, 'lowpass', 200);
  },
  fogos(s) {
    for (let k = 0; k < 6; k++) {
      const t = 0.15 + k * 0.52;
      s.glide(500 + Math.random() * 200, 1700 + Math.random() * 500, t, 0.6, 'sine', 0.035);
      s.noise(t + 0.6, 0.9, 0.34, 3200, 'lowpass', 180);
      s.tone(58, t + 0.6, 0.45, 'sine', 0.3);
      for (let i = 0; i < 6; i++) s.noise(t + 0.85 + Math.random() * 0.6, 0.02, 0.09, 5000, 'highpass');
    }
  },
  unicornio(s) {
    const esc = [523, 587, 659, 784, 880, 1046, 1175, 1318, 1568, 1760, 2093, 2349];
    esc.forEach((f, i) => s.tone(f, 0.2 + i * 0.1, 0.7, 'triangle', 0.06));
    [2093, 2637, 3136, 2637, 3520].forEach((f, i) => s.tone(f, 1.6 + i * 0.12, 0.6, 'sine', 0.05));
  },
  dinheiro(s) {
    s.noise(0.25, 0.08, 0.22, 3000, 'highpass');
    s.tone(2093, 0.3, 0.45, 'triangle', 0.09);
    s.tone(2637, 0.4, 0.8, 'triangle', 0.09);
    for (let i = 0; i < 14; i++) s.tone(3000 + Math.random() * 1600, 0.7 + Math.random() * 2.2, 0.12, 'triangle', 0.035);
  },
  foguete(s) {
    s.noise(0, 1.3, 0.14, 260, 'lowpass', 520);
    s.noise(1.3, 1.4, 0.36, 380, 'lowpass', 2600);
    s.glide(70, 320, 1.3, 1.3, 'sawtooth', 0.07);
    s.tone(48, 1.3, 0.6, 'sine', 0.3);
  },
  ideia(s) {
    for (let i = 0; i < 3; i++) s.noise(0.95 + i * 0.13, 0.04, 0.1, 3000, 'highpass');
    s.tone(1318, 1.55, 0.5, 'sine', 0.12);
    s.tone(1976, 1.62, 0.7, 'sine', 0.09);
    s.tone(2637, 1.7, 0.9, 'triangle', 0.05);
  },
  ovni(s) {
    for (let i = 0; i < 6; i++) s.glide(600 + (i % 2) * 300, 900 - (i % 2) * 300, i * 0.42, 0.42, 'sine', 0.06);
    s.noise(0.9, 1.9, 0.05, 1600, 'bandpass', 2400);
    s.glide(300, 1800, 1.4, 1.4, 'triangle', 0.05);
    s.glide(500, 2400, 2.95, 0.5, 'sine', 0.08);
  },
  sorvete(s) {
    s.glide(500, 220, 1.0, 0.55, 'sine', 0.06);
    s.noise(1.6, 0.25, 0.25, 500, 'lowpass', 120);
    [[392, 1.95], [370, 2.35], [349, 2.75], [330, 3.15]].forEach(([f, t], k) => s.glide(f, k === 3 ? f * 0.9 : f * 0.98, t, k === 3 ? 0.7 : 0.36, 'sawtooth', 0.045));
  },
  porquinho(s) {
    const notas = [[392, 494, 587], [349, 440, 523], [392, 494, 587], [330, 392, 523]];
    for (let i = 0; i < 12; i++) {
      const t = 0.45 + i * 0.25;
      notas[Math.floor(i / 3) % 4].forEach(f => s.tone(f, t, i % 3 === 2 ? 0.22 : 0.12, 'sawtooth', 0.025));
      s.tone(i % 2 ? 98 : 73, t, 0.12, 'triangle', 0.18);
      if (i % 3 === 1) s.noise(t + 0.12, 0.05, 0.07, 6000, 'highpass');
    }
    s.glide(400, 900, 0.3, 0.22, 'square', 0.03);
  },
  careta(s) {
    s.glide(300, 700, 0.5, 0.18, 'sine', 0.06);
    for (let i = 0; i < 14; i++) s.tone(140 + (i % 2) * 30, 1.2 + i * 0.045, 0.05, 'sawtooth', 0.06);
    s.noise(1.2, 0.65, 0.07, 400, 'bandpass', 300);
    s.glide(700, 300, 2.6, 0.2, 'sine', 0.06);
  },
  balada(s) {
    const tempo = 60 / 128;
    for (let i = 0; i * tempo < 3.4; i++) {
      const t = 0.2 + i * tempo;
      s.glide(150, 45, t, 0.18, 'sine', 0.35);
      s.noise(t + tempo / 2, 0.04, 0.08, 7000, 'highpass');
      if (i % 2) s.noise(t, 0.1, 0.1, 1800, 'bandpass');
      s.tone([220, 220, 262, 196][i % 4], t + tempo / 2, tempo * 0.4, 'sawtooth', 0.03);
    }
  },
  mosca(s) {
    for (let i = 0; i < 10; i++) s.glide(210 + (i % 3) * 25, 260 - (i % 2) * 40, 0.3 + i * 0.2, 0.2, 'sawtooth', 0.025);
    s.glide(300, 1400, 2.3, 0.1, 'sine', 0.1);
    s.tone(110, 2.62, 0.12, 'sine', 0.3);
    s.glide(160, 70, 3.1, 0.35, 'sawtooth', 0.06);
  },
  gol(s) {
    s.tone(95, 0.08, 0.15, 'sine', 0.3);
    s.noise(0.08, 0.06, 0.2, 900);
    s.noise(0.9, 2.6, 0.3, 700, 'bandpass', 1300);
    for (let i = 0; i < 6; i++) s.tone(i % 2 ? 3100 : 2800, 0.95 + i * 0.07, 0.08, 'sine', 0.07);
    [233, 294, 349].forEach(f => s.tone(f, 1.05, 0.9, 'sawtooth', 0.03));
  },
  coroa(s) {
    [[523, 0.1, 0.16], [659, 0.28, 0.16], [784, 0.46, 0.16], [1046, 0.64, 1]].forEach(([f, t, d]) => {
      s.tone(f, t, d, 'sawtooth', 0.04);
      s.tone(f * 2, t, d, 'triangle', 0.035);
    });
    for (let i = 0; i < 8; i++) s.tone(2400 + Math.random() * 2000, 1.1 + i * 0.1, 0.3, 'sine', 0.04);
  },
  beijo(s) { s.glide(1100, 520, 0.1, 0.2, 'sine', 0.12); s.noise(0.1, 0.05, 0.06, 3000, 'highpass'); s.glide(1300, 600, 0.45, 0.25, 'sine', 0.1); },
  coracoes(s) { [784, 988, 1175, 1568, 1976].forEach((f, i) => s.tone(f, i * 0.13, 0.5, 'sine', 0.07)); },
  risada(s) { for (let i = 0; i < 6; i++) s.glide(560 - i * 25, 430 - i * 25, 0.4 + i * 0.16, 0.12, 'square', 0.04); },
  chuva(s) { s.noise(0, 2.8, 0.07, 1800); for (let i = 0; i < 10; i++) s.glide(2400, 1500, Math.random() * 2.6, 0.06, 'sine', 0.03); },
  festa(s) { s.glide(300, 620, 0, 0.55, 'sawtooth', 0.05); for (let i = 0; i < 6; i++) s.noise(0.5 + Math.random() * 1.6, 0.05, 0.14, 1500, 'highpass'); },
  sapo(s) { [0.3, 0.9, 1.5].forEach(t => { s.glide(260, 140, t, 0.09, 'square', 0.06); s.glide(240, 125, t + 0.11, 0.13, 'square', 0.06); }); },
  fogo(s) { s.noise(0, 2.6, 0.05, 900, 'bandpass'); for (let i = 0; i < 14; i++) s.noise(Math.random() * 2.4, 0.025, 0.1, 2500, 'highpass'); },
  tchau(s) { s.glide(1200, 1900, 0.1, 0.22, 'sine', 0.08); s.glide(1900, 1100, 0.34, 0.32, 'sine', 0.08); },
  flores(s) { [523, 587, 659, 784, 880, 1046, 1175, 1318].forEach((f, i) => s.tone(f, i * 0.09, 0.6, 'triangle', 0.06)); },
  estrelas(s) { for (let i = 0; i < 10; i++) s.tone(1800 + Math.random() * 1600, 0.3 + i * 0.12, 0.25, 'sine', 0.05); },
  raio(s) { s.noise(0, 0.18, 0.3, 3000, 'highpass'); s.noise(0.05, 2.2, 0.32, 500, 'lowpass', 70); },
  bolo(s) { [[523, 0.8], [659, 0.95], [784, 1.1], [1046, 1.3]].forEach(([f, t], i) => s.tone(f, t, i === 3 ? 0.9 : 0.2, 'triangle', 0.1)); },
};
Sound.init();

/* ------------------------------------------------------------ estado */
let ws = null;
let token = LS.get('token', null) || SS.get('token');
let fk = ''; // chave só para os links de arquivo (vem no hello; não é o token da sessão)
let me = null;
let contacts = new Map();
let requests = [];
let gifsEnabled = false;
let wantStatus = 'online';
let manualClose = false;
let everConnected = false;
let initialized = false;
let listWin = null;
const convs = new Map();
let servers = new Map();      // id -> servidor (estilo Discord)
const srvWins = new Map();    // id -> janela do servidor aberta
const chUnread = new Map();   // 'ch:servidor:canal' -> não lidas
const convCalls = new Map();  // id da conversa -> participantes da chamada ativa
let httpsPort = 0;
const pendingFx = new Map();
const pendingOpen = new Set();
let zTop = 10;
let cascade = 0;

const theme = LS.get('theme', 'auto');
applyTheme(theme);
function applyTheme(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  LS.set('theme', t);
  recolorirMensagens();
}
// Estilo visual (independente de claro/escuro). "Sólido" desliga transparência e desfoque: o mais leve.
const ESTILOS = {
  vidro: ['Liquid Glass', 'Vidro translúcido, minimalista.'],
  solido: ['Sólido', 'Sem transparência nem desfoque. O mais leve.'],
  aurora: ['Aurora', 'Vidro com cores vivas.'],
};
applyEstilo(LS.get('estilo', 'vidro'));
function applyEstilo(e) {
  if (!ESTILOS[e]) e = 'vidro';
  document.documentElement.dataset.estilo = e;
  LS.set('estilo', e);
}
// Mudou o tema numa janela: as outras (conversas, servidores) acompanham na hora.
addEventListener('storage', ev => {
  if (ev.key === 'theme') applyTheme(LS.get('theme', 'auto'));
  if (ev.key === 'estilo') applyEstilo(LS.get('estilo', 'vidro'));
});
// Mensagens já na tela: recalcula a cor da fonte para o tema atual (texto escuro some no fundo escuro).
function recolorirMensagens() {
  for (const el of document.querySelectorAll('[style*="--cor"]')) el.style.color = readableColor(el.style.getPropertyValue('--cor').trim());
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => recolorirMensagens());
const isDark = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
function readableColor(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return 'inherit';
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  if (isDark() && lum < 0.35) return 'var(--text)';
  if (!isDark() && lum > 0.85) return 'var(--text)';
  return hex;
}

/* ============================================================ LOGIN */
const loginCard = $('#loginForm');
let regMode = false;

function setRegMode(on) {
  regMode = on;
  loginCard.classList.toggle('register', on);
  $('#loginBtn').textContent = on ? 'Criar conta e entrar' : 'Entrar';
  $('#lfPass').autocomplete = on ? 'new-password' : 'current-password';
  $('#loginErr').textContent = '';
  (on ? $('#lfName') : $('#lfEmail')).focus();
  medirSenha();
}

// Medidor de senha ao vivo (as mesmas regras que o servidor confere, em senha.js).
const FORCA = ['Muito fraca', 'Fraca', 'Boa', 'Forte', 'Muito forte'];
const ROTULO_REGRA = { tam: '8 caracteres ou mais', mai: 'Uma letra maiúscula', min: 'Uma letra minúscula', num: 'Um número', esp: 'Um símbolo (! @ # $ …)' };
function medirSenha() {
  const box = $('#senhaForca');
  const pw = $('#lfPass').value;
  box.hidden = !regMode || !pw;
  if (box.hidden || typeof checarSenha !== 'function') return;
  const r = checarSenha(pw, { email: $('#lfEmail').value, nome: $('#lfName').value });
  box.dataset.forca = r.forca;
  $('.sf-rotulo', box).textContent = r.ok ? FORCA[r.forca] : (r.longa || r.itens.every(i => i.ok) ? r.erro : FORCA[r.forca]);
  $('.sf-regras', box).innerHTML = r.longa
    ? '<li class="ok">Frase longa (16+ caracteres): ótima escolha</li>'
    : r.itens.map(i => `<li class="${i.ok ? 'ok' : ''}">${esc(ROTULO_REGRA[i.id] || i.txt)}</li>`).join('');
}
for (const id of ['#lfPass', '#lfEmail', '#lfName']) $(id).addEventListener('input', medirSenha);

// Termos de Uso e Política de Privacidade lidos aqui dentro (no app, abrir no navegador dava aviso de segurança).
const DOCS = [['/termos.html', 'Termos de Uso'], ['/privacidade.html', 'Privacidade'], ['/seguranca.html', 'Menores']];
const docCache = new Map();
async function carregarDoc(url) {
  if (!docCache.has(url)) {
    const html = await fetch(url).then(r => (r.ok ? r.text() : Promise.reject(new Error(r.status))));
    const art = new DOMParser().parseFromString(html, 'text/html').querySelector('article');
    if (!art) throw new Error('sem conteúdo');
    for (const el of art.querySelectorAll('script, style, iframe, object, embed, form')) el.remove();
    for (const el of art.querySelectorAll('*')) for (const a of [...el.attributes]) if (/^on/i.test(a.name) || (a.name === 'style')) el.removeAttribute(a.name);
    for (const a of art.querySelectorAll('a[href]')) { a.target = '_blank'; a.rel = 'noopener'; }
    docCache.set(url, art.innerHTML);
  }
  return docCache.get(url);
}
function lerTermos({ inicio = '/termos.html', aceitar = null, recusar = null, sub = '' } = {}) {
  const abas = aceitar ? DOCS.slice(0, 2) : DOCS;
  const m = modal({
    title: '📜 Termos e privacidade',
    sub: sub || (aceitar ? 'Resumo: a gente guarda o mínimo, não vende nada e você pode baixar ou apagar seus dados quando quiser.' : ''),
    wide: true,
    body: `<div class="doc-abas" role="tablist">${abas.map(([u, n]) => `<button type="button" role="tab" data-doc="${u}">${n}</button>`).join('')}</div>
      <div class="doc-leitor" tabindex="0"><p class="doc-carregando">Carregando…</p></div>`,
    actions: aceitar
      ? [recusar || { label: 'Agora não' }, { label: 'Li e aceito', cls: 'primary', action: () => { closeModal(); aceitar(); } }]
      : [{ label: 'Fechar', cls: 'primary' }],
  });
  const abrir = async url => {
    $$('.doc-abas button', m).forEach(b => b.setAttribute('aria-selected', b.dataset.doc === url));
    const leitor = $('.doc-leitor', m);
    leitor.innerHTML = '<p class="doc-carregando">Carregando…</p>';
    try { leitor.innerHTML = await carregarDoc(url); } catch { leitor.innerHTML = '<p class="doc-carregando">Não consegui carregar agora. Confira sua conexão e tente de novo.</p>'; }
    leitor.scrollTop = 0;
  };
  m.addEventListener('click', e => {
    const b = e.target.closest('[data-doc]');
    if (b) return abrir(b.dataset.doc);
    const a = e.target.closest('a[href]');
    const doc = a && DOCS.find(([u]) => a.getAttribute('href') === u);
    if (doc) { e.preventDefault(); abrir(doc[0]); }
  });
  abrir(abas.some(([u]) => u === inicio) ? inicio : abas[0][0]);
}
$('#lkLerTermos').onclick = () => lerTermos({ aceitar: () => { $('#lfTerms').checked = true; } });
// Links para os documentos (login, rodapé, menus) abrem no leitor em vez de outra aba.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || $('#overlay .doc-leitor')) return;
  const doc = DOCS.find(([u]) => a.getAttribute('href') === u);
  if (!doc) return;
  e.preventDefault();
  lerTermos({ inicio: doc[0], aceitar: regMode && a.closest('.termos-box') ? () => { $('#lfTerms').checked = true; } : null });
});
$('#toReg').onclick = () => setRegMode(true);
$('#toLogin').onclick = () => setRegMode(false);

function loginDp(avatar) {
  const el = $('#loginDp');
  el.className = 'dp xl st-on';
  el.innerHTML = avatar ? `<img src="${esc(avatar)}" alt="">` : '<span class="ph">🙂</span>';
}
$('#lfEmail').value = LS.get('lastEmail', '');
loginDp(LS.get('lastAvatar', null));
$('#lfStatus').value = LS.get('lastStatus', 'online');

// App de Windows: a janela fica escondida até a página estar desenhada do jeito certo; aí avisa o .exe
// para mostrar (nada de tela de login piscando antes da conversa ou da lista).
let prontaAvisada = false;
function janelaPronta() {
  document.documentElement.classList.remove('carregando');
  if (prontaAvisada || !window.chrome?.webview) return;
  prontaAvisada = true;
  desktopPost({ type: 'pronta' });
}
function loginError(msg) {
  janelaPronta();
  loginCard.classList.remove('busy');
  $('#loginErr').textContent = msg || '';
}

loginCard.addEventListener('submit', async e => {
  e.preventDefault();
  // App: sessão salva neste PC ("Lembrar minha senha") entra sem digitar a senha de novo.
  if (MODO === 'lista' && sessaoSalva && token && !regMode && !$('#lfPass').value) {
    salvarPrefsLogin();
    wantStatus = $('#lfStatus').value;
    LS.set('lastStatus', wantStatus);
    loginCard.classList.add('busy');
    return connect();
  }
  const email = $('#lfEmail').value.trim();
  const password = $('#lfPass').value;
  const name = $('#lfName').value.trim();
  const birth = $('#lfBirth').value;
  const terms = $('#lfTerms').checked;
  if (!email || !password || (regMode && (!name || !birth))) return loginError('Preencha todos os campos.');
  if (regMode && typeof checarSenha === 'function') {
    const s = checarSenha(password, { email, nome: name });
    if (!s.ok) { medirSenha(); $('#lfPass').focus(); return loginError(s.erro); }
  }
  // Sem o aceite: mostra os termos ali mesmo; "Li e aceito" marca e já cria a conta.
  if (regMode && !terms) return lerTermos({ aceitar: () => { $('#lfTerms').checked = true; loginCard.requestSubmit(); } });
  loginCard.classList.add('busy');
  $('#loginErr').textContent = '';
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignore */ }
  try {
    const r = await fetch('/api/' + (regMode ? 'register' : 'login'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, name, birth, terms }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return loginError(d.error || 'Não foi possível entrar.');
    entrouCom(d);
  } catch {
    loginError('Não foi possível falar com o servidor. Ele está rodando?');
  }
});
function entrouCom(d) {
  token = d.token;
  if ($('#lfRemember').checked) LS.set('token', token); else { LS.del('token'); SS.set('token', token); }
  LS.set('lastEmail', d.email);
  salvarPrefsLogin();
  wantStatus = $('#lfStatus').value;
  LS.set('lastStatus', wantStatus);
  $('#lfPass').value = '';
  loginCard.classList.add('busy');
  connect();
}
$('#cancelSignin').onclick = () => { manualClose = true; ws?.close(); loginError(''); };

/* ========================================================= CONEXÃO */
// Janelas de conversa/servidor do app: o boot.js já abriu a conexão (e pediu a conversa) antes de o
// app.js chegar; aqui ela é assumida, com as mensagens que chegaram nesse meio-tempo.
let conversaPedidaCedo = false;
function connect() {
  manualClose = false;
  try { ws?.close(); } catch { /* ignore */ }
  const cedo = window.__wsCedo;
  window.__wsCedo = null;
  const aproveita = !!cedo && cedo.ws.readyState <= 1;
  if (cedo && !aproveita) { try { cedo.ws.close(); } catch { /* ignore */ } }
  conversaPedidaCedo = aproveita && !!cedo.pediuConversa;
  ws = aproveita ? cedo.ws : new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  if (!aproveita) ws.onopen = () => send({ t: 'auth', token, status: me?.status || wantStatus });
  const receber = e => {
    let d;
    try { d = JSON.parse(e.data); } catch { return; }
    const h = H[d.t];
    if (h) { try { h(d); } catch (err) { console.error(d.t, err); } }
  };
  // As que chegaram antes só são tratadas depois de o app.js terminar de carregar (em ordem).
  let fila = aproveita ? cedo.fila : null;
  ws.onmessage = e => { if (fila) fila.push(e); else receber(e); };
  if (fila) setTimeout(() => { const f = fila; fila = null; for (const e of f) receber(e); }, 0);
  ws.onclose = () => {
    if (manualClose) return;
    if (!everConnected) return loginError('Não foi possível conectar. Verifique se o servidor está rodando.');
    setConn(false);
    setTimeout(() => { if (!manualClose) connect(); }, 2500);
  };
}
function send(o) { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); }
function setConn(ok) {
  $('#tbConn').classList.toggle('off', !ok);
  $('#tbConn').title = ok ? 'Conectado' : 'Desconectado';
  $('#connBanner').classList.toggle('hidden', ok);
}

async function logout() {
  if (MODO) desktopPost({ type: 'logout' });
  manualClose = true;
  try { await fetch('/api/logout', { method: 'POST', headers: { Authorization: token } }); } catch { /* ignore */ }
  LS.del('token'); SS.del('token');
  try { ws?.close(); } catch { /* ignore */ }
  location.reload();
}

/* ======================================================== HANDLERS */
const H = {
  stats(d) { mostrarEstatisticas(d); },
  hello(d) {
    everConnected = true;
    setConn(true);
    me = d.me;
    fk = d.fk || fk;
    if (d.stats) setTimeout(() => mostrarEstatisticas(d.stats));
    gifsEnabled = !!d.gifs;
    contacts = new Map(d.contacts.map(c => [c.email, c]));
    requests = d.requests;
    servers = new Map((d.servers || []).map(s => [s.id, s]));
    httpsPort = d.https || 0;
    convCalls.clear();
    for (const c of d.calls || []) convCalls.set(c.conv, c.participants);
    LS.set('lastAvatar', me.avatar);
    LS.set('lastEmail', me.email);
    if (!initialized) {
      initialized = true;
      $('#login').classList.add('hidden');
      $('#desktop').classList.remove('hidden');
      if (!MODO || MODO === 'lista') buildListWindow();
      if (!MODO) for (const id of Object.keys(d.unread || {})) { pendingOpen.add(id); send({ t: 'open', id, reveal: true }); }
      if (MODO === 'lista') for (const id of Object.keys(d.unread || {})) if (!id.startsWith('ch:')) janelaNativa('conversa', id, true);
      if (MODO === 'lista') desktopPost({ type: 'musicaAuto', on: musicaAuto() });
      if (requests.length) Sound.play('alert');
      checkInviteHash();
      checkAmigoHash();
    } else {
      for (const cv of convs.values()) send({ t: 'open', id: cv.id });
      for (const sw of srvWins.values()) {
        if (!servers.has(sw.id)) closeServerWin(sw); else { refreshServerWin(sw); send({ t: 'open', id: sw.cv.id }); }
      }
      if (Call.room) rejoinCall();
    }
    renderMe();
    renderList();
    renderServers();
  },

  authFail() {
    if (MODO === 'conversa' || MODO === 'servidor') return desktopPost({ type: 'fechar' });
    manualClose = true;
    LS.del('token'); SS.del('token');
    token = null;
    if (initialized) return location.reload();
    loginError('Sua sessão expirou. Entre novamente.');
  },

  me(d) {
    me = d.me;
    LS.set('lastAvatar', me.avatar);
    renderMe();
    for (const cv of convs.values()) refreshChrome(cv);
    for (const sw of srvWins.values()) { renderSrvMe(sw); renderMembers(sw); }
    if (Call.win) renderCallUi();
  },

  contacts(d) {
    contacts = new Map(d.contacts.map(c => [c.email, c]));
    requests = d.requests;
    me.groups = d.groups;
    renderList();
    for (const cv of convs.values()) refreshChrome(cv);
  },

  contact(d) {
    const c = d.contact;
    if (!c) return;
    const prev = contacts.get(c.email);
    contacts.set(c.email, c);
    if (prev && prev.status === 'offline' && c.status !== 'offline' && !c.blocked && (!MODO || MODO === 'lista')) {
      Sound.assinatura(c.som);
      toast({ person: c, title: nameHtml(c.name), text: 'acabou de entrar.', onclick: () => openChat(c.email) });
    }
    renderList();
    for (const cv of convs.values()) if (cv.members.includes(c.email)) { cv.info.set(c.email, { ...cv.info.get(c.email), ...c }); refreshChrome(cv); }
  },

  request(d) {
    const r = d.request;
    if (!requests.some(x => x.email === r.email)) requests.push(r);
    renderList();
    Sound.play('alert');
    toast({ person: r, title: nameHtml(r.name), text: 'adicionou você à lista de contatos.' });
  },

  conv(d) {
    const id = d.conv.id;
    if (id.startsWith('ch:')) return channelHistory(d);
    pendingOpen.delete(id);
    let cv = convs.get(id);
    if (!cv) cv = createConv(d.conv);
    else updateConvInfo(cv, d.conv);
    cv.messages = d.history;
    renderHistory(cv);
    if (d.reveal || d.focus) showWin(cv, d.focus);
    const fx = pendingFx.get(id);
    pendingFx.delete(id);
    if (fx) for (const m of fx) if (m.from !== me.email) liveEffects(cv, m);
  },

  msg(d) {
    const id = d.conv.id;
    const m = d.m;
    ftTrackOutgoing(id, m);
    if (id.startsWith('ch:')) return channelMsg(id, m);
    const cv = convs.get(id);
    if (!cv) {
      pendingFx.set(id, [...(pendingFx.get(id) || []), m]);
      if (!pendingOpen.has(id)) { pendingOpen.add(id); send({ t: 'open', id, reveal: true }); }
      return;
    }
    cv.messages.push(m);
    appendMsg(cv, m);
    if (m.from !== me.email) {
      stopTyping(cv, m.from);
      liveEffects(cv, m);
    }
  },

  typing(d) {
    const cv = getCv(d.conv);
    if (!cv) return;
    clearTimeout(cv.typing.get(d.from));
    cv.typing.set(d.from, setTimeout(() => stopTyping(cv, d.from), 5000));
    updateStatusBar(cv);
  },

  // Mensagem que muda depois de enviada (jogada no Jogo da Velha).
  msgAtualizada(d) {
    const cv = getCv(d.conv);
    if (!cv || !d.m) return;
    const i = cv.messages.findIndex(x => x.id === d.m.id);
    if (i >= 0) cv.messages[i] = { ...cv.messages[i], ...d.m };
    const card = $(`.jogo-card[data-jogo="${CSS.escape(d.m.id)}"]`, cv.msgsEl);
    if (card) card.outerHTML = jogoHtml(cv, i >= 0 ? cv.messages[i] : d.m);
    if (d.m.type === 'jogo' && d.m.fim && d.m.fim !== 'empate') {
      const ganhou = (d.m.fim === 'x' ? d.m.x : d.m.o) === me.email;
      Sound.play(ganhou ? 'join' : 'leave');
    } else if (d.m.type === 'jogo' && !d.m.fim && (d.m.vez === 'x' ? d.m.x : d.m.o) === me.email) Sound.play('mute');
  },

  react(d) {
    const cv = getCv(d.conv);
    if (!cv) return;
    const m = cv.messages.find(x => x.id === d.msg);
    if (m) m.reactions = d.reactions;
    const line = $(`.m-line[data-id="${CSS.escape(d.msg)}"]`, cv.msgsEl);
    if (line) renderReactions(cv, line, d.reactions);
  },

  nudgeLimit(d) {
    const cv = convs.get(d.conv);
    if (cv) sysLine(cv, 'Você não pode chamar a atenção com tanta frequência. ⏳');
  },

  err(d) { toast({ icon: '⚠️', title: 'Ops!', text: esc(d.text) }); Sound.play('alert'); },
  info(d) { toast({ icon: '✅', title: 'Pronto', text: esc(d.text) }); },
};

function person(email, cv) {
  if (me && email === me.email) return me;
  const c = contacts.get(email) || cv?.info.get(email) || [...convs.values()].find(x => x.info.has(email))?.info.get(email);
  if (c) return c;
  for (const s of servers.values()) { const m = s.members.find(x => x.email === email); if (m) return m; }
  return { email, name: email, status: 'offline' };
}
function getCv(id) {
  if (convs.has(id)) return convs.get(id);
  for (const sw of srvWins.values()) if (sw.cv.id === id) return sw.cv;
  return null;
}

/* ====================================================== AVATAR/DP */
function dpHtml(p, size = 'md', tag = 'div', attrs = '') {
  const st = p === me || p?.email === me?.email ? stClass(me.status) : stClass(p?.status);
  const inner = p?.avatar ? `<img src="${esc(p.avatar)}" alt="" draggable="false">` : `<span class="ph">${esc(initials(p?.name || p?.email))}</span>`;
  return `<${tag} class="dp ${size} st-${st}" style="--acc:${accentCss(p?.accent)}" ${attrs}>${inner}</${tag}>`;
}

/* ================================================= GERENCIADOR DE JANELAS */
function makeWindow({ id, cls, title, html, x, y, w, h, onClose, onMin, onMoved }) {
  const win = document.createElement('div');
  win.className = 'window entering ' + cls;
  setTimeout(() => win.classList.remove('entering'), 320);
  if (id) win.id = id;
  const W = Math.min(w, innerWidth - 16);
  const Hh = Math.min(h, innerHeight - 80);
  win.style.cssText = `left:${clamp(x, 4, Math.max(4, innerWidth - W - 4))}px;top:${clamp(y, 4, Math.max(4, innerHeight - Hh - 70))}px;width:${W}px;height:${Hh}px`;
  win.innerHTML = `<div class="titlebar"><div class="tb-title">${title}</div><div class="tb-btns">
      <button class="tb-min" title="Minimizar" aria-label="Minimizar">—</button>
      <button class="tb-close" title="Fechar" aria-label="Fechar">✕</button></div></div>
    <div class="wbody">${html}</div>`;
  $('#windows').append(win);
  $('.tb-close', win).onclick = e => { e.stopPropagation(); onClose?.(); };
  $('.tb-min', win).onclick = e => { e.stopPropagation(); onMin?.(); };
  win.addEventListener('pointerdown', () => focusWin(win), true);
  enableDrag(win, onMoved);
  return win;
}

function enableDrag(win, onMoved) {
  const bar = $('.titlebar', win);
  bar.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button') || isMobile()) return;
    const r = win.getBoundingClientRect();
    const ox = e.clientX - r.left;
    const oy = e.clientY - r.top;
    bar.setPointerCapture(e.pointerId);
    const move = ev => {
      win.style.left = clamp(ev.clientX - ox, -r.width + 100, innerWidth - 100) + 'px';
      win.style.top = clamp(ev.clientY - oy, 0, innerHeight - 110) + 'px';
    };
    const up = () => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
      onMoved?.(parseInt(win.style.left, 10), parseInt(win.style.top, 10));
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
  });
}

function focusWin(win) {
  if (!win) return;
  win.style.zIndex = ++zTop;
  for (const w of $$('.window.focused')) if (w !== win) w.classList.remove('focused');
  win.classList.add('focused');
  if (win._cv) markRead(win._cv);
  if (win._srv) clearChannelUnread(win._srv);
  renderTaskbar();
}
function topWindow() {
  return $$('.window:not(.minimized)').sort((a, b) => (+b.style.zIndex || 0) - (+a.style.zIndex || 0))[0];
}
function minimize(win) {
  win.classList.add('minimized');
  win.classList.remove('focused');
  const next = topWindow();
  if (next) focusWin(next); else renderTaskbar();
}

/* ================================================== LISTA DE CONTATOS */
function buildListWindow() {
  const pos = LS.get('listPos', null);
  listWin = makeWindow({
    id: 'w-list', cls: 'w-list',
    title: '<img src="logo.svg" alt=""> MSN',
    x: pos?.x ?? 24, y: pos?.y ?? 20, w: 340, h: 660,
    onClose: () => minimize(listWin), onMin: () => minimize(listWin),
    onMoved: (x, y) => LS.set('listPos', { x, y }),
    html: `
      <div class="me" id="meBox">
        <button class="dp lg" id="myDp" title="Alterar imagem de exibição"></button>
        <div class="me-info">
          <button class="me-name" id="myName" title="Alterar status"><span class="nm"></span><small></small><span aria-hidden="true">▾</span></button>
          <input class="pm-input" id="myPm" maxlength="140" placeholder="Compartilhe uma mensagem rápida" aria-label="Mensagem pessoal">
          <div class="me-music hidden" id="myMusic"></div>
        </div>
      </div>
      <div class="list-tabs" role="tablist">
        <button data-tab="contacts" class="on" role="tab">👤 Contatos</button>
        <button data-tab="servers" role="tab">🌐 Servidores <span id="srvBadge" class="badge hidden"></span></button>
      </div>
      <div class="list-tools">
        <input class="search" id="search" type="search" placeholder="Procurar contatos…" aria-label="Procurar contatos">
        <button class="icon-btn" id="addBtn" title="Adicionar contato" aria-label="Adicionar contato">➕</button>
        <button class="icon-btn" id="moreBtn" title="Menu" aria-label="Menu">☰</button>
      </div>
      <div class="requests" id="requests"></div>
      <ul class="clist" id="clist"></ul>
      <div class="srv-pane hidden" id="srvPane"></div>
      <div class="online-agora" id="onlineAgora" hidden></div>
      <div class="list-foot" id="listFoot"></div>`,
  });
  focusWin(listWin);

  const setTab = tab => {
    LS.set('listTab', tab);
    $$('.list-tabs button', listWin).forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const srv = tab === 'servers';
    $('.list-tools', listWin).classList.toggle('hidden', srv);
    $('#requests').classList.toggle('hidden', srv);
    $('#clist').classList.toggle('hidden', srv);
    $('#srvPane').classList.toggle('hidden', !srv);
    // Na lista compacta do app as abas somem: o ícone 🌐 e o "← Contatos" fazem a troca.
    const ic = $('[data-ic="srv"]', listWin);
    if (ic) { ic.classList.toggle('on', srv); ic.title = srv ? 'Voltar para os contatos' : 'Servidores'; ic.setAttribute('aria-label', ic.title); }
    if (srv) renderServers();
  };
  $('.list-tabs', listWin).addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
  setTab(LS.get('listTab', 'contacts'));
  $('#srvPane').addEventListener('click', e => {
    const a = e.target.closest('[data-sa]');
    if (a?.dataset.sa === 'voltar') return $('.list-tabs [data-tab="contacts"]', listWin).click();
    if (a) return a.dataset.sa === 'create' ? createServerModal() : joinServerModal();
    const it = e.target.closest('.srv-item');
    if (it) openServer(it.dataset.id);
  });
  $('#srvPane').addEventListener('contextmenu', e => {
    const it = e.target.closest('.srv-item');
    if (it) { e.preventDefault(); serverMenu(it.dataset.id, e.clientX, e.clientY); }
  });

  $('#myDp').onclick = () => dpModal();
  $('#myName').onclick = e => statusMenu(e.currentTarget);
  const pm = $('#myPm');
  const savePm = () => { if (pm.value !== me.pm) send({ t: 'profile', pm: pm.value }); };
  pm.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); pm.blur(); } if (e.key === 'Escape') { pm.value = me.pm; pm.blur(); } });
  pm.addEventListener('blur', savePm);
  $('#search').addEventListener('input', renderList);
  $('#addBtn').onclick = () => addContactModal();
  $('#moreBtn').onclick = e => mainMenu(e.currentTarget);

  const list = $('#clist');
  list.addEventListener('dblclick', e => { const c = e.target.closest('.contact'); if (c) openChat(c.dataset.email); });
  list.addEventListener('click', e => {
    const g = e.target.closest('.grp-h');
    if (g) return toggleGroup(g.parentElement.dataset.group);
    const c = e.target.closest('.contact');
    if (c && isCoarse()) openChat(c.dataset.email);
    if (e.target.closest('[data-act="add"]')) addContactModal();
  });
  list.addEventListener('keydown', e => { const c = e.target.closest('.contact'); if (c && e.key === 'Enter') openChat(c.dataset.email); });
  list.addEventListener('contextmenu', e => {
    const c = e.target.closest('.contact');
    const g = e.target.closest('.grp-h');
    if (c) { e.preventDefault(); contactMenu(c.dataset.email, e.clientX, e.clientY); }
    else if (g) { e.preventDefault(); groupMenu(g.parentElement.dataset.group, e.clientX, e.clientY); }
  });
  $('#requests').addEventListener('click', e => {
    const b = e.target.closest('button[data-req]');
    if (!b) return;
    send({ t: 'respond', email: b.dataset.req, accept: b.dataset.accept === '1' });
    requests = requests.filter(r => r.email !== b.dataset.req);
    renderList();
  });

  let tip = Math.floor(Math.random() * TIPS.length);
  const showTip = () => { const [i, t] = TIPS[tip++ % TIPS.length]; $('#listFoot').innerHTML = `<span class="tip-ico">${i}</span><span>${t}</span>`; };
  showTip();
  setInterval(showTip, 12000);
}

/* "Tem 1.234 pessoas no MSN 2026 agora" (como a Steam mostra quantos estão jogando). */
const numeroBR = n => Number(n || 0).toLocaleString('pt-BR');
let estatisticasAtuais = null;
function textoEstatisticas(s) {
  return `<span class="oa-dot" aria-hidden="true"></span><span><b>${numeroBR(s.online)}</b> ${s.online === 1 ? 'pessoa' : 'pessoas'} no MSN 2026 agora · ${numeroBR(s.contas)} ${s.contas === 1 ? 'conta' : 'contas'}</span>`;
}
function mostrarEstatisticas(s) {
  if (!s || typeof s.online !== 'number') return;
  estatisticasAtuais = s;
  for (const el of [$('#onlineAgora'), $('#loginOnline')]) {
    if (!el) continue;
    el.innerHTML = textoEstatisticas(s);
    el.hidden = false;
  }
}
// Na tela de entrar ainda não há conexão: pergunta ao servidor de vez em quando.
async function buscarEstatisticas() {
  if (MODO === 'tela' || MODO === 'conversa' || MODO === 'servidor') return;
  if (me) return;
  try {
    const r = await fetch('/api/estatisticas', { cache: 'no-store' });
    if (r.ok) mostrarEstatisticas(await r.json());
  } catch { /* sem rede: só não mostra */ }
}
buscarEstatisticas();
setInterval(buscarEstatisticas, 60000);

function renderMe() {
  if (!me || !listWin) return;
  const dp = $('#myDp');
  dp.className = `dp lg st-${stClass(me.status)}`;
  dp.style.setProperty('--acc', accentCss(me.accent));
  dp.innerHTML = me.avatar ? `<img src="${esc(me.avatar)}" alt="">` : `<span class="ph">${esc(initials(me.name))}</span>`;
  aplicarCena($('#meBox'), me.accent);
  $('#myName .nm').innerHTML = nameHtml(me.name);
  $('#myName small').textContent = `(${STATUS[me.status] || 'Disponível'})`;
  if (document.activeElement !== $('#myPm')) $('#myPm').value = me.pm || '';
  const mu = $('#myMusic');
  mu.classList.toggle('hidden', !(me.music?.on && me.music.text));
  mu.innerHTML = me.music?.on ? `<span class="eq"><i></i><i></i><i></i></span> ${esc(me.music.text)}` : '';
  renderTaskbar();
}

function toggleGroup(id) {
  const set = new Set(LS.get('collapsed', []));
  if (set.has(id)) set.delete(id); else set.add(id);
  LS.set('collapsed', [...set]);
  renderList();
}

function contactRow(c) {
  if (MODO) return contactRowCompacto(c);
  const st = c.blocked ? 'offline' : c.status;
  const sub = c.music ? `<div class="cp music">🎵 ${esc(c.music)}</div>` : c.pm ? `<div class="cp">${nameHtml(c.pm)}</div>` : '';
  const stLabel = c.pending ? ' <em>(pendente)</em>' : st !== 'online' && st !== 'offline' ? ` <em>(${STATUS[st]})</em>` : '';
  const unread = naoLidasDe(c.email);
  return `<li class="contact ${st === 'offline' ? 'offline' : ''} ${c.blocked ? 'blocked' : ''}" data-email="${esc(c.email)}" tabindex="0" title="${esc(emailVisivel(c.email))}">
    ${dpHtml({ ...c, status: st }, 'sm')}
    <div class="ci"><div class="cn">${nameHtml(c.name)}${stLabel}</div>${sub}</div>
    ${bolinhaNaoLidas(unread)}
  </li>`;
}

function renderList() {
  if (!listWin || !me) return;
  if (me.pending) return renderPending();
  // pedidos de amizade
  $('#requests').innerHTML = requests.map(r => `
    <div class="req">${dpHtml({ ...r, status: 'online' }, 'sm')}
      <div class="req-text"><b>${nameHtml(r.name)}</b>quer adicionar você</div>
      <button class="btn primary" data-req="${esc(r.email)}" data-accept="1">Aceitar</button>
      <button class="btn" data-req="${esc(r.email)}" data-accept="0" title="Recusar">✕</button>
    </div>`).join('');

  const q = $('#search').value.trim().toLowerCase();
  const all = [...contacts.values()];
  if (!all.length) {
    $('#clist').innerHTML = `<li class="list-empty"><span class="big">👋</span>Sua lista ainda está vazia.<br>Adicione amigos pelo código deles (tipo <b>nick#1234</b>) ou mande o seu convite.<br><br><button class="btn primary" data-act="add">➕ Adicionar contato</button></li>`;
    return;
  }
  const list = all.filter(c => !q || nomeLimpo(c.name).toLowerCase().includes(q) || c.email.includes(q) || (c.pm || '').toLowerCase().includes(q));
  const isOn = c => c.status !== 'offline' && !c.blocked;
  const sort = (a, b) => nomeLimpo(a.name).localeCompare(nomeLimpo(b.name), 'pt-BR');
  const collapsed = new Set(LS.get('collapsed', []));
  let html = '';
  const group = (id, name, items, count) => `
    <li class="grp ${collapsed.has(id) ? 'collapsed' : ''}" data-group="${esc(id)}">
      <div class="grp-h"><span class="chev">▼</span>${esc(name)} <span class="count">(${count})</span></div>
      <ul class="grp-items">${items.length ? items.map(contactRow).join('') : '<li class="grp-empty">Ninguém por aqui</li>'}</ul>
    </li>`;
  if (MODO && LS.get('organizar', 'status') === 'status') {
    // Como o Messenger: "Online (5)" e "Offline (125)"
    const on = list.filter(isOn).sort(sort);
    html += group('__on', 'Online', on, on.length);
  } else for (const g of me.groups) {
    const members = list.filter(c => c.group === g.id || (!me.groups.some(x => x.id === c.group) && g.id === me.groups[0].id));
    if (q && !members.length) continue;
    const on = members.filter(isOn).sort(sort);
    html += group(g.id, g.name, on, `${on.length}/${members.length}`);
  }
  const off = list.filter(c => !isOn(c)).sort(sort);
  if (off.length || !q) html += group('__off', 'Offline', off, off.length);
  if (q && !list.length) html = `<li class="list-empty"><span class="big">🔍</span>Nenhum contato encontrado para "${esc(q)}".</li>`;
  $('#clist').innerHTML = html;
}

/* ============================================================ MENUS */
let menuClose = null;
function showMenu(x, y, items) {
  hideMenu();
  const m = $('#menu');
  m.innerHTML = '';
  for (const it of items) {
    if (it === '-') { m.append(document.createElement('hr')); continue; }
    if (it.header) { const h = document.createElement('div'); h.className = 'ctx-h'; h.innerHTML = it.header; m.append(h); continue; }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = it.danger ? 'danger' : '';
    b.disabled = !!it.disabled;
    b.innerHTML = `<span class="mi">${iconeDe(it.icon || '')}</span><span>${it.label}</span>${it.checked ? '<span class="ck">✓</span>' : ''}`;
    b.onclick = () => { hideMenu(); it.action?.(); };
    m.append(b);
  }
  m.classList.remove('hidden');
  const r = m.getBoundingClientRect();
  const topoMin = MODO ? 44 : 8; // menus nunca por baixo da barra de título do app
  m.style.maxHeight = `calc(100vh - ${topoMin + 8}px)`;
  const h = m.offsetHeight;
  m.style.left = clamp(x, 8, innerWidth - r.width - 8) + 'px';
  m.style.top = clamp(y + h > innerHeight - 8 ? y - h : y, topoMin, Math.max(topoMin, innerHeight - h - 8)) + 'px';
  const close = e => { if (!m.contains(e.target)) hideMenu(); };
  setTimeout(() => document.addEventListener('pointerdown', close, true));
  menuClose = () => document.removeEventListener('pointerdown', close, true);
}
function hideMenu() { $('#menu').classList.add('hidden'); menuClose?.(); menuClose = null; }
function menuAt(el, items) { const r = el.getBoundingClientRect(); showMenu(r.left, r.bottom + 4, items); }

function setStatus(s) { send({ t: 'status', status: s }); LS.set('lastStatus', s); }
function statusMenu(el) {
  menuAt(el, [
    { header: 'Meu status' },
    ...STATUS_ORDER.map(s => ({ label: STATUS[s], icon: `<span class="sdot ${stClass(s)}"></span>`, checked: me.status === s, action: () => setStatus(s) })),
    '-',
    { label: 'Alterar nome de exibição…', icon: '✏️', action: nameModal },
    { label: 'Alterar imagem de exibição…', icon: '🖼️', action: dpModal },
    { label: 'O que estou ouvindo…', icon: '🎵', action: musicModal },
    { label: 'Mudar cena…', icon: '🎨', action: accentModal },
    { label: 'Som de assinatura…', icon: '🔔', action: somModal },
    '-',
    { label: 'Sair', icon: '🚪', action: logout },
  ]);
}
function mainMenu(el) {
  const th = LS.get('theme', 'auto');
  menuAt(el, [
    { label: 'Adicionar contato…', icon: '➕', action: addContactModal },
    { label: 'Convidar um amigo…', icon: '💌', action: conviteModal },
    { label: 'Criar grupo…', icon: '📁', action: createGroupModal },
    '-',
    { label: 'Fonte das mensagens…', icon: '🔤', action: fontModal },
    { label: 'Mudar cena…', icon: '🎨', action: accentModal },
    { label: 'Som de assinatura…', icon: '🔔', action: somModal },
    ...(MODO ? [
      { header: 'Organizar contatos por' },
      { label: 'Status (Online / Offline)', icon: '🟢', checked: LS.get('organizar', 'status') === 'status', action: () => { LS.set('organizar', 'status'); renderList(); } },
      { label: 'Grupos', icon: '📁', checked: LS.get('organizar', 'status') === 'grupos', action: () => { LS.set('organizar', 'grupos'); renderList(); } },
    ] : []),
    { label: `Aparência (${ESTILOS[LS.get('estilo', 'vidro')]?.[0] || 'Liquid Glass'}, ${{ auto: 'automático', light: 'claro', dark: 'escuro' }[th] || 'automático'})…`, icon: '🖌️', action: aparenciaModal },
    '-',
    { label: Sound.on ? 'Sons ativados' : 'Sons desativados', icon: Sound.on ? '🔊' : '🔇', checked: Sound.on, action: () => { Sound.on = !Sound.on; LS.set('sound', Sound.on); } },
    ...(MODO ? [{ label: 'Winks e "chamar atenção" na tela inteira', icon: '🖥️', checked: telaInteira(), action: () => LS.set('telaInteira', !telaInteira()) }] : []),
    { label: 'Notificações da área de trabalho', icon: '🔔', checked: 'Notification' in window && Notification.permission === 'granted', action: () => { try { Notification.requestPermission(); } catch { /* ignore */ } } },
    '-',
    ...(isInstalled() ? [] : [{ label: 'Instalar como aplicativo…', icon: '📲', action: installApp }]),
    { label: 'Dispositivos de áudio e vídeo…', icon: '🎙️', action: deviceModal },
    { label: 'Privacidade e meus dados…', icon: '🔒', action: privacyModal },
    ...(relayDisponivel ? [{ label: 'Esconder meu IP em todas as chamadas e arquivos', icon: '🕶️', checked: ipPrivado(), action: () => { LS.set('ipPrivado', !ipPrivado()); toast({ icon: '🕶️', title: 'Modo privado', text: ipPrivado() ? 'Chamadas e arquivos vão passar pelo servidor do MSN: ninguém vê o seu IP (pode ficar um pouco mais lento).' : 'Com contatos, chamadas e arquivos voltam a ir direto (mais rápido). Com quem não é contato, o IP continua escondido.' }); } }] : []),
    ...(me.minor ? [] : [{ label: 'Supervisão familiar…', icon: '👪', action: supervisionModal }]),
    ...(me.admin ? [{ label: `Moderação${modOpenCount ? ` (${modOpenCount})` : ''}…`, icon: '🛡️', action: moderationModal }] : []),
    ...(me.adminPending ? [{ label: 'Ativar moderação…', icon: '🛡️', action: async () => { const code = await promptModal({ title: '🛡️ Ativar moderação', sub: 'Digite o código que aparece no terminal do servidor (ou no arquivo data/codigo-moderacao.txt).', label: 'Código de ativação', max: 12, ok: 'Ativar' }); if (code) send({ t: 'adminActivate', code }); } }] : []),
    { label: 'Sobre o MSN 2026', icon: 'ℹ️', action: aboutModal },
    { label: 'Sair', icon: '🚪', action: logout },
  ]);
}
function contactMenu(email, x, y) {
  const c = contacts.get(email);
  if (!c) return;
  showMenu(x, y, [
    { header: nameHtml(c.name) },
    { label: 'Enviar mensagem instantânea', icon: '💬', action: () => openChat(email) },
    { label: 'Copiar e-mail', icon: '📋', action: () => navigator.clipboard?.writeText(email) },
    { header: 'Mover para' },
    ...me.groups.map(g => ({ label: esc(g.name), icon: '📁', checked: c.group === g.id, action: () => send({ t: 'move', email, group: g.id }) })),
    '-',
    { label: c.blocked ? 'Desbloquear' : 'Bloquear', icon: c.blocked ? '✅' : '🚫', action: () => send({ t: 'block', email, blocked: !c.blocked }) },
    { label: 'Excluir contato…', icon: '🗑️', danger: true, action: async () => { if (await confirmModal(`Excluir ${esc(c.name)} da sua lista de contatos?`, 'Excluir', true)) send({ t: 'remove', email }); } },
    { label: 'Denunciar…', icon: '🚩', danger: true, action: () => reportModal({ user: email }, `a conta de ${nameHtml(c.name)}`) },
  ]);
}
function groupMenu(id, x, y) {
  if (id === '__off') return showMenu(x, y, [{ label: 'Criar grupo…', icon: '📁', action: createGroupModal }]);
  const g = me.groups.find(x => x.id === id);
  if (!g) return;
  showMenu(x, y, [
    { header: esc(g.name) },
    { label: 'Renomear grupo…', icon: '✏️', action: async () => { const n = await promptModal({ title: 'Renomear grupo', value: g.name, max: 40 }); if (n) send({ t: 'groupRename', id, name: n }); } },
    { label: 'Criar grupo…', icon: '📁', action: createGroupModal },
    { label: 'Excluir grupo…', icon: '🗑️', danger: true, disabled: me.groups.length <= 1, action: async () => { if (await confirmModal(`Excluir o grupo "${esc(g.name)}"? Os contatos dele vão para outro grupo.`, 'Excluir', true)) send({ t: 'groupDelete', id }); } },
  ]);
}

/* =========================================================== MODAIS */
let modalCleanup = null;
function modal({ title, sub, body = '', actions = [], wide = false, onOpen }) {
  closeModal();
  const ov = $('#overlay');
  const rotulo = String(title).replace(/<[^>]+>/g, '');
  // Emoji no começo do título vira o ícone da marca.
  const te = tirarEmojiInicial(title);
  if (te) title = `<span class="m-ic">${icone(te.ic)}</span>${te.resto}`;
  ov.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(rotulo)}">
    <h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}<div class="modal-body">${body}</div><div class="modal-actions"></div></div>`;
  const m = ov.firstElementChild;
  const act = $('.modal-actions', m);
  for (const a of actions) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ' + (a.cls || '');
    b.textContent = a.label;
    b.onclick = () => a.action ? a.action(m, b) : closeModal();
    act.append(b);
  }
  ov.classList.remove('hidden');
  ov.onpointerdown = e => { if (e.target === ov) closeModal(); };
  onOpen?.(m);
  const first = $('input:not([type=hidden]):not([type=file]), select, textarea', m);
  if (first && !isCoarse()) setTimeout(() => first.focus(), 30);
  return m;
}
function closeModal() {
  const ov = $('#overlay');
  if (ov.classList.contains('hidden')) return;
  ov.classList.add('hidden');
  ov.innerHTML = '';
  const c = modalCleanup;
  modalCleanup = null;
  c?.();
}
function confirmModal(text, ok = 'OK', danger = false) {
  return new Promise(res => {
    modalCleanup = () => res(false);
    modal({
      title: 'Confirmar', body: `<p style="margin:0">${text}</p>`,
      actions: [{ label: 'Cancelar' }, { label: ok, cls: danger ? 'danger' : 'primary', action: () => { modalCleanup = null; closeModal(); res(true); } }],
    });
  });
}
function promptModal({ title, sub, label = '', value = '', placeholder = '', max = 100, ok = 'Salvar' }) {
  return new Promise(res => {
    modalCleanup = () => res(null);
    const done = m => { const v = $('input', m).value.trim(); modalCleanup = null; closeModal(); res(v || null); };
    modal({
      title, sub,
      body: `<label class="field"><span>${label}</span><input class="input" maxlength="${max}" value="${esc(value)}" placeholder="${esc(placeholder)}"></label>`,
      actions: [{ label: 'Cancelar' }, { label: ok, cls: 'primary', action: done }],
      onOpen: m => $('input', m).addEventListener('keydown', e => { if (e.key === 'Enter') done(m); }),
    });
  });
}

// Editor do nick: botões que colocam os códigos de cor e uma prévia de como os amigos vão ver.
function nameModal() {
  const cores = ['vermelho', 'laranja', 'amarelo', 'verde', 'ciano', 'azul', 'roxo', 'rosa', 'marrom', 'cinza', 'preto', 'branco'];
  const salvar = m => { const v = $('#nkTxt', m).value.trim(); if (v) send({ t: 'profile', name: v }); closeModal(); };
  modal({
    title: '✏️ Nome de exibição',
    sub: 'Pode usar emoticons, tipo <b>(L)</b> ou <b>(H)</b>, e colorir o nick como nos velhos tempos: selecione um pedaço e clique numa cor. 🌈',
    body: `<div class="nk-barra" role="toolbar" aria-label="Formatar o nick">
        ${cores.map(c => `<button type="button" class="nk-cor" data-c="${c}" title="${c}" aria-label="Cor ${c}" style="background:${CORES_NICK[c]}"></button>`).join('')}
        <button type="button" class="nk-bt" data-grad="1" title="Degradê entre duas cores">Degradê</button>
        <button type="button" class="nk-bt" data-w="arco" title="Arco-íris">🌈</button>
        <button type="button" class="nk-bt" data-w="b" title="Negrito"><b>N</b></button>
        <button type="button" class="nk-bt" data-w="i" title="Itálico"><i>I</i></button>
        <button type="button" class="nk-bt" data-w="u" title="Sublinhado"><u>S</u></button>
        <button type="button" class="nk-bt" data-limpar="1" title="Tirar todas as cores">Limpar</button>
      </div>
      <label class="field"><span>Nick</span><input id="nkTxt" class="input" maxlength="80" value="${esc(me.name)}"></label>
      <div class="nk-prev-l">Como aparece:</div><div class="nk-prev" id="nkPrev"></div>
      <p class="muted nk-dica">Códigos: <code>[c=azul]oi[/c]</code> · degradê <code>[c=azul]oi[/c=rosa]</code> · <code>[arco]oi[/arco]</code> · <code>[b]</code> <code>[i]</code> <code>[u]</code> · fundo <code>[a=amarelo]oi[/a]</code></p>`,
    actions: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'primary', action: salvar }],
    onOpen: m => {
      const t = $('#nkTxt', m);
      let grad = null;
      const prev = () => { $('#nkPrev', m).innerHTML = nameHtml(t.value) || '&nbsp;'; $('[data-grad]', m).classList.toggle('on', !!grad); };
      const envolve = (abre, fecha) => {
        const a = t.selectionStart ?? t.value.length, b = t.selectionEnd ?? a;
        const [i, f] = a === b ? [0, t.value.length] : [a, b];
        const novo = t.value.slice(0, i) + abre + t.value.slice(i, f) + fecha + t.value.slice(f);
        if (novo.length > 80) return toast({ icon: '✏️', title: 'Nick', text: 'Não cabe: o nick (com os códigos) vai até 80 caracteres.' });
        t.value = novo;
        t.focus();
        t.setSelectionRange(i, i + abre.length + (f - i) + fecha.length);
        prev();
      };
      m.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || !m.contains(b)) return;
        if (b.dataset.c) {
          if (grad === '') { grad = b.dataset.c; toast({ icon: '🎨', title: 'Degradê', text: 'Agora escolha a cor do fim.' }); return prev(); }
          if (grad) { const g = grad; grad = null; return envolve(`[c=${g}]`, `[/c=${b.dataset.c}]`); }
          return envolve(`[c=${b.dataset.c}]`, '[/c]');
        }
        if (b.dataset.grad) { grad = grad === null ? '' : null; if (grad === '') toast({ icon: '🎨', title: 'Degradê', text: 'Escolha a cor do começo.' }); return prev(); }
        if (b.dataset.w) return envolve(`[${b.dataset.w}]`, `[/${b.dataset.w}]`);
        if (b.dataset.limpar) { t.value = nomeLimpo(t.value); prev(); }
      });
      t.addEventListener('input', prev);
      t.addEventListener('keydown', e => { if (e.key === 'Enter') salvar(m); });
      prev();
    },
  });
}
/* ------------------------------------------ código nick#1234 e convite */
const CODIGO_RE = /^([a-z0-9_.]{2,16})#(\d{4})$/i;
const baseConvite = () => me?.convite || location.origin;
function textoConvite() {
  const b = baseConvite();
  return `Bora conversar no MSN 2026! 💬\nMe adiciona: ${me.codigo}\n👉 ${b}/c/${me.codigo.replace('#', '-')}`;
}
async function copiar(texto, btn) {
  try { await navigator.clipboard.writeText(texto); } catch {
    const t = document.createElement('textarea'); t.value = texto; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }
  if (btn) { const o = btn.textContent; btn.textContent = 'Copiado! ✓'; setTimeout(() => { btn.textContent = o; }, 1800); }
}
const meuCodigoHtml = () => `<div class="meu-codigo">
    <div><span>Seu código</span><b>${esc(me.codigo || '')}</b></div>
    <button type="button" class="btn primary" data-cv="convite">Copiar convite</button>
  </div>`;
function ligarMeuCodigo(m) {
  m.addEventListener('click', e => {
    const b = e.target.closest('[data-cv]');
    if (!b) return;
    if (b.dataset.cv === 'convite') copiar(textoConvite(), b);
    if (b.dataset.cv === 'codigo') copiar(me.codigo, b);
    if (b.dataset.cv === 'nick') nickModal();
  });
}

function addContactModal(preencher = '') {
  const done = m => {
    const alvo = $('#acEmail', m).value.trim();
    if (!alvo) return;
    if (!alvo.includes('@') && !CODIGO_RE.test(alvo.replace(/\s+/g, ''))) {
      $('#acErro', m).textContent = 'Use o código no formato nick#1234 (ou o e-mail da pessoa).';
      return;
    }
    send({ t: 'addContact', email: alvo.replace(/\s+/g, ''), group: $('#acGroup', m).value });
    closeModal();
  };
  modal({
    title: 'Adicionar um contato', sub: 'Digite o código que seu amigo te passou (tipo <b>nick#1234</b>) ou o e-mail dele.',
    body: `<label class="field"><span>Código ou e-mail</span><input id="acEmail" class="input" type="text" autocomplete="off" spellcheck="false" placeholder="amigo#1234" maxlength="120" value="${esc(preencher)}"></label>
      <p id="acErro" class="erro-campo" role="alert"></p>
      <label class="field"><span>Grupo</span><select id="acGroup" class="input">${me.groups.map(g => `<option value="${esc(g.id)}" ${g.id === me.defaultGroup ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
      ${me.codigo ? `<p class="sub" style="margin:6px 0 0">Ainda não tem o código do seu amigo? Mande o seu:</p>${meuCodigoHtml()}` : ''}`,
    actions: [{ label: 'Cancelar' }, { label: 'Adicionar', cls: 'primary', action: done }],
    onOpen: m => {
      $('#acEmail', m).addEventListener('keydown', e => { if (e.key === 'Enter') done(m); });
      $('#acEmail', m).addEventListener('input', () => { $('#acErro', m).textContent = ''; });
      ligarMeuCodigo(m);
    },
  });
}

function conviteModal() {
  if (!me?.codigo) return;
  modal({
    title: '💌 Convidar um amigo', sub: 'Copie e mande no WhatsApp, Discord ou onde quiser. Seu amigo te adiciona pelo código.',
    body: `${meuCodigoHtml()}
      <textarea class="input convite-texto" readonly rows="6">${esc(textoConvite())}</textarea>
      <div class="convite-acoes"><button type="button" class="link" data-cv="codigo">Copiar só o código</button><button type="button" class="link" data-cv="nick">Trocar meu nick</button></div>`,
    actions: [{ label: 'Fechar', cls: 'primary' }],
    onOpen: ligarMeuCodigo,
  });
}

async function nickModal() {
  const atual = (me.codigo || '').split('#')[0];
  const n = await promptModal({
    title: 'Trocar meu nick', sub: 'É a parte antes do # no seu código. Letras sem acento, números, ponto e _ (2 a 16).',
    label: 'Nick', value: atual, max: 16, ok: 'Salvar',
  });
  if (n) send({ t: 'setNick', nick: n });
}

// Link de convite (…/#amigo=nick%231234): depois de entrar, já abre o "Adicionar" preenchido.
function checkAmigoHash() {
  const m = location.hash.match(/amigo=([^&]+)/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  let cod = '';
  try { cod = decodeURIComponent(m[1]).trim(); } catch { return; }
  if (!CODIGO_RE.test(cod) || cod.toLowerCase() === (me.codigo || '').toLowerCase()) return;
  addContactModal(cod);
}
// Link de convite aberto com o MSN já aberto nesta aba.
addEventListener('hashchange', () => { if (me) { checkInviteHash(); checkAmigoHash(); } });
async function createGroupModal() {
  const n = await promptModal({ title: 'Criar grupo', label: 'Nome do grupo', placeholder: 'Ex.: Galera da escola', max: 40, ok: 'Criar' });
  if (n) send({ t: 'groupCreate', name: n });
}
// "Ouvindo agora" automático (só no app de Windows): o app lê o que está tocando no Windows
// (Spotify, YouTube no navegador, Media Player…) e atualiza sozinho. Desligado até a pessoa ligar.
const musicaAuto = () => MODO === 'lista' && isDesktopApp() && LS.get('musicaAuto', false);
function musicModal() {
  const app = MODO === 'lista' && isDesktopApp();
  modal({
    title: '🎵 O que estou ouvindo',
    sub: 'Aparece no lugar da sua mensagem pessoal para os seus contatos.',
    body: `${app ? `<label class="check"><input type="checkbox" id="muAuto" ${musicaAuto() ? 'checked' : ''}> <span><b>Automático:</b> mostrar o que estiver tocando no computador (Spotify, YouTube, Deezer, Media Player…)</span></label>` : ''}
      <div id="muManual"><label class="check"><input type="checkbox" id="muOn" ${me.music?.on ? 'checked' : ''}> Mostrar o que estou ouvindo</label>
      <label class="field"><span>Música</span><input id="muText" class="input" maxlength="100" placeholder="Artista – Nome da música" value="${esc(me.music?.text || '')}"></label></div>
      ${app ? '<p class="muted" style="font-size:12px;margin:8px 0 0">No automático, quando nada estiver tocando a música some sozinha da sua lista.</p>' : ''}`,
    actions: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'primary', action: m => {
      const auto = !!$('#muAuto', m)?.checked;
      if (app) { LS.set('musicaAuto', auto); desktopPost({ type: 'musicaAuto', on: auto }); }
      if (!auto) send({ t: 'profile', music: { on: $('#muOn', m).checked && !!$('#muText', m).value.trim(), text: $('#muText', m).value.trim() } });
      closeModal();
    } }],
    onOpen: m => {
      const sync = () => { const a = !!$('#muAuto', m)?.checked; $('#muManual', m).style.opacity = a ? .45 : 1; $$('#muManual input', m).forEach(i => { i.disabled = a; }); };
      $('#muAuto', m)?.addEventListener('change', sync);
      sync();
    },
  });
}
window.chrome?.webview?.addEventListener('message', e => {
  if (e.data?.type !== 'tocando' || !me || !musicaAuto()) return;
  const text = String(e.data.texto || '').slice(0, 100);
  const on = !!text;
  if (on === !!me.music?.on && (!on || text === me.music?.text)) return;
  send({ t: 'profile', music: { on, text: on ? text : (me.music?.text || '') } });
});
function somModal() {
  const op = ([k, n]) => `<button type="button" class="som-op ${(me.som || '') === k ? 'on' : ''}" data-som="${k}"><span>${k ? '🔔' : '🎵'}</span>${n}<i>▶</i></button>`;
  modal({
    title: '🔔 Som de assinatura', sub: 'É o som que seus amigos ouvem quando você entra. Clique para ouvir; o marcado fica sendo o seu.',
    body: `<div class="sons-assin">${[['', 'Padrão do MSN'], ...Object.entries(SONS_ASSIN).map(([k, v]) => [k, v[0]])].map(op).join('')}</div>`,
    actions: [{ label: 'Pronto', cls: 'primary' }],
    onOpen: m => m.addEventListener('click', e => {
      const b = e.target.closest('.som-op');
      if (!b) return;
      const k = b.dataset.som;
      Sound.assinatura(k);
      $$('.som-op', m).forEach(x => x.classList.toggle('on', x === b));
      if ((me.som || '') !== k) { me.som = k; send({ t: 'profile', som: k }); }
    }),
  });
}
function accentModal() {
  modal({
    title: '🎨 Cena', sub: 'Sua cena (cor + desenho) aparece no topo da sua lista e nas janelas de conversa dos seus amigos.',
    body: `<div class="field"><span>Cor</span><div class="swatches">${Object.entries(ACCENTS).map(([k, a]) => `<button class="swatch ${corDe(me.accent) === k ? 'on' : ''}" data-k="${k}" title="${a[0]}" style="background:${accentCss(k)}"></button>`).join('')}</div></div>
      <div class="field"><span>Desenho</span><div class="cenas">${Object.entries(CENAS).map(([k, n]) => `<button type="button" class="cena-op ${cenaDe(me.accent) === k ? 'on' : ''}" data-cn="${k}" title="${n}"><i ${k ? `data-cena="${k}"` : ''}></i><span>${n}</span></button>`).join('')}</div></div>`,
    actions: [{ label: 'Fechar' }],
    onOpen: m => {
      const pintar = () => $$('.cena-op i', m).forEach(i => i.style.setProperty('--acc', accentCss(me.accent)));
      pintar();
      m.addEventListener('click', e => {
        const b = e.target.closest('.swatch, .cena-op');
        if (!b) return;
        let cor = corDe(me.accent) || 'aurora', cena = cenaDe(me.accent);
        if (b.dataset.k) { cor = b.dataset.k; $$('.swatch', m).forEach(s => s.classList.toggle('on', s === b)); }
        else { cena = b.dataset.cn; $$('.cena-op', m).forEach(s => s.classList.toggle('on', s === b)); }
        const acc = cena ? `${cor}|${cena}` : cor;
        me.accent = acc;
        pintar();
        send({ t: 'profile', accent: acc });
      });
    },
  });
}
function aparenciaModal() {
  const MODOS = [['auto', '🌓', 'Automático'], ['light', '☀️', 'Claro'], ['dark', '🌙', 'Escuro']];
  const desenhar = m => {
    const est = LS.get('estilo', 'vidro'), th = LS.get('theme', 'auto');
    $$('.estilo-card', m).forEach(b => { b.classList.toggle('on', b.dataset.estilo === est); b.setAttribute('aria-pressed', b.dataset.estilo === est); });
    $$('.modo-seg button', m).forEach(b => { b.classList.toggle('on', b.dataset.modo === th); b.setAttribute('aria-pressed', b.dataset.modo === th); });
  };
  modal({
    title: '🖌️ Aparência',
    sub: 'Vale para todas as janelas do MSN neste aparelho.',
    body: `<div class="estilos">${Object.entries(ESTILOS).map(([k, [nome, desc]]) => `<button type="button" class="estilo-card" data-estilo="${k}">
        <span class="estilo-prev ep-${k}" aria-hidden="true"><i></i><i></i><i></i></span><b>${nome}</b><small>${desc}</small></button>`).join('')}</div>
      <div class="modo-seg" role="group" aria-label="Claro ou escuro">${MODOS.map(([k, ic, nome]) => `<button type="button" data-modo="${k}">${ic} ${nome}</button>`).join('')}</div>`,
    actions: [{ label: 'Pronto', cls: 'primary' }],
    onOpen: m => {
      desenhar(m);
      m.addEventListener('click', e => {
        const c = e.target.closest('.estilo-card'), b = e.target.closest('.modo-seg button');
        if (c) applyEstilo(c.dataset.estilo);
        if (b) applyTheme(b.dataset.modo);
        if (c || b) desenhar(m);
      });
    },
  });
}
function aboutModal() {
  modal({
    title: '<img src="logo.svg" alt="" style="width:28px;vertical-align:middle;margin-right:6px">MSN 2026',
    body: `<p style="margin:0">Um mensageiro com tudo que a gente amava: lista de contatos, status, mensagem pessoal, nudge, winks, emoticons por código e o famoso <i>"fulano acabou de entrar"</i>.</p>
      <p style="margin:0">Repaginado com coisas de hoje: <b>chamadas de voz e vídeo</b>, compartilhamento de tela, <b>servidores com canais</b>, figurinhas, GIFs, memes, reações e tema escuro.</p>
      <p style="margin:0;color:var(--muted);font-size:12px">Projeto pessoal inspirado no mensageiro clássico. Não é afiliado à Microsoft.</p>`,
    actions: [{ label: 'Fechar', cls: 'primary' }],
  });
}

/* ------------------------------------------------------ fonte */
function fontModal() {
  const f = { ...me.font };
  const preview = m => {
    const p = $('.font-preview', m);
    p.innerHTML = `<div class="m-who"><b>${nameHtml(me.name)}</b> diz:</div><div class="m-line" style="${fontStyle(f)}">Oi! Tudo bem? :) Bora jogar mais tarde? (Y)</div>`;
  };
  modal({
    title: '🔤 Fonte das mensagens', sub: 'É assim que seus amigos vão ver o que você escreve.',
    body: `<label class="field"><span>Fonte</span><select id="ffFam" class="input">${FONTS.map(x => `<option ${x === f.family ? 'selected' : ''} style="font-family:'${x}'">${x}</option>`).join('')}</select></label>
      <div class="row"><button class="toggle ${f.bold ? 'on' : ''}" id="ffB" style="font-weight:800">N</button><button class="toggle ${f.italic ? 'on' : ''}" id="ffI" style="font-style:italic;font-family:Georgia">I</button>
        <span style="width:8px"></span>${FONT_COLORS.map(c => `<button class="swatch round ${c === f.color ? 'on' : ''}" data-c="${c}" style="background:${c}" title="${c}"></button>`).join('')}
        <input type="color" id="ffColor" value="${f.color}" style="width:34px;height:30px;border:0;background:none;padding:0" title="Outra cor"></div>
      <div class="font-preview"></div>`,
    actions: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'primary', action: () => { send({ t: 'profile', font: f }); closeModal(); } }],
    onOpen: m => {
      preview(m);
      $('#ffFam', m).onchange = e => { f.family = e.target.value; preview(m); };
      $('#ffB', m).onclick = e => { f.bold = !f.bold; e.target.classList.toggle('on', f.bold); preview(m); };
      $('#ffI', m).onclick = e => { f.italic = !f.italic; e.target.classList.toggle('on', f.italic); preview(m); };
      $('#ffColor', m).oninput = e => { f.color = e.target.value; $$('.swatch', m).forEach(s => s.classList.remove('on')); preview(m); };
      m.addEventListener('click', e => {
        const s = e.target.closest('.swatch');
        if (!s) return;
        f.color = s.dataset.c;
        $('#ffColor', m).value = f.color;
        $$('.swatch', m).forEach(x => x.classList.toggle('on', x === s));
        preview(m);
      });
    },
  });
}
function fontStyle(f) {
  if (!f) return '';
  const fam = FONTS.includes(f.family) ? f.family : 'Segoe UI';
  const cor = /^#[0-9a-f]{6}$/i.test(f.color || '') ? `--cor:${f.color};` : ''; // para reajustar ao trocar o tema
  return `font-family:'${fam}',var(--font);${cor}color:${readableColor(f.color)};${f.bold ? 'font-weight:700;' : ''}${f.italic ? 'font-style:italic;' : ''}`;
}

/* ------------------------------------------------- imagem de exibição */
function makePresetDp(emoji, accentKey) {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const x = c.getContext('2d');
  const a = ACCENTS[accentKey];
  const g = x.createLinearGradient(0, 0, 160, 160);
  g.addColorStop(0, a[1]);
  g.addColorStop(1, a[2]);
  x.fillStyle = g;
  x.fillRect(0, 0, 160, 160);
  const shine = x.createLinearGradient(0, 0, 0, 160);
  shine.addColorStop(0, 'rgba(255,255,255,.35)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0)');
  x.fillStyle = shine;
  x.fillRect(0, 0, 160, 160);
  x.font = '96px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(emoji, 80, 88);
  return c.toDataURL('image/jpeg', 0.9);
}
function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
const fileToDataUrl = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
async function squareCrop(file, size, type = 'image/jpeg', q = 0.88) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const s = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL(type, q);
  } finally { URL.revokeObjectURL(url); }
}
function pickFiles(accept = '', multiple = false) {
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    i.multiple = multiple;
    i.onchange = () => res([...i.files]);
    i.click();
  });
}
function dpModal() {
  const keys = Object.keys(ACCENTS);
  const presets = DP_EMOJIS.map((e, i) => makePresetDp(e, keys[i % keys.length]));
  modal({
    title: '🖼️ Imagem de exibição', sub: 'Escolha uma imagem ou use uma sua. GIFs animados pequenos também funcionam!',
    body: `<div style="display:flex;justify-content:center">${dpHtml(me, 'xl')}</div>
      <div class="dp-grid">${presets.map((p, i) => `<button data-i="${i}"><img src="${p}" alt=""></button>`).join('')}</div>`,
    actions: [
      { label: 'Remover', cls: 'danger', action: () => { send({ t: 'profile', avatar: null }); closeModal(); } },
      { label: 'Procurar no computador…', action: async () => {
        const [f] = await pickFiles('image/*');
        if (!f) return;
        try {
          let data;
          if (f.type === 'image/gif' && f.size < 280000) data = await fileToDataUrl(f);
          else data = await squareCrop(f, 192);
          send({ t: 'profile', avatar: data });
          closeModal();
        } catch { toast({ icon: '⚠️', title: 'Imagem inválida', text: 'Não consegui abrir esse arquivo.' }); }
      } },
      { label: 'Fechar', cls: 'primary' },
    ],
    onOpen: m => m.addEventListener('click', e => {
      const b = e.target.closest('.dp-grid button');
      if (!b) return;
      $$('.dp-grid button', m).forEach(x => x.classList.toggle('on', x === b));
      send({ t: 'profile', avatar: presets[+b.dataset.i] });
    }),
  });
}

/* ============================================================ TOASTS */
function toast({ person: p, icon, title, text, onclick }) {
  const el = document.createElement('div');
  el.className = 'toast';
  if (p) el.style.setProperty('--acc', accentCss(p.accent));
  el.innerHTML = `${p ? dpHtml({ ...p, status: p.status || 'online' }, 'md') : `<span class="t-ico">${iconeDe(icon || '💬')}</span>`}
    <div class="toast-text"><b>${title}</b><span>${text}</span></div>`;
  el.onclick = () => { onclick?.(); dismiss(); };
  const dismiss = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
  $('#toasts').append(el);
  while ($('#toasts').children.length > 4) $('#toasts').firstElementChild.remove();
  setTimeout(dismiss, 5500);
}
function desktopNotify(title, body, tag, onclick) {
  title = nomeLimpo(title);
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, { body, icon: 'logo.svg', tag });
    n.onclick = () => { window.focus(); onclick?.(); n.close(); };
  } catch { /* ignore */ }
}

/* ========================================================= CONVERSAS */
const dmIdLocal = (a, b) => 'dm:' + [a, b].sort().join('|');
function openChat(email) {
  if (MODO && me && email !== me.email) return janelaNativa('conversa', dmIdLocal(me.email, email));
  if (!me || email === me.email) return;
  const cv = convs.get(dmIdLocal(me.email, email));
  if (cv) return showWin(cv, true);
  send({ t: 'open', with: email, focus: true });
}

function createConv(conv) {
  const cv = {
    id: conv.id, group: conv.group, members: [], info: new Map(), messages: [], unread: 0,
    typing: new Map(), fileState: {}, lastRecv: 0, lastTypingSent: 0, lastNudge: 0,
    sessionStart: Date.now(), lastBlock: null, lastDay: null,
  };
  convs.set(cv.id, cv);
  cv.members = conv.members.map(m => m.email);
  cv.info = new Map(conv.members.map(m => [m.email, m]));
  const n = cascade++ % 6;
  const win = makeWindow({
    cls: 'w-chat', title: '',
    x: (isMobile() ? 0 : Math.min(390, innerWidth - 660)) + n * 30, y: 24 + n * 26, w: 660, h: 580,
    onClose: () => closeConv(cv), onMin: () => minimize(win),
    html: `
      <div class="chat-head"><div class="ch-text"><div class="ch-to"></div><div class="ch-pm"></div></div></div>
      <div class="chat-tools">
        <button data-act="call" class="call-tool"><span class="ico">📞</span><span class="lbl">Chamada de voz</span></button>
        <button data-act="video" class="call-tool"><span class="ico">🎥</span><span class="lbl">Vídeo</span></button>
        <button data-act="nudge" class="nudge-tool" title="Chamar a atenção: sacode a janela e toca um som"><span class="ico">📳</span><span class="lbl">Chamar a atenção</span></button>
        <button data-act="jogos" title="Jogo da Velha, Caça-Bandeiras, Roda da Decisão e clipe de voz"><span class="ico">🎮</span><span class="lbl">Jogos</span></button>
        <button data-act="invite"><span class="ico">👥</span><span class="lbl">Convidar</span></button>
        <button data-act="file"><span class="ico">📎</span><span class="lbl">Enviar arquivo</span></button>
        <button data-act="image"><span class="ico">🖼️</span><span class="lbl">Imagem</span></button>
        <button data-act="meme"><span class="ico">🎭</span><span class="lbl">Criar meme</span></button>
        <button data-act="block" class="dm-only"><span class="ico">🚫</span><span class="lbl">Bloquear</span></button>
        <button data-act="leave" class="group-only"><span class="ico">🚪</span><span class="lbl">Sair da conversa</span></button>
      </div>
      <div class="chat-main">
        <div class="chat-left">
          <div class="call-banner hidden"></div>
          <div class="msgs" role="log" aria-live="polite"></div>
          <div class="compose">
            <div class="compose-tools">
              <button class="icon-btn" data-act="emo" title="Emoticons">🙂</button>
              <button class="icon-btn" data-act="wink" title="Winks">😉</button>
              <button class="icon-btn" data-act="sticker" title="Figurinhas">🗿</button>
              <button class="icon-btn gif-btn" data-act="gif" title="GIFs">GIF</button>
              <button class="icon-btn" data-act="nudge" title="Chamar a atenção (nudge)">📳</button>
              <button class="icon-btn" data-act="voz" title="Clipe de voz (até 15 s) — ou segure F2">🎤</button>
              <button class="icon-btn" data-act="ink" title="Desenho à mão">✏️</button>
              <span class="sep"></span>
              <button class="icon-btn aa" data-act="font" title="Fonte">Aa</button>
            </div>
            <div class="compose-row">
              <textarea rows="2" maxlength="4000" placeholder="Digite uma mensagem…" aria-label="Mensagem"></textarea>
              <button class="send-btn" data-act="send" disabled>Enviar</button>
            </div>
          </div>
        </div>
        <aside class="chat-side"><div class="side-them"></div><div class="side-me" title="Alterar imagem de exibição"></div></aside>
      </div>
      <div class="chat-status"></div>`,
  });
  win._cv = cv;
  cv.win = win;
  wireCompose(cv, win);
  $('.side-me', win).onclick = () => dpModal();
  refreshChrome(cv);
  return cv;
}

// Liga o campo de mensagem, colar/arrastar arquivos e os botões [data-act] de uma janela.
function wireCompose(cv, root) {
  cv.msgsEl = $('.msgs', root);
  cv.ta = $('textarea', root);
  cv.sendBtn = $('.send-btn', root);
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (b && root.contains(b)) return chatAction(cv, b.dataset.act, b, e);
    const img = e.target.closest('.m-img');
    if (img) lightbox(img.src);
  });
  cv.ta.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendText(cv); }
    if (e.key === 'Escape' && cv.reply) { e.preventDefault(); e.stopPropagation(); responder(cv, null); }
  });
  cv.ta.addEventListener('input', () => {
    cv.sendBtn.disabled = !cv.ta.value.trim();
    cv.ta.style.height = 'auto';
    cv.ta.style.height = Math.min(140, Math.max(44, cv.ta.scrollHeight)) + 'px';
    const now = Date.now();
    if (cv.ta.value && now - cv.lastTypingSent > 3000) { cv.lastTypingSent = now; send({ t: 'typing', conv: cv.id }); }
  });
  cv.ta.addEventListener('paste', e => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); handleFiles(cv, files); }
  });
  let dropTimer;
  root.addEventListener('dragover', e => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    $('#dropHint').classList.remove('hidden');
    clearTimeout(dropTimer);
    dropTimer = setTimeout(() => $('#dropHint').classList.add('hidden'), 200);
  });
  root.addEventListener('drop', e => {
    e.preventDefault();
    $('#dropHint').classList.add('hidden');
    if (e.dataTransfer?.files?.length) handleFiles(cv, [...e.dataTransfer.files]);
  });
}

function updateConvInfo(cv, conv) {
  cv.group = conv.group;
  cv.members = conv.members.map(m => m.email);
  cv.info = new Map(conv.members.map(m => [m.email, m]));
  refreshChrome(cv);
}
const others = cv => cv.members.filter(e => e !== me.email);

function refreshChrome(cv) {
  if (!cv.win || !me) return;
  const win = cv.win;
  const o = others(cv).map(e => person(e, cv));
  const first = o[0] || { name: 'Só você', email: '' };
  win.classList.toggle('is-group', cv.group);
  $$('.dm-only', win).forEach(el => el.classList.toggle('hidden', cv.group));
  $$('.group-only', win).forEach(el => el.classList.toggle('hidden', !cv.group));
  let title, to, pm;
  if (cv.group) {
    title = `${o.map(p => nameHtml(p.name)).join(', ')} — Conversa em grupo`;
    to = `${o.map(p => nameHtml(p.name)).join(', ')} <small>· ${cv.members.length} pessoas</small>`;
    pm = 'Conversa em grupo — todo mundo aqui vê as mensagens.';
    aplicarCena($('.chat-head', win), me.accent);
  } else {
    const st = first.blocked ? 'offline' : first.status;
    title = `${dpHtml(first, 'xs')} <span>${nameHtml(first.name)} — Conversa</span>`;
    to = `${nameHtml(first.name)} <small>(${STATUS[st] || 'Offline'}) ${emailVisivel(first.email) ? `&lt;${esc(first.email)}&gt;` : ''}</small>`;
    pm = first.music ? `🎵 ${esc(first.music)}` : first.pm ? nameHtml(first.pm) : '';
    aplicarCena($('.chat-head', win), first.accent);
    const c = contacts.get(first.email);
    $('[data-act="block"] .lbl', win).textContent = c?.blocked ? 'Desbloquear' : 'Bloquear';
  }
  $('.tb-title', win).innerHTML = title;
  $('.ch-to', win).innerHTML = to;
  $('.ch-pm', win).innerHTML = pm;
  const side = $('.side-them', win);
  side.classList.toggle('many', o.length > 1);
  side.innerHTML = o.map(p => dpHtml(p, o.length > 1 ? 'md' : 'side', 'div', `title="${esc(p.name)}"`)).join('');
  $('.side-me', win).innerHTML = dpHtml(me, 'side');
  renderCallBanner(cv);
  updateStatusBar(cv);
  renderTaskbar();
}

function showWin(cv, focusInput) {
  cv.win.classList.remove('minimized');
  focusWin(cv.win);
  if (focusInput && !isCoarse()) cv.ta.focus();
}
function closeConv(cv) {
  if (cv.group) send({ t: 'leave', conv: cv.id });
  cv.win.remove();
  for (const t of cv.typing.values()) clearTimeout(t);
  convs.delete(cv.id);
  const next = topWindow();
  if (next) focusWin(next); else renderTaskbar();
  renderList();
  if (MODO === 'conversa') desktopPost({ type: 'fechar' });
}
function markRead(cv) {
  if (document.hidden) return;
  if (cv.unread) { cv.unread = 0; renderTaskbar(); renderList(); }
  send({ t: 'read', conv: cv.id });
}

/* ---------------------------------------------------- ações do chat */
function chatAction(cv, act, btn, e) {
  switch (act) {
    case 'send': return sendText(cv);
    case 'emo': return emoPicker(cv, btn);
    case 'wink': return winkPicker(cv, btn);
    case 'sticker': return stickerPicker(cv, btn);
    case 'gif': return gifPicker(cv, btn);
    case 'font': return fontModal();
    case 'nudge': return sendNudge(cv);
    case 'meme': return memeModal(cv);
    case 'image': return pickFiles('image/*', true).then(f => handleFiles(cv, f));
    case 'file': return pickFiles('', true).then(f => handleFiles(cv, f));
    case 'invite': return inviteMenu(cv, btn);
    case 'call':
    case 'video': return startConvCall(cv, act === 'video');
    case 'joincall': return startConvCall(cv, btn.dataset.video === '1');
    case 'showcall': return showCallWin();
    case 'joinsrv': {
      if (servers.has(btn.dataset.server)) return openServer(btn.dataset.server);
      return send({ t: 'serverJoin', code: btn.dataset.code });
    }
    case 'leave': return closeConv(cv);
    case 'block': {
      const email = others(cv)[0];
      const c = contacts.get(email);
      if (c) send({ t: 'block', email, blocked: !c.blocked });
      else toast({ icon: 'ℹ️', title: 'Bloquear', text: 'Essa pessoa não está na sua lista de contatos.' });
      return;
    }
    case 'react': return reactPicker(cv, btn.closest('.m-line').dataset.id, btn);
    case 'reply': { const m = cv.messages.find(x => x.id === btn.closest('.m-line').dataset.id); return m && responder(cv, m); }
    case 'fwd': { const m = cv.messages.find(x => x.id === btn.closest('.m-line').dataset.id); return m && encaminhar(cv, m); }
    case 'noreply': return responder(cv, null);
    case 'goto': return irParaMensagem(cv, btn.dataset.ref);
    case 'reaction': return send({ t: 'react', conv: cv.id, msg: btn.closest('.m-line').dataset.id, emoji: btn.dataset.emoji });
    case 'replay': return tocarWink(btn.dataset.wink);
    case 'winkGuardar': {
      send({ t: 'winkAdd', fileId: btn.dataset.file });
      btn.replaceWith(document.createTextNode('✓ Guardado em "Meus winks"'));
      return;
    }
    case 'jogos': return jogosMenu(cv, btn);
    case 'velhaJogar': { const j = btn.closest('.jogo-card'); return j && send({ t: 'jogada', conv: cv.id, msg: j.dataset.jogo, pos: Number(btn.dataset.pos) }); }
    case 'velhaNova': return send({ t: 'jogo', conv: cv.id, jogo: btn.dataset.jogo === 'bandeiras' ? 'bandeiras' : 'velha' });
    case 'voz': return Voz.rec ? vozParar(false) : vozIniciar(cv);
    case 'vozEnviar': return vozParar(false);
    case 'vozCancelar': return vozParar(true);
    case 'ink': return inkModal(cv);
    case 'accept':
    case 'decline': {
      const m = cv.messages.find(x => x.id === btn.dataset.msg);
      if (!m) return;
      send({ t: 'fileReply', conv: cv.id, ref: m.file.id, accepted: act === 'accept', name: m.file.name });
      if (act === 'accept') { if (m.file.p2p) ftRequest(cv, m); else downloadFile(m.file); }
      return;
    }
    case 'download': {
      const m = cv.messages.find(x => x.id === btn.dataset.msg);
      if (m?.file.p2p) ftRequest(cv, m); else if (m) downloadFile(m.file);
      return;
    }
    case 'ftretry': {
      const m = cv.messages.find(x => x.id === btn.dataset.msg);
      if (m) ftRequest(cv, m);
      return;
    }
    default:
  }
  void e;
}

/* ------------------------------------------- responder e encaminhar */
const RESPONDIVEIS = new Set(['text', 'image', 'sticker', 'gif', 'file', 'voz']);
const ENCAMINHAVEIS = new Set(['text', 'image', 'sticker', 'gif']);
function acoesHtml(m, old) {
  if (m.removed) return '';
  const b = [];
  if (RESPONDIVEIS.has(m.type)) b.push('<button data-act="reply" title="Responder">↩</button>');
  if (ENCAMINHAVEIS.has(m.type)) b.push('<button data-act="fwd" title="Encaminhar">↪</button>');
  if (!old) b.push('<button class="emo-b" data-act="react" title="Reagir">😊</button>');
  return b.length ? `<div class="m-acts">${b.join('')}</div>` : '';
}
// Resumo de uma mensagem em uma linha (citação e barra "respondendo a").
function resumoMsg(r) {
  if (r.removed) return '🚫 Mensagem removida';
  switch (r.type) {
    case 'text': return esc(r.text || '');
    case 'image': return '🖼️ Imagem';
    case 'gif': return '🎞️ GIF';
    case 'voz': return '🎤 Clipe de voz';
    case 'file': return '📄 ' + esc(r.text || r.file?.name || 'Arquivo');
    case 'sticker': { const s = STICKER_MAP.get(r.key); return s ? `${s.e} Figurinha${s.cap ? ` “${esc(s.cap)}”` : ''}` : '🗿 Figurinha'; }
    default: return '';
  }
}
function citacaoHtml(cv, r) {
  if (!r) return '';
  const quem = r.from === me.email ? 'Você' : nameHtml(person(r.from, cv).name);
  return `<button class="m-quote" data-act="goto" data-ref="${esc(r.id)}" title="Ver a mensagem original"><b>${quem}</b><span>${resumoMsg(r)}</span></button>`;
}
function responder(cv, m) {
  cv.reply = m ? m.id : null;
  const compose = cv.ta.closest('.compose');
  let bar = $('.reply-bar', compose);
  if (!m) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.className = 'reply-bar'; compose.prepend(bar); }
  const quem = m.from === me.email ? 'você mesmo' : nameHtml(person(m.from, cv).name);
  bar.innerHTML = `<span class="rb-ic">↩</span><div class="rb-txt"><b>Respondendo a ${quem}</b><span>${resumoMsg(m)}</span></div>
    <button class="rb-x" data-act="noreply" title="Cancelar resposta" aria-label="Cancelar resposta">✕</button>`;
  cv.ta.focus();
}
function comResposta(cv, o) {
  if (cv.reply) { o.reply = cv.reply; responder(cv, null); }
  return o;
}
function irParaMensagem(cv, id) {
  const alvo = $(`.m-line[data-id="${CSS.escape(id)}"]`, cv.msgsEl);
  if (!alvo) return toast({ icon: '🔎', title: 'Mensagem antiga', text: 'A mensagem original não está mais no histórico desta conversa.' });
  alvo.scrollIntoView({ block: 'center', behavior: 'smooth' });
  alvo.classList.remove('piscar');
  void alvo.offsetWidth;
  alvo.classList.add('piscar');
}
// Escolhe para quem encaminhar: contatos e conversas em grupo abertas.
function encaminhar(cv, m) {
  const dests = [
    ...[...convs.values()].filter(c => c.group).map(c => ({ id: c.id, nome: others(c).map(e => person(e, c).name).join(', '), icone: '👥', st: '' })),
    ...[...contacts.values()].filter(c => !c.pending && !c.blocked)
      .sort((a, b) => (a.status === 'offline') - (b.status === 'offline') || String(a.name).localeCompare(String(b.name)))
      .map(c => ({ id: dmIdLocal(me.email, c.email), nome: c.name, p: c, st: c.status })),
  ];
  if (!dests.length) return toast({ icon: '↪️', title: 'Encaminhar', text: 'Você ainda não tem contatos para encaminhar.' });
  const lista = dests.map((d, i) => `<button class="fw-item" data-i="${i}">${d.p ? dpHtml(d.p, 'xs') : `<span class="fw-ic">${d.icone}</span>`}
    <span class="fw-nome">${nameHtml(d.nome)}</span>${d.st ? `<span class="sdot ${stClass(d.st)}"></span>` : ''}</button>`).join('');
  modal({
    title: '↪️ Encaminhar mensagem',
    sub: `<span class="fw-prev">${resumoMsg(m)}</span>`,
    body: `<input class="input fw-busca" placeholder="Buscar contato…" aria-label="Buscar contato"><div class="fw-lista">${lista}</div>`,
    actions: [{ label: 'Cancelar' }],
    onOpen: el => {
      const busca = $('.fw-busca', el);
      busca.addEventListener('input', () => {
        const q = busca.value.trim().toLowerCase();
        for (const b of $$('.fw-item', el)) b.hidden = !!q && !String(dests[+b.dataset.i].nome).toLowerCase().includes(q);
      });
      $('.fw-lista', el).addEventListener('click', e => {
        const b = e.target.closest('.fw-item');
        if (!b) return;
        send({ t: 'forward', conv: cv.id, msg: m.id, to: dests[+b.dataset.i].id });
        closeModal();
      });
    },
  });
}

/* ------------------------------------------------- jogos clássicos e clipe de voz */
const LINHAS_VELHA = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
// Jogo da Velha: o tabuleiro vive no servidor; aqui só desenha e manda a jogada.
function velhaHtml(cv, m) {
  const nome = e => (!e ? '<i>quem topar</i>' : e === me.email ? 'Você' : nameHtml(person(e, cv).name));
  const sim = { x: '❌', o: '⭕' };
  const daVez = m.vez === 'x' ? m.x : m.o;
  const minhaVez = !m.removed && !m.fim && (daVez === me.email || (m.vez === 'o' && !m.o && m.x !== me.email));
  let st;
  if (m.fim === 'empate') st = 'Deu velha! Empate. 🤝';
  else if (m.fim) { const g = m.fim === 'x' ? m.x : m.o; st = g === me.email ? 'Você ganhou! 🏆' : `${nome(g)} ganhou! 🏆`; }
  else st = minhaVez ? 'Sua vez! Escolha uma casa.' : `Vez de ${nome(daVez)}…`;
  const linha = m.fim && m.fim !== 'empate' ? LINHAS_VELHA.find(l => l.every(i => m.tab[i] === m.fim)) : null;
  const casas = [...m.tab].map((c, i) => `<button class="vl-casa${linha?.includes(i) ? ' ganhou' : ''}" data-act="velhaJogar" data-pos="${i}" ${c !== '.' || !minhaVez ? 'disabled' : ''} aria-label="Casa ${i + 1}${c !== '.' ? ': ' + (c === 'x' ? 'xis' : 'bola') : ''}">${sim[c] || ''}</button>`).join('');
  return `<div class="jogo-card jogo-velha" data-jogo="${esc(m.id)}"><div class="jg-tit">🎮 Jogo da Velha</div>
    <div class="jg-vs">❌ ${nome(m.x)} <span>×</span> ⭕ ${nome(m.o)}</div>
    <div class="vl-tab">${casas}</div><div class="jg-st${minhaVez ? ' vez' : ''}${m.fim ? ' fim' : ''}">${st}</div>
    ${m.fim ? '<button class="btn" data-act="velhaNova">Jogar de novo</button>' : ''}</div>`;
}

const jogoHtml = (cv, m) => (m.jogo === 'bandeiras' ? bandeirasHtml(cv, m) : velhaHtml(cv, m));
// Caça-Bandeiras: 12×12, 25 bandeiras escondidas no servidor. Achou bandeira = ponto e joga de novo.
function bandeirasHtml(cv, m) {
  const nome = e => (!e ? '<i>quem topar</i>' : e === me.email ? 'Você' : nameHtml(person(e, cv).name));
  const daVez = m.vez === 'x' ? m.x : m.o;
  const minhaVez = !m.removed && !m.fim && (daVez === me.email || (m.vez === 'o' && !m.o && m.x !== me.email));
  let st;
  if (m.fim) { const g = m.fim === 'x' ? m.x : m.o; st = g === me.email ? 'Você ganhou! 🏆' : `${nome(g)} ganhou! 🏆`; }
  else st = minhaVez ? 'Sua vez! Ache uma bandeira (se achar, joga de novo).' : `Vez de ${nome(daVez)}…`;
  const casas = [...m.abertas].map((c, i) => {
    const ult = i === m.ultima ? ' ult' : '';
    if (c === '.') return `<button class="cb-casa" data-act="velhaJogar" data-pos="${i}" ${minhaVez ? '' : 'disabled'} aria-label="Casa fechada"></button>`;
    if (c === 'x' || c === 'o') return `<span class="cb-casa cb-band cb-${c}${ult}" aria-label="Bandeira de ${c === 'x' ? 'azul' : 'vermelho'}">🚩</span>`;
    return `<span class="cb-casa cb-ab n${c}${ult}">${c === '0' ? '' : c}</span>`;
  }).join('');
  return `<div class="jogo-card jogo-band" data-jogo="${esc(m.id)}"><div class="jg-tit">🚩 Caça-Bandeiras <small>· quem achar 13 ganha</small></div>
    <div class="cb-placar"><span class="cb-x${m.vez === 'x' && !m.fim ? ' vez' : ''}">🔵 ${nome(m.x)} <b>${m.pontos.x}</b></span><span class="cb-o${m.vez === 'o' && !m.fim ? ' vez' : ''}">🔴 ${nome(m.o)} <b>${m.pontos.o}</b></span></div>
    <div class="cb-tab">${casas}</div><div class="jg-st${minhaVez ? ' vez' : ''}${m.fim ? ' fim' : ''}">${st}</div>
    ${m.fim ? '<button class="btn" data-act="velhaNova" data-jogo="bandeiras">Jogar de novo</button>' : ''}</div>`;
}

// Roda da Decisão: o servidor já sorteou; a roda gira e para no resultado (igual para todo mundo).
const CORES_RODA = ['#ff5c8a', '#ffb020', '#3dd17f', '#3d8bff', '#a45cff', '#ff7a3d', '#22c7c7', '#e8c400'];
function rodaHtml(m) {
  const n = m.opcoes.length;
  const a = 360 / n;
  const fatias = m.opcoes.map((_, i) => `${CORES_RODA[i % CORES_RODA.length]} ${i * a}deg ${(i + 1) * a}deg`).join(',');
  const rotulos = m.opcoes.map((o, i) => `<span style="--r:${(i + 0.5) * a}deg">${esc(o)}</span>`).join('');
  return `<div class="jogo-card roda-card"><div class="jg-tit">🎡 Roda da Decisão</div>
    <div class="roda-wrap"><div class="roda-seta"></div><div class="roda" style="background:conic-gradient(${fatias});--fim:${-(m.res + 0.5) * a}deg">${rotulos}</div><div class="roda-eixo"></div></div>
    <div class="roda-res">Deu: <b>${esc(m.opcoes[m.res] || '')}</b></div></div>`;
}
function girarRoda(line) {
  const r = $('.roda', line);
  const res = $('.roda-res', line);
  if (!r || !res) return;
  res.classList.add('esperando');
  const fim = parseFloat(r.style.getPropertyValue('--fim')) || 0;
  Sound.play('join');
  r.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${fim + 360 * 5}deg)` }], { duration: 4200, easing: 'cubic-bezier(.12,.6,.12,1)' })
    .onfinish = () => { res.classList.remove('esperando'); Sound.play('alert'); };
}
function rodaModal(cv) {
  modal({
    title: '🎡 Roda da Decisão',
    sub: 'Escreva de 2 a 8 opções, uma por linha. A roda gira na tela de todo mundo e o resultado é o mesmo para todos.',
    body: '<textarea class="input roda-ops" rows="6" maxlength="400" placeholder="Pizza&#10;Hambúrguer&#10;Sushi" aria-label="Opções da roda"></textarea>',
    actions: [{ label: 'Cancelar' }, {
      label: 'Girar!', cls: 'primary', action: el => {
        const opcoes = $('.roda-ops', el).value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 8);
        if (opcoes.length < 2) return toast({ icon: '🎡', title: 'Roda da Decisão', text: 'Escreva pelo menos 2 opções.' });
        send({ t: 'roda', conv: cv.id, opcoes });
        closeModal();
      },
    }],
  });
}
function jogosMenu(cv, btn) {
  menuAt(btn, [
    { label: 'Jogo da Velha', icon: '❌', action: () => send({ t: 'jogo', conv: cv.id, jogo: 'velha' }) },
    { label: 'Caça-Bandeiras', icon: '🚩', action: () => send({ t: 'jogo', conv: cv.id, jogo: 'bandeiras' }) },
    { label: 'Roda da Decisão…', icon: '🎡', action: () => rodaModal(cv) },
    { label: 'Clipe de voz (segure F2)', icon: '🎤', action: () => vozIniciar(cv) },
  ]);
}

// Clipe de voz: grava até 15 s (botão 🎤 ou segurando F2) e manda como mensagem.
const Voz = { rec: null, cv: null, chunks: [], t0: 0, timer: null, cancelar: false };
async function vozIniciar(cv) {
  if (Voz.rec) return;
  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return toast({ icon: '🎤', title: 'Clipe de voz', text: 'Este navegador não consegue gravar áudio.' });
  Voz.rec = 'abrindo';
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, deviceId: LS.get('micId', '') || undefined } }); }
  catch { Voz.rec = null; return toast({ icon: '🎤', title: 'Microfone', text: 'Não deu para usar o microfone. Confira se o MSN tem permissão.' }); }
  const tipo = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo, audioBitsPerSecond: 32000 } : undefined);
  Object.assign(Voz, { rec, cv, chunks: [], t0: Date.now(), cancelar: false });
  rec.ondataavailable = e => { if (e.data.size) Voz.chunks.push(e.data); };
  rec.onstop = () => vozFim(stream, rec.mimeType);
  rec.start(250);
  vozBarra(cv);
  Voz.timer = setInterval(() => { if ((Date.now() - Voz.t0) / 1000 >= 15) vozParar(false); else vozBarra(cv); }, 200);
}
function vozParar(cancelar) {
  if (!Voz.rec || Voz.rec === 'abrindo') return;
  Voz.cancelar = cancelar;
  clearInterval(Voz.timer);
  if (Voz.rec.state !== 'inactive') Voz.rec.stop();
}
async function vozFim(stream, tipo) {
  stream.getTracks().forEach(t => t.stop());
  const { cv, chunks, t0, cancelar } = Voz;
  Voz.rec = null;
  $('.voz-barra', cv.ta.closest('.compose'))?.remove();
  const dur = (Date.now() - t0) / 1000;
  if (cancelar) return;
  if (dur < 0.8) return toast({ icon: '🎤', title: 'Clipe de voz', text: 'Muito curtinho! Fale por pelo menos 1 segundo (até 15).' });
  const blob = new Blob(chunks, { type: (tipo || 'audio/webm').split(';')[0] });
  try {
    const id = await upload(blob, { kind: 'voz', conv: cv.id, name: 'clipe-de-voz' });
    send(comResposta(cv, { t: 'voz', conv: cv.id, fileId: id, dur: Math.round(dur) }));
  } catch (e) { toast({ icon: '⚠️', title: 'Clipe de voz', text: esc(e.message || 'Não deu para enviar.') }); }
}
function vozBarra(cv) {
  const compose = cv.ta.closest('.compose');
  let b = $('.voz-barra', compose);
  if (!b) {
    b = document.createElement('div');
    b.className = 'voz-barra';
    b.innerHTML = `<span class="vz-rec" aria-hidden="true"></span><b class="vz-tempo"></b><span class="vz-prog"><i></i></span>
      <button class="btn primary" data-act="vozEnviar">Enviar</button><button class="btn" data-act="vozCancelar">Cancelar</button>`;
    compose.prepend(b);
  }
  const s = Math.min(15, (Date.now() - Voz.t0) / 1000);
  $('.vz-tempo', b).textContent = `Gravando… 0:${pad(Math.floor(s))} / 0:15`;
  $('.vz-prog i', b).style.width = (s / 15) * 100 + '%';
}
function vozHtml(m) {
  return `<div class="voz-card"><span class="vz-ic" aria-hidden="true">🎤</span><audio controls preload="none" src="${fileUrl(m.fileId)}" aria-label="Clipe de voz"></audio><span class="vz-dur">0:${pad(m.dur || 0)}</span></div>`;
}
// Segurar F2 grava; soltar envia (como no MSN 7.5).
function conversaAtiva() {
  if (MODO === 'conversa') return convs.get(MODO_ID);
  return [...convs.values()].find(c => c.win.classList.contains('focused') && !c.win.classList.contains('minimized'));
}
addEventListener('keydown', e => {
  if (e.key !== 'F2' || e.repeat || !me) return;
  const cv = conversaAtiva();
  if (!cv) return;
  e.preventDefault();
  vozIniciar(cv);
});
addEventListener('keyup', e => { if (e.key === 'F2' && Voz.rec) vozParar(false); });

function sendText(cv) {
  const text = cv.ta.value;
  if (!text.trim()) return;
  send(comResposta(cv, { t: 'msg', conv: cv.id, text }));
  cv.ta.value = '';
  cv.ta.style.height = '';
  cv.sendBtn.disabled = true;
  cv.lastTypingSent = 0;
  cv.ta.focus();
}
function sendNudge(cv) {
  const now = Date.now();
  if (now - cv.lastNudge < 5000) return sysLine(cv, 'Você não pode chamar a atenção com tanta frequência. ⏳');
  cv.lastNudge = now;
  send({ t: 'nudge', conv: cv.id });
  shake(cv.win);
  if (noApp()) desktopPost({ type: 'tremer', tela: telaInteira() });
  vibrar([60, 40, 60]);
  Sound.play('nudge');
}
// Celular vibra junto com o nudge, mesmo com o som desligado (Android; o iPhone não deixa sites vibrarem).
function vibrar(padrao = [250, 90, 250, 90, 450]) {
  try { if (isCoarse() && navigator.vibrate) navigator.vibrate(padrao); } catch { /* sem vibração */ }
}
function shake(win) {
  win.classList.remove('shake');
  void win.offsetWidth;
  win.classList.add('shake');
  setTimeout(() => win.classList.remove('shake'), 700);
}
function inviteMenu(cv, btn) {
  const cands = [...contacts.values()].filter(c => !c.pending && !c.blocked && c.status !== 'offline' && !cv.members.includes(c.email));
  if (!cands.length) return toast({ icon: '👥', title: 'Convidar', text: 'Nenhum contato online disponível para convidar agora.' });
  menuAt(btn, [{ header: 'Convidar para a conversa' }, ...cands.map(c => ({ label: nameHtml(c.name), icon: `<span class="sdot ${stClass(c.status)}"></span>`, action: () => send({ t: 'invite', conv: cv.id, email: c.email }) }))]);
}
function stopTyping(cv, from) {
  clearTimeout(cv.typing.get(from));
  cv.typing.delete(from);
  updateStatusBar(cv);
}
function updateStatusBar(cv) {
  const el = $('.chat-status', cv.win);
  if (!el) return;
  if (cv.typing.size) {
    const names = [...cv.typing.keys()].map(e => nameHtml(person(e, cv).name));
    el.innerHTML = `<span class="typing-dots"><i></i><i></i><i></i></span> ${names.join(', ')} ${names.length > 1 ? 'estão digitando…' : 'está digitando uma mensagem…'}`;
    return;
  }
  if (cv.isChannel) { el.textContent = ''; return; }
  const o = others(cv);
  const p = person(o[0], cv);
  const c = contacts.get(o[0]);
  if (!cv.group && c?.blocked) el.textContent = '🚫 Você bloqueou este contato. Ele não pode ver seu status nem te mandar mensagens.';
  else if (!cv.group && (p.status === 'offline' || !o.length)) el.textContent = `${p.name || 'Este contato'} aparece como offline. As mensagens serão entregues quando entrar.`;
  else if (cv.lastRecv) el.textContent = `Última mensagem recebida em ${fmtDate(cv.lastRecv)} às ${fmtTime(cv.lastRecv)}.`;
  else el.textContent = '';
}

/* ------------------------------------------------ renderizar mensagens */
const CONTENT = new Set(['text', 'image', 'sticker', 'gif', 'file', 'srvinvite', 'jogo', 'roda', 'voz']);
const COUNTABLE = new Set(['text', 'image', 'sticker', 'gif', 'file', 'nudge', 'wink', 'srvinvite', 'jogo', 'roda', 'voz']);
function fmtDur(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  const h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}
const fileUrl = id => `/files/${encodeURIComponent(id)}?k=${encodeURIComponent(fk)}`;

function renderHistory(cv) {
  cv.msgsEl.innerHTML = '';
  cv.lastBlock = null;
  cv.lastDay = null;
  cv.fileState = {};
  for (const m of cv.messages) if (m.type === 'filereply') cv.fileState[m.ref] = m.accepted;
  for (const m of cv.messages) appendMsg(cv, m, true);
  scrollBottom(cv, true);
  updateStatusBar(cv);
}
function scrollBottom(cv, force) {
  const el = cv.msgsEl;
  if (force || el.scrollHeight - el.scrollTop - el.clientHeight < 140) el.scrollTop = el.scrollHeight;
}
function stickerHtml(m, small = false) {
  if (m.fileId) return `<div class="sticker${small ? ' small' : ''}"><img src="${fileUrl(m.fileId)}" alt="Figurinha" loading="lazy"></div>`;
  const s = STICKER_MAP.get(m.key) || { e: '❓', an: '', cap: '', c: '#8b6cff' };
  const enfeite = s.x ? [1, 2, 3].slice(0, s.xa === 'orbita' ? 2 : 3).map(i => `<span class="s-x x${i} xa-${s.xa}">${s.x}</span>`).join('') : '';
  return `<div class="sticker pk an-${s.an}${small ? ' small' : ''}" style="--c:${s.c}"><span class="s-emoji">${s.e}</span>${enfeite}${s.cap ? `<span class="s-cap">${esc(s.cap)}</span>` : ''}</div>`;
}
function fileCardHtml(cv, m) {
  if (m.file?.p2p) return p2pCardHtml(cv, m);
  const mine = m.from === me.email;
  const st = cv.fileState[m.file.id];
  let actions;
  if (mine) actions = st === undefined ? `<span class="fs">Aguardando ${cv.group ? 'alguém' : nameHtml(person(others(cv)[0], cv).name)} aceitar…</span>` : st ? '<span class="fs">✅ Transferência aceita</span>' : '<span class="fs">❌ Transferência recusada</span>';
  else actions = st === undefined
    ? `<button class="btn primary" data-act="accept" data-msg="${m.id}">Aceitar</button><button class="btn" data-act="decline" data-msg="${m.id}">Recusar</button>`
    : st ? `<button class="btn" data-act="download" data-msg="${m.id}">⬇️ Baixar de novo</button>` : '<span class="fs">Você recusou este arquivo.</span>';
  return `<div class="filecard" data-ref="${esc(m.file.id)}"><span class="fi">📄</span><div style="min-width:0">
    <div class="fn">${esc(m.file.name)}</div><div class="fs">${fmtSize(m.file.size)}${mine ? '' : ` · ${nameHtml(person(m.from, cv).name)} quer te enviar este arquivo`}</div>
    <div class="fa">${actions}</div></div></div>`;
}
function contentHtml(cv, m) {
  if (m.removed) return '<span class="m-removed">🚫 Mensagem removida pela moderação</span>';
  switch (m.type) {
    case 'text': return `<span style="${fontStyle(m.font)}">${richText(m.text)}</span>`;
    case 'image': return `<img class="m-img" src="${fileUrl(m.fileId)}" alt="${m.meme ? 'Meme' : 'Imagem'}" loading="lazy" ${m.w && m.h ? `width="${m.w}" height="${m.h}" style="aspect-ratio:${m.w}/${m.h};height:auto"` : ''}>`;
    case 'sticker': return stickerHtml(m);
    case 'gif': return `<span class="gif-badge"><img class="m-gif" src="${esc(m.url)}" alt="${esc(m.title || 'GIF')}" loading="lazy" referrerpolicy="no-referrer" ${m.w && m.h ? `width="${m.w}" height="${m.h}" style="aspect-ratio:${m.w}/${m.h};height:auto"` : ''}></span>`;
    case 'file': return fileCardHtml(cv, m);
    case 'jogo': return jogoHtml(cv, m);
    case 'roda': return rodaHtml(m);
    case 'voz': return vozHtml(m);
    case 'srvinvite': {
      const s = m.server || {};
      const member = servers.has(s.id);
      return `<div class="invcard" style="--acc:${accentCss(s.accent)}"><div class="srv-ico">${esc(s.icon || '🌐')}</div>
        <div style="min-width:0;flex:1"><div class="fs">${m.from === me.email ? 'Você enviou um convite' : 'Convite para um servidor'}</div><b>${esc(s.name)}</b></div>
        <button class="btn primary" data-act="joinsrv" data-server="${esc(s.id)}" data-code="${esc(m.code)}">${member ? 'Abrir' : 'Entrar'}</button></div>`;
    }
    default: return '';
  }
}

function appendMsg(cv, m, fromHistory = false) {
  const el = cv.msgsEl;
  const wasBottom = fromHistory || el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  const old = m.ts < cv.sessionStart - 2000;
  const day = new Date(m.ts).toDateString();
  if (cv.lastDay !== day) {
    cv.lastDay = day;
    cv.lastBlock = null;
    const d = document.createElement('div');
    d.className = 'm-day';
    d.textContent = dayLabel(m.ts);
    el.append(d);
  }
  const mine = m.from === me.email;
  const p = person(m.from, cv);
  if (CONTENT.has(m.type)) {
    let b = cv.lastBlock;
    if (!b || b.from !== m.from || m.ts - b.ts > 5 * 60000 || b.old !== old) {
      const node = document.createElement('div');
      node.className = 'm-block' + (old ? ' m-old' : '');
      node.innerHTML = `<div class="m-who"><b>${nameHtml(mine ? me.name : p.name)}</b> diz: <time>${fmtTime(m.ts)}</time></div>`;
      el.append(node);
      b = cv.lastBlock = { from: m.from, ts: m.ts, old, node };
    }
    b.ts = m.ts;
    const line = document.createElement('div');
    line.className = 'm-line' + (m.type === 'text' && isJumbo(m.text) ? ' jumbo' : '') + (m.type !== 'text' ? ' media' : '');
    line.dataset.id = m.id;
    line.title = fmtTime(m.ts);
    line.innerHTML = (m.fwd ? '<div class="m-fwd">↪ Encaminhada</div>' : '') + citacaoHtml(cv, m.reply) + contentHtml(cv, m) + acoesHtml(m, old) + '<div class="reactions"></div>';
    b.node.append(line);
    if (m.type === 'sticker' && !fromHistory && !old) $('.sticker', line)?.classList.add('novo');
    if (m.type === 'roda' && !fromHistory && !old) girarRoda(line);
    if (m.reactions) renderReactions(cv, line, m.reactions);
    for (const img of $$('img', line)) img.addEventListener('load', () => { if (wasBottom || mine) el.scrollTop = el.scrollHeight; }, { once: true });
  } else {
    cv.lastBlock = null;
    if (m.type === 'filereply') {
      cv.fileState[m.ref] = m.accepted;
      const card = $(`.filecard[data-ref="${CSS.escape(m.ref)}"]`, el);
      if (card) {
        const fm = cv.messages.find(x => x.type === 'file' && x.file.id === m.ref);
        if (fm) card.outerHTML = fileCardHtml(cv, fm);
      }
      sysLine(cv, `${mine ? 'Você' : nameHtml(p.name)} ${m.accepted ? 'aceitou' : 'recusou'} a transferência de "${esc(m.name)}".`, '', old);
    } else if (m.type === 'nudge') {
      const target = cv.group ? '' : ` de ${nameHtml(person(others(cv)[0], cv).name)}`;
      sysLine(cv, mine ? `📳 Você chamou a atenção${target}.` : `📳 ${nameHtml(p.name)} chamou a sua atenção!`, 'nudge', old);
    } else if (m.type === 'wink') {
      const w = infoWink(m);
      const fid = winkProprio(m.wink) ? m.wink.slice(2) : '';
      const guardar = fid && !mine && !(me.winks || []).some(x => x.id === fid) ? ` · <button data-act="winkGuardar" data-file="${esc(fid)}">＋ Guardar</button>` : '';
      sysLine(cv, `${mine ? 'Você enviou' : `${nameHtml(p.name)} enviou`} um wink: <span class="emo">${w.e}</span> ${esc(w.n)} · <button data-act="replay" data-wink="${esc(m.wink)}">▶ Rever</button>${guardar}`, '', old);
    } else if (m.type === 'sys') {
      const who = nameHtml(person(m.who, cv).name);
      if (m.event === 'join') sysLine(cv, `👋 ${who} entrou na conversa.`, '', old);
      else if (m.event === 'leave') sysLine(cv, `🚪 ${who} saiu da conversa.`, '', old);
      else if (m.event === 'srvjoin') sysLine(cv, `🎉 ${who} entrou no servidor. Dá as boas-vindas!`, '', old);
      else if (m.event === 'srvleave') sysLine(cv, `🚪 ${who} saiu do servidor.`, '', old);
      else if (m.event === 'srvkick') sysLine(cv, `👢 ${who} foi removido(a) do servidor.`, '', old);
    } else if (m.type === 'call') {
      const kind = m.video ? 'de vídeo' : 'de voz';
      if (m.event === 'start') sysLine(cv, `📞 ${mine ? 'Você iniciou' : `${nameHtml(p.name)} iniciou`} uma chamada ${kind}.`, 'call', old);
      else if (m.event === 'end') sysLine(cv, `📴 Chamada encerrada · ${fmtDur(m.dur)}`, 'call', old);
      else if (m.event === 'missed') sysLine(cv, mine ? '📵 Ninguém atendeu a chamada.' : `📵 Chamada perdida de ${nameHtml(p.name)}.`, 'call missed', old);
    }
  }
  if (!mine && COUNTABLE.has(m.type)) cv.lastRecv = Math.max(cv.lastRecv, m.ts);
  if (!fromHistory) { if (wasBottom || mine) el.scrollTop = el.scrollHeight; updateStatusBar(cv); }
}
function sysLine(cv, html, cls = '', old = false) {
  const d = document.createElement('div');
  d.className = `m-sys ${cls}${old ? ' m-old' : ''}`;
  d.innerHTML = `<span class="pill">${html}</span>`;
  cv.msgsEl.append(d);
  cv.lastBlock = null;
  scrollBottom(cv);
}
function renderReactions(cv, line, reactions) {
  const box = $('.reactions', line);
  if (!box) return;
  box.innerHTML = Object.entries(reactions || {}).filter(([, l]) => l.length).map(([emoji, list]) =>
    `<button class="reaction ${list.includes(me.email) ? 'mine' : ''}" data-act="reaction" data-emoji="${esc(emoji)}" title="${esc(list.map(e => person(e, cv).name).join(', '))}"><span class="emo">${esc(emoji)}</span>${list.length}</button>`).join('');
}

function preview(m) {
  switch (m.type) {
    case 'text': return richText(m.text.length > 90 ? m.text.slice(0, 90) + '…' : m.text, { links: false });
    case 'image': return m.meme ? '🎭 Mandou um meme' : '📷 Mandou uma imagem';
    case 'sticker': return '🗿 Mandou uma figurinha';
    case 'gif': return '🎞️ Mandou um GIF';
    case 'file': return `📎 Quer te enviar "${esc(m.file.name)}"`;
    case 'wink': return `😉 Mandou um wink: ${esc(infoWink(m).n)}`;
    case 'nudge': return '📳 Chamou a sua atenção!';
    case 'jogo': return m.jogo === 'bandeiras' ? '🚩 Chamou você para um Caça-Bandeiras' : '🎮 Chamou você para um Jogo da Velha';
    case 'roda': return '🎡 Girou a Roda da Decisão';
    case 'voz': return '🎤 Mandou um clipe de voz';
    case 'srvinvite': return `🌐 Te convidou para o servidor "${esc(m.server?.name || '')}"`;
    default: return '';
  }
}
function liveEffects(cv, m) {
  const p = person(m.from, cv);
  if (m.type === 'nudge') { showWin(cv, false); shake(cv.win); if (noApp()) desktopPost({ type: 'tremer', tela: telaInteira() }); document.body.classList.remove('quake'); void document.body.offsetWidth; document.body.classList.add('quake'); vibrar(); Sound.play('nudge'); }
  if (m.type === 'wink') { showWin(cv, false); tocarWink(m.wink); }
  if (!COUNTABLE.has(m.type)) return;
  const focused = cv.win.classList.contains('focused') && !cv.win.classList.contains('minimized') && !document.hidden;
  if (focused) { markRead(cv); return; }
  cv.unread++;
  renderTaskbar();
  renderList();
  if (m.type !== 'nudge') Sound.play('msg');
  const plain = m.type === 'text' ? m.text.slice(0, 120) : preview(m).replace(/<[^>]+>/g, '');
  toast({ person: p, title: `${nameHtml(p.name)} diz:`, text: preview(m), onclick: () => showWin(cv, true) });
  desktopNotify(`${p.name} diz:`, plain, cv.id, () => showWin(cv, true));
}

/* ------------------------------------------------- arquivos e imagens */
async function upload(blob, { kind, conv = '', name = 'arquivo' }) {
  const r = await fetch(`/api/upload?kind=${kind}&conv=${encodeURIComponent(conv)}&name=${encodeURIComponent(name)}`, {
    method: 'POST', headers: { Authorization: token, 'Content-Type': blob.type || 'application/octet-stream' }, body: blob,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Falha no envio');
  return d.id;
}
const canvasBlob = (c, type = 'image/jpeg', q = 0.88) => new Promise(res => c.toBlob(res, type, q));

async function prepareImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    let w = img.naturalWidth;
    let h = img.naturalHeight;
    if (file.type === 'image/gif' || (file.size < 1.5e6 && Math.max(w, h) <= 1600)) return { blob: file, w, h };
    const s = Math.min(1, 1600 / Math.max(w, h));
    w = Math.round(w * s);
    h = Math.round(h * s);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return { blob: await canvasBlob(c, file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.86), w, h };
  } finally { URL.revokeObjectURL(url); }
}
async function handleFiles(cv, files) {
  for (const f of files || []) {
    const st = $('.chat-status', cv.win);
    try {
      if (/^image\/(png|jpeg|gif|webp)$/.test(f.type)) {
        st.textContent = `Enviando ${f.name}…`;
        const { blob, w, h } = await prepareImage(f);
        if (blob.size > 8 * 1024 * 1024) throw new Error('Imagens podem ter no máximo 8 MB.');
        const id = await upload(blob, { kind: 'image', conv: cv.id, name: f.name });
        send(comResposta(cv, { t: 'image', conv: cv.id, fileId: id, w, h }));
      } else {
        offerFile(cv, f); // vai direto entre vocês (P2P), sem passar pelo servidor
      }
    } catch (e) {
      toast({ icon: '⚠️', title: 'Não foi possível enviar', text: esc(e.message) });
    }
    updateStatusBar(cv);
  }
}
function downloadFile(file) {
  const a = document.createElement('a');
  a.href = fileUrl(file.id);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
}
function lightbox(src) {
  const d = document.createElement('div');
  d.className = 'lightbox';
  d.innerHTML = `<img src="${esc(src)}" alt="">`;
  d.onclick = () => d.remove();
  document.body.append(d);
}

/* ============================================================ PICKERS */
let pickerEl = null;
function closePicker() { pickerEl?.remove(); pickerEl = null; }
function openPicker(anchor, html, setup) {
  closePicker();
  const p = document.createElement('div');
  p.className = 'picker';
  p.innerHTML = html;
  document.body.append(p);
  pickerEl = p;
  setup?.(p);
  // Sempre inteiro dentro da janela: abre do lado com mais espaço, encolhe (com rolagem) se não couber
  // e se reposiciona quando o conteúdo muda de tamanho (figurinhas e GIFs chegam depois).
  const topoMin = MODO ? 44 : 8; // abaixo da barra de título do app
  const posicionar = () => {
    if (!p.isConnected) { removeEventListener('resize', posicionar); return; }
    const r = anchor.getBoundingClientRect();
    const acima = r.top - 8 - topoMin;
    const abaixo = innerHeight - r.bottom - 16;
    const emCima = acima >= 220 || acima >= abaixo;
    p.style.maxHeight = Math.max(140, Math.min(420, emCima ? acima : abaixo)) + 'px';
    const h = p.offsetHeight;
    p.style.left = clamp(r.left - 10, 8, innerWidth - p.offsetWidth - 8) + 'px';
    p.style.top = clamp(emCima ? r.top - h - 8 : r.bottom + 8, topoMin, Math.max(topoMin, innerHeight - h - 8)) + 'px';
  };
  posicionar();
  new ResizeObserver(posicionar).observe(p);
  addEventListener('resize', posicionar);
  const close = e => { if (!p.contains(e.target) && !anchor.contains(e.target)) { closePicker(); document.removeEventListener('pointerdown', close, true); } };
  setTimeout(() => document.addEventListener('pointerdown', close, true));
  return p;
}
function insertAtCursor(ta, text) {
  const s = ta.selectionStart ?? ta.value.length;
  const e = ta.selectionEnd ?? ta.value.length;
  ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
  ta.selectionStart = ta.selectionEnd = s + text.length;
  ta.dispatchEvent(new Event('input'));
  if (!isCoarse()) ta.focus();
}

function emoPicker(cv, anchor) {
  const classic = EMOTICONS.filter(x => x[2]);
  openPicker(anchor, `
    <div class="picker-h"><b>Emoticons</b></div>
    <div class="picker-tabs"><button class="on" data-tab="c">Clássicos (códigos)</button><button data-tab="e">Emojis</button></div>
    <div class="picker-body"><div class="emo-grid" id="pkGrid"></div></div>
    <div class="picker-foot"><span id="pkHint">Passe o mouse para ver o código</span></div>`, p => {
    const grid = $('#pkGrid', p);
    const show = tab => {
      $$('.picker-tabs button', p).forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
      grid.innerHTML = tab === 'c'
        ? classic.map(([c, e, n]) => `<button data-ins="${esc(c)}" title="${esc(n)}  ${esc(c)}">${e}</button>`).join('')
        : EMOJIS.map(e => `<button data-ins="${e}">${e}</button>`).join('');
    };
    show('c');
    p.addEventListener('click', e => {
      const t = e.target.closest('[data-tab]');
      if (t) return show(t.dataset.tab);
      const b = e.target.closest('[data-ins]');
      if (b) insertAtCursor(cv.ta, b.dataset.ins);
    });
    p.addEventListener('mouseover', e => { const b = e.target.closest('[data-ins]'); if (b) $('#pkHint', p).textContent = b.title || b.dataset.ins; });
  });
}

function winkPicker(cv, anchor) {
  openPicker(anchor, `
    <div class="picker-h"><b>Winks</b><span style="font-size:11px;color:var(--faint)">aparecem na tela toda!</span></div>
    <div class="picker-tabs"><button class="on" data-tab="b">MSN 2026</button><button data-tab="m">Meus winks</button></div>
    <div class="picker-body"><div class="wink-grid" id="wkGrid"></div></div>
    <div class="picker-foot"><span>Suba um GIF ou vídeo seu e ele vira wink!</span><button class="link" data-act2="novo">＋ Adicionar</button></div>`, p => {
    const grid = $('#wkGrid', p);
    let tab = LS.get('abaWinks', 'b');
    const show = t => {
      tab = t;
      LS.set('abaWinks', t);
      $$('.picker-tabs button', p).forEach(b => b.classList.toggle('on', b.dataset.tab === t));
      if (t === 'b') grid.innerHTML = Object.entries(WINKS).map(([k, w]) => `<button data-w="${k}"><span>${w.e}</span>${esc(w.n)}${w.novo ? '<i class="w-novo">novo</i>' : ''}</button>`).join('');
      else grid.innerHTML = `<button class="stk-new" data-act2="novo"><span>➕</span>Adicionar</button>` +
        (me.winks || []).map(w => `<button data-w="u-${esc(w.id)}" title="${esc(w.n)}" class="wk-meu">${miniWink(w)}<b>${esc(w.n)}</b><span class="stk-del" data-wdel="${esc(w.id)}" title="Tirar dos meus winks">✕</span></button>`).join('');
    };
    show(tab === 'm' ? 'm' : 'b');
    p.addEventListener('click', e => {
      const t = e.target.closest('[data-tab]');
      if (t) return show(t.dataset.tab);
      if (e.target.closest('[data-act2="novo"]')) { closePicker(); return winkNovoModal(cv); }
      const del = e.target.closest('[data-wdel]');
      if (del) { e.stopPropagation(); send({ t: 'winkDel', fileId: del.dataset.wdel }); me.winks = (me.winks || []).filter(x => x.id !== del.dataset.wdel); return show(tab); }
      const b = e.target.closest('[data-w]');
      if (!b) return;
      send({ t: 'wink', conv: cv.id, wink: b.dataset.w });
      tocarWink(b.dataset.w);
      closePicker();
    });
  });
}

/* ------------------------------------------------- winks próprios ("Meus winks") */
// Um GIF/vídeo que a pessoa sobe vira wink: toca na tela inteira de quem recebe, como os do app.
// Chave "u-<id do arquivo>"; o servidor só aceita arquivos enviados como wink.
const winkProprio = k => /^u-[A-Za-z0-9_-]{10,40}$/.test(k || '');
const winkValido = k => !!WINKS[k] || winkProprio(k);
function infoWink(m) {
  if (winkProprio(m.wink)) return { n: m.wn || (me?.winks || []).find(x => 'u-' + x.id === m.wink)?.n || 'Wink', e: '🎞️' };
  return WINKS[m.wink] || { n: m.wink, e: '😉' };
}
function miniWink(w) {
  const src = fileUrl(w.id);
  return w.v ? `<video class="wk-mini" src="${src}#t=0.5" muted preload="metadata"></video>` : `<img class="wk-mini" src="${src}" alt="" loading="lazy">`;
}
const MAX_WINK = 6 * 1024 * 1024;
function winkNovoModal(cv) {
  let arq = null;
  let url = '';
  const salvar = async (m, b, enviar) => {
    if (!arq) return toast({ icon: '🎞️', title: 'Falta o arquivo', text: 'Escolha um GIF ou vídeo primeiro.' });
    b.disabled = true;
    try {
      const nome = $('#wkNome', m).value.trim().slice(0, 40) || 'Meu wink';
      const id = await upload(arq, { kind: 'wink', name: nome });
      send({ t: 'winkAdd', fileId: id });
      me.winks = [{ id, n: nome, v: arq.type.startsWith('video/') }, ...(me.winks || [])];
      if (enviar && cv) { send({ t: 'wink', conv: cv.id, wink: 'u-' + id }); tocarWink('u-' + id); }
      else toast({ icon: '🎞️', title: 'Wink salvo!', text: 'Está em Winks → Meus winks.' });
      closeModal();
    } catch (e) { toast({ icon: '⚠️', title: 'Ops', text: esc(e.message) }); b.disabled = false; }
  };
  modal({
    title: '🎞️ Novo wink', sub: 'Escolha um GIF ou um vídeo curto. Quando você mandar, ele toca na tela inteira de quem receber, com som (vídeo).',
    body: `<div class="wk-palco" id="wkPalco"><span>Nenhum arquivo ainda 👇</span></div>
      <div class="row"><button class="btn" id="wkEscolher">📁 Escolher GIF ou vídeo</button></div>
      <label class="field"><span>Nome do wink</span><input id="wkNome" class="input" maxlength="40" placeholder="ex.: Gordinho do pum"></label>
      <p class="hint">GIF, WEBP, PNG, JPG, MP4 ou WEBM · até 6 MB · vídeo até 15 s. Só suba o que você pode compartilhar; quem receber pode guardar e reenviar.</p>`,
    actions: [
      { label: 'Cancelar' },
      { label: 'Salvar', action: (m, b) => salvar(m, b, false) },
      ...(cv ? [{ label: 'Salvar e enviar', cls: 'primary', action: (m, b) => salvar(m, b, true) }] : []),
    ],
    onOpen: m => {
      m.addEventListener('click', async e => {
        if (!e.target.closest('#wkEscolher')) return;
        const [f] = await pickFiles('image/gif,image/webp,image/png,image/jpeg,video/mp4,video/webm');
        if (!f) return;
        if (!/^(image\/(gif|webp|png|jpeg)|video\/(mp4|webm))$/.test(f.type)) return toast({ icon: '⚠️', title: 'Formato não suportado', text: 'Use GIF, WEBP, PNG, JPG, MP4 ou WEBM.' });
        if (f.size > MAX_WINK) return toast({ icon: '⚠️', title: 'Arquivo grande demais', text: 'O wink pode ter no máximo 6 MB.' });
        const novaUrl = URL.createObjectURL(f);
        const palco = $('#wkPalco', m);
        if (f.type.startsWith('video/')) {
          const v = document.createElement('video');
          v.src = novaUrl; v.controls = true; v.playsInline = true;
          try {
            await new Promise((ok, erro) => { v.onloadedmetadata = ok; v.onerror = erro; });
          } catch { URL.revokeObjectURL(novaUrl); return toast({ icon: '⚠️', title: 'Vídeo inválido', text: 'Não consegui abrir esse vídeo.' }); }
          if (v.duration > 15.5) { URL.revokeObjectURL(novaUrl); return toast({ icon: '⏱️', title: 'Vídeo longo demais', text: 'O wink pode ter no máximo 15 segundos.' }); }
          palco.replaceChildren(v);
        } else {
          const i = document.createElement('img');
          i.src = novaUrl; i.alt = '';
          palco.replaceChildren(i);
        }
        if (url) URL.revokeObjectURL(url);
        url = novaUrl;
        arq = f;
        const nm = $('#wkNome', m);
        if (!nm.value) nm.value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
      });
    },
  });
}
// Quanto tempo um GIF leva para tocar uma vez (soma dos atrasos de cada quadro).
function duracaoGif(buf) {
  const b = new Uint8Array(buf);
  let t = 0;
  for (let i = 0; i < b.length - 5; i++) {
    if (b[i] === 0x21 && b[i + 1] === 0xF9 && b[i + 2] === 0x04) {
      const d = b[i + 4] | (b[i + 5] << 8);
      t += (d <= 1 ? 10 : d) * 10;
      i += 7;
    }
  }
  return t;
}
async function playWinkProprio(fid, tk) {
  tk = tk || fk;
  const L = $('#winkLayer');
  // A caixa entra na camada na hora (a camada de tela inteira só "acaba" quando ela sai).
  const caixa = document.createElement('div');
  caixa.className = 'wk-proprio';
  L.append(caixa);
  let url = '';
  let fechou = false;
  const fim = () => {
    if (fechou) return;
    fechou = true;
    const a = caixa.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
    a.onfinish = () => { caixa.remove(); if (url) URL.revokeObjectURL(url); };
  };
  setTimeout(fim, 16000); // segurança
  let blob;
  try {
    const r = await fetch(`/files/${encodeURIComponent(fid)}?k=${encodeURIComponent(tk || '')}`);
    if (!r.ok) throw new Error();
    blob = await r.blob();
  } catch { return fim(); }
  url = URL.createObjectURL(blob);
  const video = blob.type.startsWith('video/');
  const midia = document.createElement(video ? 'video' : 'img');
  midia.className = 'wk-midia';
  midia.onerror = fim;
  midia.src = url;
  caixa.append(midia);
  midia.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1.25)' });
  if (video) {
    midia.playsInline = true;
    midia.volume = 0.85;
    midia.onended = fim;
    midia.play().catch(() => { midia.muted = true; midia.play().catch(fim); });
  } else {
    // GIF toca uma vez (repete se for curtinho); imagem parada fica 3,5 s.
    let d = blob.type === 'image/gif' ? duracaoGif(await blob.arrayBuffer()) : 0;
    if (!d) d = blob.type === 'image/webp' ? 5000 : 3500;
    else if (d < 3000) d *= Math.ceil(3000 / d);
    setTimeout(fim, Math.min(d, 10000));
  }
}

function stickerPicker(cv, anchor) {
  openPicker(anchor, `
    <div class="picker-h"><b>Figurinhas</b></div>
    <div class="picker-tabs"><button class="on" data-tab="b">Pacote MSN 2026</button><button data-tab="m">Minhas figurinhas</button></div>
    <div class="picker-body"><div class="stk-grid" id="stkGrid"></div></div>
    <div class="picker-foot"><span>Dica: faça figurinhas com suas fotos!</span><button class="link" data-act2="new">＋ Criar</button></div>`, p => {
    const grid = $('#stkGrid', p);
    let tab = 'b';
    const show = t => {
      tab = t;
      $$('.picker-tabs button', p).forEach(b => b.classList.toggle('on', b.dataset.tab === t));
      if (t === 'b') grid.innerHTML = STICKERS.map(s => `<button data-key="${s.key}" title="${esc(s.cap || s.e)}">${stickerHtml({ key: s.key }, true)}</button>`).join('');
      else grid.innerHTML = `<button class="stk-new" data-act2="new"><span>➕</span>Criar</button>` +
        (me.stickers || []).map(id => `<button data-file="${esc(id)}">${stickerHtml({ fileId: id }, true)}<span class="stk-del" data-del="${esc(id)}" title="Remover">✕</span></button>`).join('');
    };
    show('b');
    p.addEventListener('click', e => {
      const t = e.target.closest('[data-tab]');
      if (t) return show(t.dataset.tab);
      if (e.target.closest('[data-act2="new"]')) { closePicker(); return stickerMakerModal(cv); }
      const del = e.target.closest('[data-del]');
      if (del) { e.stopPropagation(); send({ t: 'stickerDel', fileId: del.dataset.del }); me.stickers = me.stickers.filter(x => x !== del.dataset.del); return show(tab); }
      const b = e.target.closest('[data-key],[data-file]');
      if (!b) return;
      send(comResposta(cv, b.dataset.key ? { t: 'sticker', conv: cv.id, key: b.dataset.key } : { t: 'sticker', conv: cv.id, fileId: b.dataset.file }));
      closePicker();
    });
  });
}

function gifPicker(cv, anchor) {
  openPicker(anchor, `
    <div class="picker-h"><input class="input" id="gifQ" placeholder="Buscar GIFs…" ${gifsEnabled ? '' : 'disabled'}></div>
    <div class="picker-tabs"><button class="on" data-tab="gifs">GIFs</button><button data-tab="stickers">Stickers animados</button></div>
    <div class="picker-body" id="gifBody"></div>
    <div class="picker-foot"><span>${gifsEnabled ? 'Powered by GIPHY' : 'Também dá pra enviar um GIF seu'}</span><button class="link" data-act2="upload">📁 Enviar do PC</button></div>`, p => {
    const body = $('#gifBody', p);
    let type = 'gifs';
    let timer;
    const load = async () => {
      if (!gifsEnabled) {
        body.innerHTML = `<div class="picker-note"><span class="big">🎞️</span>A busca de GIFs online está desligada.<br>Para ligar, pegue uma chave grátis em <b>developers.giphy.com</b> e inicie o servidor com <code>GIPHY_API_KEY</code>.<br><br>Enquanto isso, envie GIFs do seu computador 👇</div>`;
        return;
      }
      body.innerHTML = '<div class="picker-note">Carregando…</div>';
      try {
        const r = await fetch(`/api/gifs?type=${type}&q=${encodeURIComponent($('#gifQ', p).value.trim())}`, { headers: { Authorization: token } });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        body.innerHTML = d.results.length ? `<div class="gif-grid">${d.results.map((g, i) => `<button data-i="${i}" title="${esc(g.title)}"><img src="${esc(g.preview)}" alt="${esc(g.title)}" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : '<div class="picker-note"><span class="big">🤷</span>Nenhum GIF encontrado.</div>';
        body._results = d.results;
      } catch (e) {
        body.innerHTML = `<div class="picker-note"><span class="big">😵</span>${esc(e.message || 'Erro ao buscar GIFs.')}</div>`;
      }
    };
    load();
    $('#gifQ', p).addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 350); });
    p.addEventListener('click', async e => {
      const t = e.target.closest('[data-tab]');
      if (t) { type = t.dataset.tab; $$('.picker-tabs button', p).forEach(b => b.classList.toggle('on', b === t)); return load(); }
      if (e.target.closest('[data-act2="upload"]')) {
        closePicker();
        const files = await pickFiles('image/gif,image/webp,image/png,image/jpeg');
        return handleFiles(cv, files);
      }
      const b = e.target.closest('.gif-grid button');
      if (!b) return;
      const g = body._results[+b.dataset.i];
      send(comResposta(cv, { t: 'gif', conv: cv.id, url: g.url, w: g.w, h: g.h, title: g.title }));
      closePicker();
    });
  });
}

function reactPicker(cv, msgId, anchor) {
  openPicker(anchor, `<div class="picker-body" style="padding:8px"><div class="emo-grid">${REACTIONS.map(r => `<button data-r="${r}">${r}</button>`).join('')}</div></div>`, p => {
    p.style.width = '300px';
    p.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      send({ t: 'react', conv: cv.id, msg: msgId, emoji: b.dataset.r });
      closePicker();
    });
  });
}

/* ==================================================== MEMES/FIGURINHAS */
const MEME_BG = [
  { e: '🗿', a: 'grafite' }, { e: '🐸', a: 'lima' }, { e: '😹', a: 'sunset' }, { e: '🤡', a: 'chiclete' },
  { e: '💀', a: 'uva' }, { e: '🐶', a: 'ouro' }, { e: '🤨', a: 'oceano' }, { e: '🥲', a: 'menta' },
];
function memeFont(size) { return `900 ${size}px Impact, "Haettenschweiler", "Arial Black", sans-serif`; }
function wrapLines(ctx, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawMemeText(ctx, text, W, H, where) {
  text = text.trim().toUpperCase();
  if (!text) return;
  let size = Math.round(W / 8.5);
  let lines;
  for (;;) {
    ctx.font = memeFont(size);
    lines = wrapLines(ctx, text, W * 0.92);
    if ((lines.length <= 3 && lines.every(l => ctx.measureText(l).width <= W * 0.94)) || size < 14) break;
    size -= 2;
  }
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#fff';
  const lh = size * 1.05;
  lines.forEach((l, i) => {
    const y = where === 'top' ? size * 0.95 + i * lh + H * 0.02 : H - H * 0.03 - (lines.length - 1 - i) * lh;
    ctx.textBaseline = 'alphabetic';
    ctx.strokeText(l, W / 2, y);
    ctx.fillText(l, W / 2, y);
  });
}
function drawEmojiBg(ctx, W, H, bg) {
  const a = ACCENTS[bg.a];
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, a[1]);
  g.addColorStop(1, a[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.font = `${Math.round(W * 0.55)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(bg.e, W / 2, H / 2 + W * 0.03);
}

// Desenho à mão (como a "escrita à mão" do Messenger 7): desenha, e vai como imagem na conversa.
function inkModal(cv) {
  const W = 640, H = 360;
  const CORES = ['#1d1d1f', '#e5243b', '#ff7a1a', '#f2c200', '#1fa055', '#14b8c4', '#2f6fe0', '#8a4dff', '#ff4fa3', '#8b5a2b'];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  c.className = 'ink-tela';
  const ctx = c.getContext('2d');
  const tracos = [];
  let cor = CORES[0], esp = 4, borracha = false, atual = null;
  const ponto = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const desenharTraco = t => {
    ctx.strokeStyle = t.cor; ctx.fillStyle = t.cor; ctx.lineWidth = t.esp; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const p = t.pts;
    if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], t.esp / 2, 0, Math.PI * 2); ctx.fill(); return; }
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    ctx.lineTo(p.at(-1)[0], p.at(-1)[1]);
    ctx.stroke();
  };
  const redesenhar = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); tracos.forEach(desenharTraco); if (atual) desenharTraco(atual); };
  redesenhar();
  c.addEventListener('pointerdown', e => {
    e.preventDefault();
    c.setPointerCapture(e.pointerId);
    atual = { cor: borracha ? '#fff' : cor, esp: borracha ? esp * 4 : esp, pts: [ponto(e)] };
    redesenhar();
  });
  c.addEventListener('pointermove', e => { if (!atual) return; atual.pts.push(ponto(e)); redesenhar(); });
  const soltar = () => { if (!atual) return; tracos.push(atual); atual = null; redesenhar(); };
  c.addEventListener('pointerup', soltar);
  c.addEventListener('pointercancel', soltar);
  modal({
    title: '✏️ Desenho à mão', wide: true, sub: 'Desenhe com o mouse, a caneta ou o dedo e mande na conversa.',
    body: `<div class="ink-barra">${CORES.map((k, i) => `<button type="button" class="nk-cor ${i ? '' : 'on'}" data-cor="${k}" style="background:${k}" aria-label="Cor"></button>`).join('')}
        <span class="sep"></span>${[2, 4, 8, 14].map(n => `<button type="button" class="ink-esp ${n === 4 ? 'on' : ''}" data-esp="${n}" aria-label="Espessura ${n}"><i style="width:${n + 2}px;height:${n + 2}px"></i></button>`).join('')}
        <span class="sep"></span><button type="button" class="nk-bt" data-borracha="1">🧽 Borracha</button><button type="button" class="nk-bt" data-desfazer="1">↶ Desfazer</button><button type="button" class="nk-bt" data-limpar="1">🗑️ Limpar</button></div>
      <div class="ink-palco"></div>`,
    actions: [{ label: 'Cancelar' }, { label: 'Enviar', cls: 'primary', action: async (m, b) => {
      if (!tracos.length) return toast({ icon: '✏️', title: 'Desenho', text: 'Desenhe alguma coisa primeiro. 🙂' });
      b.disabled = true;
      try {
        const blob = await canvasBlob(c, 'image/png');
        const id = await upload(blob, { kind: 'image', conv: cv.id, name: 'desenho.png' });
        send(comResposta(cv, { t: 'image', conv: cv.id, fileId: id, w: W, h: H }));
        closeModal();
      } catch (e) { toast({ icon: '⚠️', title: 'Ops', text: esc(e.message) }); b.disabled = false; }
    } }],
    onOpen: m => {
      $('.ink-palco', m).append(c);
      m.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || !$('.ink-barra', m).contains(b)) return;
        if (b.dataset.cor) { cor = b.dataset.cor; borracha = false; $$('[data-cor]', m).forEach(x => x.classList.toggle('on', x === b)); $('[data-borracha]', m).classList.remove('on'); }
        if (b.dataset.esp) { esp = +b.dataset.esp; $$('[data-esp]', m).forEach(x => x.classList.toggle('on', x === b)); }
        if (b.dataset.borracha) { borracha = !borracha; b.classList.toggle('on', borracha); }
        if (b.dataset.desfazer) { tracos.pop(); redesenhar(); }
        if (b.dataset.limpar) { tracos.length = 0; redesenhar(); }
      });
    },
  });
}

function memeModal(cv) {
  let img = null;
  let bg = MEME_BG[0];
  const c = document.createElement('canvas');
  const draw = m => {
    const top = $('#mmTop', m).value;
    const bottom = $('#mmBot', m).value;
    let W = 600;
    let Ht = 600;
    if (img) { const s = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)); W = Math.round(img.naturalWidth * s); Ht = Math.round(img.naturalHeight * s); }
    c.width = W;
    c.height = Ht;
    const ctx = c.getContext('2d');
    if (img) ctx.drawImage(img, 0, 0, W, Ht); else drawEmojiBg(ctx, W, Ht, bg);
    drawMemeText(ctx, top, W, Ht, 'top');
    drawMemeText(ctx, bottom, W, Ht, 'bottom');
  };
  modal({
    title: '🎭 Criar meme', wide: true, sub: 'Use uma foto sua ou um dos fundos prontos, escreva e mande.',
    body: `<div class="meme-stage" id="mmStage"></div>
      <div class="row" id="mmBgs">${MEME_BG.map((b, i) => `<button class="swatch" data-bg="${i}" style="background:${accentCss(b.a)};font-size:22px;font-family:var(--emoji)">${b.e}</button>`).join('')}
        <button class="btn" id="mmPick">📁 Usar minha imagem</button></div>
      <label class="field"><span>Texto de cima</span><input id="mmTop" class="input" maxlength="120" placeholder="QUANDO O MSN VOLTA EM 2026"></label>
      <label class="field"><span>Texto de baixo</span><input id="mmBot" class="input" maxlength="120" placeholder="E TODO MUNDO AINDA TÁ ONLINE"></label>`,
    actions: [
      { label: 'Cancelar' },
      { label: '⬇️ Baixar', action: () => { const a = document.createElement('a'); a.href = c.toDataURL('image/jpeg', 0.92); a.download = 'meme.jpg'; a.click(); } },
      { label: '🗿 Virar figurinha', action: async (m, b) => {
        b.disabled = true;
        try { await saveSticker(squareFromCanvas(c, 512), cv); closeModal(); } catch (e) { toast({ icon: '⚠️', title: 'Ops', text: esc(e.message) }); b.disabled = false; }
      } },
      { label: 'Enviar', cls: 'primary', action: async (m, b) => {
        b.disabled = true;
        try {
          const blob = await canvasBlob(c, 'image/jpeg', 0.9);
          const id = await upload(blob, { kind: 'image', conv: cv.id, name: 'meme.jpg' });
          send(comResposta(cv, { t: 'image', conv: cv.id, fileId: id, w: c.width, h: c.height, meme: true }));
          closeModal();
        } catch (e) { toast({ icon: '⚠️', title: 'Ops', text: esc(e.message) }); b.disabled = false; }
      } },
    ],
    onOpen: m => {
      $('#mmStage', m).append(c);
      draw(m);
      $('#mmTop', m).addEventListener('input', () => draw(m));
      $('#mmBot', m).addEventListener('input', () => draw(m));
      $('#mmBgs', m).addEventListener('click', async e => {
        const s = e.target.closest('[data-bg]');
        if (s) { bg = MEME_BG[+s.dataset.bg]; img = null; return draw(m); }
        if (e.target.closest('#mmPick')) {
          const [f] = await pickFiles('image/*');
          if (!f) return;
          try { img = await loadImage(await fileToDataUrl(f)); draw(m); } catch { toast({ icon: '⚠️', title: 'Imagem inválida', text: 'Não consegui abrir esse arquivo.' }); }
        }
      });
    },
  });
}
function squareFromCanvas(src, size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const s = Math.min(src.width, src.height);
  c.getContext('2d').drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, size, size);
  return c;
}
async function saveSticker(canvasOrBlob, cv) {
  const blob = canvasOrBlob instanceof Blob ? canvasOrBlob : await canvasBlob(canvasOrBlob, 'image/png');
  const id = await upload(blob, { kind: 'sticker', name: 'figurinha.png' });
  send({ t: 'stickerAdd', fileId: id });
  me.stickers = [id, ...(me.stickers || [])];
  if (cv) send({ t: 'sticker', conv: cv.id, fileId: id });
  toast({ icon: '🗿', title: 'Figurinha criada!', text: 'Ela fica salva em "Minhas figurinhas".' });
}
function stickerMakerModal(cv) {
  let img = null;
  let gifFile = null;
  let shape = 'free';
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const draw = m => {
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);
    if (!img) {
      ctx.fillStyle = 'rgba(120,140,180,.15)';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#8794a6';
      ctx.font = '600 26px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Escolha uma imagem 👇', 256, 262);
      return;
    }
    ctx.save();
    if (shape === 'circle') { ctx.beginPath(); ctx.arc(256, 256, 250, 0, Math.PI * 2); ctx.clip(); }
    if (shape === 'round') { ctx.beginPath(); ctx.roundRect(6, 6, 500, 500, 90); ctx.clip(); }
    const s = shape === 'free' ? Math.min(512 / img.naturalWidth, 512 / img.naturalHeight) : Math.max(512 / img.naturalWidth, 512 / img.naturalHeight);
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    ctx.drawImage(img, (512 - w) / 2, (512 - h) / 2, w, h);
    ctx.restore();
    if (!gifFile) drawMemeText(ctx, $('#skCap', m).value, 512, 512, 'bottom');
  };
  modal({
    title: '🗿 Criar figurinha', sub: 'Escolha uma foto, coloque uma legenda e pronto. GIFs continuam animados (sem legenda).',
    body: `<div class="meme-stage" id="skStage"></div>
      <div class="row"><button class="btn" id="skPick">📁 Escolher imagem</button>
        <button class="toggle on" data-shape="free" title="Original">▭</button><button class="toggle" data-shape="round" title="Arredondada">▢</button><button class="toggle" data-shape="circle" title="Círculo">◯</button></div>
      <label class="field"><span>Legenda (opcional)</span><input id="skCap" class="input" maxlength="40" placeholder="ex.: kkkkk"></label>`,
    actions: [
      { label: 'Cancelar' },
      { label: cv ? 'Salvar e enviar' : 'Salvar', cls: 'primary', action: async (m, b) => {
        if (!img) return toast({ icon: '🖼️', title: 'Falta a imagem', text: 'Escolha uma imagem primeiro.' });
        b.disabled = true;
        try {
          if (gifFile) {
            if (gifFile.size > 8 * 1024 * 1024) throw new Error('O GIF pode ter no máximo 8 MB.');
            await saveSticker(gifFile, cv);
          } else await saveSticker(c, cv);
          closeModal();
        } catch (e) { toast({ icon: '⚠️', title: 'Ops', text: esc(e.message) }); b.disabled = false; }
      } },
    ],
    onOpen: m => {
      $('#skStage', m).append(c);
      draw(m);
      $('#skCap', m).addEventListener('input', () => draw(m));
      m.addEventListener('click', async e => {
        const sh = e.target.closest('[data-shape]');
        if (sh) { shape = sh.dataset.shape; $$('[data-shape]', m).forEach(x => x.classList.toggle('on', x === sh)); return draw(m); }
        if (e.target.closest('#skPick')) {
          const [f] = await pickFiles('image/*');
          if (!f) return;
          try {
            img = await loadImage(await fileToDataUrl(f));
            gifFile = f.type === 'image/gif' ? f : null;
            $('#skCap', m).disabled = !!gifFile;
            draw(m);
          } catch { toast({ icon: '⚠️', title: 'Imagem inválida', text: 'Não consegui abrir esse arquivo.' }); }
        }
      });
    },
  });
}

/* ============================================================ WINKS */
// No app de Windows os winks tocam por cima do monitor inteiro (camada transparente do app);
// se o Windows estiver em "ocupado" (jogo em tela cheia, apresentação), o app recusa e toca aqui mesmo.
function telaInteira() { return LS.get('telaInteira', true); }
// Janela de conversa ou lista do app de Windows (o navegador não consegue sair da própria aba).
function noApp() { return !!window.chrome?.webview && (MODO === 'conversa' || MODO === 'lista'); }
function tocarWink(key) {
  if (noApp() && telaInteira() && winkValido(key)) return desktopPost(winkProprio(key) ? { type: 'telaWink', key, token: fk } : { type: 'telaWink', key });
  playWink(key);
}
window.chrome?.webview?.addEventListener('message', e => {
  if (e.data?.type === 'telaRecusou' && winkValido(e.data.key)) playWink(e.data.key);
});
function playWink(key, tk) {
  if (winkProprio(key)) return playWinkProprio(key.slice(2), tk);
  const w = WINKS[key];
  if (!w) return;
  const L = $('#winkLayer');
  const W = innerWidth;
  const Ht = innerHeight;
  const cx = W / 2;
  const cy = Ht / 2;
  const set = w.set || [w.e];
  // Põe um elemento na camada dos winks, anima e tira quando acaba.
  // opts.quadro: easing de cada trecho (o tempo total fica linear e bate com o som e os trancos).
  const poe = (node, frames, { quadro, ...opts } = {}) => {
    L.append(node);
    if (quadro) frames = frames.map(f => ('easing' in f ? f : { ...f, easing: quadro }));
    const a = node.animate(frames, { fill: 'both', easing: 'cubic-bezier(.2,.6,.3,1)', ...opts });
    a.onfinish = () => node.remove();
    return node;
  };
  const spawn = (ch, size, frames, opts) => {
    const s = document.createElement('span');
    s.className = 'wk';
    s.textContent = ch;
    s.style.fontSize = size + 'px';
    return poe(s, frames, opts);
  };
  const bloco = (cls, html = '') => {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = html;
    return d;
  };
  const depois = (ms, fn) => setTimeout(fn, ms);
  // Tranco na tela (batida, guitarra).
  const tranco = (f = 6) => document.body.animate([
    { translate: '0 0' }, { translate: `${f}px ${-f / 2}px` }, { translate: `${-f}px ${f / 2}px` }, { translate: `${f / 2}px 0` }, { translate: '0 0' },
  ], { duration: 220 });
  // Explosão de emojis saindo de um ponto.
  const estouro = (x, y, lista, n = 18, alcance = 260, atraso = 0) => {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      const d = rnd(alcance * 0.4, alcance);
      spawn(pick(lista), rnd(20, 46), [
        { transform: at(x, y, 'scale(.3)'), opacity: 0 }, { opacity: 1, offset: 0.15 },
        { transform: at(x + Math.cos(a) * d, y + Math.sin(a) * d, `rotate(${rnd(-120, 120)}deg)`), opacity: 0 },
      ], { duration: rnd(900, 1600), delay: atraso + rnd(0, 150), easing: 'cubic-bezier(.1,.7,.3,1)' });
    }
  };
  const bigSize = Math.min(W, Ht) * 0.34;
  const at = (x, y, extra = '') => `translate(${x}px, ${y}px) ${extra}`;
  // Luz colorida na tela inteira (centro e bordas) enquanto o wink acontece.
  const luz = (cor, dur = 3000) => {
    const d = bloco('wk-luz');
    d.style.setProperty('--cor', cor);
    poe(d, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: dur, easing: 'linear' });
  };
  // Onda de choque: um anel que cresce a partir de um ponto.
  const onda = (x, y, cor, atraso = 0) => {
    const d = bloco('wk-onda');
    d.style.setProperty('--cor', cor);
    const f = (Math.max(W, Ht) * 1.3) / 100;
    poe(d, [{ transform: at(x, y, 'scale(.1)'), opacity: 0 }, { transform: at(x, y, 'scale(.2)'), opacity: 1, offset: 0.03 }, { transform: at(x, y, `scale(${f})`), opacity: 0 }], { duration: 950, delay: atraso, easing: 'cubic-bezier(.1,.6,.3,1)' });
  };
  // Confete de papel colorido saindo de um ponto e caindo.
  const confete = (x, y, cores, n = 40, alcance = 300, atraso = 0) => {
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i');
      c.className = 'wk-conf';
      c.style.background = pick(cores);
      const a = rnd(Math.PI * 1.05, Math.PI * 1.95);
      const d = rnd(alcance * 0.4, alcance);
      const dx = Math.cos(a) * d;
      const dy = Math.sin(a) * d;
      poe(c, [
        { transform: at(x, y, 'rotate(0) scale(.6)'), opacity: 0, easing: 'cubic-bezier(.1,.7,.3,1)' },
        { opacity: 1, offset: 0.02 },
        { transform: at(x + dx, y + dy, `rotate(${rnd(180, 540)}deg) rotateX(${rnd(0, 360)}deg)`), opacity: 1, offset: 0.35, easing: 'cubic-bezier(.4,0,.8,.6)' },
        { transform: at(x + dx * 1.3 + rnd(-60, 60), y + dy + Ht * 0.7, `rotate(${rnd(540, 1080)}deg) rotateX(${rnd(360, 900)}deg)`), opacity: 0.2 },
      ], { duration: rnd(2200, 3200), delay: atraso + rnd(0, 120), easing: 'linear' });
    }
  };
  Sound.wink(key);
  if (w.cor) luz(w.cor, w.fx === 'rise' || w.fx === 'fall' ? 3600 : 3000);
  if (['burst', 'flash', 'cake', 'bounce', 'hop', 'wave'].includes(w.fx)) { onda(cx, cy, w.cor || '#fff', 120); onda(cx, cy, '#ffffff', 300); }
  switch (w.fx) {
    case 'rise':
      for (let i = 0; i < 30; i++) {
        const x = rnd(0, W);
        spawn(pick(set), rnd(28, 72), [
          { transform: at(x, Ht + 80, 'scale(.5)'), opacity: 0 }, { opacity: 1, offset: 0.15 },
          { transform: at(x + rnd(-150, 150), -100, `scale(1.15) rotate(${rnd(-40, 40)}deg)`), opacity: 0.2 },
        ], { duration: rnd(2200, 3800), delay: rnd(0, 1000) });
      }
      break;
    case 'fall':
      for (let i = 0; i < 40; i++) {
        const x = rnd(0, W);
        spawn(pick(set), rnd(22, 56), [
          { transform: at(x, -80), opacity: 0 }, { opacity: 1, offset: 0.1 },
          { transform: at(x + rnd(-90, 90), Ht + 80, `rotate(${rnd(-120, 120)}deg)`), opacity: 0.8 },
        ], { duration: rnd(1800, 3200), delay: rnd(0, 1500), easing: 'cubic-bezier(.4,0,.8,1)' });
      }
      break;
    case 'burst':
      spawn(w.e, bigSize, [
        { transform: at(cx, cy, 'scale(0) rotate(-20deg)'), opacity: 0 },
        { transform: at(cx, cy, 'scale(1.2) rotate(6deg)'), opacity: 1, offset: 0.2 },
        { transform: at(cx, cy, 'scale(1) rotate(0)'), opacity: 1, offset: 0.7 },
        { transform: at(cx, cy, 'scale(1.5)'), opacity: 0 },
      ], { duration: 2600 });
      for (let i = 0; i < 32; i++) {
        const a = rnd(0, Math.PI * 2);
        const d = rnd(160, Math.max(W, Ht) * 0.6);
        spawn(pick(set), rnd(24, 56), [
          { transform: at(cx, cy, 'scale(.2)'), opacity: 0 }, { opacity: 1, offset: 0.2 },
          { transform: at(cx + Math.cos(a) * d, cy + Math.sin(a) * d, `rotate(${rnd(-90, 90)}deg)`), opacity: 0 },
        ], { duration: rnd(1400, 2400), delay: 300 + rnd(0, 400) });
      }
      break;
    case 'confetti':
    case 'cake': {
      if (w.fx === 'cake') {
        spawn(w.e, bigSize, [
          { transform: at(cx, Ht + bigSize, 'scale(.6)'), opacity: 1 },
          { transform: at(cx, cy, 'scale(1.1)'), offset: 0.25 },
          { transform: at(cx, cy - 30, 'scale(1)'), offset: 0.35 },
          { transform: at(cx, cy, 'scale(1)'), offset: 0.45 },
          { transform: at(cx, cy, 'scale(1)'), opacity: 1, offset: 0.8 },
          { transform: at(cx, cy, 'scale(1.3)'), opacity: 0 },
        ], { duration: 3400 });
      }
      for (let i = 0; i < 64; i++) {
        const left = i % 2 === 0;
        const x0 = left ? -20 : W + 20;
        const y0 = Ht * 0.85;
        const x1 = left ? rnd(W * 0.1, W * 0.75) : rnd(W * 0.25, W * 0.9);
        const peak = rnd(Ht * 0.05, Ht * 0.4);
        spawn(pick(set), rnd(20, 44), [
          { transform: at(x0, y0) },
          { transform: at((x0 + x1) / 2, peak, `rotate(${rnd(-180, 180)}deg)`), offset: 0.45, easing: 'ease-in' },
          { transform: at(x1, Ht + 60, `rotate(${rnd(-360, 360)}deg)`), opacity: 0.9 },
        ], { duration: rnd(2200, 3400), delay: rnd(0, 500) + (w.fx === 'cake' ? 700 : 0), easing: 'ease-out' });
      }
      break;
    }
    case 'bounce':
      spawn(w.e, bigSize, [
        { transform: at(cx, Ht + bigSize), opacity: 1 },
        { transform: at(cx, cy, 'scale(1.1,.9)'), offset: 0.2 },
        { transform: at(cx, cy - 140, 'scale(.95,1.05) rotate(-8deg)'), offset: 0.32 },
        { transform: at(cx, cy, 'scale(1.1,.9)'), offset: 0.44 },
        { transform: at(cx, cy - 70, 'rotate(8deg)'), offset: 0.54 },
        { transform: at(cx, cy, 'scale(1.05,.95)'), offset: 0.64 },
        { transform: at(cx, cy - 25, 'rotate(-4deg)'), offset: 0.72 },
        { transform: at(cx, cy), opacity: 1, offset: 0.85 },
        { transform: at(cx, cy, 'scale(0)'), opacity: 0 },
      ], { duration: 3000, easing: 'ease-in-out' });
      break;
    case 'hop': {
      const frames = [];
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const x = -bigSize / 2 + (W + bigSize) * (i / n);
        frames.push({ transform: at(x, cy + 80, 'scale(1.1,.85)'), easing: 'ease-out' });
        if (i < n) frames.push({ transform: at(x + (W + bigSize) / n / 2, cy - 120, 'scale(.95,1.08) rotate(-6deg)'), easing: 'ease-in' });
      }
      spawn(w.e, bigSize * 0.7, frames, { duration: 3200, easing: 'linear' });
      break;
    }
    case 'wave':
      spawn(w.e, bigSize, [
        { transform: at(cx, cy, 'scale(0)'), opacity: 0 },
        { transform: at(cx, cy, 'scale(1) rotate(0)'), opacity: 1, offset: 0.12 },
        { transform: at(cx, cy, 'rotate(-22deg)'), offset: 0.24 }, { transform: at(cx, cy, 'rotate(22deg)'), offset: 0.36 },
        { transform: at(cx, cy, 'rotate(-22deg)'), offset: 0.48 }, { transform: at(cx, cy, 'rotate(22deg)'), offset: 0.6 },
        { transform: at(cx, cy, 'rotate(-10deg)'), offset: 0.72 }, { transform: at(cx, cy, 'rotate(0)'), opacity: 1, offset: 0.85 },
        { transform: at(cx, cy, 'scale(.2)'), opacity: 0 },
      ], { duration: 2800, easing: 'ease-in-out' });
      break;
    case 'flash': {
      const f = document.createElement('div');
      f.style.cssText = 'position:absolute;inset:0;background:#fff';
      L.append(f);
      f.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.05 }, { opacity: 0, offset: 0.15 }, { opacity: 0.7, offset: 0.22 }, { opacity: 0 }], { duration: 1200 }).onfinish = () => f.remove();
      for (let i = 0; i < 14; i++) {
        const x = rnd(0, W);
        spawn('⚡', rnd(50, 110), [{ transform: at(x, -100, 'scale(1.2)'), opacity: 1 }, { transform: at(x + rnd(-40, 40), Ht + 100, 'scale(1)'), opacity: 0.6 }], { duration: rnd(500, 900), delay: rnd(0, 1500), easing: 'ease-in' });
      }
      spawn('🌩️', bigSize, [{ transform: at(cx, cy, 'scale(.3)'), opacity: 0 }, { transform: at(cx, cy, 'scale(1)'), opacity: 1, offset: 0.2 }, { transform: at(cx, cy), opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 2400 });
      break;
    }

    /* ---- Winks "de tela inteira", com cena e som (desenhos e sons próprios, feitos em código) ---- */

    // Toc-toc: um soco bate três vezes na tela e o vidro vai trincando onde bateu.
    case 'toc': {
      const px = cx + rnd(-40, 40);
      const py = cy + rnd(-30, 30);
      const dur = 2200;
      const batidas = [0.2, 0.44, 0.68];
      spawn('👊', bigSize * 0.9, [
        { transform: at(px, py, 'scale(.4)'), opacity: 0 },
        { transform: at(px, py, 'scale(.8)'), opacity: 1, offset: 0.1 },
        { transform: at(px, py, 'scale(1.15)'), offset: 0.2, easing: 'ease-in' },
        { transform: at(px, py, 'scale(.82)'), offset: 0.32, easing: 'ease-in' },
        { transform: at(px, py, 'scale(1.15)'), offset: 0.44 },
        { transform: at(px, py, 'scale(.82)'), offset: 0.56, easing: 'ease-in' },
        { transform: at(px, py, 'scale(1.2)'), offset: 0.68 },
        { transform: at(px, py, 'scale(.7)'), opacity: 1, offset: 0.82 },
        { transform: at(px, py, 'scale(.3)'), opacity: 0 },
      ], { duration: dur, easing: 'linear', quadro: 'ease-out' });
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'wk-svg');
      svg.setAttribute('viewBox', `0 0 ${W} ${Ht}`);
      L.append(svg);
      batidas.forEach((b, k) => depois(dur * b, () => {
        tranco(4 + k * 3);
        const R = Math.min(W, Ht) * (0.12 + k * 0.1);
        const n = 6 + k * 3;
        let d = '';
        for (let i = 0; i < n; i++) {
          let a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3);
          let r = rnd(6, 16);
          let x = px + Math.cos(a) * r;
          let y = py + Math.sin(a) * r;
          d += `M${x.toFixed(1)} ${y.toFixed(1)}`;
          const fim = R * rnd(0.55, 1);
          while (r < fim) {
            r += rnd(20, 44);
            a += rnd(-0.16, 0.16);
            x = px + Math.cos(a) * r;
            y = py + Math.sin(a) * r;
            d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
          }
        }
        // Anel quebrado em volta do ponto da batida.
        const ra = R * 0.45;
        for (let i = 0; i < n; i++) {
          if (Math.random() < 0.35) continue;
          const a0 = (i / n) * Math.PI * 2;
          const a1 = ((i + 1) / n) * Math.PI * 2;
          const r0 = ra * rnd(0.8, 1.2);
          d += `M${(px + Math.cos(a0) * r0).toFixed(1)} ${(py + Math.sin(a0) * r0).toFixed(1)}L${(px + Math.cos(a1) * ra * rnd(0.8, 1.2)).toFixed(1)} ${(py + Math.sin(a1) * ra * rnd(0.8, 1.2)).toFixed(1)}`;
        }
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('class', 'trinca');
        p.setAttribute('d', d);
        p.setAttribute('pathLength', '1');
        svg.append(p);
        p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 160 + k * 60, fill: 'both', easing: 'ease-out' });
      }));
      depois(dur * 0.68 + 1100, () => svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'both' }).onfinish = () => svg.remove());
      break;
    }

    // Bexiga d'água: voa até a tela, estoura, espirra e escorre.
    case 'balao': {
      const tx = cx + rnd(-60, 60);
      const ty = cy + rnd(-40, 20);
      const tam = bigSize * 0.55;
      const bx = bloco('wk wk-balao');
      bx.style.width = bx.style.height = tam + 'px';
      poe(bx, [
        { transform: at(rnd(W * 0.25, W * 0.75), Ht + tam, 'scale(.5) rotate(-25deg)') },
        { transform: at((tx + cx) / 2, ty - Ht * 0.18, 'scale(.85,.95) rotate(12deg)'), offset: 0.55 },
        { transform: at(tx, ty, 'scale(1.3,1.05) rotate(0)') },
      ], { duration: 750, easing: 'cubic-bezier(.3,.1,.7,1)' });
      depois(740, () => {
        tranco(5);
        const R = Math.min(W, Ht) * 0.26;
        let d = '';
        const n = 16;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2;
          const r = (i % n === 0 ? 1 : rnd(0.62, 1)) * R * (Math.random() < 0.25 ? 1.3 : 1);
          const x = R * 1.4 + Math.cos(a) * r;
          const y = R * 1.4 + Math.sin(a) * r;
          if (i === 0) d += `M${x.toFixed(1)} ${y.toFixed(1)}`;
          else { const am = a - Math.PI / n; const rm = R * rnd(0.72, 0.95); d += `Q${(R * 1.4 + Math.cos(am) * rm).toFixed(1)} ${(R * 1.4 + Math.sin(am) * rm).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }
        }
        const mancha = bloco('wk wk-mancha', `<svg viewBox="0 0 ${R * 2.8} ${R * 2.8}" width="${R * 2.8}" height="${R * 2.8}"><path d="${d}Z"/></svg>`);
        poe(mancha, [
          { transform: at(tx, ty, 'scale(.2)'), opacity: 1 },
          { transform: at(tx, ty, 'scale(1.08)'), offset: 0.06 },
          { transform: at(tx, ty, 'scale(1)'), opacity: 1, offset: 0.12 },
          { transform: at(tx, ty + 30, 'scale(1)'), opacity: 1, offset: 0.8 },
          { transform: at(tx, ty + 60, 'scale(1)'), opacity: 0 },
        ], { duration: 3000, easing: 'ease-out' });
        estouro(tx, ty, ['💧', '💦', '💧'], 22, Math.max(W, Ht) * 0.45);
        for (let i = 0; i < 7; i++) {
          const pingo = bloco('wk-pingo');
          const largura = rnd(8, 18);
          pingo.style.width = largura + 'px';
          const x = tx + rnd(-R * 0.7, R * 0.7) - largura / 2;
          const y = ty + rnd(R * 0.45, R * 0.8);
          const fim = `scaleY(${rnd(0.5, 1.4).toFixed(2)})`;
          poe(pingo, [
            { transform: at(x, y, 'scaleY(0)'), opacity: 0.9 },
            { transform: at(x, y, fim), opacity: 0.85, offset: 0.8 },
            { transform: at(x, y + 30, fim), opacity: 0 },
          ], { duration: rnd(2200, 2900), delay: rnd(100, 500), easing: 'cubic-bezier(.5,0,.8,1)' });
        }
      });
      break;
    }

    // Flechada: um coração aparece, a flecha voa e acerta em cheio.
    case 'flechada': {
      const dur = 3600;
      const acerto = 1300;
      spawn('❤️', bigSize * 0.85, [
        { transform: at(cx, cy, 'scale(0)'), opacity: 0 },
        { transform: at(cx, cy, 'scale(1.05)'), opacity: 1, offset: 0.12 },
        { transform: at(cx, cy, 'scale(.94)'), offset: 0.2 },
        { transform: at(cx, cy, 'scale(1)'), offset: 0.28 },
        { transform: at(cx, cy, 'scale(1)'), offset: acerto / dur },
        { transform: at(cx, cy, 'scale(1.35)'), offset: 0.44 },
        { transform: at(cx, cy, 'scale(1.1)'), offset: 0.52 },
        { transform: at(cx, cy, 'scale(1.3)'), offset: 0.6 },
        { transform: at(cx, cy, 'scale(1.15)'), opacity: 1, offset: 0.85 },
        { transform: at(cx, cy - 40, 'scale(.6)'), opacity: 0 },
      ], { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      const comp = Math.min(W * 0.55, bigSize * 1.3);
      const ang = -0.32;
      const meio = { x: cx - Math.cos(ang) * comp * 0.38, y: cy - Math.sin(ang) * comp * 0.38 };
      const ini = { x: meio.x - Math.cos(ang) * W * 0.8, y: meio.y - Math.sin(ang) * W * 0.8 };
      const flecha = bloco('wk wk-flecha', `<svg viewBox="0 0 200 28" width="${comp}" height="${comp * 0.14}">
        <path d="M6 6 L34 14 L6 22 L14 14Z M18 4 L44 14 L18 24 L26 14Z" class="pena"/>
        <rect x="16" y="12.5" width="166" height="3" rx="1.5" class="haste"/>
        <path d="M178 5 L200 14 L178 23 L184 14Z" class="ponta"/></svg>`);
      const rot = `rotate(${ang}rad)`;
      poe(flecha, [
        { transform: at(ini.x, ini.y, rot), opacity: 1 },
        { transform: at(ini.x, ini.y, rot), offset: 0.24, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: at(meio.x, meio.y, rot), offset: acerto / dur, easing: 'ease-out' },
        { transform: at(meio.x, meio.y, rotate2(ang, 0.04)), offset: 0.4 },
        { transform: at(meio.x, meio.y, rotate2(ang, -0.03)), offset: 0.44 },
        { transform: at(meio.x, meio.y, rot), opacity: 1, offset: 0.85 },
        { transform: at(meio.x, meio.y - 40, rot), opacity: 0 },
      ], { duration: dur, easing: 'linear' });
      depois(acerto, () => {
        estouro(cx, cy, ['✨', '💖', '💕', '✨'], 22, Math.min(W, Ht) * 0.45);
        for (let i = 0; i < 12; i++) {
          const x = cx + rnd(-W * 0.35, W * 0.35);
          spawn(pick(['💕', '💗', '💓']), rnd(22, 40), [
            { transform: at(x, Ht + 40), opacity: 0 }, { opacity: 1, offset: 0.2 },
            { transform: at(x + rnd(-60, 60), Ht * 0.15, 'scale(1.2)'), opacity: 0 },
          ], { duration: rnd(1800, 2400), delay: rnd(200, 900) });
        }
      });
      break;
    }

    // Rock!: a guitarra entra, toca uns acordes e é espatifada no chão.
    case 'rock': {
      const dur = 3600;
      const g = bigSize * 1.05;
      const chao = { x: cx - 20, y: cy + Ht * 0.16 };
      spawn('🎸', g, [
        { transform: at(-g, Ht + g * 0.2, 'rotate(-60deg)'), opacity: 1 },
        { transform: at(cx, cy + 40, 'rotate(-25deg)'), offset: 0.2, easing: 'ease-out' },
        { transform: at(cx, cy + 40, 'rotate(-17deg)'), offset: 0.26 },
        { transform: at(cx, cy + 40, 'rotate(-29deg)'), offset: 0.32 },
        { transform: at(cx, cy + 40, 'rotate(-17deg)'), offset: 0.38 },
        { transform: at(cx, cy + 40, 'rotate(-29deg)'), offset: 0.44 },
        { transform: at(cx + 40, cy - Ht * 0.2, 'rotate(-150deg)'), offset: 0.56, easing: 'ease-in' },
        { transform: at(chao.x, chao.y, 'rotate(20deg) scale(1.05,.92)'), offset: 0.62 },
        { transform: at(chao.x, chao.y, 'rotate(24deg)'), opacity: 1, offset: 0.8 },
        { transform: at(chao.x, Ht + g, 'rotate(70deg)'), opacity: 0 },
      ], { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      depois(dur * 0.62, () => {
        tranco(12);
        estouro(chao.x, chao.y, ['💥', '⭐', '✨', '🌟'], 26, Math.min(W, Ht) * 0.5);
        spawn('💥', bigSize * 0.9, [
          { transform: at(chao.x, chao.y, 'scale(.2)'), opacity: 0 },
          { transform: at(chao.x, chao.y, 'scale(1.2)'), opacity: 1, offset: 0.2 },
          { transform: at(chao.x, chao.y, 'scale(1.5)'), opacity: 0 },
        ], { duration: 700 });
        spawn('🤘', bigSize * 0.7, [
          { transform: at(cx + W * 0.22, Ht * 0.3, 'scale(0) rotate(-30deg)'), opacity: 0 },
          { transform: at(cx + W * 0.22, Ht * 0.3, 'scale(1.15) rotate(8deg)'), opacity: 1, offset: 0.25 },
          { transform: at(cx + W * 0.22, Ht * 0.3, 'scale(1) rotate(-4deg)'), opacity: 1, offset: 0.8 },
          { transform: at(cx + W * 0.22, Ht * 0.3, 'scale(.4)'), opacity: 0 },
        ], { duration: 1300, delay: 150 });
      });
      break;
    }

    // Dancinha: globo de discoteca, luzes girando e alguém dançando no meio.
    case 'danca': {
      const dur = 3800;
      poe(bloco('wk-disco'), [
        { opacity: 0, rotate: '0deg' }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.85 }, { opacity: 0, rotate: '200deg' },
      ], { duration: dur, easing: 'linear' });
      const yGlobo = Math.min(Ht * 0.2, 140);
      poe(bloco('wk-fio'), [
        { transform: `translate(${cx}px, 0) scaleY(0)` }, { transform: `translate(${cx}px, 0) scaleY(${yGlobo})`, offset: 0.15 },
        { transform: `translate(${cx}px, 0) scaleY(${yGlobo})`, offset: 0.85 }, { transform: `translate(${cx}px, 0) scaleY(0)` },
      ], { duration: dur, easing: 'ease-in-out' });
      spawn('🪩', bigSize * 0.45, [
        { transform: at(cx, -bigSize * 0.3, 'rotate(0)') }, { transform: at(cx, yGlobo + bigSize * 0.18, 'rotate(-10deg)'), offset: 0.15 },
        { transform: at(cx, yGlobo + bigSize * 0.18, 'rotate(10deg)'), offset: 0.5 }, { transform: at(cx, yGlobo + bigSize * 0.18, 'rotate(-10deg)'), offset: 0.85 },
        { transform: at(cx, -bigSize * 0.3, 'rotate(0)') },
      ], { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      const y = cy + Ht * 0.1;
      const passos = [{ transform: at(cx, Ht + bigSize), opacity: 1 }, { transform: at(cx, y), offset: 0.1 }];
      for (let i = 0; i < 8; i++) {
        const lado = i % 2 ? -1 : 1;
        passos.push({ transform: at(cx + lado * 50, y - 20, `rotate(${lado * 12}deg) scale(1,1.05)`), offset: 0.12 + i * 0.09 });
        passos.push({ transform: at(cx + lado * 20, y, 'scale(1.08,.92)'), offset: 0.12 + i * 0.09 + 0.045 });
      }
      passos.push({ transform: at(cx, y, 'scale(1)'), opacity: 1, offset: 0.9 }, { transform: at(cx, y, 'scale(0)'), opacity: 0 });
      spawn('🕺', bigSize, passos, { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      for (let i = 0; i < 16; i++) {
        const x = i % 2 ? rnd(0, W * 0.3) : rnd(W * 0.7, W);
        spawn(pick(['🎵', '🎶', '✨']), rnd(26, 48), [
          { transform: at(x, Ht * 0.8), opacity: 0 }, { opacity: 1, offset: 0.2 },
          { transform: at(x + rnd(-50, 50), Ht * 0.15, `rotate(${rnd(-30, 30)}deg)`), opacity: 0 },
        ], { duration: rnd(1600, 2200), delay: 300 + rnd(0, 2000) });
      }
      break;
    }

    // Susto: a tela escurece, um fantasminha vem flutuando... e BU!
    case 'bu': {
      const dur = 3400;
      poe(bloco('wk-escuro'), [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: dur, easing: 'linear' });
      const quadros = [{ transform: at(cx + 60, cy - 30, 'scale(.15)'), opacity: 0 }];
      for (let i = 1; i <= 6; i++) {
        quadros.push({ transform: at(cx + (i % 2 ? -1 : 1) * (90 - i * 12), cy - 30 + (i % 2 ? -18 : 18), `scale(${0.15 + i * 0.06}) rotate(${i % 2 ? -8 : 8}deg)`), opacity: 0.85, offset: i * 0.1 });
      }
      quadros.push(
        { transform: at(cx, cy, 'scale(.5)'), opacity: 0.9, offset: 0.62, easing: 'cubic-bezier(.6,0,.9,.4)' },
        { transform: at(cx, cy, 'scale(2.6)'), opacity: 1, offset: 0.68 },
        { transform: at(cx, cy, 'scale(2.4) rotate(-3deg)'), opacity: 1, offset: 0.84 },
        { transform: at(cx, cy, 'scale(3.4)'), opacity: 0 },
      );
      spawn('👻', bigSize * 0.8, quadros, { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      depois(dur * 0.66, () => {
        tranco(8);
        const f = bloco('wk-clarao');
        poe(f, [{ opacity: 0 }, { opacity: 0.8, offset: 0.1 }, { opacity: 0 }], { duration: 500 });
        const t = bloco('wk wk-texto', 'BU!');
        t.style.fontSize = bigSize * 0.5 + 'px';
        poe(t, [
          { transform: at(cx, cy + bigSize * 0.95, 'scale(0) rotate(-12deg)'), opacity: 0 },
          { transform: at(cx, cy + bigSize * 0.95, 'scale(1.3) rotate(4deg)'), opacity: 1, offset: 0.2 },
          { transform: at(cx, cy + bigSize * 0.95, 'scale(1) rotate(-2deg)'), opacity: 1, offset: 0.75 },
          { transform: at(cx, cy + bigSize * 0.95, 'scale(1.2)'), opacity: 0 },
        ], { duration: 1150 });
      });
      break;
    }

    // Fogos de artifício: a tela vira noite e os rojões estouram em cores.
    case 'fogos': {
      const dur = 3900;
      poe(bloco('wk-noite'), [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], { duration: dur, easing: 'linear' });
      const CORES = [['#ff4d6d', '#ffd1dc'], ['#ffd23f', '#fff4b8'], ['#4dd0ff', '#d4f5ff'], ['#7cff6b', '#e2ffdc'], ['#c77dff', '#f0dcff'], ['#ff9f1a', '#ffe2b8']];
      const raio = Math.min(W, Ht) * 0.24;
      for (let k = 0; k < 6; k++) {
        const x = W * (0.14 + 0.72 * ((k * 0.43 + 0.08) % 1));
        const y = Ht * rnd(0.2, 0.46);
        const t0 = 150 + k * 520;
        const [c1, c2] = CORES[k];
        const r = bloco('wk-rojao');
        r.style.background = `linear-gradient(${c2}, transparent)`;
        poe(r, [
          { transform: at(x + rnd(-50, 50), Ht + 30, 'scaleY(.5)'), opacity: 1 },
          { transform: at(x, y, 'scaleY(1)'), opacity: 1, offset: 0.92 },
          { transform: at(x, y, 'scaleY(.1)'), opacity: 0 },
        ], { duration: 640, delay: t0, easing: 'cubic-bezier(.2,.6,.4,1)' });
        depois(t0 + 600, () => {
          const fl = bloco('wk-brilho');
          fl.style.color = c2;
          poe(fl, [{ transform: at(x, y, 'scale(1)'), opacity: 1 }, { transform: at(x, y, 'scale(14)'), opacity: 0 }], { duration: 420, easing: 'ease-out' });
          const n = 28;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + rnd(-0.06, 0.06);
            const d = rnd(0.8, 1) * raio;
            const p = bloco('wk-brilho');
            p.style.color = i % 3 ? c1 : c2;
            const dx = Math.cos(a) * d;
            const dy = Math.sin(a) * d;
            poe(p, [
              { transform: at(x, y, 'scale(1.5)'), opacity: 1, easing: 'cubic-bezier(.1,.8,.3,1)' },
              { transform: at(x + dx, y + dy, 'scale(1)'), opacity: 1, offset: 0.45, easing: 'ease-in' },
              { transform: at(x + dx * 1.06, y + dy + 70, 'scale(.3)'), opacity: 0 },
            ], { duration: rnd(1300, 1700), easing: 'linear' });
          }
        });
      }
      break;
    }

    // Arco-íris: o unicórnio galopa por cima e o arco vai se pintando atrás dele.
    case 'unicornio': {
      const dur = 3800;
      const R = Math.min(W * 0.42, Ht * 0.58);
      const ox = cx;
      const oy = cy + R * 0.5;
      const banda = Math.max(8, R * 0.075);
      const CORES = ['#ff4d4d', '#ff9f1a', '#ffe14d', '#3ddc84', '#3d8bff', '#8b5cff'];
      const arcos = CORES.map((c, i) => {
        const r = R - banda * (i + 0.5);
        return `<path d="M${ox - r} ${oy} A${r} ${r} 0 0 1 ${ox + r} ${oy}" pathLength="1" stroke="${c}" stroke-width="${banda + 0.5}"/>`;
      }).join('');
      const arco = bloco('wk-arco', `<svg width="${W}" height="${Ht}" viewBox="0 0 ${W} ${Ht}">${arcos}</svg>`);
      poe(arco, [{ opacity: 1 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: dur, easing: 'linear' });
      const corrida = 1500;
      for (const pth of arco.querySelectorAll('path')) pth.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: corrida, delay: 250, fill: 'both', easing: 'linear' });
      for (const lado of [-1, 1]) {
        spawn('☁️', R * 0.42, [
          { transform: at(ox + lado * (R - banda * 3), oy, 'scale(0)'), opacity: 0 },
          { transform: at(ox + lado * (R - banda * 3), oy, 'scale(1.1)'), opacity: 1, offset: 0.1 },
          { transform: at(ox + lado * (R - banda * 3), oy, 'scale(1)'), opacity: 1, offset: 0.82 },
          { transform: at(ox + lado * (R - banda * 3), oy + 20, 'scale(.8)'), opacity: 0 },
        ], { duration: dur, easing: 'linear', quadro: 'ease-out' });
      }
      const passos = [{ transform: at(ox - R - bigSize, oy - bigSize * 0.3, 'scaleX(-1)'), opacity: 1 }];
      const ini = 250 / dur;
      const fimArco = (250 + corrida) / dur;
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI - (i / 12) * Math.PI;
        const tang = Math.atan2(Math.cos(a), Math.sin(a)) * 0.5;
        passos.push({ transform: at(ox + Math.cos(a) * R, oy - Math.sin(a) * R - bigSize * 0.3, `rotate(${tang}rad) scaleX(-1) translateY(${i % 2 ? -10 : 0}px)`), offset: ini + (fimArco - ini) * (i / 12) });
      }
      passos.push({ transform: at(ox + R + bigSize * 0.6, oy - bigSize * 0.9, 'rotate(-0.3rad) scaleX(-1)'), offset: Math.min(0.62, fimArco + 0.1) });
      passos.push({ transform: at(W + bigSize * 1.5, oy - bigSize * 1.6, 'rotate(-0.5rad) scaleX(-1)'), opacity: 1 });
      spawn('🦄', bigSize * 0.62, passos, { duration: dur, easing: 'linear' });
      for (let i = 0; i < 22; i++) {
        const f = rnd(0.05, 0.98);
        const a = Math.PI - f * Math.PI;
        const x = ox + Math.cos(a) * (R - banda * 3);
        const y = oy - Math.sin(a) * (R - banda * 3);
        spawn(pick(['✨', '🌟', '💖', '⭐']), rnd(18, 36), [
          { transform: at(x, y, 'scale(0)'), opacity: 0 }, { transform: at(x, y, 'scale(1.2)'), opacity: 1, offset: 0.2 },
          { transform: at(x + rnd(-40, 40), y + rnd(60, 160), `rotate(${rnd(-90, 90)}deg) scale(.6)`), opacity: 0 },
        ], { duration: rnd(1100, 1600), delay: 250 + f * corrida + rnd(0, 150) });
      }
      break;
    }

    // Chuva de grana: carinha rica no meio e dinheiro caindo balançando.
    case 'dinheiro': {
      spawn('🤑', bigSize, [
        { transform: at(cx, cy, 'scale(0) rotate(-25deg)'), opacity: 0 },
        { transform: at(cx, cy, 'scale(1.2) rotate(8deg)'), opacity: 1, offset: 0.14 },
        { transform: at(cx, cy, 'scale(1) rotate(-6deg)'), offset: 0.26 },
        { transform: at(cx, cy, 'scale(1.06) rotate(6deg)'), offset: 0.42 },
        { transform: at(cx, cy, 'scale(1) rotate(-6deg)'), offset: 0.58 },
        { transform: at(cx, cy, 'scale(1.06) rotate(4deg)'), opacity: 1, offset: 0.78 },
        { transform: at(cx, cy, 'scale(1.6)'), opacity: 0 },
      ], { duration: 3300, easing: 'linear', quadro: 'ease-in-out' });
      depois(280, () => estouro(cx, cy, ['🪙', '✨', '💵', '🪙'], 18, Math.min(W, Ht) * 0.48));
      for (let i = 0; i < 44; i++) {
        const x = rnd(0, W);
        const lado = Math.random() < 0.5 ? -1 : 1;
        const g = rnd(20, 60);
        spawn(pick(['💵', '💵', '💸', '💰', '🪙']), rnd(26, 52), [
          { transform: at(x, -70, 'rotate(0)'), opacity: 0 },
          { transform: at(x + lado * g, Ht * 0.25, `rotate(${lado * 25}deg)`), opacity: 1, offset: 0.25 },
          { transform: at(x - lado * g, Ht * 0.5, `rotate(${-lado * 25}deg)`), offset: 0.5 },
          { transform: at(x + lado * g, Ht * 0.75, `rotate(${lado * 25}deg)`), offset: 0.75 },
          { transform: at(x, Ht + 70, 'rotate(0)'), opacity: 0.9 },
        ], { duration: rnd(2300, 3300), delay: rnd(100, 1500), easing: 'linear', quadro: 'ease-in-out' });
      }
      break;
    }

    // Decolar: o foguete chega, treme esquentando os motores e sai rasgando a tela.
    case 'foguete': {
      const dur = 2900;
      const tam = bigSize * 0.75;
      const P0 = { x: -tam, y: Ht + tam };
      const P1 = { x: cx - W * 0.06, y: cy + Ht * 0.08 };
      const P2 = { x: W + tam * 1.2, y: -tam * 1.2 };
      const giro = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 4;
      const r1 = giro(P0, P1);
      const r2 = giro(P1, P2);
      const quadros = [
        { transform: at(P0.x, P0.y, `rotate(${r1}rad)`), opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { transform: at(P1.x, P1.y, `rotate(${r1}rad)`), offset: 0.32 },
      ];
      for (let i = 1; i <= 6; i++) quadros.push({ transform: at(P1.x + (i % 2 ? 4 : -4), P1.y + (i % 3 ? -3 : 3), `rotate(${r1 + (r2 - r1) * (i / 6)}rad)`), offset: 0.32 + i * 0.025 });
      quadros.push({ transform: at(P1.x, P1.y, `rotate(${r2}rad)`), offset: 0.5, easing: 'cubic-bezier(.6,0,.9,.5)' });
      quadros.push({ transform: at(P2.x, P2.y, `rotate(${r2}rad) scale(1.15)`), opacity: 1 });
      spawn('🚀', tam, quadros, { duration: dur, easing: 'linear' });
      depois(dur * 0.48, () => { tranco(10); onda(P1.x, P1.y, '#ffb020'); });
      // Fumaça: nuvenzinhas ao longo do caminho, no rastro do foguete.
      const pos = t => {
        if (t < 0.32) { const u = 1 - (1 - t / 0.32) ** 2; return { x: P0.x + (P1.x - P0.x) * u, y: P0.y + (P1.y - P0.y) * u }; }
        if (t < 0.5) return P1;
        const u = ((t - 0.5) / 0.5) ** 2;
        return { x: P1.x + (P2.x - P1.x) * u, y: P1.y + (P2.y - P1.y) * u };
      };
      for (let i = 0; i < 34; i++) {
        const t = 0.06 + (i / 34) * 0.9;
        const p = pos(t);
        const ex = Math.cos(r2 - Math.PI / 4 + Math.PI) * tam * 0.4;
        const ey = Math.sin(r2 - Math.PI / 4 + Math.PI) * tam * 0.4;
        spawn(t > 0.32 && t < 0.5 ? '🔥' : '☁️', rnd(26, 50) * (t > 0.5 ? 1.4 : 1), [
          { transform: at(p.x + ex, p.y + ey, 'scale(.3)'), opacity: 0 },
          { opacity: 0.95, offset: 0.04 },
          { transform: at(p.x + ex + rnd(-30, 30), p.y + ey + rnd(10, 50), `scale(${rnd(1.4, 2.2)})`), opacity: 0 },
        ], { duration: rnd(900, 1300), delay: t * dur, easing: 'ease-out' });
      }
      for (let i = 0; i < 14; i++) {
        const x = rnd(W * 0.2, W * 1.1);
        const y = rnd(-Ht * 0.1, Ht * 0.6);
        spawn('✦', rnd(14, 26), [
          { transform: at(x, y), opacity: 0 }, { opacity: 1, offset: 0.2 },
          { transform: at(x - W * 0.5, y + Ht * 0.5), opacity: 0 },
        ], { duration: rnd(500, 800), delay: dur * 0.5 + rnd(0, dur * 0.4), easing: 'linear' });
      }
      break;
    }

    // Gol!: chute, a bola entra rodando, a tela treme e a torcida explode.
    case 'gol': {
      const tam = bigSize * 0.7;
      const ini = { x: -tam, y: Ht * 0.92 };
      const fim = { x: cx, y: cy - Ht * 0.06 };
      const voo = 900;
      const q = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const x = ini.x + (fim.x - ini.x) * u;
        const y = ini.y + (fim.y - ini.y) * u - Math.sin(u * Math.PI) * Ht * 0.28;
        q.push({ transform: at(x, y, `rotate(${u * 900}deg) scale(${0.55 + u * 0.45})`), opacity: 1, offset: (u * voo) / 3400 });
      }
      q.push({ transform: at(fim.x, fim.y, 'rotate(960deg) scale(1.25,.8)'), offset: (voo + 80) / 3400 });
      q.push({ transform: at(fim.x, fim.y, 'rotate(990deg) scale(.9)'), offset: (voo + 260) / 3400 });
      q.push({ transform: at(fim.x, fim.y - 10, 'rotate(1010deg) scale(.8)'), opacity: 1, offset: 0.8 });
      q.push({ transform: at(fim.x, fim.y - 10, 'rotate(1040deg) scale(.2)'), opacity: 0 });
      spawn('⚽', tam, q, { duration: 3400, easing: 'linear' });
      depois(voo, () => {
        tranco(14);
        poe(bloco('wk-clarao'), [{ opacity: 0 }, { opacity: 0.55, offset: 0.1 }, { opacity: 0 }], { duration: 450 });
        onda(fim.x, fim.y, '#2bd46a');
        onda(fim.x, fim.y, '#ffe14d', 180);
        confete(cx, Ht + 10, ['#2bd46a', '#ffe14d', '#3d8bff', '#ffffff'], 46, Ht * 0.95);
        confete(0, Ht * 0.8, ['#2bd46a', '#ffe14d', '#ffffff'], 18, W * 0.6, 150);
        confete(W, Ht * 0.8, ['#2bd46a', '#ffe14d', '#ffffff'], 18, W * 0.6, 150);
        const t = bloco('wk wk-texto wk-gol', 'GOOOL!');
        t.style.fontSize = Math.min(bigSize * 0.55, W / 5.2) + 'px';
        const ty = fim.y + tam * 0.95;
        poe(t, [
          { transform: at(cx, ty, 'scale(0) rotate(-10deg)'), opacity: 0 },
          { transform: at(cx, ty, 'scale(1.35) rotate(4deg)'), opacity: 1, offset: 0.12 },
          { transform: at(cx, ty, 'scale(1) rotate(-3deg)'), offset: 0.25 },
          { transform: at(cx, ty, 'scale(1.12) rotate(3deg)'), offset: 0.45 },
          { transform: at(cx, ty, 'scale(1) rotate(-2deg)'), opacity: 1, offset: 0.8 },
          { transform: at(cx, ty, 'scale(1.3)'), opacity: 0 },
        ], { duration: 2400, easing: 'linear', quadro: 'ease-in-out' });
      });
      break;
    }

    // Lenda: holofote, raios dourados girando e a coroa descendo do céu.
    case 'coroa': {
      const dur = 3700;
      poe(bloco('wk-holofote'), [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: dur, easing: 'linear' });
      const raios = bloco('wk-raios');
      const tr = Math.min(W, Ht) * 1.2;
      raios.style.width = raios.style.height = tr + 'px';
      poe(raios, [
        { transform: at(cx, cy, 'rotate(0) scale(.3)'), opacity: 0 },
        { transform: at(cx, cy, 'rotate(20deg) scale(1)'), opacity: 1, offset: 0.25 },
        { transform: at(cx, cy, 'rotate(70deg) scale(1)'), opacity: 1, offset: 0.82 },
        { transform: at(cx, cy, 'rotate(90deg) scale(1.2)'), opacity: 0 },
      ], { duration: dur, easing: 'linear' });
      const yC = cy - bigSize * 0.12;
      spawn('👑', bigSize * 0.95, [
        { transform: at(cx, -bigSize, 'rotate(-20deg)'), opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: at(cx, yC, 'rotate(6deg) scale(1.1,.88)'), offset: 0.2, easing: 'ease-out' },
        { transform: at(cx, yC - 40, 'rotate(-4deg) scale(.96,1.06)'), offset: 0.3, easing: 'ease-in' },
        { transform: at(cx, yC, 'rotate(0) scale(1)'), offset: 0.38, easing: 'ease-in-out' },
        { transform: at(cx, yC - 8, 'scale(1.06)'), offset: 0.6, easing: 'ease-in-out' },
        { transform: at(cx, yC, 'scale(1)'), opacity: 1, offset: 0.82 },
        { transform: at(cx, yC - 60, 'scale(.5)'), opacity: 0 },
      ], { duration: dur, easing: 'linear' });
      depois(dur * 0.2, () => {
        tranco(6);
        onda(cx, yC, '#ffd23f');
        estouro(cx, yC, ['✨', '⭐', '💎', '🌟'], 22, Math.min(W, Ht) * 0.45);
        for (let i = 0; i < 16; i++) {
          const x = cx + rnd(-W * 0.4, W * 0.4);
          const y = cy + rnd(-Ht * 0.38, Ht * 0.38);
          spawn('✨', rnd(16, 34), [
            { transform: at(x, y, 'scale(0) rotate(0)'), opacity: 0 },
            { transform: at(x, y, 'scale(1.2) rotate(90deg)'), opacity: 1, offset: 0.4 },
            { transform: at(x, y, 'scale(0) rotate(180deg)'), opacity: 0 },
          ], { duration: rnd(700, 1100), delay: rnd(100, 1900) });
        }
        const t = bloco('wk wk-texto wk-ouro', 'LENDA!');
        t.style.fontSize = Math.min(bigSize * 0.42, W / 5.5) + 'px';
        const ty = yC + bigSize * 0.75;
        poe(t, [
          { transform: at(cx, ty, 'scale(0)'), opacity: 0 },
          { transform: at(cx, ty, 'scale(1.25)'), opacity: 1, offset: 0.15 },
          { transform: at(cx, ty, 'scale(1)'), opacity: 1, offset: 0.8 },
          { transform: at(cx, ty, 'scale(1.2)'), opacity: 0 },
        ], { duration: dur * 0.7, easing: 'linear', quadro: 'ease-out' });
      });
      break;
    }
    // ---- Inspirados nos clássicos (arte e animação próprias) ----
    // Ideia!: a lâmpada desce pendurada no fio, falha, pisca e acende com tudo.
    case 'ideia': {
      const dur = 3400;
      const yL = cy - bigSize * 0.1;
      const fio = bloco('wk-fio');
      poe(fio, [
        { transform: `translate(${cx}px, 0) scaleY(0)`, opacity: 1 },
        { transform: `translate(${cx}px, 0) scaleY(1)`, offset: 0.16 },
        { transform: `translate(${cx}px, 0) scaleY(1)`, opacity: 1, offset: 0.88 },
        { transform: `translate(${cx}px, 0) scaleY(0)`, opacity: 0 },
      ], { duration: dur, easing: 'linear', quadro: 'ease-out' });
      fio.style.height = (yL - bigSize * 0.42) + 'px';
      const lamp = spawn('💡', bigSize * 0.8, [
        { transform: at(cx, -bigSize, 'rotate(0)'), opacity: 1, filter: 'grayscale(1) brightness(.6)' },
        { transform: at(cx, yL, 'rotate(8deg)'), offset: 0.16, filter: 'grayscale(1) brightness(.6)' },
        { transform: at(cx, yL, 'rotate(-6deg)'), offset: 0.24, filter: 'grayscale(1) brightness(.6)' },
        { transform: at(cx, yL, 'rotate(3deg)'), offset: 0.3, filter: 'grayscale(0) brightness(1.4)' },
        { transform: at(cx, yL, 'rotate(0)'), offset: 0.33, filter: 'grayscale(1) brightness(.6)' },
        { transform: at(cx, yL, 'rotate(0)'), offset: 0.37, filter: 'grayscale(0) brightness(1.4)' },
        { transform: at(cx, yL, 'rotate(0)'), offset: 0.4, filter: 'grayscale(1) brightness(.6)' },
        { transform: at(cx, yL, 'rotate(0) scale(1.15)'), offset: 0.46, filter: 'grayscale(0) brightness(1.25) drop-shadow(0 0 40px #ffe066)' },
        { transform: at(cx, yL, 'rotate(0) scale(1)'), opacity: 1, offset: 0.88, filter: 'grayscale(0) brightness(1.15) drop-shadow(0 0 30px #ffe066)' },
        { transform: at(cx, -bigSize, 'rotate(0)'), opacity: 0, filter: 'grayscale(0) brightness(1)' },
      ], { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      lamp.style.transformOrigin = '50% 0';
      depois(dur * 0.46, () => {
        luz('#ffd84d', dur * 0.5);
        onda(cx, yL, '#ffe066');
        const raios = bloco('wk-raios');
        const tr = Math.min(W, Ht) * 1.1;
        raios.style.width = raios.style.height = tr + 'px';
        poe(raios, [
          { transform: at(cx, yL, 'rotate(0) scale(.2)'), opacity: 0 },
          { transform: at(cx, yL, 'rotate(15deg) scale(1)'), opacity: 1, offset: 0.2 },
          { transform: at(cx, yL, 'rotate(45deg) scale(1.1)'), opacity: 0 },
        ], { duration: dur * 0.54, easing: 'ease-out' });
        estouro(cx, yL, ['✨', '⭐', '💫'], 14, Math.min(W, Ht) * 0.4);
        const t = bloco('wk wk-texto wk-ouro', 'IDEIA!');
        t.style.fontSize = Math.min(bigSize * 0.36, W / 6) + 'px';
        const ty = yL + bigSize * 0.7;
        poe(t, [
          { transform: at(cx, ty, 'scale(0)'), opacity: 0 },
          { transform: at(cx, ty, 'scale(1.2)'), opacity: 1, offset: 0.2 },
          { transform: at(cx, ty, 'scale(1)'), opacity: 1, offset: 0.8 },
          { transform: at(cx, ty, 'scale(1.1)'), opacity: 0 },
        ], { duration: dur * 0.5, easing: 'linear', quadro: 'ease-out' });
      });
      break;
    }

    // Abdução: o disco voador chega, liga o feixe, puxa uma vaquinha e vai embora rapidinho.
    case 'ovni': {
      const dur = 4000;
      const tam = bigSize * 0.75;
      const yU = Ht * 0.24;
      spawn('🛸', tam, [
        { transform: at(-tam, yU - 80, 'rotate(-14deg)'), opacity: 1, easing: 'cubic-bezier(.2,.7,.3,1)' },
        { transform: at(cx, yU, 'rotate(4deg)'), offset: 0.22, easing: 'ease-in-out' },
        { transform: at(cx - 10, yU - 8, 'rotate(-3deg)'), offset: 0.4, easing: 'ease-in-out' },
        { transform: at(cx + 10, yU + 6, 'rotate(3deg)'), offset: 0.58, easing: 'ease-in-out' },
        { transform: at(cx, yU, 'rotate(0)'), offset: 0.74, easing: 'cubic-bezier(.7,0,1,.6)' },
        { transform: at(W + tam * 2, yU - Ht * 0.3, 'rotate(-18deg) scale(.6)'), opacity: 1 },
      ], { duration: dur, easing: 'linear' });
      const feixe = bloco('wk-feixe');
      feixe.style.width = tam * 1.5 + 'px';
      feixe.style.height = (Ht - yU) + 'px';
      poe(feixe, [
        { transform: `translate(${cx - tam * 0.75}px, ${yU + tam * 0.2}px) scaleY(0)`, opacity: 0 },
        { transform: `translate(${cx - tam * 0.75}px, ${yU + tam * 0.2}px) scaleY(0)`, opacity: 0, offset: 0.22 },
        { transform: `translate(${cx - tam * 0.75}px, ${yU + tam * 0.2}px) scaleY(1)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${cx - tam * 0.75}px, ${yU + tam * 0.2}px) scaleY(1)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${cx - tam * 0.75}px, ${yU + tam * 0.2}px) scaleY(0)`, opacity: 0, offset: 0.76 },
        { transform: `translate(${cx - tam * 0.75}px, ${yU + tam * 0.2}px) scaleY(0)`, opacity: 0 },
      ], { duration: dur, easing: 'linear' });
      const yV = Ht - bigSize * 0.35;
      spawn('🐄', bigSize * 0.5, [
        { transform: at(cx, yV, 'rotate(0)'), opacity: 0 },
        { transform: at(cx, yV, 'rotate(0)'), opacity: 1, offset: 0.12 },
        { transform: at(cx, yV, 'rotate(0)'), offset: 0.3 },
        { transform: at(cx, yV - 30, 'rotate(-20deg)'), offset: 0.38 },
        { transform: at(cx, (yV + yU) / 2, 'rotate(160deg) scale(.8)'), offset: 0.55 },
        { transform: at(cx, yU + tam * 0.25, 'rotate(340deg) scale(.25)'), opacity: 1, offset: 0.7 },
        { transform: at(cx, yU, 'scale(0)'), opacity: 0 },
      ], { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      for (let i = 0; i < 18; i++) {
        const x = cx + rnd(-tam * 0.6, tam * 0.6);
        spawn('✦', rnd(12, 24), [
          { transform: at(x, yV + 20), opacity: 0 }, { opacity: 1, offset: 0.3 },
          { transform: at(x + rnd(-20, 20), yU + tam * 0.3), opacity: 0 },
        ], { duration: rnd(800, 1200), delay: dur * 0.3 + rnd(0, dur * 0.35), easing: 'ease-in' });
      }
      depois(dur * 0.74, () => onda(cx, yU, '#7dffb0'));
      break;
    }

    // Sorvete caiu: a casquinha escorrega da mão, faz "splat" e a carinha chora em cascata.
    case 'sorvete': {
      const dur = 3800;
      const yC = cy - bigSize * 0.2;
      const chao = Ht * 0.8;
      spawn('🍦', bigSize * 0.7, [
        { transform: at(cx, yC, 'rotate(0) scale(0)'), opacity: 0 },
        { transform: at(cx, yC, 'rotate(0) scale(1)'), opacity: 1, offset: 0.1 },
        { transform: at(cx, yC, 'rotate(-12deg)'), offset: 0.2 },
        { transform: at(cx, yC, 'rotate(12deg)'), offset: 0.26 },
        { transform: at(cx + 20, yC + 10, 'rotate(40deg)'), offset: 0.3, easing: 'cubic-bezier(.5,0,1,.6)' },
        { transform: at(cx + 60, chao, 'rotate(170deg) scale(1,.8)'), opacity: 1, offset: 0.42 },
        { transform: at(cx + 60, chao, 'rotate(180deg) scale(1.2,.5)'), opacity: 0 },
      ], { duration: dur, easing: 'linear', quadro: 'ease-in' });
      depois(dur * 0.42, () => {
        tranco(5);
        estouro(cx + 60, chao, ['🍨', '💧', '🤍', '🩷'], 12, Math.min(W, Ht) * 0.25);
        const poca = bloco('wk-poca');
        poca.style.width = bigSize * 1.1 + 'px';
        poca.style.height = bigSize * 0.28 + 'px';
        poe(poca, [
          { transform: at(cx + 60, chao + 10, 'scale(.2)'), opacity: 0 },
          { transform: at(cx + 60, chao + 10, 'scale(1)'), opacity: 1, offset: 0.15 },
          { transform: at(cx + 60, chao + 10, 'scale(1.05)'), opacity: 1, offset: 0.85 },
          { transform: at(cx + 60, chao + 10, 'scale(1.1)'), opacity: 0 },
        ], { duration: dur * 0.58, easing: 'ease-out' });
        spawn('😭', bigSize * 0.75, [
          { transform: at(cx - bigSize * 0.2, yC, 'scale(0)'), opacity: 0 },
          { transform: at(cx - bigSize * 0.2, yC, 'scale(1.1)'), opacity: 1, offset: 0.15 },
          { transform: at(cx - bigSize * 0.2, yC, 'scale(1,.95)'), offset: 0.3 },
          { transform: at(cx - bigSize * 0.2, yC, 'scale(1.03,1)'), offset: 0.45 },
          { transform: at(cx - bigSize * 0.2, yC, 'scale(1,.95)'), offset: 0.6 },
          { transform: at(cx - bigSize * 0.2, yC, 'scale(1)'), opacity: 1, offset: 0.85 },
          { transform: at(cx - bigSize * 0.2, yC, 'scale(.3)'), opacity: 0 },
        ], { duration: dur * 0.58, easing: 'linear', quadro: 'ease-in-out' });
        for (let i = 0; i < 26; i++) {
          const lado = i % 2 ? 1 : -1;
          const x0 = cx - bigSize * 0.2 + lado * bigSize * 0.2;
          spawn('💧', rnd(20, 34), [
            { transform: at(x0, yC, 'scale(.4)'), opacity: 0, easing: 'cubic-bezier(.2,.6,.4,1)' },
            { transform: at(x0 + lado * rnd(60, 160), yC - rnd(20, 70), 'scale(1)'), opacity: 1, offset: 0.35, easing: 'cubic-bezier(.5,0,1,.5)' },
            { transform: at(x0 + lado * rnd(160, 300), Ht + 40, 'scale(1)'), opacity: 0.8 },
          ], { duration: rnd(900, 1300), delay: 150 + i * 70, easing: 'linear' });
        }
      });
      break;
    }

    // Forró do porquinho: o porquinho dança de um lado para o outro com a sanfona; notinhas voando.
    case 'porquinho': {
      const dur = 3900;
      const yP = cy + bigSize * 0.05;
      const q = [
        { transform: at(cx, Ht + bigSize, 'rotate(0)'), opacity: 1, offset: 0, easing: 'ease-out' },
        { transform: at(cx, yP, 'rotate(0)'), offset: 0.12 },
      ];
      const passos = 8;
      for (let i = 0; i < passos; i++) {
        const lado = i % 2 ? 1 : -1;
        q.push({ transform: at(cx + lado * W * 0.12, yP - 50, `rotate(${lado * 14}deg) scale(.95,1.06)`), offset: 0.12 + (i + 0.5) * 0.09, easing: 'ease-in' });
        q.push({ transform: at(cx + lado * W * 0.08, yP, `rotate(${lado * 6}deg) scale(1.08,.92)`), offset: 0.12 + (i + 1) * 0.09, easing: 'ease-out' });
      }
      q.push({ transform: at(cx, Ht + bigSize, 'rotate(0)'), opacity: 1, offset: 1 });
      spawn('🐷', bigSize * 0.85, q, { duration: dur, easing: 'linear' });
      spawn('🪗', bigSize * 0.42, [
        { transform: at(cx + bigSize * 0.45, Ht + bigSize, 'scale(1,1)'), opacity: 1 },
        ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ transform: at(cx + bigSize * 0.45, yP + bigSize * 0.15, `scale(${i % 2 ? 1.25 : 0.8},1)`), offset: 0.12 + i * 0.09 })),
        { transform: at(cx + bigSize * 0.45, Ht + bigSize, 'scale(1,1)'), opacity: 1 },
      ], { duration: dur, easing: 'ease-in-out' });
      for (let i = 0; i < 22; i++) {
        const x = cx + rnd(-W * 0.3, W * 0.3);
        spawn(pick(['🎵', '🎶', '🎵', '⭐', '🌽']), rnd(26, 48), [
          { transform: at(x, yP + 40, 'scale(.3) rotate(0)'), opacity: 0 }, { opacity: 1, offset: 0.2 },
          { transform: at(x + rnd(-80, 80), yP - Ht * 0.45, `scale(1) rotate(${rnd(-40, 40)}deg)`), opacity: 0 },
        ], { duration: rnd(1300, 1900), delay: 400 + rnd(0, dur * 0.6), easing: 'ease-out' });
      }
      break;
    }

    // Careta: alguém espia pela beirada da tela, mostra a língua, balança e se esconde.
    case 'careta': {
      const dur = 3300;
      const tam = bigSize * 1.05;
      const x0 = W + tam * 0.6;
      const x1 = W - tam * 0.38;
      const y = cy + Ht * 0.05;
      const cara = spawn('😜', tam, [
        { transform: at(x0, y, 'rotate(-30deg)'), opacity: 1 },
        { transform: at(x1, y, 'rotate(-18deg)'), offset: 0.18 },
        { transform: at(x1 - 10, y, 'rotate(-26deg)'), offset: 0.3 },
        { transform: at(x1 - 40, y, 'rotate(-6deg) scale(1.06)'), offset: 0.42 },
        { transform: at(x1 - 40, y, 'rotate(-16deg) scale(1.06)'), offset: 0.5 },
        { transform: at(x1 - 40, y, 'rotate(2deg) scale(1.06)'), offset: 0.58 },
        { transform: at(x1 - 40, y, 'rotate(-12deg) scale(1.06)'), offset: 0.66 },
        { transform: at(x1, y, 'rotate(-20deg)'), opacity: 1, offset: 0.8 },
        { transform: at(x0, y, 'rotate(-30deg)'), opacity: 1 },
      ], { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      depois(dur * 0.36, () => { cara.textContent = '😛'; });
      depois(dur * 0.74, () => { cara.textContent = '😜'; });
      for (let i = 0; i < 8; i++) {
        spawn(pick(['💦', '💨', '✨']), rnd(20, 34), [
          { transform: at(x1 - tam * 0.5, y + tam * 0.1), opacity: 0 }, { opacity: 1, offset: 0.2 },
          { transform: at(x1 - tam * 0.5 - rnd(80, 220), y + rnd(-90, 90)), opacity: 0 },
        ], { duration: rnd(500, 800), delay: dur * 0.4 + i * 110, easing: 'ease-out' });
      }
      break;
    }

    // Balada: luzes de boate piscando, o DJ manda ver e o bonequinho dança no ritmo.
    case 'balada': {
      const dur = 3800;
      const bpm = 128;
      const tempo = 60000 / bpm;
      poe(bloco('wk-noite'), [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: dur, easing: 'linear' });
      const cores = ['#ff3df0', '#3dd5ff', '#7dff3d', '#ffe23d', '#ff7a3d'];
      for (let i = 0; i * tempo < dur - 400; i++) {
        depois(200 + i * tempo, () => {
          const f = bloco('wk-strobo');
          f.style.setProperty('--cor', cores[i % cores.length]);
          f.style.setProperty('--x', rnd(20, 80) + '%');
          poe(f, [{ opacity: 0.85 }, { opacity: 0 }], { duration: tempo * 0.9, easing: 'ease-out' });
        });
      }
      const yD = cy + bigSize * 0.1;
      const q = [{ transform: at(cx, yD, 'scale(0)'), opacity: 0 }];
      const n = Math.floor((dur - 600) / tempo);
      for (let i = 0; i < n; i++) {
        const o = (300 + i * tempo) / dur;
        q.push({ transform: at(cx + (i % 4 < 2 ? -30 : 30), yD - 40, `rotate(${i % 2 ? 12 : -12}deg) scale(${i % 2 ? 1 : -1},1)`), opacity: 1, offset: o });
        q.push({ transform: at(cx, yD, `rotate(0) scale(${i % 2 ? 1.05 : -1.05},.95)`), opacity: 1, offset: o + (tempo / dur) * 0.5 });
      }
      q.push({ transform: at(cx, yD, 'scale(0)'), opacity: 0 });
      spawn('🕺', bigSize * 0.9, q, { duration: dur, easing: 'ease-out' });
      spawn('🎧', bigSize * 0.35, [
        { transform: at(cx - bigSize * 0.75, yD - bigSize * 0.5, 'scale(0)'), opacity: 0 },
        { transform: at(cx - bigSize * 0.75, yD - bigSize * 0.5, 'scale(1) rotate(-10deg)'), opacity: 1, offset: 0.15 },
        { transform: at(cx - bigSize * 0.75, yD - bigSize * 0.55, 'rotate(10deg)'), offset: 0.5 },
        { transform: at(cx - bigSize * 0.75, yD - bigSize * 0.5, 'rotate(-10deg)'), opacity: 1, offset: 0.85 },
        { transform: at(cx - bigSize * 0.75, yD - bigSize * 0.5, 'scale(0)'), opacity: 0 },
      ], { duration: dur, easing: 'ease-in-out' });
      for (let i = 0; i < 6; i++) depois(300 + i * tempo * 2, () => tranco(3));
      break;
    }

    // Sapo guloso: a mosca zumbe pela tela, o sapo acompanha com os olhos, a língua estica e... nhac!
    case 'mosca': {
      const dur = 4000;
      const yS = Ht - bigSize * 0.45;
      const tam = bigSize * 0.85;
      const sapo = spawn('🐸', tam, [
        { transform: at(cx, Ht + tam, 'scale(1)'), opacity: 1, easing: 'ease-out' },
        { transform: at(cx, yS, 'scale(1)'), offset: 0.12 },
        { transform: at(cx, yS, 'rotate(-8deg)'), offset: 0.3 },
        { transform: at(cx, yS, 'rotate(8deg)'), offset: 0.45 },
        { transform: at(cx, yS - 20, 'scale(1.06,.94) rotate(0)'), offset: 0.58 },
        { transform: at(cx, yS, 'scale(1.2,.85)'), offset: 0.66 },
        { transform: at(cx, yS, 'scale(1)'), offset: 0.72 },
        { transform: at(cx, yS - 10, 'scale(1.12,.92)'), offset: 0.8 },
        { transform: at(cx, yS, 'scale(1)'), opacity: 1, offset: 0.9 },
        { transform: at(cx, Ht + tam, 'scale(1)'), opacity: 1 },
      ], { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      // Caminho em zigue-zague da mosca até o ponto onde é pega.
      const alvo = { x: cx + W * 0.16, y: yS - Ht * 0.42 };
      const mq = [];
      const pontos = 9;
      for (let i = 0; i <= pontos; i++) {
        const t = i / pontos;
        const x = i === pontos ? alvo.x : rnd(W * 0.1, W * 0.9);
        const y = i === pontos ? alvo.y : rnd(Ht * 0.08, Ht * 0.55);
        mq.push({ transform: at(x, y, `rotate(${rnd(-30, 30)}deg) scale(${i % 2 ? -1 : 1},1)`), opacity: 1, offset: t * 0.58 });
      }
      mq[0].opacity = 0;
      mq.push({ transform: at(alvo.x, alvo.y), opacity: 1, offset: 0.6 });
      mq.push({ transform: at(cx, yS - tam * 0.15, 'scale(.4)'), opacity: 0, offset: 0.66 });
      mq.push({ transform: at(cx, yS, 'scale(0)'), opacity: 0 });
      spawn('🪰', bigSize * 0.22, mq, { duration: dur, easing: 'linear', quadro: 'ease-in-out' });
      // Língua: uma faixa rosa que estica da boca até a mosca e volta.
      const lingua = bloco('wk-lingua');
      const dx = alvo.x - cx, dy = alvo.y - (yS - tam * 0.15);
      const comp = Math.hypot(dx, dy);
      lingua.style.width = comp + 'px';
      const ang = Math.atan2(dy, dx);
      const base = `translate(${cx}px, ${yS - tam * 0.15}px) rotate(${ang}rad)`;
      poe(lingua, [
        { transform: base + ' scaleX(0)', opacity: 0 },
        { transform: base + ' scaleX(0)', opacity: 1, offset: 0.57 },
        { transform: base + ' scaleX(1)', opacity: 1, offset: 0.6 },
        { transform: base + ' scaleX(0)', opacity: 1, offset: 0.66 },
        { transform: base + ' scaleX(0)', opacity: 0 },
      ], { duration: dur, easing: 'linear' });
      depois(dur * 0.66, () => { tranco(4); sapo.textContent = '😋'; });
      depois(dur * 0.78, () => {
        sapo.textContent = '🐸';
        const t = bloco('wk wk-texto wk-verde', 'NHAC!');
        t.style.fontSize = Math.min(bigSize * 0.3, W / 7) + 'px';
        poe(t, [
          { transform: at(cx + tam * 0.6, yS - tam * 0.7, 'scale(0) rotate(-10deg)'), opacity: 0 },
          { transform: at(cx + tam * 0.6, yS - tam * 0.7, 'scale(1.2) rotate(-6deg)'), opacity: 1, offset: 0.25 },
          { transform: at(cx + tam * 0.6, yS - tam * 0.8, 'scale(1) rotate(-6deg)'), opacity: 0 },
        ], { duration: 900, easing: 'ease-out' });
      });
      break;
    }

    default:
  }
}
const rotate2 = (ang, delta) => `rotate(${ang + delta}rad)`;

/* =========================================================== TASKBAR */
function renderTaskbar() {
  const box = $('#tbConvs');
  if (!box || !me) return;
  const top = topWindow();
  const isActive = win => win === top && win.classList.contains('focused') && !win.classList.contains('minimized');
  let html = '';
  if (Call.room && Call.win) {
    html += `<button class="tb-conv tb-call ${isActive(Call.win) ? 'active' : ''}" data-call="1" title="Chamada em andamento">
      <span class="live-dot"></span><span>${esc(Call.short || 'Em chamada')}</span></button>`;
  }
  html += [...srvWins.values()].map(sw => {
    const s = servers.get(sw.id);
    if (!s) return '';
    const unread = s.channels.some(c => chUnread.get(`ch:${s.id}:${c.id}`));
    return `<button class="tb-conv ${isActive(sw.win) ? 'active' : ''} ${unread ? 'flash' : ''}" data-srv="${esc(s.id)}" title="${esc(s.name)}">
      <span class="srv-ico xs" style="--acc:${accentCss(s.accent)}">${srvIconHtml(s)}</span><span>${esc(s.name)}</span></button>`;
  }).join('');
  html += [...convs.values()].map(cv => {
    const o = others(cv).map(e => person(e, cv));
    const label = cv.group ? `👥 ${o.map(p => nameHtml(p.name)).join(', ')}` : nameHtml(o[0]?.name || '');
    return `<button class="tb-conv ${isActive(cv.win) ? 'active' : ''} ${cv.unread ? 'flash' : ''}" data-id="${esc(cv.id)}" title="${esc(o.map(p => p.name).join(', '))}">
      ${cv.group ? '' : dpHtml(o[0] || {}, 'xs')}<span>${label}</span></button>`;
  }).join('');
  box.innerHTML = html;
  $('#tbStart').classList.toggle('on', !!listWin && !listWin.classList.contains('minimized'));
  updateTitle();
}
function toggleWin(win, onShow) {
  const active = win.classList.contains('focused') && !win.classList.contains('minimized');
  if (active && !isMobile()) minimize(win);
  else { win.classList.remove('minimized'); focusWin(win); onShow?.(); }
}
$('#tbConvs').addEventListener('click', e => {
  const b = e.target.closest('.tb-conv');
  if (!b) return;
  if (b.dataset.call) return Call.win && toggleWin(Call.win);
  if (b.dataset.srv) { const sw = srvWins.get(b.dataset.srv); return sw && toggleWin(sw.win); }
  const cv = convs.get(b.dataset.id);
  if (!cv) return;
  toggleWin(cv.win, () => { if (!isCoarse()) cv.ta.focus(); });
});
$('#tbStart').onclick = () => {
  if (!listWin) return;
  if (listWin.classList.contains('minimized') || (isMobile() && !listWin.classList.contains('focused'))) { listWin.classList.remove('minimized'); focusWin(listWin); }
  else if (listWin.classList.contains('focused')) minimize(listWin);
  else focusWin(listWin);
};

function updateClock() { const el = $('#tbClock'); if (el) el.textContent = fmtTime(Date.now()); }
updateClock();
setInterval(updateClock, 15000);

let titleTick = false;
function updateTitle() {
  if (MODO === 'conversa' || MODO === 'servidor') {
    const cv = MODO === 'conversa' ? convs.get(MODO_ID) : null;
    document.title = (cv?.unread ? `(${cv.unread}) ` : '') + tituloJanela();
    return;
  }
  const unread = [...convs.values()].filter(cv => cv.unread);
  if (!unread.length || !document.hidden) { document.title = me ? `MSN 2026 — ${nomeLimpo(me.name)}` : 'MSN 2026'; return; }
  const p = person(others(unread[0])[0], unread[0]);
  document.title = titleTick ? `💬 ${nomeLimpo(p.name)} diz…` : `(${unread.reduce((a, c) => a + c.unread, 0)}) MSN 2026`;
}
setInterval(() => { titleTick = !titleTick; updateTitle(); }, 1200);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { const top = topWindow(); if (top?._cv) markRead(top._cv); }
  updateTitle();
});

/* ------------------------------------------------- ausente automático */
let lastActivity = Date.now();
let autoAway = false;
for (const ev of ['pointermove', 'keydown', 'pointerdown', 'wheel']) {
  addEventListener(ev, () => {
    lastActivity = Date.now();
    if (autoAway && me) { autoAway = false; if (me.status === 'away') send({ t: 'status', status: 'online' }); }
  }, { passive: true });
}
setInterval(() => {
  if (me && !autoAway && !Call.room && (!MODO || MODO === 'lista') && me.status === 'online' && Date.now() - lastActivity > 5 * 60000) {
    autoAway = true;
    send({ t: 'status', status: 'away' });
  }
}, 20000);

/* ------------------------------------------------------------ teclado */
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#overlay').classList.contains('hidden')) return closeModal();
  if (pickerEl) return closePicker();
  if (!$('#menu').classList.contains('hidden')) return hideMenu();
  const lb = $('.lightbox');
  if (lb) lb.remove();
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => e.preventDefault());
addEventListener('resize', () => { closePicker(); hideMenu(); });

/* ============================================================ CHAMADAS
   Voz, vídeo e tela via WebRTC (malha: cada pessoa conecta direto com as outras).
   Cada conexão tem 4 "trilhas" fixas: microfone, câmera, tela e áudio da tela.
   Ligar/desligar câmera ou tela só troca a trilha, sem renegociar.            */
const ROLES = ['mic', 'cam', 'screen', 'screenAudio'];
const Call = {
  room: null, label: '', short: '', selfId: null, ice: [], peers: new Map(),
  local: { mic: null, cam: null, screen: null, screenAudio: null },
  state: { mic: false, cam: false, screen: false, deaf: false },
  win: null, started: 0, timer: null, meter: null, actx: null, analysers: new Map(), tiles: new Map(), spot: null,
};
const audioBox = document.createElement('div');
audioBox.hidden = true;
document.body.append(audioBox);

const mediaSupported = () => !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection);
const effMic = () => !!(Call.state.mic && !Call.state.deaf && Call.local.mic);

function insecureHelp() {
  const url = httpsPort ? `https://${location.hostname}:${httpsPort}${location.pathname}` : '';
  modal({
    title: '🔒 Precisa de conexão segura',
    body: `<p style="margin:0">O navegador só libera <b>câmera e microfone</b> em conexões seguras (https) ou em <i>localhost</i>.</p>
      ${url ? `<p style="margin:0">Abra o MSN pelo endereço seguro:<br><b>${esc(url)}</b></p>
      <p style="margin:0;color:var(--muted);font-size:12.5px">Na primeira vez o navegador avisa que o site "não é seguro". É normal: o certificado foi criado pelo próprio computador que roda o MSN. Clique em <b>Avançado → Continuar</b>.</p>` : ''}`,
    actions: [{ label: 'Fechar' }, ...(url ? [{ label: 'Abrir versão segura', cls: 'primary', action: () => { location.href = url; } }] : [])],
  });
}

const audioConstraints = () => ({ echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(LS.get('micId', '') ? { deviceId: { exact: LS.get('micId', '') } } : {}) });
const videoConstraints = () => {
  const h = ({ baixa: 360, hd: 720, fhd: 1080, uhd: 2160 })[LS.get('camQ', 'hd')] || 720;
  return { width: { ideal: Math.round(h * 16 / 9) }, height: { ideal: h }, frameRate: { ideal: 30 }, ...(LS.get('camId', '') ? { deviceId: { exact: LS.get('camId', '') } } : {}) };
};
function mediaError(e, what) {
  const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
  toast({ icon: denied ? '🚫' : '⚠️', title: `Sem acesso ${what === 'câmera' ? 'à câmera' : 'ao microfone'}`, text: denied ? `O ${what === 'câmera' ? 'acesso à câmera' : 'acesso ao microfone'} foi bloqueado. Libere no cadeado ao lado do endereço do site.` : `Não encontrei ${what === 'câmera' ? 'nenhuma câmera' : 'nenhum microfone'} disponível.` });
}
async function getMic(retry = true) {
  try { return (await navigator.mediaDevices.getUserMedia({ audio: audioConstraints() })).getAudioTracks()[0]; } catch (e) {
    if (retry && LS.get('micId', '') && e?.name !== 'NotAllowedError') { LS.del('micId'); return getMic(false); }
    mediaError(e, 'microfone');
    return null;
  }
}
async function getCam(retry = true) {
  try { return (await navigator.mediaDevices.getUserMedia({ video: videoConstraints() })).getVideoTracks()[0]; } catch (e) {
    if (retry && LS.get('camId', '') && e?.name !== 'NotAllowedError') { LS.del('camId'); return getCam(false); }
    mediaError(e, 'câmera');
    return null;
  }
}

async function joinCall(room, { video = false, label = 'Chamada', short = '' } = {}) {
  if (!mediaSupported()) return insecureHelp();
  if (Call.room === room) return showCallWin();
  if (Call.room) leaveCall(true);
  if (ringing && room === 'conv:' + ringing.conv) stopRing();
  Call.room = room;
  Call.label = label;
  Call.short = short || label;
  Call.state = { mic: false, cam: false, screen: false, deaf: false };
  Call.started = Date.now();
  buildCallWin();
  renderCallUi();
  const mic = await getMic();
  if (Call.room !== room) { mic?.stop(); return; }
  if (mic) { Call.local.mic = mic; Call.state.mic = true; }
  if (video) {
    const cam = await getCam();
    if (Call.room !== room) { cam?.stop(); return; }
    if (cam) { Call.local.cam = cam; Call.state.cam = true; }
  }
  send({ t: 'callJoin', room, mic: effMic(), cam: Call.state.cam });
  startMeters();
  clearInterval(Call.medidor);
  Call.medidor = setInterval(medirChamada, 2000);
  renderCallUi();
  Sound.play('join');
}
function leaveCall(silent) {
  if (!Call.room) return;
  send({ t: 'callLeave' });
  teardownCall();
  if (!silent) Sound.play('leave');
}
function teardownCall() {
  for (const p of Call.peers.values()) closePeer(p);
  Call.peers.clear();
  for (const r of ROLES) { Call.local[r]?.stop(); Call.local[r] = null; }
  Call.room = null;
  Call.selfId = null;
  clearInterval(Call.timer);
  clearInterval(Call.meter);
  clearInterval(Call.medidor);
  Call.analysers.clear();
  Call.tiles.clear();
  Call.spot = null;
  if (document.fullscreenElement && Call.win?.contains(document.fullscreenElement)) document.exitFullscreen?.();
  if (Call.win) { Call.win.remove(); Call.win = null; }
  if (MODO === 'conversa' || MODO === 'servidor') { document.documentElement.classList.remove('em-chamada'); desktopPost({ type: 'chamada', ativa: false }); }
  refreshCallContexts();
  renderTaskbar();
  const next = topWindow();
  if (next) focusWin(next);
}
function rejoinCall() {
  for (const p of Call.peers.values()) closePeer(p);
  Call.peers.clear();
  Call.selfId = null;
  send({ t: 'callJoin', room: Call.room, mic: effMic(), cam: Call.state.cam });
  renderCallUi();
}
function closePeer(p) {
  try { p.pc.close(); } catch { /* ignore */ }
  for (const a of Object.values(p.audio)) { a.srcObject = null; a.remove(); }
  Call.analysers.delete(p.info.peerId);
}

function addPeer(info, initiator) {
  const existing = Call.peers.get(info.peerId);
  if (existing) { existing.info = { ...existing.info, ...info }; return existing; }
  const pc = new RTCPeerConnection({ iceServers: Call.ice, iceTransportPolicy: usarRelay(Call.relay, Call.ice) ? 'relay' : 'all' });
  const peer = { info, pc, polite: String(Call.selfId) < String(info.peerId), makingOffer: false, ignoreOffer: false, tracks: {}, audio: {} };
  Call.peers.set(info.peerId, peer);
  const to = info.peerId;
  pc.onicecandidate = e => { if (e.candidate) send({ t: 'rtc', to, data: { candidate: e.candidate } }); };
  pc.onnegotiationneeded = async () => {
    try {
      peer.makingOffer = true;
      await pc.setLocalDescription();
      send({ t: 'rtc', to, data: { description: pc.localDescription } });
    } catch (err) { console.warn('negociação', err); } finally { peer.makingOffer = false; }
  };
  pc.ontrack = e => {
    const role = ROLES[pc.getTransceivers().indexOf(e.transceiver)];
    if (!role) return;
    peer.tracks[role] = e.track;
    e.track.onunmute = () => renderCallUi();
    e.track.onmute = () => renderCallUi();
    if (role === 'mic' || role === 'screenAudio') attachPeerAudio(peer, role);
    renderCallUi();
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') { try { pc.restartIce(); } catch { /* ignore */ } }
    if (pc.connectionState === 'connected') aplicarQualidade();
    renderCallUi();
  };
  if (initiator) {
    for (const r of ROLES) {
      const tr = pc.addTransceiver(r === 'mic' || r === 'screenAudio' ? 'audio' : 'video', { direction: 'sendrecv' });
      if (Call.local[r]) tr.sender.replaceTrack(Call.local[r]);
    }
    preferirCodecs(pc);
  }
  return peer;
}
// Câmera: o VP9 dá imagem mais limpa que o VP8 com a mesma internet. H.264 e VP8 ficam de reserva
// (vale o primeiro que os dois lados tiverem). A tela continua no padrão do navegador.
function preferirCodecs(pc) {
  try {
    const tr = pc.getTransceivers()[ROLES.indexOf('cam')];
    const caps = RTCRtpReceiver.getCapabilities?.('video')?.codecs;
    if (!tr?.setCodecPreferences || !caps?.length) return;
    const peso = c => {
      const m = c.mimeType.toLowerCase();
      if (m === 'video/vp9') return /profile-id=[^0]/.test(c.sdpFmtpLine || '') ? 1 : 0;
      return m === 'video/h264' ? 2 : m === 'video/vp8' ? 3 : m === 'video/av1' ? 4 : 5;
    };
    tr.setCodecPreferences(caps.map((c, i) => [c, i]).sort((a, b) => peso(a[0]) - peso(b[0]) || a[1] - b[1]).map(x => x[0]));
  } catch { /* navegador sem suporte: fica o padrão */ }
}
// O Chromium começa todo vídeo em 300 kb/s: com tão pouco ele abre a câmera em resolução baixa e leva
// uns 30 s para chegar na qualidade escolhida (medido em rede local). Aqui pedimos um começo mais alto, e
// a câmera já abre na resolução certa. Se a internet não aguentar, ele mesmo baixa em 1–2 s.
function comecoRapido(sdp) {
  if (!sdp || !/Chrome\//.test(navigator.userAgent)) return null;
  const kbps = Math.round(Math.min(1200, (CAM_QUALIDADES[LS.get('camQ', 'hd')] || CAM_QUALIDADES.hd)[2] / 2000));
  const linhas = sdp.split(/\r?\n/);
  const codecs = new Set(), comFmtp = new Set();
  let video = false;
  for (const l of linhas) {
    if (l.startsWith('m=')) video = l.startsWith('m=video');
    if (!video) continue;
    let m = /^a=rtpmap:(\d+) (?:VP8|VP9|H264|AV1)\//i.exec(l);
    if (m) codecs.add(m[1]);
    m = /^a=fmtp:(\d+) /.exec(l);
    if (m) comFmtp.add(m[1]);
  }
  if (!codecs.size) return null;
  const out = [];
  video = false;
  for (const l of linhas) {
    if (l.startsWith('m=')) video = l.startsWith('m=video');
    let m;
    if (video && (m = /^a=fmtp:(\d+) /.exec(l)) && codecs.has(m[1]) && !l.includes('x-google-start-bitrate')) out.push(l + ';x-google-start-bitrate=' + kbps);
    else if (video && (m = /^a=rtpmap:(\d+) /.exec(l)) && codecs.has(m[1]) && !comFmtp.has(m[1])) out.push(l, 'a=fmtp:' + m[1] + ' x-google-start-bitrate=' + kbps);
    else out.push(l);
  }
  return out.join('\r\n');
}
async function prepareSenders(peer) {
  preferirCodecs(peer.pc);
  const trs = peer.pc.getTransceivers();
  await Promise.all(ROLES.map((r, i) => {
    const tr = trs[i];
    if (!tr) return null;
    if (tr.direction !== 'sendrecv') tr.direction = 'sendrecv';
    const want = Call.local[r] || null;
    return tr.sender.track === want ? null : tr.sender.replaceTrack(want);
  }));
}
async function onSignal(from, data) {
  const peer = Call.peers.get(from) || addPeer({ peerId: from, email: '', mic: true, cam: false, screen: false }, false);
  const pc = peer.pc;
  try {
    if (data?.description) {
      const desc = data.description;
      const collision = desc.type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
      peer.ignoreOffer = !peer.polite && collision;
      if (peer.ignoreOffer) return;
      const rapido = comecoRapido(desc.sdp);
      try { await pc.setRemoteDescription(rapido ? { type: desc.type, sdp: rapido } : desc); } catch (e) {
        if (!rapido) throw e;
        await pc.setRemoteDescription(desc);      // navegador não aceitou o ajuste: segue do jeito padrão
      }
      if (desc.type === 'offer') {
        await prepareSenders(peer);
        await pc.setLocalDescription();
        send({ t: 'rtc', to: from, data: { description: pc.localDescription } });
      }
    } else if (data?.candidate) {
      try { await pc.addIceCandidate(data.candidate); } catch (e) { if (!peer.ignoreOffer) console.warn('ice', e); }
    }
  } catch (e) { console.warn('rtc', e); }
}
function attachPeerAudio(peer, role) {
  const t = peer.tracks[role];
  if (!t) return;
  let a = peer.audio[role];
  if (!a) { a = document.createElement('audio'); a.autoplay = true; a.playsInline = true; audioBox.append(a); peer.audio[role] = a; }
  a.srcObject = new MediaStream([t]);
  a.muted = Call.state.deaf;
  const out = LS.get('outId', '');
  if (out && a.setSinkId) a.setSinkId(out).catch(() => {});
  a.play().catch(() => {});
  if (role === 'mic') addAnalyser(peer.info.peerId, t);
}
function setLocal(role, track) {
  const old = Call.local[role];
  if (old && old !== track) old.stop();
  Call.local[role] = track || null;
  const i = ROLES.indexOf(role);
  for (const p of Call.peers.values()) {
    const tr = p.pc.getTransceivers()[i];
    if (tr && tr.currentDirection !== 'stopped') tr.sender.replaceTrack(track || null).catch(() => {});
  }
  if (track && (role === 'cam' || role === 'screen')) setTimeout(aplicarQualidade, 300);
}

/* ------------------------------------------ medidor da chamada (getStats) */
// A cada 2 s: por onde a chamada passa (direta ou retransmitida), o que a câmera envia e o que está limitando.
// Fica só na tela de quem está na chamada; nada disso vai para o servidor.
async function medirChamada() {
  if (!Call.room) return;
  let mudouRota = false;
  for (const peer of Call.peers.values()) {
    if (peer.pc.connectionState !== 'connected') { peer.med = null; continue; }
    let st;
    try { st = await peer.pc.getStats(); } catch { continue; }
    const camMid = peer.pc.getTransceivers()[ROLES.indexOf('cam')]?.mid;
    let par = null, env = null, rec = null;
    for (const r of st.values()) {
      if (r.type === 'transport' && r.selectedCandidatePairId) par = st.get(r.selectedCandidatePairId) || par;
      else if (r.type === 'candidate-pair' && !par && r.nominated && r.state === 'succeeded') par = r;
      else if (r.kind === 'video' && r.mid === camMid && r.type === 'outbound-rtp') env = r;
      else if (r.kind === 'video' && r.mid === camMid && r.type === 'inbound-rtp') rec = r;
    }
    const tipo = id => st.get(id)?.candidateType;
    const relay = !!par && (tipo(par.localCandidateId) === 'relay' || tipo(par.remoteCandidateId) === 'relay');
    const ant = peer.medAnt || {};
    const taxa = (r, campo, a) => r && a && r.timestamp > a.t ? Math.max(0, (r[campo] - a.b) * 8000 / (r.timestamp - a.t)) : 0;
    let perda = 0;
    if (env) for (const r of st.values()) if (r.type === 'remote-inbound-rtp' && r.localId === env.id) perda = r.fractionLost || 0;
    const med = {
      relay, rtt: par?.currentRoundTripTime || 0, perda,
      env: env && peer.pc.getTransceivers()[ROLES.indexOf('cam')]?.sender.track && env.frameHeight ? {
        w: env.frameWidth, h: env.frameHeight, fps: Math.round(env.framesPerSecond || 0), bps: taxa(env, 'bytesSent', ant.env),
        lim: env.qualityLimitationReason || 'none', codec: (st.get(env.codecId)?.mimeType || '').replace(/^video\//i, ''),
      } : null,
      rec: rec && peer.info.cam && rec.frameHeight ? { w: rec.frameWidth, h: rec.frameHeight, fps: Math.round(rec.framesPerSecond || 0), bps: taxa(rec, 'bytesReceived', ant.rec) } : null,
    };
    peer.medAnt = { env: env && { t: env.timestamp, b: env.bytesSent }, rec: rec && { t: rec.timestamp, b: rec.bytesReceived } };
    if (!!peer.med?.relay !== relay) mudouRota = true;
    peer.med = med;
  }
  if (mudouRota) aplicarQualidade();
  mostrarMedidor();
}
const fmtMbps = b => b >= 95e4 ? (b / 1e6).toFixed(1).replace('.', ',') + ' Mb/s' : Math.round(b / 1e3) + ' kb/s';
function resumoMedidor() {
  const meds = [...Call.peers.values()].filter(p => p.med);
  if (!meds.length) return null;
  const relay = meds.some(p => p.med.relay);
  const envs = meds.map(p => p.med.env).filter(Boolean);
  const env = envs.sort((a, b) => a.h - b.h)[0] || null;      // o pior envio (em grupo, cada pessoa recebe um)
  const perda = Math.max(...meds.map(p => p.med.perda)), rtt = Math.max(...meds.map(p => p.med.rtt));
  const lim = env && env.lim !== 'none' ? env.lim : '';
  const nivel = perda > 0.05 || rtt > 0.4 ? 'ruim' : lim || relay ? 'meio' : 'ok';
  const curto = env ? `${env.h}p` : '';
  const resto = lim === 'bandwidth' ? 'internet fraca' : lim === 'cpu' ? 'computador no limite' : relay ? 'retransmitida' : 'direta';
  const linhas = [relay
    ? 'Conexão retransmitida: passa pelo servidor (esconde o IP, mas a imagem cabe menos).'
    : 'Conexão direta entre os computadores (a melhor para vídeo).'];
  for (const p of meds) {
    const quem = meds.length > 1 ? ` para ${nomeLimpo(person(p.info.email)?.name || 'alguém')}` : '';
    const e = p.med.env, r = p.med.rec;
    if (e) linhas.push(`Sua câmera${quem}: ${e.w}×${e.h} a ${e.fps} fps, ${fmtMbps(e.bps)}${e.codec ? ` (${e.codec})` : ''}`);
    if (r) linhas.push(`Você recebe${quem.replace(' para ', ' de ')}: ${r.w}×${r.h} a ${r.fps} fps, ${fmtMbps(r.bps)}`);
  }
  if (lim === 'bandwidth') linhas.push('A internet (sua ou de quem recebe) não está dando conta: a qualidade baixou sozinha para não travar.');
  if (lim === 'cpu') linhas.push('O computador está no limite: a qualidade baixou sozinha. Feche programas pesados ou escolha uma qualidade menor em Dispositivos.');
  if (perda > 0.02) linhas.push(`Perda de pacotes: ${Math.round(perda * 100)}%`);
  if (rtt) linhas.push(`Atraso: ${Math.round(rtt * 1000)} ms`);
  return { nivel, curto, resto, linhas };
}
function mostrarMedidor() {
  const el = Call.win && $('.call-stat', Call.win);
  if (!el) return;
  const r = resumoMedidor();
  el.hidden = !r;
  if (!r) return;
  el.dataset.nivel = r.nivel;
  $('.call-stat-txt', el).textContent = r.curto;
  $('.call-stat-resto', el).textContent = (r.curto ? ' · ' : '') + r.resto;
  el.title = r.linhas.join('\n');
}

/* -------------------------------------------- indicador de quem fala */
function addAnalyser(key, track) {
  try {
    Call.actx = Call.actx || new (window.AudioContext || window.webkitAudioContext)();
    if (Call.actx.state === 'suspended') Call.actx.resume();
    const src = Call.actx.createMediaStreamSource(new MediaStream([track]));
    const an = Call.actx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    Call.analysers.set(key, { an, data: new Uint8Array(an.fftSize) });
  } catch { /* sem áudio */ }
}
function startMeters() {
  clearInterval(Call.meter);
  if (Call.local.mic) addAnalyser('me', Call.local.mic);
  Call.meter = setInterval(() => {
    for (const [key, a] of Call.analysers) {
      a.an.getByteTimeDomainData(a.data);
      let sum = 0;
      for (const v of a.data) { const x = (v - 128) / 128; sum += x * x; }
      const rms = Math.sqrt(sum / a.data.length);
      const muted = key === 'me' ? !effMic() : !Call.peers.get(key)?.info.mic;
      const speaking = rms > 0.035 && !muted;
      const id = key === 'me' ? (Call.selfId || 'me') : key;
      for (const el of $$(`[data-speak="${CSS.escape(String(id))}"]`)) el.classList.toggle('speaking', speaking);
    }
  }, 120);
}

/* ------------------------------------------------------- controles */
function applyMic() { if (Call.local.mic) Call.local.mic.enabled = effMic(); }
function applyDeaf() { for (const p of Call.peers.values()) for (const a of Object.values(p.audio)) a.muted = Call.state.deaf; }
function sendCallState() { send({ t: 'callState', mic: effMic(), cam: Call.state.cam, screen: Call.state.screen, deaf: Call.state.deaf }); }
// Qualidade: resolução máxima, taxa de bits e quadros por segundo.
const QUALIDADES = {
  eco: { nome: 'Econômica', det: '720p', h: 720, br: 1.5e6 },
  hd: { nome: 'Full HD', det: '1080p', h: 1080, br: 4e6 },
  qhd: { nome: '2K', det: '1440p', h: 1440, br: 8e6 },
  uhd: { nome: '4K', det: '2160p', h: 2160, br: 16e6 },
  orig: { nome: 'Original', det: 'resolução da tela', h: 0, br: 25e6 },
};
const CAM_QUALIDADES = { baixa: ['Baixa', 360, 0.8e6], hd: ['HD', 720, 2.5e6], fhd: ['Full HD', 1080, 4.5e6], uhd: ['4K', 2160, 12e6] };
// Pela retransmissão (TURN por TCP) cabe menos: acima disso a imagem trava em vez de melhorar.
const TETO_RELAY = { cam: 1.2e6, screen: 2e6 };
const telaPrefs = () => ({ o: LS.get('telaOque', 'monitor'), som: LS.get('telaSom', 'sistema'), q: LS.get('telaQ', 'hd'), fps: Number(LS.get('telaFps', 30)) || 30 });
// Aplica a qualidade escolhida em quem está recebendo (taxa de bits e quadros por segundo).
function aplicarQualidade() {
  const p = telaPrefs(), q = QUALIDADES[p.q] || QUALIDADES.hd;
  const cq = CAM_QUALIDADES[LS.get('camQ', 'hd')] || CAM_QUALIDADES.hd;
  for (const peer of Call.peers.values()) {
    const trs = peer.pc.getTransceivers();
    for (const [role, br, fps, pref] of [['screen', q.br, p.fps, p.fps >= 50 ? 'maintain-framerate' : 'maintain-resolution'], ['cam', cq[2], 30, 'balanced']]) {
      const sender = trs[ROLES.indexOf(role)]?.sender;
      if (!sender?.track) continue;
      try {
        const prm = sender.getParameters();
        if (!prm.encodings?.length) prm.encodings = [{}];
        prm.encodings[0].maxBitrate = peer.med?.relay ? Math.min(br, TETO_RELAY[role]) : br;
        prm.encodings[0].maxFramerate = fps;
        prm.encodings[0].scaleResolutionDownBy = 1;
        prm.degradationPreference = pref;
        sender.setParameters(prm).catch(() => {});
      } catch { /* navegador sem suporte */ }
    }
  }
}
const restricoesTela = p => {
  const q = QUALIDADES[p.q] || QUALIDADES.hd;
  return { frameRate: { ideal: p.fps, max: p.fps }, ...(q.h ? { height: { ideal: q.h, max: q.h }, width: { ideal: Math.round(q.h * 16 / 9), max: Math.round(q.h * 16 / 9) } } : {}) };
};
function compartilharModal() {
  return new Promise(res => {
    modalCleanup = () => res(null);
    const p = telaPrefs();
    const op = (grupo, val, rot, sub = '') => `<button type="button" class="esc ${p[grupo] === val ? 'on' : ''}" data-g="${grupo}" data-v="${val}"><b>${rot}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
    modal({
      title: '🖥️ Compartilhar',
      sub: 'Depois o Windows mostra a lista para você escolher exatamente qual tela ou janela.',
      body: `<div class="esc-grupo"><span>O que</span><div class="esc-ops">${op('o', 'monitor', 'Tela inteira')}${op('o', 'window', 'Uma janela')}${MODO ? '' : op('o', 'browser', 'Aba do navegador')}</div></div>
        <div class="esc-grupo"><span>Som</span><div class="esc-ops">${op('som', 'nenhum', 'Sem som')}${op('som', 'sistema', 'Do computador', 'tudo que toca')}${op('som', 'janela', 'Só da janela', 'quando der')}</div></div>
        <div class="esc-grupo"><span>Qualidade</span><div class="esc-ops">${Object.entries(QUALIDADES).map(([k, q]) => op('q', k, q.nome, q.det)).join('')}</div></div>
        <div class="esc-grupo"><span>Fluidez</span><div class="esc-ops">${[15, 30, 60].map(f => op('fps', f, `${f} fps`, f === 15 ? 'textos, mais leve' : f === 60 ? 'jogos e vídeos' : 'equilibrado')).join('')}</div></div>
        <p class="esc-aviso">Qualidade alta usa mais internet de quem envia e de quem recebe. Se travar, a qualidade baixa sozinha.</p>`,
      actions: [{ label: 'Cancelar' }, { label: 'Escolher e compartilhar', cls: 'primary', action: () => { modalCleanup = null; closeModal(); res(telaPrefs()); } }],
      onOpen: m => m.addEventListener('click', e => {
        const b = e.target.closest('.esc[data-g]');
        if (!b) return;
        const g = b.dataset.g;
        LS.set({ o: 'telaOque', som: 'telaSom', q: 'telaQ', fps: 'telaFps' }[g], g === 'fps' ? Number(b.dataset.v) : b.dataset.v);
        $$(`.esc[data-g="${g}"]`, m).forEach(x => x.classList.toggle('on', x === b));
      }),
    });
  });
}
async function startScreen() {
  if (!navigator.mediaDevices?.getDisplayMedia) return toast({ icon: '🖥️', title: 'Compartilhar tela', text: 'Este navegador não permite compartilhar a tela (no celular, use um computador).' });
  const p = await compartilharModal();
  if (!p || !Call.room) return;
  try {
    const comSom = p.som !== 'nenhum';
    const s = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: p.o, ...restricoesTela(p) },
      audio: comSom ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false } : false,
      systemAudio: comSom && p.som === 'sistema' ? 'include' : 'exclude',
      windowAudio: comSom ? (p.som === 'janela' ? 'window' : 'system') : 'exclude',
      surfaceSwitching: 'include', selfBrowserSurface: 'exclude', monitorTypeSurfaces: 'include',
    });
    if (!Call.room) { s.getTracks().forEach(t => t.stop()); return; }
    const v = s.getVideoTracks()[0];
    const a = s.getAudioTracks()[0] || null;
    if (comSom && !a) toast({ icon: '🔇', title: 'Compartilhando sem som', text: p.o === 'window' ? 'Este Windows/navegador não deixa pegar o som de uma janela só. Para ir com som, escolha "Tela inteira".' : 'O som não foi liberado. Na lista do Windows, marque "Compartilhar áudio do sistema".' });
    try { v.contentHint = p.fps >= 50 ? 'motion' : 'detail'; } catch { /* ignore */ }
    v.onended = () => { if (Call.local.screen === v) { stopScreen(); sendCallState(); renderCallUi(); } };
    setLocal('screen', v);
    setLocal('screenAudio', a);
    Call.state.screen = true;
    Call.spot = 's:me';
    setTimeout(aplicarQualidade, 300);
  } catch (e) {
    if (e?.name !== 'NotAllowedError' && e?.name !== 'AbortError') toast({ icon: '⚠️', title: 'Compartilhar tela', text: 'Não foi possível compartilhar a tela.' });
  }
}
function stopScreen() { setLocal('screen', null); setLocal('screenAudio', null); Call.state.screen = false; }

async function callControl(c) {
  if (!Call.room) return;
  switch (c) {
    case 'mic':
      if (!Call.local.mic) {
        const t = await getMic();
        if (!t || !Call.room) { t?.stop(); return; }
        setLocal('mic', t);
        addAnalyser('me', t);
        Call.state.mic = true;
      } else Call.state.mic = !Call.state.mic;
      if (Call.state.mic && Call.state.deaf) { Call.state.deaf = false; applyDeaf(); }
      applyMic();
      Sound.play(Call.state.mic ? 'unmute' : 'mute');
      break;
    case 'cam':
      if (Call.state.cam) { setLocal('cam', null); Call.state.cam = false; } else {
        const t = await getCam();
        if (!t || !Call.room) { t?.stop(); return; }
        setLocal('cam', t);
        Call.state.cam = true;
      }
      break;
    case 'screen':
      if (Call.state.screen) stopScreen(); else await startScreen();
      break;
    case 'deaf':
      Call.state.deaf = !Call.state.deaf;
      applyDeaf();
      applyMic();
      Sound.play(Call.state.deaf ? 'mute' : 'unmute');
      break;
    case 'settings': return deviceModal();
    case 'leave': return leaveCall();
    case 'show': return showCallWin();
    default: return;
  }
  sendCallState();
  renderCallUi();
}

/* -------------------------------------------------- janela da chamada */
// [comando, ícone ligado, ícone desligado, dica]
const CALL_BTNS = [['mic', 'mic', 'micOff', 'Microfone'], ['cam', 'video', 'videoOff', 'Câmera'], ['screen', 'screen', 'screen', 'Compartilhar tela'],
  ['deaf', 'headphones', 'deaf', 'Ensurdecer (parar de ouvir)'], ['settings', 'sliders', 'sliders', 'Dispositivos e qualidade'], ['leave', 'phoneDown', 'phoneDown', 'Sair da chamada']];
const callBtnsHtml = (attr = 'data-c', only) => CALL_BTNS.filter(([c]) => !only || only.includes(c))
  .map(([c, i, , t]) => `<button class="cbtn ${c === 'leave' ? 'danger' : ''}" ${attr === 'data-c' ? '' : 'data-s="call"'} data-c="${c}" title="${t}" aria-label="${t}">${icone(i)}</button>`).join('');
function syncCallBtns(root) {
  for (const b of $$('.cbtn[data-c]', root)) {
    const c = b.dataset.c;
    const def = CALL_BTNS.find(x => x[0] === c);
    let off = false;
    if (c === 'mic') { off = !effMic(); b.classList.toggle('off', off); }
    if (c === 'cam') { off = !Call.state.cam; b.classList.toggle('off', off); }
    if (c === 'screen') b.classList.toggle('on', Call.state.screen);
    if (c === 'deaf') { off = Call.state.deaf; b.classList.toggle('on', off); }
    const ic = def ? (off ? def[2] : def[1]) : '';
    if (ic && b.dataset.ic !== ic) { b.dataset.ic = ic; b.innerHTML = icone(ic); }
  }
}

/* ------------------------- layout da chamada: se ajusta a qualquer tamanho de janela
   Sem destaque: grade que escolhe o número de colunas que deixa os quadros maiores.
   Com destaque (tela compartilhada ou quadro fixado): o destaque ocupa a área principal e
   os outros ficam numa faixa ao lado (janela larga) ou embaixo (janela alta). A divisória
   entre os dois pode ser arrastada para aumentar a tela ou as webcams.                    */
const GAP = 8;
function caberQuadros(n, w, h) {
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cw = (w - GAP * (cols - 1)) / cols, ch = (h - GAP * (rows - 1)) / rows;
    if (cw <= 0 || ch <= 0) continue;
    // Tamanho útil = maior 16:9 que cabe na célula (evita quadros finos e compridos)
    const area = Math.min(cw, ch * 16 / 9) * Math.min(ch, cw * 9 / 16);
    if (!best || area > best.area) best = { cols, rows, cw, ch, area };
  }
  return best || { cols: 1, rows: n, cw: w, ch: h / n };
}
function posicionar(list, x, y, w, h) {
  if (!list.length) return;
  const f = caberQuadros(list.length, w, h);
  // Célula sem exagero: no máximo 2:1 de largura e 1:1 de altura
  const tw = Math.min(f.cw, f.ch * 2), th = Math.min(f.ch, tw);
  const totalH = f.rows * th + (f.rows - 1) * GAP;
  list.forEach((el, i) => {
    const r = Math.floor(i / f.cols), c = i % f.cols;
    const naLinha = r === f.rows - 1 ? list.length - r * f.cols : f.cols;
    const linhaW = naLinha * tw + (naLinha - 1) * GAP;
    const left = x + (w - linhaW) / 2 + c * (tw + GAP), top = y + (h - totalH) / 2 + r * (th + GAP);
    Object.assign(el.style, { left: left + 'px', top: top + 'px', width: tw + 'px', height: th + 'px' });
    el.style.setProperty('--av', Math.round(Math.max(34, Math.min(118, Math.min(tw, th) * 0.42))) + 'px');
    el.classList.toggle('mini', th < 96 || tw < 150);
  });
}
function layoutCall() {
  const grid = Call.win && $('.call-grid', Call.win);
  if (!grid) return;
  const W = grid.clientWidth, H = grid.clientHeight;
  const tiles = [...Call.tiles.values()];
  const split = $('.call-split', grid);
  const spot = Call.spot && Call.tiles.get(Call.spot);
  if (!spot || tiles.length < 2) {
    split.hidden = true;
    posicionar(tiles, 0, 0, W, H);
    return;
  }
  const others = tiles.filter(t => t !== spot);
  const lado = W / Math.max(H, 1) > 1.2 ? 'right' : 'bottom';
  const frac = clamp(Number(LS.get('faixaChamada', 0.26)) || 0.26, 0.12, 0.6);
  split.hidden = false;
  split.dataset.lado = lado;
  if (lado === 'right') {
    const sw = Math.max(90, Math.round(W * frac)), mw = W - sw - GAP;
    posicionar([spot], 0, 0, mw, H);
    posicionarFaixa(others, mw + GAP, 0, sw, H, 'col');
    Object.assign(split.style, { left: (mw + GAP / 2 - 6) + 'px', top: '0px', width: '12px', height: H + 'px' });
  } else {
    const sh = Math.max(70, Math.round(H * frac)), mh = H - sh - GAP;
    posicionar([spot], 0, 0, W, mh);
    posicionarFaixa(others, 0, mh + GAP, W, sh, 'row');
    Object.assign(split.style, { left: '0px', top: (mh + GAP / 2 - 6) + 'px', width: W + 'px', height: '12px' });
  }
}
// Faixa das webcams: uma coluna (ou linha); se não couber, vira grade.
function posicionarFaixa(list, x, y, w, h, dir) {
  if (dir === 'col') {
    const th = Math.min(w * 9 / 16 + 30, (h - GAP * (list.length - 1)) / list.length);
    if (th >= 56) {
      const total = list.length * th + (list.length - 1) * GAP;
      return posicionar(list, x, y + (h - total) / 2, w, total);
    }
  }
  posicionar(list, x, y, w, h);
}
function ligarDivisoria(grid) {
  const split = $('.call-split', grid);
  split.addEventListener('pointerdown', e => {
    e.preventDefault();
    split.setPointerCapture(e.pointerId);
    split.classList.add('arrastando');
    const r = grid.getBoundingClientRect();
    const mover = ev => {
      const frac = split.dataset.lado === 'right' ? (r.right - ev.clientX) / r.width : (r.bottom - ev.clientY) / r.height;
      LS.set('faixaChamada', clamp(frac, 0.12, 0.6));
      layoutCall();
    };
    const soltar = () => { split.classList.remove('arrastando'); split.removeEventListener('pointermove', mover); split.removeEventListener('pointerup', soltar); };
    split.addEventListener('pointermove', mover);
    split.addEventListener('pointerup', soltar);
  });
  split.addEventListener('dblclick', () => { LS.del('faixaChamada'); layoutCall(); });
}
// Botões de cada quadro: destacar, janelinha flutuante (redimensionável) e tela cheia.
async function acaoQuadro(t, acao) {
  const v = $('video', t);
  if (acao === 'pin') { Call.spot = Call.spot === t.dataset.key ? null : t.dataset.key; Call.autoSpot = false; renderCallUi(); }
  if (acao === 'pip') {
    try { if (document.pictureInPictureElement === v) await document.exitPictureInPicture(); else await v.requestPictureInPicture(); }
    catch { toast({ icon: '🖥️', title: 'Janelinha flutuante', text: 'Este quadro está sem vídeo agora.' }); }
  }
  if (acao === 'full') { if (document.fullscreenElement) document.exitFullscreen?.(); else t.requestFullscreen?.(); }
}
function buildCallWin() {
  if (Call.win) return;
  if (MODO === 'conversa' || MODO === 'servidor') { document.documentElement.classList.add('em-chamada'); desktopPost({ type: 'chamada', ativa: true }); }
  const w = Math.min(820, innerWidth - 40);
  Call.win = makeWindow({
    cls: 'w-call', title: '', x: (innerWidth - w) / 2, y: 30, w, h: 540,
    onClose: () => leaveCall(), onMin: () => minimize(Call.win),
    html: `<div class="call"><div class="call-grid"><div class="call-split" hidden title="Arraste para mudar o tamanho (duplo clique volta ao padrão)"></div></div>
      <div class="call-bar"><span class="call-timer"><span class="call-tempo">00:00</span><button type="button" class="call-stat" hidden><i></i><span class="call-stat-txt"></span><span class="call-stat-resto"></span></button></span><div class="call-btns">${callBtnsHtml()}</div><span class="call-count"></span></div></div>`,
  });
  $('.tb-close', Call.win).title = 'Sair da chamada';
  const grid = $('.call-grid', Call.win);
  ligarDivisoria(grid);
  new ResizeObserver(() => layoutCall()).observe(grid);
  Call.win.addEventListener('click', e => {
    const b = e.target.closest('.cbtn[data-c]');
    if (b) return callControl(b.dataset.c);
    const a = e.target.closest('[data-ta]');
    const t = e.target.closest('.tile');
    if (a && t) return acaoQuadro(t, a.dataset.ta);
    if (t && Call.tiles.size > 1) acaoQuadro(t, 'pin');
  });
  Call.win.addEventListener('dblclick', e => {
    const t = e.target.closest('.tile');
    if (t && !e.target.closest('[data-ta]')) acaoQuadro(t, 'full');
  });
  clearInterval(Call.timer);
  Call.timer = setInterval(() => { const el = Call.win && $('.call-tempo', Call.win); if (el) el.textContent = fmtDur(Date.now() - Call.started); }, 1000);
  $('.call-stat', Call.win).onclick = () => { const r = resumoMedidor(); if (r) toast({ icon: '📶', title: 'Qualidade da chamada', text: r.linhas.map(esc).join('<br>') }); };
  mostrarMedidor();
  focusWin(Call.win);
}
function showCallWin() { if (!Call.win) return; Call.win.classList.remove('minimized'); focusWin(Call.win); }

function renderCallUi() {
  if (!Call.win) { refreshCallContexts(); return; }
  $('.tb-title', Call.win).innerHTML = `<span class="live-dot"></span> ${esc(Call.label)}`;
  syncCallBtns(Call.win);
  const meInfo = { peerId: Call.selfId || 'me', email: me.email, mic: effMic(), cam: Call.state.cam, screen: Call.state.screen, deaf: Call.state.deaf };
  const want = [{ key: 'me', info: meInfo, video: Call.state.cam ? Call.local.cam : null, local: true }];
  for (const p of Call.peers.values()) want.push({ key: 'p:' + p.info.peerId, info: p.info, video: p.info.cam ? p.tracks.cam : null, conn: p.pc.connectionState });
  if (Call.state.screen && Call.local.screen) want.push({ key: 's:me', info: meInfo, video: Call.local.screen, screen: true, local: true });
  for (const p of Call.peers.values()) if (p.info.screen && p.tracks.screen) want.push({ key: 's:' + p.info.peerId, info: p.info, video: p.tracks.screen, screen: true });
  const grid = $('.call-grid', Call.win);
  const keys = new Set(want.map(w => w.key));
  for (const [k, el] of Call.tiles) if (!keys.has(k)) { el.remove(); Call.tiles.delete(k); }
  if (Call.spot && !keys.has(Call.spot)) Call.spot = null;
  // Alguém começou a compartilhar a tela: ela vai para o destaque (a não ser que você tenha tirado)
  const telas = want.filter(w => w.screen).map(w => w.key);
  if (!Call.spot && Call.autoSpot !== false && telas.length) Call.spot = telas[telas.length - 1];
  if (!telas.length) Call.autoSpot = true;
  for (const w of want) {
    let el = Call.tiles.get(w.key);
    if (!el) {
      el = document.createElement('div');
      el.className = 'tile';
      el.dataset.key = w.key;
      el.innerHTML = `<video autoplay playsinline muted></video><div class="tile-av"></div><div class="tile-name"></div><div class="tile-st"></div>
        <div class="tile-acts"><button data-ta="pin" title="Destacar">${icone('pin')}</button><button data-ta="pip" title="Janelinha flutuante (dá para redimensionar)">${icone('restore')}</button><button data-ta="full" title="Tela cheia">${icone('expand')}</button></div>`;
      grid.append(el);
      Call.tiles.set(w.key, el);
    }
    const p = w.local ? me : person(w.info.email);
    el.classList.toggle('screen', !!w.screen);
    el.classList.toggle('mirror', !!w.local && !w.screen);
    el.classList.toggle('has-video', !!w.video && !(w.video.muted && !w.local));
    el.classList.toggle('spot', Call.spot === w.key);
    el.dataset.speak = w.screen ? '' : String(w.local ? (Call.selfId || 'me') : w.info.peerId);
    el.style.setProperty('--acc', accentCss(p.accent));
    const v = $('video', el);
    const cur = v.srcObject ? v.srcObject.getVideoTracks()[0] || null : null;
    if (cur !== (w.video || null)) { v.srcObject = w.video ? new MediaStream([w.video]) : null; if (w.video) v.play().catch(() => {}); }
    const av = $('.tile-av', el);
    const avKey = `${p.avatar || ''}|${p.name}|${p.accent}`;
    if (av.dataset.k !== avKey) { av.dataset.k = avKey; av.innerHTML = dpHtml({ ...p, status: 'online' }, 'xl'); }
    $('.tile-name', el).innerHTML = `${w.screen ? `${icone('screen')} Tela de ` : ''}<span class="tn">${nameHtml(p.name)}${w.local && !w.screen ? ' (você)' : ''}</span>`
      + (!w.screen && !w.info.mic ? `<span class="tn-ic" title="Microfone desligado">${icone('micOff')}</span>` : '') + (!w.screen && w.info.deaf ? `<span class="tn-ic" title="Ensurdecido">${icone('deaf')}</span>` : '');
    $('[data-ta="pin"]', el).classList.toggle('on', Call.spot === w.key);
    const st = !w.local && !w.screen && w.conn;
    $('.tile-st', el).textContent = st === 'connecting' || st === 'new' ? 'Conectando…' : st === 'failed' ? '⚠️ Sem conexão' : st === 'disconnected' ? 'Reconectando…' : '';
  }
  grid.classList.toggle('has-spot', !!Call.spot);
  grid.dataset.n = String(Math.min(want.length, 9));
  // Mantém a ordem: você, os outros, depois as telas
  want.forEach(w => grid.append(Call.tiles.get(w.key)));
  layoutCall();
  const people = 1 + Call.peers.size;
  $('.call-count', Call.win).textContent = people === 1 ? 'Esperando os outros entrarem…' : `${people} pessoas`;
  renderTaskbar();
  refreshCallContexts();
}
function refreshCallContexts() {
  for (const cv of convs.values()) renderCallBanner(cv);
  for (const sw of srvWins.values()) { renderVoicePanel(sw); renderChannels(sw); }
}

/* --------------------------------------- chamadas nas conversas (MSN) */
function convCallLabel(cv) {
  if (!cv) return 'Chamada';
  if (cv.group) return 'Chamada em grupo';
  return person(others(cv)[0], cv).name;
}
function startConvCall(cv, video) {
  const name = convCallLabel(cv);
  joinCall('conv:' + cv.id, { video, label: `📞 ${name}`, short: name });
}
function renderCallBanner(cv) {
  const el = cv.win && $('.call-banner', cv.win);
  if (!el) return;
  const parts = convCalls.get(cv.id) || [];
  const inThis = Call.room === 'conv:' + cv.id;
  if (inThis) {
    el.innerHTML = `<span class="live-dot"></span><span><b>Você está nesta chamada</b> · ${fmtDur(Date.now() - Call.started).replace(/^00:/, '0:')}</span><button class="btn" data-act="showcall">Mostrar</button>`;
  } else if (parts.length) {
    const names = [...new Set(parts.map(p => p.email))].map(e => nameHtml(person(e, cv).name)).join(', ');
    el.innerHTML = `<span class="live-dot"></span><span><b>Chamada em andamento</b> · ${names}</span>
      <button class="btn primary" data-act="joincall" data-video="0">📞 Entrar</button><button class="btn" data-act="joincall" data-video="1" title="Entrar com vídeo">🎥</button>`;
  }
  el.classList.toggle('hidden', !inThis && !parts.length);
}

let ringing = null;
function showRing(conv, from, video) {
  stopRing();
  const p = person(from);
  const cv = convs.get(conv);
  const el = document.createElement('div');
  el.className = 'toast ring';
  el.style.setProperty('--acc', accentCss(p.accent));
  el.innerHTML = `${dpHtml({ ...p, status: 'online' }, 'md')}<div class="toast-text"><b>${nameHtml(p.name)}</b>
    <span>${video ? '🎥 Te chamando para uma chamada de vídeo…' : '📞 Te ligando…'}${cv?.group ? ' (grupo)' : ''}</span>
    <div class="ring-btns"><button class="btn primary" data-r="voice">📞 Atender</button><button class="btn" data-r="video" title="Atender com vídeo">🎥 Vídeo</button><button class="btn danger" data-r="no">Recusar</button></div></div>`;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    e.stopPropagation();
    const r = b.dataset.r;
    stopRing();
    if (r === 'no') return send({ t: 'callDecline', conv });
    if (MODO === 'lista') return janelaNativa('conversa', conv, false, 'atender=' + (r === 'video' ? 'video' : 'voz'));
    const c = convs.get(conv);
    const name = c ? convCallLabel(c) : p.name;
    joinCall('conv:' + conv, { video: r === 'video', label: `📞 ${name}`, short: name });
    if (!c) { pendingOpen.add(conv); send({ t: 'open', id: conv, reveal: true }); }
  });
  $('#toasts').append(el);
  Sound.ringStart();
  ringing = { conv, el, timer: setTimeout(stopRing, 35000) };
  desktopNotify(`${p.name} está te ligando`, video ? 'Chamada de vídeo' : 'Chamada de voz', 'ring' + conv);
}
function stopRing() {
  if (!ringing) return;
  clearTimeout(ringing.timer);
  const el = ringing.el;
  el.classList.add('out');
  setTimeout(() => el.remove(), 350);
  ringing = null;
  Sound.ringStop();
}

/* ------------------------------------------------- dispositivos */
async function deviceModal() {
  let devs = [];
  try { devs = await navigator.mediaDevices.enumerateDevices(); } catch { /* ignore */ }
  const names = { audioinput: 'Microfone', videoinput: 'Câmera', audiooutput: 'Saída' };
  const opts = (kind, cur) => devs.filter(d => d.kind === kind && d.deviceId && d.deviceId !== 'default')
    .map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === cur ? 'selected' : ''}>${esc(d.label || `${names[kind]} ${i + 1}`)}</option>`).join('');
  const canOut = 'setSinkId' in HTMLMediaElement.prototype;
  modal({
    title: '⚙️ Dispositivos e qualidade', sub: 'Escolha o microfone, a câmera, onde ouvir e a qualidade do vídeo.',
    body: `<label class="field"><span>Microfone</span><select id="dvMic" class="input"><option value="">Padrão do sistema</option>${opts('audioinput', LS.get('micId', ''))}</select></label>
      <label class="field"><span>Câmera</span><select id="dvCam" class="input"><option value="">Padrão do sistema</option>${opts('videoinput', LS.get('camId', ''))}</select></label>
      <label class="field"><span>Qualidade da câmera</span><select id="dvCamQ" class="input">${Object.entries(CAM_QUALIDADES).map(([k, [n, h]]) => `<option value="${k}" ${LS.get('camQ', 'hd') === k ? 'selected' : ''}>${n} (${h}p)</option>`).join('')}</select></label>
      <label class="field"><span>Qualidade da tela compartilhada</span><select id="dvTelaQ" class="input">${Object.entries(QUALIDADES).map(([k, q]) => `<option value="${k}" ${telaPrefs().q === k ? 'selected' : ''}>${q.nome} (${q.det})</option>`).join('')}</select></label>
      ${canOut ? `<label class="field"><span>Saída de áudio</span><select id="dvOut" class="input"><option value="">Padrão do sistema</option>${opts('audiooutput', LS.get('outId', ''))}</select></label>` : ''}`,
    actions: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'primary', action: async m => {
      const mic = $('#dvMic', m).value;
      const cam = $('#dvCam', m).value;
      const out = $('#dvOut', m)?.value || '';
      const micCh = mic !== LS.get('micId', '');
      const camQ = $('#dvCamQ', m).value, telaQ = $('#dvTelaQ', m).value;
      const camCh = cam !== LS.get('camId', '') || camQ !== LS.get('camQ', 'hd');
      const telaCh = telaQ !== telaPrefs().q;
      LS.set('camQ', camQ); LS.set('telaQ', telaQ);
      if (mic) LS.set('micId', mic); else LS.del('micId');
      if (cam) LS.set('camId', cam); else LS.del('camId');
      if (out) LS.set('outId', out); else LS.del('outId');
      closeModal();
      if (!Call.room) return;
      if (micCh && Call.local.mic) { const t = await getMic(); if (t) { setLocal('mic', t); addAnalyser('me', t); applyMic(); } }
      if (camCh && Call.state.cam) { const t = await getCam(); if (t) setLocal('cam', t); }
      if (telaCh && Call.local.screen) Call.local.screen.applyConstraints(restricoesTela(telaPrefs())).catch(() => {});
      aplicarQualidade();
      for (const p of Call.peers.values()) for (const a of Object.values(p.audio)) if (a.setSinkId) a.setSinkId(out).catch(() => {});
      renderCallUi();
    } }],
  });
}

/* ======================================================== SERVIDORES */
const SRV_ICONS = ['🌐', '🎮', '🎧', '🎨', '⚽', '🍕', '🚀', '🐸', '🗿', '💜', '🔥', '🌴', '📚', '🎬', '👾', '🐱', '🏀', '🎸'];
const srvIconHtml = s => (s?.icon || '').startsWith('data:') ? `<img src="${esc(s.icon)}" alt="">` : esc(s?.icon || '🌐');
const firstText = s => s.channels.find(c => c.type === 'text')?.id;
const onlineCount = s => s.members.filter(m => m.status !== 'offline').length;
const voiceCount = s => Object.values(s.voice || {}).reduce((a, l) => a + new Set(l.map(p => p.email)).size, 0);
const srvUnread = s => s.channels.reduce((a, c) => a + (chUnread.get(`ch:${s.id}:${c.id}`) || 0), 0);
const inviteLink = code => `${location.origin}/#convite=${code}`;

function renderServers() {
  if (!listWin || !me) return;
  const list = [...servers.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const total = list.reduce((a, s) => a + srvUnread(s), 0);
  const badge = $('#srvBadge');
  badge.textContent = total > 99 ? '99+' : String(total);
  badge.classList.toggle('hidden', !total);
  const pane = $('#srvPane');
  if (pane.classList.contains('hidden')) return;
  pane.innerHTML = (MODO ? `<button type="button" class="srv-voltar" data-sa="voltar">${icone('chat')}<span>Voltar para os contatos</span></button>` : '')
    + `<div class="srv-actions"><button class="btn primary" data-sa="create">＋ Criar servidor</button><button class="btn" data-sa="join">🔗 Entrar com convite</button></div>`
    + (list.length ? `<ul class="srv-list">${list.map(s => {
      const u = srvUnread(s);
      const vc = voiceCount(s);
      return `<li class="srv-item" data-id="${esc(s.id)}" tabindex="0" title="Clique para abrir">
        <div class="srv-ico" style="--acc:${accentCss(s.accent)}">${srvIconHtml(s)}</div>
        <div class="ci"><div class="cn">${esc(s.name)}${s.owner === me.email ? ' <span title="Você é o dono">👑</span>' : ''}</div>
        <div class="cp">🟢 ${onlineCount(s)} online · ${s.members.length} ${s.members.length === 1 ? 'membro' : 'membros'}${vc ? ` · <b class="vc-live">🔊 ${vc} na voz</b>` : ''}</div></div>
        ${u ? `<span class="badge">${u > 99 ? '99+' : u}</span>` : ''}</li>`;
    }).join('')}</ul>`
      : `<div class="list-empty"><span class="big">🌐</span>Servidores são o cantinho da sua galera: canais de texto, <b>salas de voz e vídeo</b> e compartilhamento de tela.<br><br>Crie o seu ou entre com um convite!</div>`);
}

function openServer(id, chId) {
  if (MODO && !(MODO === 'servidor' && id === MODO_ID)) return janelaNativa('servidor', id);
  const s = servers.get(id);
  if (!s) return;
  const sw = srvWins.get(id) || buildServerWin(s);
  sw.win.classList.remove('minimized');
  focusWin(sw.win);
  const isText = c => s.channels.some(x => x.id === c && x.type === 'text');
  const target = [chId, sw.channel, LS.get('lastCh:' + id, '')].find(isText) || firstText(s);
  selectChannel(sw, target);
}

function buildServerWin(s) {
  const n = srvWins.size % 5;
  const sw = { id: s.id, channel: null, showMembers: LS.get('srvMembers', true) };
  const cv = {
    id: '', isChannel: true, group: true, server: s.id, members: [], info: new Map(), messages: [], unread: 0,
    typing: new Map(), fileState: {}, lastRecv: 0, lastTypingSent: 0, lastNudge: 0, sessionStart: 0, lastBlock: null, lastDay: null,
  };
  sw.cv = cv;
  const win = makeWindow({
    cls: 'w-server', title: '', x: 110 + n * 30, y: 18 + n * 24, w: 1020, h: 650,
    onClose: () => closeServerWin(sw), onMin: () => minimize(win),
    html: `
      <div class="srv">
        <aside class="srv-side">
          <button class="srv-head" data-s="menu" title="Menu do servidor"><span class="srv-ico sm"></span><b class="srv-name"></b><span class="chev">▾</span></button>
          <div class="srv-chs"></div>
          <div class="srv-voice hidden"></div>
          <div class="srv-me"></div>
        </aside>
        <section class="srv-main">
          <div class="srv-ch-head">
            <button class="icon-btn srv-back" data-s="back" title="Canais">☰</button>
            <span class="hash">#</span><b class="ch-title"></b><span class="ch-sub"></span>
            <button class="icon-btn" data-s="invite" title="Convidar pessoas">🔗</button>
            <button class="icon-btn" data-s="members" title="Mostrar/ocultar membros">👥</button>
          </div>
          <div class="msgs" role="log" aria-live="polite"></div>
          <div class="compose">
            <div class="compose-tools">
              <button class="icon-btn" data-act="emo" title="Emoticons">🙂</button>
              <button class="icon-btn" data-act="sticker" title="Figurinhas">🗿</button>
              <button class="icon-btn gif-btn" data-act="gif" title="GIFs">GIF</button>
              <span class="sep"></span>
              <button class="icon-btn" data-act="image" title="Enviar imagem">🖼️</button>
              <button class="icon-btn" data-act="file" title="Enviar arquivo">📎</button>
              <button class="icon-btn" data-act="meme" title="Criar meme">🎭</button>
              <span class="sep"></span>
              <button class="icon-btn aa" data-act="font" title="Fonte">Aa</button>
            </div>
            <div class="compose-row">
              <textarea rows="1" maxlength="4000" placeholder="Conversar no canal…" aria-label="Mensagem"></textarea>
              <button class="send-btn" data-act="send" disabled>Enviar</button>
            </div>
          </div>
          <div class="chat-status"></div>
        </section>
        <aside class="srv-members"></aside>
      </div>`,
  });
  win._srv = sw;
  sw.win = win;
  cv.win = win;
  wireCompose(cv, $('.srv-main', win));
  win.addEventListener('click', e => {
    const b = e.target.closest('[data-s]');
    if (b && win.contains(b)) srvAction(sw, b.dataset.s, b);
  });
  win.addEventListener('contextmenu', e => {
    const ch = e.target.closest('[data-ch],[data-vc]');
    const mem = e.target.closest('.mem,.vc-user');
    if (mem?.dataset.email) { e.preventDefault(); memberMenu(sw, mem.dataset.email, e.clientX, e.clientY); }
    else if (ch) { e.preventDefault(); channelMenu(sw, ch.dataset.ch || ch.dataset.vc, e.clientX, e.clientY); }
  });
  srvWins.set(s.id, sw);
  refreshServerWin(sw);
  renderTaskbar();
  return sw;
}
function closeServerWin(sw) {
  for (const t of sw.cv.typing.values()) clearTimeout(t);
  sw.win.remove();
  srvWins.delete(sw.id);
  const next = topWindow();
  if (next) focusWin(next); else renderTaskbar();
}

function selectChannel(sw, cid) {
  const s = servers.get(sw.id);
  const c = s?.channels.find(x => x.id === cid);
  if (!c) return;
  sw.win.classList.remove('show-chs');
  const id = `ch:${s.id}:${c.id}`;
  if (sw.cv.id === id && sw.cv.messages.length) { renderChannels(sw); return; }
  sw.channel = cid;
  LS.set('lastCh:' + s.id, cid);
  const cv = sw.cv;
  for (const t of cv.typing.values()) clearTimeout(t);
  cv.typing.clear();
  cv.id = id;
  cv.messages = [];
  cv.msgsEl.innerHTML = '<div class="picker-note">Carregando…</div>';
  cv.ta.placeholder = `Conversar em #${c.name}`;
  chUnread.delete(id);
  send({ t: 'open', id });
  refreshServerWin(sw);
  renderServers();
  renderTaskbar();
  if (!isCoarse()) cv.ta.focus();
}

function refreshServerWin(sw) {
  const s = servers.get(sw.id);
  if (!s) return;
  const win = sw.win;
  $('.tb-title', win).innerHTML = `<span class="srv-ico xs" style="--acc:${accentCss(s.accent)}">${srvIconHtml(s)}</span><span>${esc(s.name)}</span>`;
  const ico = $('.srv-head .srv-ico', win);
  ico.style.setProperty('--acc', accentCss(s.accent));
  ico.innerHTML = srvIconHtml(s);
  $('.srv-name', win).textContent = s.name;
  $('.srv-side', win).style.setProperty('--acc', accentCss(s.accent));
  sw.cv.members = s.members.map(m => m.email);
  sw.cv.info = new Map(s.members.map(m => [m.email, m]));
  if (sw.channel && !s.channels.some(c => c.id === sw.channel && c.type === 'text')) { sw.channel = null; selectChannel(sw, firstText(s)); return; }
  const c = s.channels.find(x => x.id === sw.channel);
  $('.ch-title', win).textContent = c ? c.name : '';
  $('.ch-sub', win).textContent = c ? `Canal de texto de ${s.name}` : '';
  win.classList.toggle('no-members', !sw.showMembers);
  renderChannels(sw);
  renderMembers(sw);
  renderVoicePanel(sw);
  renderSrvMe(sw);
}

function renderChannels(sw) {
  const s = servers.get(sw.id);
  if (!s) return;
  const owner = s.owner === me.email;
  const text = s.channels.filter(c => c.type === 'text');
  const voice = s.channels.filter(c => c.type === 'voice');
  let html = `<div class="ch-cat"><span>Canais de texto</span>${owner ? '<button data-s="addtext" title="Criar canal de texto">＋</button>' : ''}</div>`;
  html += text.map(c => {
    const u = chUnread.get(`ch:${s.id}:${c.id}`) || 0;
    return `<button class="ch ${sw.channel === c.id ? 'on' : ''} ${u ? 'unread' : ''}" data-s="ch" data-ch="${esc(c.id)}"><span class="ch-ico">#</span><span class="ch-n">${esc(c.name)}</span>${u ? `<span class="badge">${u > 99 ? '99+' : u}</span>` : ''}</button>`;
  }).join('');
  html += `<div class="ch-cat"><span>Canais de voz</span>${owner ? '<button data-s="addvoice" title="Criar canal de voz">＋</button>' : ''}</div>`;
  html += voice.map(c => {
    const room = `vc:${s.id}:${c.id}`;
    const parts = s.voice?.[c.id] || [];
    const users = parts.map(p => {
      const m = p.email === me.email ? me : person(p.email);
      return `<div class="vc-user" data-speak="${esc(p.peerId)}" data-email="${esc(p.email)}">${dpHtml({ ...m, status: 'online' }, 'xs')}<span class="vc-n">${nameHtml(m.name)}</span>
        <span class="vc-ic">${p.screen ? '<span class="live-tag">AO VIVO</span>' : ''}${p.cam ? '📷' : ''}${!p.mic ? '🔇' : ''}${p.deaf ? '🎧' : ''}</span></div>`;
    }).join('');
    return `<button class="ch voice ${Call.room === room ? 'on' : ''}" data-s="vc" data-vc="${esc(c.id)}" title="${Call.room === room ? 'Você está aqui' : 'Clique para entrar'}"><span class="ch-ico">🔊</span><span class="ch-n">${esc(c.name)}</span>${parts.length ? `<span class="ch-cnt">${parts.length}</span>` : ''}</button>${users ? `<div class="vc-users">${users}</div>` : ''}`;
  }).join('');
  if (!voice.length) html += '<div class="grp-empty">Nenhum canal de voz</div>';
  $('.srv-chs', sw.win).innerHTML = html;
}

function renderMembers(sw) {
  const s = servers.get(sw.id);
  if (!s) return;
  const sort = (a, b) => nomeLimpo(a.name).localeCompare(nomeLimpo(b.name), 'pt-BR');
  const on = s.members.filter(m => m.status !== 'offline').sort(sort);
  const off = s.members.filter(m => m.status === 'offline').sort(sort);
  const row = m => {
    const p = m.email === me.email ? me : m;
    return `<div class="mem ${m.status === 'offline' ? 'off' : ''}" data-email="${esc(m.email)}">${dpHtml(p, 'sm')}
      <div class="ci"><div class="cn">${nameHtml(p.name)}${m.email === s.owner ? ' <span title="Dono do servidor">👑</span>' : ''}</div>${p.pm ? `<div class="cp">${nameHtml(p.pm)}</div>` : ''}</div></div>`;
  };
  $('.srv-members', sw.win).innerHTML = `<div class="mem-cat">Online — ${on.length}</div>${on.map(row).join('')}${off.length ? `<div class="mem-cat">Offline — ${off.length}</div>${off.map(row).join('')}` : ''}`;
}

function renderVoicePanel(sw) {
  const el = $('.srv-voice', sw.win);
  if (!el) return;
  const s = servers.get(sw.id);
  const here = Call.room && Call.room.startsWith(`vc:${sw.id}:`);
  el.classList.toggle('hidden', !here);
  if (!here) { el.innerHTML = ''; return; }
  const c = s?.channels.find(x => `vc:${sw.id}:${x.id}` === Call.room);
  el.innerHTML = `<div class="vp-top"><span class="live-dot"></span><div class="vp-txt"><b>Voz conectada</b><small>🔊 ${esc(c?.name || '')}</small></div>
    <button class="icon-btn" data-s="call" data-c="show" title="Ver vídeos e telas">🎬</button></div>
    <div class="vp-btns">${callBtnsHtml('data-s', ['mic', 'cam', 'screen', 'deaf', 'leave'])}</div>`;
  syncCallBtns(el);
}

function renderSrvMe(sw) {
  const el = $('.srv-me', sw.win);
  if (!el || !me) return;
  el.innerHTML = `${dpHtml(me, 'sm')}<div class="ci"><div class="cn">${nameHtml(me.name)}</div><div class="cp">${STATUS[me.status] || ''}</div></div>
    <button class="icon-btn" data-s="status" title="Status e perfil">⚙️</button>`;
}

function clearChannelUnread(sw) {
  if (sw.cv.id && chUnread.delete(sw.cv.id)) { renderChannels(sw); renderServers(); renderTaskbar(); }
}

function srvAction(sw, a, b) {
  const s = servers.get(sw.id);
  if (!s) return;
  switch (a) {
    case 'menu': { const r = b.getBoundingClientRect(); return serverMenu(s.id, r.left, r.bottom + 4); }
    case 'ch': return selectChannel(sw, b.dataset.ch);
    case 'vc': {
      const c = s.channels.find(x => x.id === b.dataset.vc);
      const room = `vc:${s.id}:${b.dataset.vc}`;
      if (Call.room === room) return showCallWin();
      return joinCall(room, { label: `🔊 ${c?.name} · ${s.name}`, short: c?.name });
    }
    case 'addtext': return channelCreateModal(s.id, 'text');
    case 'addvoice': return channelCreateModal(s.id, 'voice');
    case 'members': sw.showMembers = !sw.showMembers; LS.set('srvMembers', sw.showMembers); sw.win.classList.toggle('no-members', !sw.showMembers); return;
    case 'invite': return inviteModal(s.id);
    case 'call': return callControl(b.dataset.c);
    case 'status': return statusMenu(b);
    case 'back': return sw.win.classList.toggle('show-chs');
    default:
  }
}

function serverMenu(id, x, y) {
  const s = servers.get(id);
  if (!s) return;
  const owner = s.owner === me.email;
  showMenu(x, y, [
    { header: esc(s.name) },
    ...(srvWins.has(id) ? [] : [{ label: 'Abrir', icon: '🌐', action: () => openServer(id) }]),
    { label: 'Convidar pessoas…', icon: '🔗', action: () => inviteModal(id) },
    ...(owner ? [
      { label: 'Criar canal de texto…', icon: '#️⃣', action: () => channelCreateModal(id, 'text') },
      { label: 'Criar canal de voz…', icon: '🔊', action: () => channelCreateModal(id, 'voice') },
      { label: 'Configurações do servidor…', icon: '⚙️', action: () => serverSettingsModal(id) },
    ] : []),
    ...(owner ? [] : [{ label: 'Denunciar servidor…', icon: '🚩', action: () => reportModal({ server: id }, `o servidor ${esc(s.name)}`) }]),
    '-',
    owner
      ? { label: 'Excluir servidor…', icon: '🗑️', danger: true, action: async () => { if (await confirmModal(`Excluir <b>${esc(s.name)}</b> para todo mundo? Os canais e mensagens serão apagados. Isso não pode ser desfeito.`, 'Excluir', true)) send({ t: 'serverDelete', id }); } }
      : { label: 'Sair do servidor…', icon: '🚪', danger: true, action: async () => { if (await confirmModal(`Sair de <b>${esc(s.name)}</b>? Você só volta com um novo convite.`, 'Sair', true)) send({ t: 'serverLeave', id }); } },
  ]);
}
function channelMenu(sw, cid, x, y) {
  const s = servers.get(sw.id);
  const c = s?.channels.find(z => z.id === cid);
  if (!c) return;
  const owner = s.owner === me.email;
  const items = [{ header: `${c.type === 'voice' ? '🔊' : '#'} ${esc(c.name)}` }];
  if (c.type === 'voice') items.push({ label: Call.room === `vc:${s.id}:${c.id}` ? 'Sair do canal de voz' : 'Entrar no canal de voz', icon: '🎧', action: () => (Call.room === `vc:${s.id}:${c.id}` ? leaveCall() : srvAction(sw, 'vc', { dataset: { vc: c.id } })) });
  else items.push({ label: 'Abrir canal', icon: '💬', action: () => selectChannel(sw, c.id) });
  if (owner) {
    items.push('-');
    items.push({ label: 'Renomear canal…', icon: '✏️', action: async () => { const n = await promptModal({ title: 'Renomear canal', value: c.name, max: 30 }); if (n) send({ t: 'channelRename', server: s.id, channel: c.id, name: n }); } });
    items.push({ label: 'Excluir canal…', icon: '🗑️', danger: true, action: async () => { if (await confirmModal(`Excluir o canal <b>${esc(c.name)}</b>?${c.type === 'text' ? ' As mensagens dele serão apagadas.' : ''}`, 'Excluir', true)) send({ t: 'channelDelete', server: s.id, channel: c.id }); } });
  }
  showMenu(x, y, items);
}
function memberMenu(sw, email, x, y) {
  const s = servers.get(sw.id);
  if (!s || email === me.email) return;
  const p = person(email);
  const c = contacts.get(email);
  const items = [{ header: nameHtml(p.name) }];
  if (c && !c.pending) items.push({ label: 'Enviar mensagem instantânea', icon: '💬', action: () => openChat(email) });
  else if (!c) items.push({ label: 'Adicionar aos contatos', icon: '➕', action: () => send({ t: 'addContact', email }) });
  items.push({ label: 'Denunciar…', icon: '🚩', danger: true, action: () => reportModal({ user: email }, `a conta de ${nameHtml(p.name)}`) });
  if (s.owner === me.email) {
    items.push('-');
    items.push({ label: 'Remover do servidor…', icon: '👢', danger: true, action: async () => { if (await confirmModal(`Remover <b>${nameHtml(p.name)}</b> do servidor?`, 'Remover', true)) send({ t: 'serverKick', id: s.id, email }); } });
  }
  showMenu(x, y, items);
}

/* ---------------------------------------------- modais de servidor */
function serverFormHtml(s = {}) {
  return `<div class="row" style="align-items:center;gap:14px">
      <div class="srv-ico lg" id="sfPrev" style="--acc:${accentCss(s.accent || 'aurora')}">${srvIconHtml(s)}</div>
      <label class="field" style="flex:1"><span>Nome do servidor</span><input id="sfName" class="input" maxlength="40" value="${esc(s.name || '')}" placeholder="Ex.: Galera do fundão"></label>
    </div>
    <div class="field"><span>Ícone</span><div class="emo-grid srv-icons">${SRV_ICONS.map(i => `<button type="button" data-ic="${i}" class="${s.icon === i ? 'on' : ''}">${i}</button>`).join('')}</div>
      <div class="row" style="margin-top:6px"><button type="button" class="btn" id="sfUp">📁 Usar uma imagem</button></div></div>
    <div class="field"><span>Cor</span><div class="swatches">${Object.entries(ACCENTS).map(([k, a]) => `<button type="button" class="swatch round ${k === (s.accent || 'aurora') ? 'on' : ''}" data-k="${k}" title="${a[0]}" style="background:${accentCss(k)}"></button>`).join('')}</div></div>`;
}
function wireServerForm(m, state) {
  const prev = () => { const p = $('#sfPrev', m); p.style.setProperty('--acc', accentCss(state.accent)); p.innerHTML = srvIconHtml(state); };
  m.addEventListener('click', async e => {
    const ic = e.target.closest('[data-ic]');
    if (ic) { state.icon = ic.dataset.ic; $$('[data-ic]', m).forEach(x => x.classList.toggle('on', x === ic)); return prev(); }
    const sw = e.target.closest('.swatch');
    if (sw) { state.accent = sw.dataset.k; $$('.swatch', m).forEach(x => x.classList.toggle('on', x === sw)); return prev(); }
    if (e.target.closest('#sfUp')) {
      const [f] = await pickFiles('image/*');
      if (!f) return;
      try { state.icon = await squareCrop(f, 128); prev(); } catch { toast({ icon: '⚠️', title: 'Imagem inválida', text: 'Não consegui abrir esse arquivo.' }); }
    }
  });
}
function createServerModal() {
  const state = { icon: pick(SRV_ICONS), accent: pick(Object.keys(ACCENTS)) };
  modal({
    title: '🌐 Criar servidor', sub: 'Um servidor é o cantinho da sua galera, com canais de texto e salas de voz e vídeo. Ele já vem com #geral, #memes e duas salas de voz.',
    body: serverFormHtml({ ...state, name: `Servidor de ${nomeLimpo(me.name)}`.slice(0, 40) }),
    actions: [{ label: 'Cancelar' }, { label: 'Criar', cls: 'primary', action: m => { send({ t: 'serverCreate', name: $('#sfName', m).value, icon: state.icon, accent: state.accent }); closeModal(); } }],
    onOpen: m => wireServerForm(m, state),
  });
}
function serverSettingsModal(id) {
  const s = servers.get(id);
  if (!s) return;
  const state = { icon: s.icon, accent: s.accent };
  modal({
    title: '⚙️ Configurações do servidor', body: serverFormHtml(s),
    actions: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'primary', action: m => { send({ t: 'serverUpdate', id, name: $('#sfName', m).value, icon: state.icon, accent: state.accent }); closeModal(); } }],
    onOpen: m => wireServerForm(m, state),
  });
}
async function joinServerModal() {
  const code = await promptModal({ title: '🔗 Entrar em um servidor', sub: 'Cole o código ou o link de convite que te mandaram.', label: 'Código ou link', placeholder: 'ex.: k7m2xqp ou https://…/#convite=k7m2xqp', max: 200, ok: 'Entrar' });
  if (code) send({ t: 'serverJoin', code });
}
function inviteModal(id) {
  const s = servers.get(id);
  if (!s) return;
  const owner = s.owner === me.email;
  const cands = [...contacts.values()].filter(c => !c.pending && !c.blocked && !s.members.some(m => m.email === c.email));
  modal({
    title: `🔗 Convidar para ${esc(s.name)}`, sub: 'Mande o código ou o link. Quem receber entra pelo botão "Entrar com convite".',
    body: `<div class="invite-code"><span>Código</span><b id="ivCode">${esc(s.invite)}</b><button class="btn" data-cp="code">Copiar</button></div>
      <div class="invite-code"><span>Link</span><input class="input" readonly value="${esc(inviteLink(s.invite))}"><button class="btn" data-cp="link">Copiar</button></div>
      ${cands.length ? `<div class="field"><span>Mandar convite para um contato</span><div class="inv-list">${cands.map(c => `<div class="inv-row">${dpHtml(c, 'xs')}<span>${nameHtml(c.name)}</span><button class="btn" data-send="${esc(c.email)}">Enviar</button></div>`).join('')}</div></div>` : ''}`,
    actions: [...(owner ? [{ label: '🔄 Gerar novo código', action: () => { send({ t: 'inviteRegen', id }); closeModal(); toast({ icon: '🔄', title: 'Código novo', text: 'O código antigo não funciona mais.' }); } }] : []), { label: 'Fechar', cls: 'primary' }],
    onOpen: m => m.addEventListener('click', e => {
      const cp = e.target.closest('[data-cp]');
      if (cp) { navigator.clipboard?.writeText(cp.dataset.cp === 'code' ? s.invite : inviteLink(s.invite)); cp.textContent = 'Copiado! ✓'; return; }
      const sb = e.target.closest('[data-send]');
      if (sb) { send({ t: 'serverInviteSend', server: id, email: sb.dataset.send }); sb.textContent = 'Enviado ✓'; sb.disabled = true; }
    }),
  });
}
async function channelCreateModal(id, type) {
  const n = await promptModal({ title: type === 'voice' ? '🔊 Novo canal de voz' : '# Novo canal de texto', label: 'Nome do canal', placeholder: type === 'voice' ? 'Ex.: Resenha' : 'ex.: fotos-da-viagem', max: 30, ok: 'Criar' });
  if (n) send({ t: 'channelCreate', server: id, name: n, type });
}
function checkInviteHash() {
  const m = location.hash.match(/convite=([a-z0-9]+)/i);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  confirmModal(`Você recebeu um convite para um servidor (código <b>${esc(m[1])}</b>). Quer entrar?`, 'Entrar').then(ok => { if (ok) send({ t: 'serverJoin', code: m[1] }); });
}

/* --------------------------------------------- mensagens dos canais */
function channelHistory(d) {
  const sw = [...srvWins.values()].find(x => x.cv.id === d.conv.id);
  if (!sw) return;
  sw.cv.info = new Map(d.conv.members.map(m => [m.email, m]));
  sw.cv.members = d.conv.members.map(m => m.email);
  sw.cv.messages = d.history;
  renderHistory(sw.cv);
  if (!d.history.length) {
    const c = servers.get(sw.id)?.channels.find(x => x.id === sw.channel);
    sw.cv.msgsEl.innerHTML = `<div class="ch-welcome"><div class="big">#</div><h3>Bem-vindo(a) a #${esc(c?.name || '')}!</h3><p>Este é o começo do canal. Manda um oi, uma figurinha ou um meme. 😄</p></div>`;
  }
}
function mentionsMe(text) {
  const t = String(text).toLowerCase();
  const first = String(me.name).toLowerCase().replace(/\(.*?\)/g, '').trim().split(/\s+/)[0];
  return t.includes('@todos') || t.includes('@everyone') || (!!first && t.includes('@' + first));
}
function channelMsg(id, m) {
  const sid = id.split(':')[1];
  const s = servers.get(sid);
  if (!s) return;
  const sw = srvWins.get(sid);
  const viewing = sw && sw.cv.id === id;
  if (viewing) {
    if (!sw.cv.messages.length) sw.cv.msgsEl.innerHTML = '';
    sw.cv.messages.push(m);
    appendMsg(sw.cv, m);
    if (m.from !== me.email) stopTyping(sw.cv, m.from);
  }
  if (m.from === me.email || !COUNTABLE.has(m.type)) return;
  const focused = viewing && sw.win.classList.contains('focused') && !sw.win.classList.contains('minimized') && !document.hidden;
  if (!focused) {
    chUnread.set(id, (chUnread.get(id) || 0) + 1);
    if (sw) renderChannels(sw);
    renderServers();
    renderTaskbar();
  }
  if (m.type === 'text' && mentionsMe(m.text) && !focused) {
    const p = person(m.from);
    const ch = s.channels.find(c => `ch:${s.id}:${c.id}` === id);
    Sound.play('msg');
    toast({ person: p, title: `${nameHtml(p.name)} em #${esc(ch?.name || '')}`, text: preview(m), onclick: () => openServer(s.id, ch?.id) });
    desktopNotify(`${p.name} mencionou você em #${ch?.name || ''}`, m.text.slice(0, 120), id, () => openServer(s.id, ch?.id));
  }
}

/* ------------------------------------------------ handlers novos */
Object.assign(H, {
  // Credenciais novas da retransmissão (o servidor manda a cada 6 h).
  ice(d) { iceServers = d.ice || []; relayDisponivel = temTurnEm(iceServers); },
  callJoined(d) {
    if (d.room !== Call.room) { send({ t: 'callLeave' }); return; }
    Call.selfId = d.self;
    Call.ice = d.ice || [];
    Call.relay = !!d.relay;
    for (const p of d.peers) addPeer(p, true);
    sendCallState();
    renderCallUi();
  },
  callPeer(d) { if (d.room !== Call.room) return; addPeer(d.peer, false); Sound.play('join'); renderCallUi(); },
  callPeerLeft(d) {
    if (d.room !== Call.room) return;
    const p = Call.peers.get(d.peerId);
    if (p) { closePeer(p); Call.peers.delete(d.peerId); Sound.play('leave'); }
    renderCallUi();
  },
  callPeerState(d) {
    if (d.room !== Call.room) return;
    const p = Call.peers.get(d.peer.peerId);
    if (p) { p.info = { ...p.info, ...d.peer }; renderCallUi(); }
  },
  rtc(d) { if (Call.room) onSignal(d.from, d.data); },
  callKicked(d) { if (d.room === Call.room) { teardownCall(); toast({ icon: '📴', title: 'Chamada encerrada', text: 'A sala foi fechada.' }); } },
  callState(d) {
    if (d.participants.length) convCalls.set(d.conv, d.participants); else convCalls.delete(d.conv);
    const cv = convs.get(d.conv);
    if (cv) renderCallBanner(cv);
    if (ringing?.conv === d.conv && (!d.participants.length || d.participants.some(p => p.email === me.email))) stopRing();
  },
  voiceState(d) {
    const s = servers.get(d.server);
    if (!s) return;
    s.voice = s.voice || {};
    s.voice[d.channel] = d.participants;
    const sw = srvWins.get(d.server);
    if (sw) renderChannels(sw);
    renderServers();
  },
  ring(d) { if (Call.room !== 'conv:' + d.conv) showRing(d.conv, d.from, d.video); },
  callDeclined(d) {
    if (Call.room !== 'conv:' + d.conv || Call.peers.size) return;
    const p = person(d.from);
    toast({ person: p, title: nameHtml(p.name), text: 'recusou a chamada. 📵' });
  },
  server(d) {
    servers.set(d.server.id, d.server);
    const sw = srvWins.get(d.server.id);
    if (sw) refreshServerWin(sw);
    renderServers();
    renderTaskbar();
  },
  serverGone(d) {
    const s = servers.get(d.id);
    servers.delete(d.id);
    const sw = srvWins.get(d.id);
    if (sw) closeServerWin(sw);
    if (Call.room?.startsWith(`vc:${d.id}:`)) teardownCall();
    for (const k of [...chUnread.keys()]) if (k.startsWith(`ch:${d.id}:`)) chUnread.delete(k);
    renderServers();
    renderTaskbar();
    if (d.reason) toast({ icon: '🌐', title: esc(s?.name || 'Servidor'), text: esc(d.reason) });
  },
  serverOpen(d) {
    openServer(d.id);
    if (listWin) { const b = $('.list-tabs [data-tab="servers"]', listWin); if (b && !b.classList.contains('on')) b.click(); }
  },
  channelOpen(d) { openServer(d.server, d.channel); },
  serverMember(d) {
    const m = d.member;
    for (const s of servers.values()) {
      const i = s.members.findIndex(x => x.email === m.email);
      if (i < 0) continue;
      s.members[i] = m;
      const sw = srvWins.get(s.id);
      if (sw) { sw.cv.info.set(m.email, m); renderMembers(sw); renderChannels(sw); }
    }
    renderServers();
  },
});

/* ==================================================== CELULAR / APP */
// Altura real da tela no celular (o teclado virtual encolhe a área visível).
function fitViewport() {
  const root = document.documentElement;
  if (!isCoarse() || !window.visualViewport) { root.style.removeProperty('--app-h'); return; }
  root.style.setProperty('--app-h', Math.round(visualViewport.height) + 'px');
  if (isMobile()) scrollTo(0, 0);
}
window.visualViewport?.addEventListener('resize', fitViewport);
addEventListener('orientationchange', () => setTimeout(fitViewport, 200));
fitViewport();

// No iPhone/iPad o toque longo não dispara "contextmenu": simula para abrir os menus.
if (isCoarse() && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent)) {
  let lp = null;
  document.addEventListener('touchstart', e => {
    const t = e.touches[0];
    clearTimeout(lp);
    lp = setTimeout(() => e.target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY })), 550);
  }, { passive: true });
  for (const ev of ['touchend', 'touchmove', 'touchcancel']) document.addEventListener(ev, () => clearTimeout(lp), { passive: true });
}

// Instalar como aplicativo (PWA)
let installPrompt = null;
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
addEventListener('appinstalled', () => { installPrompt = null; toast({ icon: '📲', title: 'App instalado!', text: 'O MSN 2026 agora abre como um aplicativo, na sua própria janela.' }); });
function installApp() {
  if (installPrompt) { installPrompt.prompt(); installPrompt = null; return; }
  modal({
    title: '📲 Instalar o MSN 2026',
    body: `<p style="margin:0">Dá para usar o MSN como um aplicativo de verdade, com ícone próprio e sem a barra do navegador:</p>
      <p style="margin:0"><b>Celular Android (Chrome):</b> menu ⋮ → <i>Adicionar à tela inicial</i> / <i>Instalar app</i>.</p>
      <p style="margin:0"><b>iPhone (Safari):</b> botão Compartilhar → <i>Adicionar à Tela de Início</i>.</p>
      <p style="margin:0"><b>Computador (Chrome ou Edge):</b> ícone de instalar no fim da barra de endereço, ou menu → <i>Instalar MSN 2026</i>.</p>
      ${isSecureContext ? '' : '<p style="margin:0;color:var(--danger)">Para instalar, abra o MSN pelo endereço <b>https</b> (ou em localhost).</p>'}`,
    actions: [{ label: 'Entendi', cls: 'primary' }],
  });
}
// O service worker só serve para instalar como app no navegador/celular. No app de Windows ele seria
// um processo a mais à toa (mais RAM): lá ele é desligado (e removido de quem já tinha).
if ('serviceWorker' in navigator && isSecureContext) {
  if (MODO) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
  else navigator.serviceWorker.register('/sw.js').catch(() => {});
}

/* ==================================================== PRIVACIDADE (LGPD)
   Centro de privacidade, aceite dos termos, avisos da moderação e denúncias.  */
let myPeerId = null;
let iceServers = [];
// Retransmissão (TURN) do servidor: com quem não é contato (o servidor avisa) ou no "modo privado",
// chamadas e arquivos passam por ela e ninguém fica sabendo o IP de ninguém.
let relayDisponivel = false;
const ipPrivado = () => LS.get('ipPrivado', false);
const temTurnEm = lista => (lista || []).some(x => [].concat(x.urls || []).some(u => /^turns?:/i.test(u)));
const usarRelay = (precisa, lista) => (precisa || ipPrivado()) && temTurnEm(lista);
let serverInfo = null;
const shownNotices = new Set();
const isDesktopApp = () => !!window.chrome?.webview;
// Quem não é contato chega com um apelido no lugar do e-mail (o servidor esconde): esse não se mostra.
function emailVisivel(e) { return e && !String(e).endsWith('@oculto.invalid') ? e : ''; }
function desktopPost(msg) { try { window.chrome.webview.postMessage(msg); } catch { /* fora do app */ } }

async function loadServerInfo() {
  if (serverInfo) return serverInfo;
  try { serverInfo = await fetch('/api/info').then(r => r.json()); } catch { serverInfo = { categorias: {}, retencaoDias: {} }; }
  return serverInfo;
}

{
  const hello = H.hello;
  H.hello = d => {
    myPeerId = d.peerId;
    iceServers = d.ice || [];
    relayDisponivel = !!d.relay && temTurnEm(iceServers);
    hello(d);
    loadServerInfo();
    afterMe();
    if (d.needTerms && (!MODO || MODO === 'lista')) termsModal();
    desktopPost({ type: 'ready', name: me.name });
  };
  const meH = H.me;
  H.me = d => { meH(d); afterMe(); };
}

function afterMe() {
  if (!me) return;
  renderList();
  renderGuardianChip();
  if (MODO === 'conversa' || MODO === 'servidor') return;
  for (const n of me.notices || []) if (!shownNotices.has(n.id)) { shownNotices.add(n.id); noticeModal(n); break; }
}

function termsModal() {
  lerTermos({
    sub: 'Atualizamos os Termos de Uso e a Política de Privacidade. Para continuar usando o MSN 2026, leia e aceite.',
    aceitar: () => send({ t: 'acceptTerms' }),
    recusar: { label: 'Sair', action: () => logout() },
  });
}

const NOTICE_TITLE = { remocao: '🚫 Conteúdo removido', vinculo: '👪 Vínculo com responsável', servidor: '🌐 Servidor fechado', contestacao: '📨 Resposta da moderação', semResponsavel: '👪 Responsável desvinculado' };
function noticeModal(n) {
  const canAppeal = n.report && ['remocao', 'vinculo', 'servidor'].includes(n.kind);
  modal({
    title: NOTICE_TITLE[n.kind] || 'Aviso',
    body: `${n.what ? `<p style="margin:0">${esc(n.what)}</p>` : ''}<p style="margin:0"><b>Motivo:</b> ${esc(n.reason)}</p>
      ${n.report ? `<p style="margin:0;color:var(--muted);font-size:12.5px">Protocolo ${esc(n.report)} · ${fmtDate(n.at)} ${fmtTime(n.at)}</p>` : ''}
      ${canAppeal ? '<p style="margin:0;color:var(--muted);font-size:12.5px">Se você acha que foi um engano, conteste. Uma pessoa vai revisar a decisão (ECA Digital, Art. 30).</p>' : ''}`,
    actions: [
      ...(canAppeal ? [{ label: 'Contestar…', action: async () => {
        closeModal();
        const text = await promptModal({ title: 'Contestar decisão', label: 'Explique por que a decisão deve ser revista', max: 2000, ok: 'Enviar contestação' });
        if (text) send({ t: 'appeal', report: n.report, text });
        send({ t: 'dismissNotice', id: n.id });
      } }] : []),
      { label: 'Entendi', cls: 'primary', action: () => { send({ t: 'dismissNotice', id: n.id }); closeModal(); } },
    ],
  });
}

async function privacyModal() {
  const info = await loadServerInfo();
  const r = info.retencaoDias || {};
  modal({
    title: '🔒 Privacidade e meus dados', wide: true,
    sub: 'Seus direitos pela LGPD (Art. 18): ver, levar e apagar seus dados quando quiser.',
    body: `<div class="priv-grid">
        <div class="priv-card"><b><span class="pc-ic">${icone('download')}</span>Baixar meus dados</b><span>Um arquivo com sua conta, contatos, mensagens que você enviou, arquivos e registros de acesso.</span><button class="btn" id="pvExport">Baixar (JSON)</button></div>
        ${info.google || me.google ? `<div class="priv-card"><b><span class="pc-ic">${icone('link')}</span>Conta Google</b><span>${me.google ? 'Ligada: você pode entrar com o Google.' : 'Ligue para entrar com um clique, sem digitar senha.'}</span>${info.google ? `<button class="btn" id="pvGoogle">${me.google ? 'Desligar' : 'Ligar Google…'}</button>` : ''}</div>` : ''}
        <div class="priv-card"><b><span class="pc-ic perigo">${icone('trash')}</span>Excluir minha conta</b><span>Apaga sua conta, suas mensagens e seus arquivos do servidor. Não dá para desfazer.</span><button class="btn danger" id="pvDelete">Excluir conta…</button></div>
      </div>
      <div class="priv-facts">
        <p><b>O que passa pelo servidor:</b> cadastro, lista de contatos, mensagens de texto, imagens, figurinhas e servidores.</p>
        <p><b>O que NÃO passa pelo servidor:</b> chamadas de voz e vídeo, compartilhamento de tela e transferência de arquivos. Eles vão direto entre os computadores (P2P).</p>
        <p><b>Por quanto tempo guardamos:</b> mensagens e imagens por ${r.mensagens ?? '—'} dias; registros de acesso por ${r.acessos ?? '—'} dias; contas sem uso há ${r.inatividade ?? '—'} dias são apagadas.</p>
        <p><b>Responsável pelos dados:</b> ${esc(info.controlador || '')}${info.contato ? ` · <b>Contato:</b> <a href="mailto:${esc(info.contato)}">${esc(info.contato)}</a>` : ''}</p>
      </div>
      <p style="margin:0"><a href="/privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a> · <a href="/termos.html" target="_blank" rel="noopener">Termos de Uso</a> · <a href="/seguranca.html" target="_blank" rel="noopener">Segurança de crianças e adolescentes</a> · <a href="/denuncia.html" target="_blank" rel="noopener">Canal de denúncia</a></p>`,
    actions: [{ label: 'Fechar', cls: 'primary' }],
    onOpen: m => {
      $('#pvExport', m).onclick = async () => {
        try {
          const res = await fetch('/api/me/dados', { headers: { Authorization: token } });
          if (!res.ok) throw new Error();
          const url = URL.createObjectURL(await res.blob());
          const a = document.createElement('a');
          a.href = url;
          a.download = 'meus-dados-msn2026.json';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
        } catch { toast({ icon: '⚠️', title: 'Não deu certo', text: 'Não consegui gerar o arquivo agora.' }); }
      };
      $('#pvDelete', m).onclick = () => deleteAccountModal();
      const gb = $('#pvGoogle', m);
      if (gb) gb.onclick = async () => {
        if (me.google) {
          const r = await fetch('/api/google/desvincular', { method: 'POST', headers: { Authorization: token } });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) return toast({ icon: '⚠️', title: 'Não deu', text: esc(d.error || 'Tente de novo.') });
          me.google = false;
          closeModal();
          return toast({ icon: '🔑', title: 'Google desligado', text: 'Agora você entra só com e-mail e senha.' });
        }
        const ligar = async (password, mm) => {
          const r = await fetch('/api/google/vincular', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: token }, body: JSON.stringify({ password }) });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) {
            if (mm) { $('#lgErr', mm).textContent = d.error || 'Tente de novo.'; return; }
            return toast({ icon: '⚠️', title: 'Não deu', text: esc(d.error || 'Tente de novo.') });
          }
          closeModal();
          abrirGoogle(d.vincular);
        };
        if (me.temSenha === false) return ligar('');
        // Pede a senha de novo: quem pegou só a sessão não consegue pendurar o próprio Google na conta.
        modal({
          title: '🔑 Ligar conta Google',
          sub: 'Por segurança, confirme sua senha. Depois o Google abre para você escolher a conta.',
          body: '<label class="field"><span>Senha</span><input id="lgPass" class="input" type="password" autocomplete="current-password"></label><p id="lgErr" class="login-err" role="alert"></p>',
          actions: [{ label: 'Cancelar' }, { label: 'Continuar', cls: 'primary', action: mm => { const pw = $('#lgPass', mm).value; if (pw) ligar(pw, mm); } }],
          onOpen: mm => {
            const i = $('#lgPass', mm);
            i.focus();
            i.onkeydown = ev => { if (ev.key === 'Enter' && i.value) { ev.preventDefault(); ligar(i.value, mm); } };
          },
        });
      };
    },
  });
}

function deleteAccountModal() {
  const run = async m => {
    const password = $('#daPass', m).value;
    if (!password) return;
    const res = await fetch('/api/me/excluir', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: token }, body: JSON.stringify(me.temSenha === false ? { confirmar: password } : { password }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast({ icon: '⚠️', title: 'Não foi excluída', text: esc(d.error || 'Tente de novo.') });
    LS.del('token'); SS.del('token'); LS.del('lastAvatar'); LS.del('lastEmail');
    manualClose = true;
    try { ws?.close(); } catch { /* ignore */ }
    closeModal();
    document.body.innerHTML = '<div class="bye"><div><h1>Conta excluída</h1><p>Seus dados foram apagados do servidor. Obrigado por ter usado o MSN 2026. 👋</p></div></div>';
  };
  modal({
    title: '🗑️ Excluir minha conta',
    sub: 'Isso apaga sua conta, suas mensagens, seus arquivos e os servidores que só você usa. Os servidores que você criou passam para outro membro. Não dá para desfazer.',
    body: `${me.temSenha === false
    ? '<label class="field"><span>Sua conta entra pelo Google. Digite <b>EXCLUIR</b> para confirmar</span><input id="daPass" class="input" type="text" autocomplete="off" spellcheck="false"></label>'
    : '<label class="field"><span>Digite sua senha para confirmar</span><input id="daPass" class="input" type="password" autocomplete="current-password"></label>'}
      <p style="margin:0;color:var(--muted);font-size:12.5px">Por lei, os registros de acesso (data, hora e IP) ficam guardados por até 6 meses e depois são apagados automaticamente.</p>`,
    actions: [{ label: 'Cancelar' }, { label: 'Excluir para sempre', cls: 'danger', action: run }],
  });
}

/* ---------------------------------------------------------- denúncias */
async function reportModal(target, label) {
  const info = await loadServerInfo();
  const cats = Object.entries(info.categorias || { outro: 'Outro motivo' });
  modal({
    title: '🚩 Denunciar', sub: `Você está denunciando ${label}. A moderação vai analisar. Quem foi denunciado não fica sabendo quem denunciou.`,
    body: `<label class="field"><span>Motivo</span><select id="rpCat" class="input">${cats.map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select></label>
      <label class="field"><span>Conte o que aconteceu (opcional)</span><textarea id="rpDesc" class="input" rows="3" maxlength="2000" style="height:auto;padding:10px"></textarea></label>
      <p class="rp-help hidden" id="rpHelp">⚠️ Se alguém corre perigo agora, ligue <b>190</b>. Para abuso sexual de crianças e adolescentes, você também pode denunciar no <b>Disque 100</b> ou em <b>new.safernet.org.br/denuncie</b>. Não envie nem guarde cópias do conteúdo.</p>`,
    actions: [{ label: 'Cancelar' }, { label: 'Enviar denúncia', cls: 'danger', action: m => { send({ t: 'report', ...target, category: $('#rpCat', m).value, desc: $('#rpDesc', m).value }); closeModal(); } }],
    onOpen: m => {
      const sel = $('#rpCat', m);
      const upd = () => $('#rpHelp', m).classList.toggle('hidden', !['abuso-sexual-infantil', 'aliciamento', 'autolesao', 'violencia'].includes(sel.value));
      sel.onchange = upd;
      upd();
    },
  });
}

// Menu do botão direito numa mensagem: reagir, copiar, denunciar.
document.addEventListener('contextmenu', e => {
  const line = e.target.closest('.m-line');
  if (!line || e.target.closest('a,button,input,textarea')) return;
  const win = line.closest('.window');
  const cv = win?._cv || win?._srv?.cv;
  if (!cv) return;
  const m = cv.messages.find(x => x.id === line.dataset.id);
  if (!m) return;
  e.preventDefault();
  const items = [{ label: 'Reagir…', icon: '😊', action: () => reactPicker(cv, m.id, line) }];
  if (!m.removed && RESPONDIVEIS.has(m.type)) items.push({ label: 'Responder', icon: '↩️', action: () => responder(cv, m) });
  if (!m.removed && ENCAMINHAVEIS.has(m.type)) items.push({ label: 'Encaminhar…', icon: '↪️', action: () => encaminhar(cv, m) });
  if (m.text && !m.removed) items.push({ label: 'Copiar texto', icon: '📋', action: () => navigator.clipboard?.writeText(m.text) });
  if (m.from !== me.email && !m.removed) items.push('-', { label: 'Denunciar mensagem…', icon: '🚩', danger: true, action: () => reportModal({ conv: cv.id, msg: m.id }, `uma mensagem de ${esc(person(m.from, cv).name)}`) });
  showMenu(e.clientX, e.clientY, items);
});

Object.assign(H, {
  msgRemoved(d) {
    const cv = getCv(d.conv);
    if (!cv) return;
    const m = cv.messages.find(x => x.id === d.msg);
    if (!m) return;
    for (const k of ['text', 'fileId', 'url', 'key', 'file']) delete m[k];
    m.removed = true;
    for (const x of cv.messages) if (x.reply?.id === m.id) x.reply = { id: m.id, from: x.reply.from, type: x.reply.type, removed: true };
    if (cv.reply === m.id) responder(cv, null);
    renderHistory(cv);
  },
  timeUp() { endSession('⏰ Seu tempo de hoje acabou', 'Esse limite foi definido pelo seu responsável na Supervisão familiar. Volte amanhã! 😊'); },
  suspended(d) { endSession('🚫 Conta suspensa', `Motivo: ${d.reason}.${serverInfo?.contato ? ` Para contestar, escreva para ${serverInfo.contato}.` : ''}`); },
  accountDeleted(d) { LS.del('token'); SS.del('token'); endSession('Conta excluída', d.motivo === 'pedido do responsável legal' ? 'Seu responsável pediu a exclusão desta conta.' : 'Esta conta foi excluída.'); },
  wards(d) { wardsCache = d.wards; if ($('#supModal')) renderWards(); },
  modPing(d) { modOpenCount = d.open; if (d.open) toast({ icon: '🛡️', title: 'Moderação', text: `${d.open} denúncia(s) aguardando análise.`, onclick: moderationModal }); },
  modList(d) { modReports = d.reports; if ($('#modModal')) renderModeration(); },
});

function endSession(title, text) {
  manualClose = true;
  try { ws?.close(); } catch { /* ignore */ }
  if (Call.room) teardownCall();
  $('#desktop').classList.add('hidden');
  $('#login').classList.remove('hidden');
  loginCard.classList.remove('busy');
  $('#loginErr').innerHTML = `<b>${esc(title)}</b><br>${esc(text)}`;
}

/* ------------------------------------------------- supervisão familiar */
let wardsCache = [];
function renderGuardianChip() {
  if (!listWin) return;
  let chip = $('#guardChip');
  if (!me.guardian) { chip?.remove(); return; }
  if (!chip) {
    chip = document.createElement('button');
    chip.id = 'guardChip';
    chip.className = 'guard-chip';
    chip.onclick = wardTransparencyModal;
    $('#meBox').after(chip);
  }
  const lim = me.supervision?.dailyMinutes;
  chip.innerHTML = `👪 Conta supervisionada por <b>${nameHtml(me.guardian.name)}</b>${lim ? ` · limite ${lim} min/dia` : ''}`;
}
function wardTransparencyModal() {
  const s = me.supervision || {};
  modal({
    title: '👪 Sua conta é supervisionada',
    body: `<p style="margin:0">Pela lei (ECA Digital), contas de quem tem até 16 anos ficam ligadas a um responsável. Seu responsável é <b>${nameHtml(me.guardian?.name)}</b>.</p>
      <p style="margin:0"><b>O que ele(a) pode ver:</b> sua lista de contatos (nomes e se são adultos), os servidores em que você está e quanto tempo você usou hoje.</p>
      <p style="margin:0"><b>O que ele(a) NÃO pode ver:</b> o conteúdo das suas conversas e chamadas.</p>
      <p style="margin:0"><b>Configurações atuais:</b> novos contatos ${s.allowContacts ? 'liberados' : 'precisam de autorização'} · servidores ${s.allowServers ? 'liberados' : 'bloqueados'} · ${s.dailyMinutes ? `limite de ${s.dailyMinutes} minutos por dia` : 'sem limite de tempo'}.</p>`,
    actions: [{ label: 'Entendi', cls: 'primary' }],
  });
}
function renderPending() {
  $('#requests').innerHTML = '';
  $('#clist').innerHTML = `<li class="pending-card">
    <div class="big">👪</div>
    <h3>Falta só um passo!</h3>
    <p>Pela lei (ECA Digital), contas de quem tem até ${serverInfo?.idadeVinculo || 16} anos precisam ser ligadas a um responsável (pai, mãe ou responsável legal).</p>
    <p>Peça para seu responsável entrar no MSN 2026 com a conta dele(a), abrir <b>☰ → Supervisão familiar</b> e digitar este código:</p>
    <div class="link-code">${esc(me.linkCode || '')}</div>
    <p class="muted">Até lá, você ainda não pode adicionar contatos nem conversar. <a href="/seguranca.html" target="_blank" rel="noopener">Saiba por quê</a></p>
  </li>`;
}

function supervisionModal() {
  send({ t: 'wards' });
  modal({
    title: '👪 Supervisão familiar', wide: true,
    sub: 'Acompanhe as contas de quem tem até 16 anos e está sob sua responsabilidade. Você não vê o conteúdo das conversas.',
    body: `<div class="row"><input id="supCode" class="input" maxlength="8" placeholder="Código que aparece na conta do(a) menor" style="flex:1;text-transform:uppercase"><button class="btn primary" id="supLink">Vincular conta</button></div>
      <div id="supModal"><div class="picker-note">Carregando…</div></div>`,
    actions: [{ label: 'Fechar', cls: 'primary' }],
    onOpen: m => {
      $('#supLink', m).onclick = () => { const code = $('#supCode', m).value.trim(); if (code) { send({ t: 'linkWard', code }); $('#supCode', m).value = ''; } };
      m.addEventListener('click', supervisionClick);
      m.addEventListener('change', supervisionChange);
    },
  });
}
function renderWards() {
  const box = $('#supModal');
  if (!box) return;
  if (!wardsCache.length) { box.innerHTML = '<div class="picker-note"><span class="big">👪</span>Nenhuma conta vinculada ainda. Quando um(a) menor criar a conta, aparece um código para você digitar acima.</div>'; return; }
  box.innerHTML = wardsCache.map(w => `
    <section class="ward" data-ward="${esc(w.email)}">
      <header><b>${nameHtml(w.name)}</b> <span class="muted">${w.age} anos · ${w.online ? '🟢 online agora' : `visto ${w.lastSeen ? `${fmtDate(w.lastSeen)} ${fmtTime(w.lastSeen)}` : 'nunca'}`} · hoje: ${w.minutesToday} min</span></header>
      <div class="ward-set">
        <label class="check"><input type="checkbox" data-set="allowContacts" ${w.supervision.allowContacts ? 'checked' : ''}> Pode adicionar contatos sem minha autorização</label>
        <label class="check"><input type="checkbox" data-set="allowServers" ${w.supervision.allowServers ? 'checked' : ''}> Pode entrar em servidores (onde há pessoas desconhecidas)</label>
        <label class="check">Limite por dia: <input type="number" class="input mini" min="0" max="1440" step="15" data-set="dailyMinutes" value="${w.supervision.dailyMinutes}"> minutos (0 = sem limite)</label>
      </div>
      ${w.approvals.length ? `<h4>Aguardando sua autorização</h4>${w.approvals.map(a => `<div class="inv-row"><span>${a.dir === 'out' ? 'Quer adicionar' : 'Quer falar com ele(a)'}: <b>${nameHtml(a.name)}</b> ${a.adult ? '<span class="tag adult">adulto</span>' : '<span class="tag">menor</span>'} <span class="muted">${esc(a.other)}</span></span><button class="btn primary" data-appr="${esc(a.id)}" data-ok="1">Autorizar</button><button class="btn" data-appr="${esc(a.id)}" data-ok="0">Recusar</button></div>`).join('')}` : ''}
      <h4>Contatos (${w.contacts.length})</h4>
      ${w.contacts.length ? w.contacts.map(c => `<div class="inv-row"><span>${nameHtml(c.name)} ${c.adult ? '<span class="tag adult">adulto</span>' : '<span class="tag">menor</span>'} <span class="muted">${esc(emailVisivel(c.email))}</span></span><button class="btn" data-rmc="${esc(c.email)}">Remover</button></div>`).join('') : '<p class="muted">Nenhum contato.</p>'}
      <h4>Servidores (${w.servers.length})</h4>
      ${w.servers.length ? w.servers.map(s => `<div class="inv-row"><span>🌐 ${esc(s.name)}</span><button class="btn" data-rms="${esc(s.id)}">Tirar do servidor</button></div>`).join('') : '<p class="muted">Nenhum servidor.</p>'}
      <div class="row" style="margin-top:10px">${w.age > 16 ? '<button class="btn" data-unlink="1">Desvincular (já tem 17)</button>' : ''}<button class="btn danger" data-delw="1">Excluir a conta…</button></div>
    </section>`).join('');
}
function supervisionClick(e) {
  const sec = e.target.closest('.ward');
  const ward = sec?.dataset.ward;
  const b = e.target.closest('button');
  if (!ward || !b) return;
  if (b.dataset.appr) send({ t: 'wardApprove', id: b.dataset.appr, ok: b.dataset.ok === '1' });
  else if (b.dataset.rmc) send({ t: 'wardRemoveContact', ward, email: b.dataset.rmc });
  else if (b.dataset.rms) send({ t: 'wardLeaveServer', ward, server: b.dataset.rms });
  else if (b.dataset.unlink) send({ t: 'unlinkWard', ward });
  else if (b.dataset.delw) {
    const w = wardsCache.find(x => x.email === ward);
    confirmModal(`Excluir a conta de <b>${nameHtml(w?.name)}</b> e todos os dados dela? Não dá para desfazer.`, 'Excluir', true).then(ok => { if (ok) send({ t: 'wardDelete', ward }); supervisionModal(); });
  }
}
function supervisionChange(e) {
  const sec = e.target.closest('.ward');
  if (!sec || !e.target.dataset.set) return;
  const get = k => $(`[data-set="${k}"]`, sec);
  send({ t: 'wardSettings', ward: sec.dataset.ward, allowContacts: get('allowContacts').checked, allowServers: get('allowServers').checked, dailyMinutes: Number(get('dailyMinutes').value) || 0 });
}

/* ----------------------------------------------------------- moderação */
let modReports = [];
let modOpenCount = 0;
const MOD_ACTIONS = {
  msg: [['remover', 'Remover mensagem'], ['suspender', 'Suspender autor']],
  user: [['suspender', 'Suspender conta'], ['vinculo', 'Exigir responsável (≤16)'], ['reativar', 'Reativar conta']],
  server: [['fechar-servidor', 'Fechar servidor'], ['suspender', 'Suspender dono']],
  externo: [],
};
function moderationModal() {
  send({ t: 'modList' });
  modal({
    title: '🛡️ Moderação', wide: true,
    sub: 'Denúncias e contestações (ECA Digital, Arts. 27 a 30). Toda decisão fica registrada e quem foi afetado é avisado com o motivo e pode contestar.',
    body: '<div id="modModal"><div class="picker-note">Carregando…</div></div>',
    actions: [{ label: 'Fechar', cls: 'primary' }],
    onOpen: m => m.addEventListener('click', e => {
      const b = e.target.closest('[data-mod]');
      if (!b) return;
      const card = b.closest('.rep');
      send({ t: 'modAction', id: card.dataset.id, action: b.dataset.mod, reason: $('.rep-reason', card).value, unfounded: b.dataset.unfounded === '1' });
    }),
  });
}
function renderModeration() {
  const box = $('#modModal');
  if (!box) return;
  if (!modReports.length) { box.innerHTML = '<div class="picker-note"><span class="big">🕊️</span>Nenhuma denúncia por enquanto.</div>'; return; }
  box.innerHTML = modReports.map(r => {
    const t = r.target || {};
    const snap = t.snapshot ? (t.snapshot.text ? esc(t.snapshot.text) : t.snapshot.fileId ? '[imagem]' : t.snapshot.url ? '[GIF]' : t.snapshot.key ? '[figurinha]' : t.snapshot.file ? `[arquivo ${esc(t.snapshot.file.name)}]` : '') : '';
    const what = t.type === 'msg' ? `Mensagem de <b>${esc(r.targetName || t.author)}</b>: “${snap}”` : t.type === 'user' ? `Conta <b>${esc(r.targetName || t.email)}</b> (${esc(t.email)})` : t.type === 'server' ? `Servidor <b>${esc(t.name)}</b>` : `Conteúdo externo: ${esc(t.conteudo || '')}`;
    const csam = r.category === 'abuso-sexual-infantil' || r.category === 'aliciamento';
    const open = r.status === 'aberta';
    const appealPending = r.appeal?.status === 'pendente';
    return `<article class="rep ${open || appealPending ? 'open' : ''}" data-id="${esc(r.id)}">
      <header><span class="tag ${csam ? 'danger' : ''}">${esc(r.categoryLabel)}</span> <span class="muted">#${esc(r.id)} · ${fmtDate(r.at)} ${fmtTime(r.at)} · por ${esc(r.byName || '?')}${r.reporter ? ` (${esc(r.reporter.relacao || 'externo')}, contato: ${esc(r.reporter.contato)})` : ''}</span> <b class="rep-st">${esc(r.status)}</b></header>
      <p>${what}</p>${r.desc ? `<p class="muted">“${esc(r.desc)}”</p>` : ''}
      ${csam ? '<p class="rp-help">⚠️ Possível abuso ou exploração sexual de menor: remova o conteúdo, preserve os dados (já preservados automaticamente) e comunique à Polícia Federal (Decreto 12.880/2026, Arts. 36-37). Depois marque como comunicado.</p>' : ''}
      ${r.appeal ? `<p class="appeal"><b>Contestação (${esc(r.appeal.status)}):</b> ${esc(r.appeal.text)}</p>` : ''}
      ${r.resolution ? `<p class="muted">Decisão: ${esc(r.resolution)}</p>` : ''}
      <div class="row"><input class="input rep-reason" placeholder="Motivo da decisão (vai para a pessoa afetada)" maxlength="500" style="flex:1">
        ${open ? (MOD_ACTIONS[t.type] || []).map(([a, l]) => `<button class="btn danger" data-mod="${a}">${l}</button>`).join('') : ''}
        ${open ? '<button class="btn" data-mod="arquivar">Arquivar</button><button class="btn" data-mod="arquivar" data-unfounded="1" title="Conta como denúncia indevida (Arts. 32-33)">Infundada</button>' : ''}
        ${csam && !r.reportedPF ? '<button class="btn" data-mod="pf">Comunicado à PF</button>' : ''}
        ${appealPending ? '<button class="btn primary" data-mod="restaurar">Aceitar contestação</button><button class="btn" data-mod="manter">Manter decisão</button>' : ''}
      </div></article>`;
  }).join('');
}

/* =========================================== ARQUIVOS DIRETOS (P2P)
   Como no MSN antigo: o arquivo vai do computador de quem envia direto para quem aceita.
   O servidor só repassa os "bilhetes" para as duas pontas se conectarem.           */
const FT = { outgoing: new Map(), pending: [], sessions: new Map(), state: new Map(), requested: new Map() };
const FT_CHUNK = 64 * 1024;
const FT_MAX = 2 * 1024 * 1024 * 1024;

function offerFile(cv, file) {
  if (file.size > FT_MAX) return toast({ icon: '⚠️', title: 'Arquivo grande demais', text: 'Envie arquivos de até 2 GB.' });
  if (!file.size) return;
  FT.pending.push({ conv: cv.id, name: file.name, size: file.size, file });
  send({ t: 'file', conv: cv.id, name: file.name, size: file.size });
}
function ftTrackOutgoing(convId, m) {
  if (m.type !== 'file' || m.from !== me.email || m.peer !== myPeerId || !m.file?.p2p) return;
  const i = FT.pending.findIndex(p => p.conv === convId && p.name === m.file.name && p.size === m.file.size);
  if (i < 0) return;
  FT.outgoing.set(m.file.id, FT.pending[i].file);
  FT.pending.splice(i, 1);
}
function ftSetState(id, st) {
  FT.state.set(id, { ...(FT.state.get(id) || {}), ...st });
  ftRefreshCard(id);
}
function ftRefreshCard(id) {
  const holders = [...convs.values(), ...[...srvWins.values()].map(sw => sw.cv)];
  for (const cv of holders) {
    const m = cv.messages?.find(x => x.type === 'file' && x.file?.id === id);
    if (!m) continue;
    const card = cv.msgsEl && $(`.filecard[data-ref="${CSS.escape(id)}"]`, cv.msgsEl);
    if (card) card.outerHTML = p2pCardHtml(cv, m);
  }
}
function p2pCardHtml(cv, m) {
  const mine = m.from === me.email;
  const st = FT.state.get(m.file.id) || {};
  const accepted = cv.fileState[m.file.id];
  const bar = pct => `<div class="ft-bar"><i style="width:${Math.round(pct * 100)}%"></i></div><span class="fs">${Math.round(pct * 100)}% · direto entre vocês</span>`;
  let body;
  if (st.phase === 'sending') body = bar(st.pct || 0);
  else if (st.phase === 'receiving') body = bar(st.pct || 0);
  else if (st.phase === 'done' && !mine) body = `<a class="btn primary" href="${st.url}" download="${esc(m.file.name)}">💾 Salvar de novo</a><span class="fs">✅ Recebido</span>`;
  else if (st.phase === 'done' && mine) body = `<span class="fs">✅ Enviado${st.count > 1 ? ` para ${st.count} pessoas` : ''}</span>`;
  else if (st.phase === 'failed') body = `<span class="fs">⚠️ ${esc(st.note || 'A transferência falhou.')}</span>${mine ? '' : `<button class="btn" data-act="ftretry" data-msg="${m.id}">Tentar de novo</button>`}`;
  else if (mine) body = FT.outgoing.has(m.file.id) ? `<span class="fs">Aguardando ${cv.group ? 'alguém' : nameHtml(person(others(cv)[0], cv).name)} aceitar… (deixe o MSN aberto)</span>` : '<span class="fs">Oferta encerrada (o arquivo só fica disponível enquanto a janela que enviou estiver aberta).</span>';
  else if (accepted === false) body = '<span class="fs">Você recusou este arquivo.</span>';
  else body = `<button class="btn primary" data-act="accept" data-msg="${m.id}">Aceitar</button><button class="btn" data-act="decline" data-msg="${m.id}">Recusar</button>`;
  return `<div class="filecard" data-ref="${esc(m.file.id)}"><span class="fi">📄</span><div style="min-width:0;flex:1">
    <div class="fn">${esc(m.file.name)}</div><div class="fs">${fmtSize(m.file.size)}${mine ? '' : ` · ${nameHtml(person(m.from, cv).name)} quer te enviar este arquivo`}</div>
    <div class="fa">${body}</div></div></div>`;
}

function ftSessionKey(id, peer) { return `${id}:${peer}`; }
function ftNewPc(id, peer, conv) {
  // Arquivo em grupo/canal (pode ser gente que não é contato): passa pela retransmissão, sem mostrar o IP.
  const pc = new RTCPeerConnection({ iceServers, iceTransportPolicy: usarRelay(!String(conv).startsWith('dm:'), iceServers) ? 'relay' : 'all' });
  pc.onicecandidate = e => { if (e.candidate) send({ t: 'ft', to: peer, conv, data: { type: 'ice', id, candidate: e.candidate } }); };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') {
      ftSetState(id, { phase: 'failed', note: 'Não foi possível conectar direto com a outra pessoa (rede muito restrita).' });
      try { pc.close(); } catch { /* ignore */ }
    }
  };
  return pc;
}

// Quem recebe: pede o arquivo para o computador de quem enviou.
function ftRequest(cv, m) {
  if (!m.peer) return ftSetState(m.file.id, { phase: 'failed', note: 'Este arquivo não está mais disponível.' });
  ftSetState(m.file.id, { phase: 'receiving', pct: 0 });
  // Só aceitamos a conexão de volta da janela que anunciou este arquivo, com o nome e o tamanho anunciados.
  FT.requested.set(m.file.id, { peer: m.peer, name: m.file.name, size: m.file.size });
  send({ t: 'ft', to: m.peer, conv: cv.id, data: { type: 'req', id: m.file.id } });
  setTimeout(() => {
    const st = FT.state.get(m.file.id);
    if (st?.phase === 'receiving' && !st.started) ftSetState(m.file.id, { phase: 'failed', note: 'Quem enviou não está com o MSN aberto agora. Peça para enviar de novo.' });
  }, 15000);
}

H.ft = async d => {
  const { data, from, conv } = d;
  if (!data?.id) return;
  const key = ftSessionKey(data.id, from);
  try {
    if (data.type === 'req') {
      const file = FT.outgoing.get(data.id);
      if (!file) return send({ t: 'ft', to: from, conv, data: { type: 'gone', id: data.id } });
      const pc = ftNewPc(data.id, from, conv);
      const dc = pc.createDataChannel('arquivo', { ordered: true });
      FT.sessions.set(key, { pc, dc });
      dc.binaryType = 'arraybuffer';
      dc.onopen = () => ftStream(data.id, dc, file).catch(() => ftSetState(data.id, { phase: 'failed', note: 'A conexão caiu no meio do envio.' }));
      dc.onmessage = e => {
        if (typeof e.data === 'string' && JSON.parse(e.data).ok) {
          const prev = FT.state.get(data.id);
          ftSetState(data.id, { phase: 'done', count: (prev?.count || 0) + 1 });
          setTimeout(() => { try { pc.close(); } catch { /* ok */ } FT.sessions.delete(key); }, 500);
        }
      };
      await pc.setLocalDescription(await pc.createOffer());
      send({ t: 'ft', to: from, conv, data: { type: 'sdp', id: data.id, description: pc.localDescription } });
    } else if (data.type === 'gone') {
      if (FT.requested.get(data.id)?.peer !== from) return;
      ftSetState(data.id, { phase: 'failed', note: 'O arquivo não está mais disponível. Peça para enviar de novo.' });
    } else if (data.type === 'sdp') {
      let s = FT.sessions.get(key);
      if (data.description?.type === 'offer') {
        if (FT.requested.get(data.id)?.peer !== from) return; // ninguém empurra arquivo sem você ter aceitado
        if (!s) { s = { pc: ftNewPc(data.id, from, conv) }; FT.sessions.set(key, s); ftReceive(data.id, s, key); }
        await s.pc.setRemoteDescription(data.description);
        await s.pc.setLocalDescription(await s.pc.createAnswer());
        send({ t: 'ft', to: from, conv, data: { type: 'sdp', id: data.id, description: s.pc.localDescription } });
      } else if (s) await s.pc.setRemoteDescription(data.description);
    } else if (data.type === 'ice') {
      const s = FT.sessions.get(key);
      if (s) await s.pc.addIceCandidate(data.candidate).catch(() => {});
    }
  } catch (err) { console.warn('ft', err); }
};

async function ftStream(id, dc, file) {
  dc.send(JSON.stringify({ name: file.name, size: file.size, type: file.type }));
  dc.bufferedAmountLowThreshold = 1 << 20;
  let off = 0;
  let last = 0;
  while (off < file.size) {
    if (dc.readyState !== 'open') throw new Error('fechou');
    if (dc.bufferedAmount > 8 << 20) await new Promise(r => { dc.onbufferedamountlow = () => { dc.onbufferedamountlow = null; r(); }; });
    const buf = await file.slice(off, off + FT_CHUNK).arrayBuffer();
    dc.send(buf);
    off += buf.byteLength;
    if (Date.now() - last > 200) { last = Date.now(); ftSetState(id, { phase: 'sending', pct: off / file.size }); }
  }
  dc.send(JSON.stringify({ done: true }));
  ftSetState(id, { phase: 'sending', pct: 1 });
}

function ftReceive(id, s, key) {
  s.pc.ondatachannel = e => {
    const dc = e.channel;
    dc.binaryType = 'arraybuffer';
    const chunks = [];
    let meta = null;
    let got = 0;
    let last = 0;
    const pedido = FT.requested.get(id) || {};
    ftSetState(id, { phase: 'receiving', pct: 0, started: true });
    const abortar = () => { ftSetState(id, { phase: 'failed', note: 'O arquivo recebido não bate com o que foi anunciado.' }); try { s.pc.close(); } catch { /* ok */ } FT.sessions.delete(key); };
    dc.onmessage = ev => {
      if (FT.state.get(id)?.phase === 'failed') return;
      if (typeof ev.data === 'string') {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return abortar(); }
        if (msg.done) {
          if (got !== pedido.size) return abortar();
          // Tipo genérico: o navegador não abre nada sozinho, só salva com o nome anunciado.
          const blob = new Blob(chunks, { type: 'application/octet-stream' });
          const url = URL.createObjectURL(blob);
          ftSetState(id, { phase: 'done', url });
          FT.requested.delete(id);
          const a = document.createElement('a');
          a.href = url;
          a.download = pedido.name || 'arquivo';
          a.click();
          dc.send(JSON.stringify({ ok: true }));
          setTimeout(() => { try { s.pc.close(); } catch { /* ok */ } FT.sessions.delete(key); }, 1000);
        } else meta = msg;
        return;
      }
      got += ev.data.byteLength;
      if (got > pedido.size) return abortar();
      chunks.push(ev.data);
      if (meta && Date.now() - last > 200) { last = Date.now(); ftSetState(id, { phase: 'receiving', pct: got / pedido.size }); }
    };
  };
}

/* ------------------------------------------------ ponte com o app de PC */
// No app de desktop (MSN2026.exe), as notificações viram balões na bandeja do Windows.
{
  const notify = desktopNotify;
  desktopNotify = (title, body, tag, onclick) => {
    title = nomeLimpo(title);
    if (isDesktopApp()) { if (!document.hasFocus()) desktopPost({ type: 'notify', title, body }); return; }
    notify(title, body, tag, onclick);
  };
  const title = updateTitle;
  let lastBadge = -1;
  updateTitle = () => {
    title();
    if (!isDesktopApp()) return;
    const n = [...convs.values()].reduce((a, c) => a + (c.unread || 0), 0);
    if (n !== lastBadge) { lastBadge = n; desktopPost({ type: 'badge', count: n }); if (n && !document.hasFocus()) desktopPost({ type: 'attention' }); }
  };
}

/* ======================================================= JANELAS DO APP
   No app de Windows o MSN funciona como o original: a lista de contatos numa janela
   estreita e cada conversa/servidor na sua própria janela do Windows.
   ?app=lista     → só a lista (maximizada vira a "visão completa", com Novidades)
   ?app=conversa  → uma conversa ocupando a janela inteira
   ?app=servidor  → um servidor ocupando a janela inteira                       */
let abertasNativas = new Set();
const novidades = [];
const janelaNativa = (tipo, id, fundo = false, extra = '') => desktopPost({ type: 'janela', tipo, id, fundo, extra });

window.chrome?.webview?.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'janelas') abertasNativas = new Set(d.abertas || []);
  if (d.type === 'atender' && MODO === 'conversa') { const cv = convs.get(MODO_ID); if (cv && Call.room !== 'conv:' + cv.id) startConvCall(cv, !!d.video); }
  if (d.type === 'wink' && MODO === 'conversa') tocarWink(d.wink);
  if (d.type === 'tremerAgora' && MODO === 'conversa') { const cv = convs.get(MODO_ID); if (cv) shake(cv.win); desktopPost({ type: 'tremer', tela: telaInteira() }); }
  // Status escolhido no menu da bandeja
  if (d.type === 'status' && MODO === 'lista' && me && ['online', 'busy', 'away', 'invisible'].includes(d.status)) setStatus(d.status);
});
// A bandeja mostra quem está conectado e o status atual.
if (MODO === 'lista') {
  const rm = renderMe;
  let ultimoPerfil = '';
  renderMe = (...a) => {
    rm(...a);
    if (!me) return;
    const p = JSON.stringify({ type: 'perfil', nome: nomeLimpo(me.name || '').replace(/\([^)]{0,3}\)/g, '').trim(), status: me.status });
    if (p !== ultimoPerfil) { ultimoPerfil = p; desktopPost(JSON.parse(p)); }
  };
}

if (MODO) {
  // Contas de outras janelas usam o mesmo login: no app, a sessão fica sempre guardada.
  $('#lfRemember').checked = true;
  $('#lfRemember').closest('label').classList.add('hidden');
}

{
  const hello = H.hello;
  H.hello = d => {
    const first = !initialized;
    hello(d);
    if (!first) return;
    if (MODO === 'conversa' && !conversaPedidaCedo) send({ t: 'open', id: MODO_ID, focus: true });
    conversaPedidaCedo = false;
    if (MODO === 'servidor') { openServer(MODO_ID); janelaPronta(); }
    if (MODO === 'lista') { montarNovidades(); vistaCompleta(); janelaPronta(); }
  };
  const contact = H.contact;
  H.contact = d => {
    const prev = contacts.get(d.contact?.email);
    contact(d);
    if (MODO === 'lista') novidadeContato(prev, d.contact);
  };
  const voice = H.voiceState;
  H.voiceState = d => {
    const s = servers.get(d.server);
    const antes = new Set((s?.voice?.[d.channel] || []).map(p => p.email));
    voice(d);
    if (MODO !== 'lista' || !s) return;
    const canal = s.channels.find(c => c.id === d.channel);
    for (const p of d.participants) {
      if (!antes.has(p.email) && p.email !== me.email) addNovidade(p.email, `entrou na sala de voz <b>🔊 ${esc(canal?.name || '')}</b> em ${esc(s.name)}`, () => openServer(s.id));
    }
    renderNovidades();
  };
  const server = H.server;
  H.server = d => { server(d); if (MODO === 'lista') renderNovidades(); };
  const gone = H.serverGone;
  H.serverGone = d => { gone(d); if (MODO === 'servidor' && d.id === MODO_ID) setTimeout(() => desktopPost({ type: 'fechar' }), d.reason ? 2500 : 0); };
  const ring = H.ring;
  H.ring = d => {
    if (MODO === 'servidor') return;
    if (MODO === 'conversa' && d.conv !== MODO_ID) return;
    if (MODO === 'lista' && abertasNativas.has(d.conv)) return; // a janela da conversa já toca
    ring(d);
  };
  const conv = H.conv;
  H.conv = d => {
    // Na janela de um servidor, o histórico dos canais dele tem que passar (antes ficava em "Carregando…").
    const canalDaqui = MODO === 'servidor' && d.conv.id.startsWith(`ch:${MODO_ID}:`);
    if (!canalDaqui && (MODO === 'lista' || MODO === 'servidor' || (MODO === 'conversa' && d.conv.id !== MODO_ID && !d.conv.id.startsWith('ch:')))) {
      if (!d.conv.id.startsWith('ch:') && (d.reveal || d.focus)) janelaNativa('conversa', d.conv.id, !d.focus);
      return;
    }
    const nova = MODO === 'conversa' && !convs.has(d.conv.id);
    conv(d);
    if (nova) aoAbrirConversa();
    if (MODO === 'conversa' && d.conv.id === MODO_ID) janelaPronta();
  };
  const msg = H.msg;
  H.msg = d => {
    const id = d.conv.id;
    if (MODO === 'conversa' && id !== MODO_ID) return;
    if (MODO === 'servidor' && !id.startsWith(`ch:${MODO_ID}:`)) return;
    if (MODO === 'lista' && !id.startsWith('ch:')) return mensagemNaLista(id, d.m);
    msg(d);
  };
}

// Na lista: mensagem de uma conversa sem janela aberta → toca, avisa e abre a janela "por trás".
function mensagemNaLista(id, m) {
  ftTrackOutgoing(id, m);
  if (m.from === me.email || abertasNativas.has(id) || !COUNTABLE.has(m.type)) return;
  const p = person(m.from);
  if (m.type === 'nudge') Sound.play('nudge'); else Sound.play('msg');
  const extra = m.type === 'nudge' ? 'tremer=1' : m.type === 'wink' ? `wink=${m.wink}` : '';
  janelaNativa('conversa', id, true, extra);
  desktopNotify(`${p.name} diz:`, m.type === 'text' ? m.text.slice(0, 120) : preview(m).replace(/<[^>]+>/g, ''), id);
}

// Na janela da conversa: parâmetros vindos de quem abriu (atender chamada, tremer, wink).
let aoAbrirFeito = false;
function aoAbrirConversa() {
  if (aoAbrirFeito) return;
  aoAbrirFeito = true;
  const cv = convs.get(MODO_ID);
  if (!cv) return;
  const q = new URLSearchParams(location.search);
  if (q.get('atender')) startConvCall(cv, q.get('atender') === 'video');
  if (q.get('tremer')) { shake(cv.win); desktopPost({ type: 'tremer', tela: telaInteira() }); }
  if (q.get('wink') && winkValido(q.get('wink'))) tocarWink(q.get('wink'));
}

function tituloJanela() {
  if (MODO === 'conversa') {
    const cv = convs.get(MODO_ID);
    if (!cv) return 'Conversa — MSN 2026';
    const nome = cv.group ? others(cv).map(e => person(e, cv).name).join(', ') : person(others(cv)[0], cv).name;
    return `${nomeLimpo(nome)} — Conversa`;
  }
  if (MODO === 'servidor') return `${servers.get(MODO_ID)?.name || 'Servidor'} — MSN 2026`;
  return '';
}

// ------------------------------------------------ visão completa (Novidades)
function vistaCompleta() {
  const cheia = MODO === 'lista' && innerWidth >= 860;
  document.documentElement.classList.toggle('vista-completa', cheia);
  if (cheia) renderNovidades();
}
addEventListener('resize', vistaCompleta);

function montarNovidades() {
  if ($('#novidades')) return;
  const el = document.createElement('aside');
  el.id = 'novidades';
  el.innerHTML = `<header class="nv-head"><div class="nv-hi"></div><div class="nv-acoes">
      <button class="btn" data-nv="add">➕ Adicionar contato</button><button class="btn" data-nv="srv">🌐 Criar servidor</button><button class="btn" data-nv="priv">🔒 Privacidade</button></div></header>
    <div class="nv-cols"><section class="nv-card"><h3>O que há de novo</h3><ul class="nv-feed"></ul></section>
    <section class="nv-card"><h3>Agora nos servidores</h3><div class="nv-srv"></div></section></div>`;
  $('#desktop').append(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-nv]');
    if (b) return ({ add: addContactModal, srv: createServerModal, priv: privacyModal })[b.dataset.nv]?.();
    const it = e.target.closest('[data-i]');
    if (it) novidades[+it.dataset.i]?.acao?.();
    const s = e.target.closest('[data-srv]');
    if (s) openServer(s.dataset.srv);
  });
  // Começa com o que os contatos online estão dizendo agora (como o feed do Messenger).
  for (const c of contacts.values()) {
    if (c.status === 'offline' || c.blocked) continue;
    if (c.music) addNovidade(c.email, `está ouvindo <b>🎵 ${esc(c.music)}</b>`, null, 0);
    else if (c.pm) addNovidade(c.email, `diz: “${nameHtml(c.pm)}”`, null, 0);
  }
}

function addNovidade(email, html, acao, ts = Date.now()) {
  novidades.unshift({ email, html, ts, acao: acao || (() => openChat(email)) });
  if (novidades.length > 60) novidades.length = 60;
}

function novidadeContato(prev, c) {
  if (!c || c.blocked || c.pending) return;
  if (prev && prev.status === 'offline' && c.status !== 'offline') addNovidade(c.email, 'acabou de entrar.');
  if (prev && c.pm && c.pm !== prev.pm) addNovidade(c.email, `mudou a mensagem pessoal: “${nameHtml(c.pm)}”`);
  if (prev && c.music && c.music !== prev.music) addNovidade(c.email, `está ouvindo <b>🎵 ${esc(c.music)}</b>`);
  if (prev && c.avatar && c.avatar !== prev.avatar) addNovidade(c.email, 'trocou a imagem de exibição.');
  renderNovidades();
}

function renderNovidades() {
  const el = $('#novidades');
  if (!el || !document.documentElement.classList.contains('vista-completa') || !me) return;
  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const online = [...contacts.values()].filter(c => c.status !== 'offline' && !c.blocked).length;
  $('.nv-hi', el).innerHTML = `${dpHtml(me, 'md')}<div><h2>Olá, ${nameHtml(me.name)}!</h2><p>${esc(hoje)} · ${online} ${online === 1 ? 'contato online' : 'contatos online'}</p></div>`;
  $('.nv-feed', el).innerHTML = novidades.length ? novidades.map((n, i) => {
    const p = person(n.email);
    return `<li data-i="${i}" tabindex="0">${dpHtml(p, 'sm')}<div><b>${nameHtml(p.name)}</b> ${n.html}${n.ts ? `<time>${tempoAtras(n.ts)}</time>` : ''}</div></li>`;
  }).join('') : '<li class="nv-vazio">Quando seus contatos entrarem, mudarem a mensagem pessoal ou a música, aparece aqui. 🙂</li>';
  const lista = [...servers.values()];
  $('.nv-srv', el).innerHTML = lista.length ? lista.map(s => {
    const voz = Object.entries(s.voice || {}).filter(([, l]) => l.length);
    return `<button class="nv-srv-item" data-srv="${esc(s.id)}"><span class="srv-ico sm" style="--acc:${accentCss(s.accent)}">${srvIconHtml(s)}</span>
      <span class="ci"><b>${esc(s.name)}</b><small>🟢 ${onlineCount(s)} online${voz.length ? ' · ' + voz.map(([cid, l]) => `🔊 ${l.length} em ${esc(s.channels.find(c => c.id === cid)?.name || '')}`).join(' · ') : ''}</small></span></button>`;
  }).join('') : '<p class="nv-vazio">Você ainda não está em nenhum servidor.</p>';
}

function tempoAtras(ts) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  return fmtTime(ts);
}
setInterval(() => { if (MODO === 'lista') renderNovidades(); }, 60000);

/* ============================================== APARÊNCIA WLM (app de Windows)
   Janela pequena como o Windows Live Messenger: login com a silhueta, checkboxes
   "Lembrar-me / Lembrar minha senha / Entrar automaticamente", lista em linha única
   agrupada por status e a fileira de ícones embaixo do perfil.                    */
const SILHUETA = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#e3e9f0'/><stop offset='1' stop-color='#c3ccd7'/></linearGradient></defs><rect width='120' height='120' fill='url(#g)'/><circle cx='60' cy='46' r='21' fill='#fff' opacity='.95'/><path d='M20 116c3-25 20-40 40-40s37 15 40 40z' fill='#fff' opacity='.95'/></svg>");
let sessaoSalva = false;

if (MODO === 'lista') {
  if (!LS.get('temaAppDefinido', false)) { applyTheme('light'); LS.set('temaAppDefinido', true); }
  const lembrarEmail = LS.get('lembrarEmail', true);
  const lembrarSenha = LS.get('lembrarSenha', true);
  const auto = LS.get('autoEntrar', false);
  $('#lfLembrarEmail').checked = lembrarEmail;
  $('#lfLembrarSenha').checked = lembrarSenha;
  $('#lfAuto').checked = auto;
  if (!lembrarEmail) { $('#lfEmail').value = ''; LS.del('lastEmail'); LS.del('lastAvatar'); }
  if (!LS.get('lastAvatar', null)) $('#loginDp').innerHTML = `<img src="${SILHUETA}" alt="">`;
  // "Lembrar minha senha": a senha não é guardada; o que fica salvo é a sessão (token) neste PC.
  if (!lembrarSenha) { LS.del('token'); token = null; }
  else if (token && !auto) sessaoSalva = true;
  $('#lfPass').placeholder = sessaoSalva ? 'Senha salva — clique em Entrar' : '';
  $('#lfAuto').addEventListener('change', e => { if (e.target.checked) $('#lfLembrarSenha').checked = true; });
  $('#lfLembrarSenha').addEventListener('change', e => { if (!e.target.checked) $('#lfAuto').checked = false; });
  $('#loginAjuda').onclick = e => menuAt(e.currentTarget, [
    { label: 'Política de Privacidade', icon: '🔒', action: () => open('/privacidade.html') },
    { label: 'Termos de Uso', icon: '📜', action: () => open('/termos.html') },
    { label: 'Segurança de crianças e adolescentes', icon: '👪', action: () => open('/seguranca.html') },
    { label: 'Canal de denúncia', icon: '🚩', action: () => open('/denuncia.html') },
    '-',
    { label: 'Sobre o MSN 2026', icon: 'ℹ️', action: aboutModal },
  ]);
  $('#lkCriar').onclick = () => setRegMode(true);
  $('#lkJaTenho').onclick = () => setRegMode(false);
  $('#lkEsqueci').onclick = async () => {
    const info = await loadServerInfo();
    modal({ title: 'Esqueceu sua senha?', body: `<p style="margin:0">Peça para quem cuida do servidor redefinir sua senha${info.contato ? `: <a href="mailto:${esc(info.contato)}">${esc(info.contato)}</a>` : '.'}</p>`, actions: [{ label: 'OK', cls: 'primary' }] });
  };
}

function salvarPrefsLogin() {
  if (MODO !== 'lista') return;
  LS.set('lembrarEmail', $('#lfLembrarEmail').checked);
  LS.set('lembrarSenha', $('#lfLembrarSenha').checked);
  LS.set('autoEntrar', $('#lfAuto').checked);
  if (!$('#lfLembrarEmail').checked) setTimeout(() => { LS.del('lastEmail'); LS.del('lastAvatar'); }, 4000);
}

/* ------------------------------------------------ Entrar com o Google */
// No navegador vai direto. No app do Windows, o .exe abre o navegador do sistema (o Google bloqueia login
// dentro de WebView) e devolve um ticket de uso único, que aqui vira a sessão.
function abrirGoogle(vincular = '') {
  if (isDesktopApp()) {
    desktopPost({ type: 'google', vincular });
    return toast({ icon: '🔑', title: 'Continue no navegador', text: 'Abri o login do Google no seu navegador. Depois é só voltar para cá.' });
  }
  location.href = '/api/google/inicio' + (vincular ? '?vincular=' + encodeURIComponent(vincular) : '');
}
async function trocarGoogle(ticket, n = '') {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(ticket || '')) return;
  if (!me) { loginCard.classList.add('busy'); $('#loginErr').textContent = ''; }
  let r, d;
  try {
    r = await fetch('/api/google/trocar', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: JSON.stringify(n ? { ticket, n } : { ticket }) });
    d = await r.json().catch(() => ({}));
  } catch { return me ? null : loginError('Não foi possível falar com o servidor.'); }
  if (!r.ok) return me ? toast({ icon: '⚠️', title: 'Google', text: esc(d.error || 'Não deu certo.') }) : loginError(d.error || 'Não deu certo.');
  if (d.vinculado) {
    if (me) me.google = true;
    loginCard.classList.remove('busy');
    return toast({ icon: '🔑', title: 'Google ligado', text: 'Da próxima vez é só clicar em “Entrar com o Google”.' });
  }
  if (d.pendente) { loginCard.classList.remove('busy'); return concluirGoogle(d); }
  if (d.token) entrouCom(d);
}
const slugLocal = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_.]+/g, '').replace(/^[._]+|[._]+$/g, '').slice(0, 16);
function concluirGoogle(p) {
  const v = { nome: p.nome || '', nick: p.nick ?? slugLocal(p.nome || p.email.split('@')[0]), birth: p.birth || '', termos: !!p.termos };
  const ler = m => {
    Object.assign(v, { nome: $('#gcNome', m).value, nick: $('#gcNick', m).value, birth: $('#gcBirth', m).value });
    lerTermos({ aceitar: () => concluirGoogle({ ...p, ...v, termos: true }), recusar: () => concluirGoogle({ ...p, ...v, termos: false }) });
  };
  const run = async (m, b) => {
    const name = $('#gcNome', m).value.trim();
    const nick = slugLocal($('#gcNick', m).value);
    const birth = $('#gcBirth', m).value;
    const err = t => { $('#gcErr', m).textContent = t; };
    if (!name) return err('Escolha um nome de exibição.');
    if (nick.length < 2) return err('O nick precisa de pelo menos 2 letras ou números.');
    if (!birth) return err('Informe sua data de nascimento.');
    if (!$('#gcTermos', m).checked) return ler(m);
    b.disabled = true;
    try {
      const r = await fetch('/api/google/concluir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pendente: p.pendente, name, nick, birth, terms: true }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { b.disabled = false; return err(d.error || 'Não deu certo.'); }
      closeModal();
      entrouCom(d);
    } catch { b.disabled = false; err('Não foi possível falar com o servidor.'); }
  };
  modal({
    title: '👋 Quase lá!',
    sub: `Entrando como <b>${esc(p.email)}</b>. Só falta escolher como seus amigos vão te ver.`,
    body: `<label class="field"><span>Nome de exibição</span><input id="gcNome" class="input" maxlength="80" autocomplete="nickname" value="${esc(v.nome)}"></label>
      <label class="field"><span>Seu nick (vira o código que você passa para os amigos)</span>
        <span class="gc-nick"><input id="gcNick" class="input" maxlength="16" spellcheck="false" autocapitalize="off" value="${esc(v.nick)}"><em>#0000</em></span></label>
      <label class="field"><span>Data de nascimento</span><input id="gcBirth" class="input" type="date" autocomplete="bday" max="2100-12-31" value="${esc(v.birth)}">
        <small class="hint">Quem tem até 16 anos precisa de um responsável vinculado (ECA Digital).</small></label>
      <div class="termos-box"><label class="check"><input id="gcTermos" type="checkbox" ${v.termos ? 'checked' : ''}> <span>Li e aceito os Termos de Uso e a Política de Privacidade</span></label>
        <button type="button" class="link" id="gcLer">Ler os termos aqui (2 min)</button></div>
      <p id="gcErr" class="login-err" role="alert"></p>`,
    actions: [{ label: 'Cancelar' }, { label: 'Criar conta e entrar', cls: 'primary', action: run }],
    onOpen: m => {
      $('#gcLer', m).onclick = () => ler(m);
      const n = $('#gcNick', m);
      n.oninput = () => { const s = slugLocal(n.value); if (s !== n.value) n.value = s; };
      (v.nome ? $('#gcBirth', m) : $('#gcNome', m)).focus();
    },
  });
}
$('#googleBtn').onclick = () => abrirGoogle();
loadServerInfo().then(i => { $('#googleWrap').hidden = !i?.google; });
{
  const m = location.hash.match(/google=([A-Za-z0-9_-]+)/);
  if (m) {
    history.replaceState(null, '', location.pathname + location.search);
    setTimeout(() => trocarGoogle(m[1]), 0);
  }
}
window.chrome?.webview?.addEventListener('message', e => {
  if (e.data?.type === 'googleTicket') trocarGoogle(String(e.data.ticket || ''), String(e.data.n || ''));
  if (e.data?.type === 'googleErro') toast({ icon: '⚠️', title: 'Google', text: esc(e.data.texto || 'O login não terminou.') });
});

// Linha única como no Messenger: ícone de status, "Nome - mensagem pessoal".
function contactRowCompacto(c) {
  const st = c.blocked ? 'offline' : c.status;
  const n = naoLidasDe(c.email);
  const extra = c.music ? `🎵 ${esc(c.music)}` : c.pm ? nameHtml(c.pm) : '';
  const stLabel = c.pending ? ' (pendente)' : st !== 'online' && st !== 'offline' ? ` (${STATUS[st]})` : '';
  return `<li class="contact compacto ${st === 'offline' ? 'offline' : ''} ${c.blocked ? 'blocked' : ''}" data-email="${esc(c.email)}" tabindex="0" title="${esc(nomeLimpo(c.name))}${emailVisivel(c.email) ? ` <${esc(c.email)}>` : ''}">
    <span class="buddy st-${stClass(st)}"></span><span class="linha"><span class="cn">${nameHtml(c.name)}${esc(stLabel)}</span>${extra ? `<span class="cp"> - ${extra}</span>` : ''}</span>${bolinhaNaoLidas(n)}</li>`;
}

/* -------- Mensagens não lidas por contato (bolinha vermelha com o número, como notificação).
   O servidor conta e avisa todas as janelas da pessoa ('unread'); a lista mostra na linha do contato. */
const naoLidasSrv = new Map();
const naoLidasDe = email => {
  if (!me) return 0;
  const id = dmIdLocal(me.email, email);
  return Math.max(naoLidasSrv.get(id) || 0, convs.get(id)?.unread || 0);
};
const bolinhaNaoLidas = n => (n ? `<span class="nao-lidas" aria-label="${n} ${n === 1 ? 'mensagem nova' : 'mensagens novas'}">${n > 99 ? '99+' : n}</span>` : '');
{
  const hello = H.hello;
  H.hello = d => {
    naoLidasSrv.clear();
    for (const [id, n] of Object.entries(d.unread || {})) naoLidasSrv.set(id, n);
    hello(d);
  };
  let espera = null;
  H.unread = d => {
    if (!d.conv) return;
    if (d.n) naoLidasSrv.set(d.conv, d.n); else naoLidasSrv.delete(d.conv);
    // Mensagem que chega com a conversa já aberta e em foco é lida na hora: espera um instante
    // antes de acender a bolinha, para ela não piscar à toa.
    clearTimeout(espera);
    espera = setTimeout(renderList, d.n ? 700 : 0);
  };
}

// Fileira de ícones embaixo do perfil (como a barra do Messenger).
function montarIcones() {
  if (!listWin || $('.lista-icones', listWin)) return;
  const bar = document.createElement('div');
  bar.className = 'lista-icones';
  const itens = [
    ['add', '👤', 'Adicionar um contato'], ['grupo', '📁', 'Criar um grupo'], ['srv', '🌐', 'Servidores'],
    ['dp', '🖼️', 'Imagem de exibição'], ['cena', '🎨', 'Cena'], ['fonte', '🔤', 'Fonte das mensagens'],
    ['som', Sound.on ? '🔊' : '🔇', 'Sons'], ['priv', '🔒', 'Privacidade e meus dados'], ['menu', '⚙️', 'Opções'],
  ];
  bar.innerHTML = itens.map(([k, i, t]) => `<button data-ic="${k}" title="${t}" aria-label="${t}">${i}</button>`).join('');
  $('#meBox', listWin).after(bar);
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-ic]');
    if (!b) return;
    const acao = {
      add: addContactModal, grupo: createGroupModal, dp: dpModal, cena: accentModal, fonte: fontModal, priv: privacyModal,
      menu: () => mainMenu(b),
      som: () => { Sound.on = !Sound.on; LS.set('sound', Sound.on); b.textContent = Sound.on ? '🔊' : '🔇'; },
      srv: () => {
        const on = $('.list-tabs [data-tab="servers"]', listWin).classList.contains('on');
        $(`.list-tabs [data-tab="${on ? 'contacts' : 'servers'}"]`, listWin).click();
      },
    }[b.dataset.ic];
    acao?.();
  });
  $('#search').placeholder = 'Localizar um contato…';
  if (LS.get('listTab', 'contacts') === 'servers') { const ic = $('[data-ic="srv"]', bar); ic.classList.add('on'); ic.title = 'Voltar para os contatos'; }
}

{
  const hello = H.hello;
  H.hello = d => { hello(d); if (MODO === 'lista') montarIcones(); };
}

/* =================================================== VISUAL 2026 (liquid glass)
   Barra de título própria em vidro, ícones de traço fino e o vidro do Windows 11
   por trás (quando o app consegue: ?vidro=1).                                   */
const VIDRO = new URLSearchParams(location.search).get('vidro') === '1';
if (MODO) document.documentElement.classList.add(VIDRO ? 'vidro' : 'sem-vidro');

// Ícones de traço (desenho próprio, 24×24, cor = texto)

// Troca os emojis das barras por ícones de traço (só no app).
const ICONES_ACAO = { ink: 'brush', call: 'phone', video: 'video', invite: 'users', file: 'clip', image: 'image', meme: 'meme', block: 'ban', leave: 'exit', emo: 'smile', wink: 'wink', sticker: 'sticker', nudge: 'nudge', gif: 'gif', font: 'type' };
function iconizar(root) {
  if (!root) return;
  for (const b of $$('.chat-tools [data-act]', root)) { const ico = $('.ico', b); if (ico && ICONES_ACAO[b.dataset.act]) ico.innerHTML = icone(ICONES_ACAO[b.dataset.act]); }
  for (const b of $$('.compose-tools [data-act]', root)) if (ICONES_ACAO[b.dataset.act]) b.innerHTML = icone(ICONES_ACAO[b.dataset.act]);
  const SRV = { invite: 'link', members: 'users', back: 'menu' };
  for (const b of $$('.srv-ch-head [data-s]', root)) if (SRV[b.dataset.s]) b.innerHTML = icone(SRV[b.dataset.s]);
}
{
  const cc = createConv;
  createConv = conv => { const cv = cc(conv); iconizar(cv.win); return cv; };
  const bs = buildServerWin;
  buildServerWin = s => { const sw = bs(s); iconizar(sw.win); return sw; };
}

// Barra de título própria (no lugar da barra branca do Windows)
if (MODO) {
  const bar = document.createElement('header');
  bar.id = 'barraTitulo';
  bar.innerHTML = `<div class="bt-marca"><img src="logo.svg" alt=""><span class="bt-titulo">MSN</span></div>
    <div class="bt-botoes"><button data-j="minimizar" title="Minimizar" aria-label="Minimizar">${icone('min')}</button><button data-j="maximizar" title="Maximizar" aria-label="Maximizar">${icone('max')}</button><button data-j="fecharJanela" class="bt-fechar" title="Fechar" aria-label="Fechar">${icone('close')}</button></div>`;
  document.body.prepend(bar);
  bar.addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (b) desktopPost({ type: b.dataset.j }); });
  // Plano B caso a região de arrastar nativa não esteja disponível
  bar.addEventListener('mousedown', e => { if (e.button === 0 && !e.target.closest('button')) desktopPost({ type: 'arrastar' }); });
  bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) desktopPost({ type: 'maximizar' }); });
  // Bordas invisíveis para redimensionar (no lugar da borda cinza do Windows)
  const bordas = document.createElement('div');
  bordas.id = 'bordas';
  bordas.innerHTML = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'].map(l => `<i data-lado="${l}"></i>`).join('');
  document.body.append(bordas);
  bordas.addEventListener('mousedown', e => { const l = e.target.dataset.lado; if (l && e.button === 0) { e.preventDefault(); desktopPost({ type: 'redimensionar', lado: l }); } });
  const syncMax = () => {
    const max = innerWidth >= screen.availWidth - 4 && innerHeight >= screen.availHeight - 4;
    document.documentElement.classList.toggle('maximizada', max);
    $('[data-j="maximizar"]', bar).innerHTML = icone(max ? 'restore' : 'max');
  };
  addEventListener('resize', syncMax);
  syncMax();
  const t = updateTitle;
  updateTitle = () => {
    t();
    const titulo = MODO === 'lista' ? 'MSN' : document.title.replace(/ — (Conversa|MSN 2026)$/, '');
    const el = $('.bt-titulo', bar);
    if (el.textContent !== titulo) el.textContent = titulo;
  };
  const avisaTema = () => desktopPost({ type: 'tema', escuro: isDark(), vidro: document.documentElement.dataset.estilo !== 'solido' });
  const at = applyTheme;
  applyTheme = tt => { at(tt); avisaTema(); };
  const ae = applyEstilo;
  applyEstilo = e => { ae(e); avisaTema(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', avisaTema);
  avisaTema();
}

// Na lista: ícones de traço na fileira de baixo do perfil e nos botões da busca.
{
  const mi = montarIcones;
  montarIcones = () => {
    mi();
    if (!listWin) return;
    const mapa = { add: 'userPlus', grupo: 'folderPlus', srv: 'globe', dp: 'image', cena: 'palette', fonte: 'type', som: Sound.on ? 'volume' : 'mute', priv: 'lock', menu: 'sliders' };
    for (const b of $$('.lista-icones [data-ic]', listWin)) {
      b.innerHTML = icone(mapa[b.dataset.ic]);
      if (b.dataset.ic === 'som') b.addEventListener('click', e => { e.stopPropagation(); Sound.on = !Sound.on; LS.set('sound', Sound.on); b.innerHTML = icone(Sound.on ? 'volume' : 'mute'); });
    }
    $('#addBtn').innerHTML = icone('plus');
    $('#moreBtn').innerHTML = icone('menu');
  };
}

/* ------------------------------------------------------------- início */
if ((MODO === 'conversa' || MODO === 'servidor') && !token) desktopPost({ type: 'fechar' });
if (MODO === 'tela') {
  // Camada de efeitos do app de Windows: só toca winks (não entra na conta, não conecta).
  window.chrome?.webview?.addEventListener('message', e => {
    if (e.data?.type !== 'wink' || !winkValido(e.data.key)) return;
    playWink(e.data.key, e.data.token);
    const L = $('#winkLayer');
    const inicio = Date.now();
    clearInterval(L._fim);
    L._fim = setInterval(() => {
      if (Date.now() - inicio > 600 && !L.childElementCount) { clearInterval(L._fim); desktopPost({ type: 'telaFim' }); }
    }, 250);
  });
  desktopPost({ type: 'telaPronta' });
} else if (token && !sessaoSalva) {
  loginCard.classList.add('busy');
  wantStatus = LS.get('lastStatus', 'online');
  connect();
} else if (!isCoarse()) {
  ($('#lfEmail').value ? $('#lfPass') : $('#lfEmail')).focus();
}
// Lista do app sem entrar sozinha: a tela de login é a primeira tela de verdade, já pode aparecer.
if (MODO === 'lista' && !(token && !sessaoSalva)) janelaPronta();

/* ======================================================= ATUALIZAÇÕES
   App de Windows: o .exe avisa (type 'atualizacao') quando o servidor tem versão nova → barra
   "Atualizar agora" na lista. Navegador/web: se o app web mudou no servidor depois de uma
   reconexão, oferece recarregar a página.                                                     */
function barraAtualizacao(texto, botao, acao) {
  let b = $('#barraAtualizacao');
  if (!b) {
    b = document.createElement('div');
    b.id = 'barraAtualizacao';
    b.setAttribute('role', 'status');
    document.body.append(b);
  }
  b.innerHTML = `<span class="ba-ico">${iconeDe('🔄')}</span><span class="ba-txt">${esc(texto)}</span><button type="button" class="ba-btn">${esc(botao)}</button><button type="button" class="ba-x" title="Depois" aria-label="Depois">✕</button>`;
  b.querySelector('.ba-btn').onclick = () => acao(b);
  b.querySelector('.ba-x').onclick = () => b.remove();
  return b;
}
window.chrome?.webview?.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'atualizacao' && MODO === 'lista') {
    barraAtualizacao('Tem versão nova do MSN!', 'Atualizar agora', b => {
      b.classList.add('ocupada');
      b.querySelector('.ba-txt').textContent = 'Baixando a versão nova… o MSN reabre sozinho.';
      b.querySelector('.ba-btn').disabled = true;
      desktopPost({ type: 'atualizar' });
    });
  }
  if (d.type === 'atualizacaoFim' && MODO === 'lista') {
    const b = $('#barraAtualizacao');
    if (b) { b.classList.remove('ocupada'); b.querySelector('.ba-btn').disabled = false; b.querySelector('.ba-txt').textContent = 'Tem versão nova do MSN!'; }
    toast({ icon: 'ℹ️', title: 'Atualização', text: esc(d.motivo || 'Não deu para atualizar agora.') });
  }
});
{
  let versaoWebVista = '';
  const hello = H.hello;
  H.hello = d => {
    hello(d);
    if (!d.versaoWeb) return;
    if (versaoWebVista && d.versaoWeb !== versaoWebVista && !$('#barraAtualizacao')) {
      barraAtualizacao('O MSN foi atualizado.', 'Recarregar', () => location.reload());
    }
    versaoWebVista = d.versaoWeb;
  };
}
