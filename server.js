'use strict';
/*
 * MSN 2026 — servidor
 * HTTP (arquivos estáticos + API) e WebSocket (presença e mensagens em tempo real).
 * Os dados ficam em ./data/db.json e os arquivos enviados em ./data/files.
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { WebSocketServer } = require('ws');
const { startStun } = require('./lib/stun');
const governanca = require('./lib/governanca');
const { checarSenha } = require('./public/senha.js');

// Quando empacotado como .exe (Node SEA), os arquivos do site vêm embutidos no executável
// e os dados ficam na pasta onde o .exe está.
let sea = null;
try { const m = require('node:sea'); if (m.isSea()) sea = m; } catch { /* rodando com node normal */ }
const ROOT = sea ? path.dirname(process.execPath) : __dirname;
const ARGS = process.argv.slice(2);
const argValue = name => { const a = ARGS.find(x => x.startsWith('--' + name + '=')); return a ? a.slice(name.length + 3) : null; };

// Abre o MSN numa janela própria (sem barra de navegador), usando o Edge/Chrome que já existe no PC.
function openAppWindow(url) {
  const opts = { detached: true, stdio: 'ignore', windowsHide: true };
  try {
    if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', 'msedge', '--app=' + url, '--window-size=1280,820'], opts).unref();
    else if (process.platform === 'darwin') spawn('open', ['-na', 'Google Chrome', '--args', '--app=' + url], opts).unref();
    else spawn('xdg-open', [url], opts).unref();
  } catch { console.log('  Abra no navegador:', url); }
}

// Configurações opcionais em ./.env (linhas no formato CHAVE=valor)
try {
  for (const line of fs.readFileSync(process.env.MSN_ENV_FILE || path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m && !line.trim().startsWith('#') && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* sem .env */ }

const PORT = Number(process.env.PORT) || 3000;
const HTTPS_PORT = process.env.HTTPS_PORT === undefined ? 3443 : Number(process.env.HTTPS_PORT);
const GIPHY_KEY = process.env.GIPHY_API_KEY || '';
// Chamadas, telas e arquivos vão DIRETO entre as pessoas (P2P). O servidor só ajuda os dois
// lados a se encontrarem: o STUN embutido (lib/stun.js) informa a cada um o próprio endereço
// público. Nenhum áudio, vídeo, tela ou arquivo passa pelo servidor. Relay (TURN) é opcional.
const STUN_PORT = process.env.STUN_PORT === undefined || process.env.STUN_PORT === '' ? 3478 : Number(process.env.STUN_PORT);
const PUBLIC_HOST = (process.env.PUBLIC_HOST || '').trim();
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
// STUN para quem entra pelo domínio (não revela o IP do servidor). Padrão: o da Cloudflare, que já opera o túnel.
const STUN_DOMINIO = /^stuns?:[a-z0-9.-]+(:\d+)?$/i.test(process.env.STUN_DOMINIO || '') ? process.env.STUN_DOMINIO : 'stun:stun.cloudflare.com:3478';
// Endereço que vai no convite para os amigos (ex.: https://msn.seudominio.com.br). Sem ele, o app usa o endereço que ele mesmo abriu.
const URL_PUBLICA = /^https?:\/\/[^\s"'<>]+$/.test((process.env.URL_PUBLICA || '').trim()) ? process.env.URL_PUBLICA.trim().replace(/\/+$/, '') : '';
const TURN = process.env.TURN_URL ? { urls: process.env.TURN_URL.split(',').map(s => s.trim()), username: process.env.TURN_USER || '', credential: process.env.TURN_PASS || '' } : null;
// Retransmissão própria (TURN, ex.: coturn com use-auth-secret): credencial temporária por pessoa (24 h).
// Usada nas chamadas/arquivos com quem não é contato (e por quem liga o "modo privado"): ninguém vê o IP de ninguém.
const TURN_SECRET = (process.env.TURN_SECRET || '').trim();
const TURN_URLS = (process.env.TURN_URL || '').split(',').map(x => x.trim()).filter(x => /^turns?:[^\s"'<>]+$/i.test(x));
const temTurn = () => !!(TURN_URLS.length && (TURN_SECRET || TURN));
function turnPara(email) {
  if (!TURN_SECRET || !TURN_URLS.length) return TURN;
  const username = `${Math.floor(Date.now() / 1000) + 86400}:${crypto.createHash('sha256').update(String(email || '')).digest('hex').slice(0, 12)}`;
  return { urls: TURN_URLS, username, credential: crypto.createHmac('sha1', TURN_SECRET).update(username).digest('base64') };
}
// Precisa esconder os IPs nesta sala? Canal de voz de servidor: sempre. Conversa: só se todo mundo é contato de todo mundo é que vai direto.
function salaPrecisaRelay(room) {
  if (!temTurn()) return false;
  if (!room.startsWith('conv:')) return true;
  const ms = convMembers(room.slice(5)) || [];
  return ms.some(a => ms.some(b => a !== b && !(db.users[a]?.contacts[b] && db.users[b]?.contacts[a])));
}
function iceFor(host, email) {
  const list = [];
  // Acessando pelo IP (rede local ou app antigo), o STUN próprio fica no mesmo IP. Pelo domínio (túnel
  // da Cloudflare), usar o STUN próprio entregaria o IP de casa para quem abre o site: usa o da Cloudflare.
  const pedido = String(host || '').replace(/:\d+$/, '');
  const porIp = /^[\d.]+$|^\[[0-9a-f:]+\]$/i.test(pedido) || pedido === 'localhost';
  if (STUN_PORT && porIp) list.push({ urls: [`stun:${pedido}:${STUN_PORT}`] });
  else if (PUBLIC_HOST && STUN_PORT) list.push({ urls: [`stun:${PUBLIC_HOST}:${STUN_PORT}`] });
  else if (pedido) list.push({ urls: [STUN_DOMINIO] });
  if (process.env.STUN_PUBLICO === '1') list.push({ urls: ['stun:stun.l.google.com:19302'] });
  const turn = turnPara(email);
  if (turn) list.push(turn);
  return list;
}
const PUBLIC = path.join(ROOT, 'public');
const DATA = process.env.MSN_DATA || path.join(ROOT, 'data');
// Abrir a janela do app ao iniciar: sempre no .exe; com "node server.js" só se pedir (--open).
const OPEN_APP = !ARGS.includes('--no-open') && (!!sea || ARGS.includes('--open'));
// Modo cliente: "MSN2026.exe --connect=https://endereco:3443" só abre a janela do app
// apontando para o servidor de outra pessoa, sem iniciar um servidor aqui.
const CONNECT_TO = argValue('connect');
const FILES = path.join(DATA, 'files');
const DOWNLOADS = process.env.MSN_DOWNLOADS ? path.resolve(process.env.MSN_DOWNLOADS) : path.join(ROOT, 'downloads');
const DB_PATH = path.join(DATA, 'db.json');
if (!CONNECT_TO) fs.mkdirSync(FILES, { recursive: true });

const STATUSES = ['online', 'busy', 'brb', 'away', 'phone', 'lunch', 'invisible'];
const DEFAULT_GROUPS = ['Favoritos', 'Amigos', 'Família', 'Trabalho'];
const WINKS = ['toc', 'balao', 'flechada', 'rock', 'danca', 'bu', 'fogos', 'unicornio', 'dinheiro', 'foguete', 'gol', 'coroa', 'beijo', 'coracoes', 'risada', 'chuva', 'festa', 'sapo', 'fogo', 'tchau', 'flores', 'estrelas', 'raio', 'bolo', 'ideia', 'ovni', 'sorvete', 'porquinho', 'careta', 'balada', 'mosca'];
// Som de assinatura: o que os amigos ouvem quando a pessoa entra (sintetizado no app).
const SONS_ASSINATURA = ['arpejo', 'sininho', 'moedinha', 'fanfarra', 'gotas', 'xilofone', 'robo', 'laser', 'batucada', 'harpa'];
const MAX_HISTORY = 500;
const MAX_UPLOAD = 25 * 1024 * 1024;

/* ---------------------------------------------------------------- banco */
let db = { users: {}, tokens: {}, convs: {}, messages: {}, files: {}, servers: {}, approvals: [], reports: [], aceites: [], acessos: [], minas: {} };
try { Object.assign(db, JSON.parse(fs.readFileSync(DB_PATH, 'utf8'))); } catch { /* primeiro uso */ }

let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const tmp = DB_PATH + '.tmp';
    let dados;
    try { dados = JSON.stringify(db); } catch (e) { console.error('save', e); return; }
    fs.writeFile(tmp, dados, err => { if (!err) fs.rename(tmp, DB_PATH, () => {}); });
  }, 400);
}
function saveNow() { try { fs.writeFileSync(DB_PATH, JSON.stringify(db)); } catch { /* ignore */ } }
process.on('SIGINT', () => { saveNow(); process.exit(0); });
process.on('SIGTERM', () => { saveNow(); process.exit(0); });

/* ---------------------------------------------------------------- utils */
const uid = (n = 12) => crypto.randomBytes(n).toString('base64url');
const normEmail = e => String(e || '').trim().toLowerCase();
const validEmail = e => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e) && e.length <= 120 && !/\.invalid$/.test(e);
const clip = (s, n) => String(s ?? '').slice(0, n);
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString('hex');

function userFromToken(token) {
  const key = String(token || '');
  const t = db.tokens[key];
  if (!t || !db.users[t.email] || db.users[t.email].suspended) return null;
  const now = Date.now();
  if (now - (t.used || t.ts) > gov.CONFIG.ret.sessao) { delete db.tokens[key]; save(); return null; }
  if (now - (t.used || 0) > 3600000) { t.used = now; save(); }
  return db.users[t.email];
}
// Conta criada pelo Google não tem senha: aí a senha nunca confere.
// Assíncrono (não trava o servidor) e com o mesmo custo mesmo quando a conta não existe.
const scryptAsync = (pw, salt) => new Promise((res, rej) => crypto.scrypt(String(pw).slice(0, 1024), salt, 64, (e, k) => (e ? rej(e) : res(k))));
async function checkPassword(u, pw) {
  const tem = !!u && !!u.pass && typeof pw === 'string';
  const k = await scryptAsync(typeof pw === 'string' ? pw : '', tem ? u.salt : 'sal-falso-para-tempo-igual');
  return tem && crypto.timingSafeEqual(k, Buffer.from(u.pass, 'hex'));
}

function newUser(email, name, password, birth) {
  const salt = uid(16);
  const groups = DEFAULT_GROUPS.map(n => ({ id: uid(6), name: n }));
  return {
    email, name, salt, pass: password ? hashPw(password, salt) : '',
    pm: '', avatar: null, accent: 'aurora',
    font: { family: 'Segoe UI', color: '#1b2a3a', bold: false, italic: false },
    music: { on: false, text: '' },
    status: 'online', groups, defaultGroup: groups[1].id,
    contacts: {}, requests: [], unread: {}, stickers: [], created: Date.now(),
    birth, guardian: null, wards: [], linkCode: null, approved: [], notices: [],
    supervision: { allowContacts: false, allowServers: false, dailyMinutes: 0 },
    usage: { day: '', minutes: 0 }, lastSeen: Date.now(), suspended: null, forceGuardian: false,
  };
}

/* ------------------------------------ código para adicionar: nick#1234 */
// Cada conta tem um código curto (tipo "dani#4821") para passar aos amigos no lugar do e-mail.
const codigos = new Map(); // "nick#1234" -> email
const codigoDe = u => `${u.nick}#${u.tag}`;
function slugNick(s) {
  const n = String(s || '').replace(/\[\/?(b|i|u|s|c|a|arco)(=[#\w]{1,12})?\]/gi, '').replace(/\([^)]{0,3}\)/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9_.]+/g, '').replace(/^[._]+|[._]+$/g, '').slice(0, 16);
  return n.length >= 2 ? n : '';
}
function darCodigo(u, nick) {
  if (u.nick && u.tag) codigos.delete(codigoDe(u));
  u.nick = nick;
  let tag = u.tag && !codigos.has(`${nick}#${u.tag}`) ? u.tag : '';
  for (let i = 0; !tag && i < 50; i++) { const t = String(crypto.randomInt(1000, 10000)); if (!codigos.has(`${nick}#${t}`)) tag = t; }
  if (!tag) { u.nick = nick = (nick.slice(0, 12) + crypto.randomInt(10, 100)); tag = String(crypto.randomInt(1000, 10000)); }
  u.tag = tag;
  codigos.set(codigoDe(u), u.email);
}
const nickPadrao = u => slugNick(u.name) || slugNick(u.email.split('@')[0]) || 'msn';
// Tentativas erradas de código por pessoa (evita sair chutando códigos para achar gente).
const chutesCodigo = new Map();
function muitosChutes(email) {
  const now = Date.now();
  const a = (chutesCodigo.get(email) || []).filter(t => now - t < 600000);
  chutesCodigo.set(email, a);
  return a.length >= 15;
}
// Contas antigas ganham o código na primeira vez que o servidor sobe com esta versão.
{
  let novos = 0;
  for (const u of Object.values(db.users)) {
    if (u.nick && u.tag && !codigos.has(codigoDe(u))) codigos.set(codigoDe(u), u.email);
    else { darCodigo(u, nickPadrao(u)); novos++; }
  }
  if (novos) save();
}

function meView(u) {
  return {
    email: u.email, name: u.name, pm: u.pm, avatar: u.avatar, accent: u.accent, codigo: codigoDe(u), convite: URL_PUBLICA,
    temSenha: !!u.pass, google: !!u.google,
    font: u.font, music: u.music, som: u.som || '', status: online.get(u.email)?.status || u.status,
    groups: u.groups, defaultGroup: u.defaultGroup, stickers: u.stickers || [],
    winks: (u.winks || []).filter(id => db.files[id]?.kind === 'wink').map(id => ({ id, n: db.files[id].name, v: db.files[id].type.startsWith('video/') })),
    ...gov.meExtra(u),
  };
}

/* ------------------------------------------------------------- presença */
const online = new Map(); // email -> { sockets: Set<ws>, status }

function visibleStatus(target, viewer) {
  const t = db.users[target];
  const o = online.get(target);
  if (!t || !o || o.status === 'invisible') return 'offline';
  if (!t.contacts[viewer] || t.contacts[viewer].blocked) return 'offline';
  return o.status;
}

function contactView(viewer, target) {
  const v = db.users[viewer];
  const t = db.users[target];
  if (!v || !t) return null;
  const entry = v.contacts[target];
  const status = visibleStatus(target, viewer);
  const mutual = !!t.contacts[viewer] && !t.contacts[viewer].blocked;
  return {
    email: target, name: t.name, accent: t.accent,
    pm: mutual ? t.pm : '', avatar: mutual ? t.avatar : null,
    music: mutual && t.music.on && status !== 'offline' ? t.music.text : '',
    som: mutual ? t.som || '' : '',
    status, group: entry?.group, blocked: !!entry?.blocked, pending: !t.contacts[viewer],
  };
}

function memberView(viewer, m) {
  const t = db.users[m];
  if (!t) return { email: m, name: m, status: 'offline' };
  if (m === viewer) return { email: m, name: t.name, avatar: t.avatar, accent: t.accent, pm: t.pm, status: online.get(m)?.status || 'offline' };
  if (db.users[viewer]?.contacts[m]) return contactView(viewer, m);
  const o = online.get(m);
  const st = o && o.status !== 'invisible' ? o.status : 'offline';
  // ECA Digital, Art. 7º: perfil de menor fica no grau máximo de privacidade para quem não é contato.
  if (gov.isMinor(t)) return { email: m, name: t.name, accent: t.accent, avatar: null, pm: '', status: st === 'offline' ? 'offline' : 'online', minor: true };
  return { email: m, name: t.name, avatar: t.avatar, accent: t.accent, pm: t.pm, status: st };
}

const listContacts = email => Object.keys(db.users[email].contacts).map(c => contactView(email, c)).filter(Boolean);
const listRequests = email => db.users[email].requests.filter(r => db.users[r]).map(r => ({ email: r, name: db.users[r].name, avatar: db.users[r].avatar, accent: db.users[r].accent }));

/* ------------------------------------------------ privacidade do e-mail
   O e-mail de alguém só chega a quem é contato dessa pessoa (aceito dos dois lados, ou adicionado
   digitando o próprio e-mail). Para o resto (gente do mesmo grupo ou servidor, pedidos de amizade,
   responsável de outra conta) vai um apelido fixo e opaco "<hex>@oculto.invalid", que o servidor
   traduz de volta quando volta num pedido (adicionar, convidar, denunciar…). Moderadores veem tudo. */
const OCULTO = '@oculto.invalid';
const SEGREDO_APELIDO = (() => {
  const arq = path.join(DATA, 'apelidos.key');
  try { const k = fs.readFileSync(arq, 'utf8').trim(); if (k.length >= 32) return k; } catch { /* cria abaixo */ }
  const k = crypto.randomBytes(32).toString('hex');
  try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(arq, k + '\n', { mode: 0o600 }); } catch { /* só em memória */ }
  return k;
})();
const apelidoPorEmail = new Map();
const emailPorApelido = new Map();
function apelidoDe(email) {
  let a = apelidoPorEmail.get(email);
  if (!a) {
    a = crypto.createHmac('sha256', SEGREDO_APELIDO).update(email).digest('hex').slice(0, 20) + OCULTO;
    apelidoPorEmail.set(email, a);
    emailPorApelido.set(a, email);
  }
  return a;
}
const temUsuario = e => Object.prototype.hasOwnProperty.call(db.users, e);
function podeVerEmail(viewer, alvo) {
  if (viewer === alvo) return true;
  const v = db.users[viewer];
  if (!v) return false;
  if (gov.isAdmin(v)) return true;
  const c = v.contacts[alvo];
  if (c && (c.porEmail || db.users[alvo]?.contacts[viewer])) return true;
  // Supervisão familiar (ECA Digital): responsável e menor se veem; o responsável vê com quem o menor fala.
  const a = db.users[alvo];
  if (a?.guardian === viewer || v.guardian === alvo) return true;
  for (const w of v.wards || []) {
    const ward = db.users[w];
    if (!ward || ward.guardian !== viewer) continue;
    if (ward.contacts[alvo] || ward.requests?.includes(alvo) || db.approvals?.some(x => x.ward === w && x.other === alvo)) return true;
  }
  return false;
}
// Campos que guardam o e-mail de quem já apagou a conta (mensagens de sistema antigas): também viram apelido.
const CAMPOS_EMAIL = new Set(['email', 'from', 'who', 'owner', 'by', 'author', 'guardian', 'ward']);
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}$/;
function ocultaStr(viewer, s, campo) {
  if (s.length > 330 || !s.includes('@')) return s;
  if (temUsuario(s)) return podeVerEmail(viewer, s) ? s : apelidoDe(s);
  if (s.startsWith('dm:')) {
    const p = s.slice(3).split('|');
    if (p.length === 2 && p.every(temUsuario)) return 'dm:' + p.map(e => ocultaStr(viewer, e)).sort().join('|');
    return s;
  }
  if (campo && CAMPOS_EMAIL.has(campo) && EMAIL_RE.test(s) && !s.endsWith(OCULTO) && !gov.isAdmin(db.users[viewer])) return apelidoDe(s);
  return s;
}
function ocultar(viewer, x, campo) {
  if (typeof x === 'string') return ocultaStr(viewer, x, campo);
  if (Array.isArray(x)) return x.map(v => ocultar(viewer, v, campo));
  if (x && typeof x === 'object') {
    const o = {};
    for (const [k, v] of Object.entries(x)) o[ocultaStr(viewer, k)] = ocultar(viewer, v, k);
    return o;
  }
  return x;
}
// O que chega do app: troca os apelidos pelos e-mails de verdade.
let chegouApelido = false;
function revelaStr(s) {
  if (s.length > 330 || !s.includes(OCULTO)) return s;
  const e = emailPorApelido.get(s.toLowerCase());
  if (e) { chegouApelido = true; return e; }
  if (s.startsWith('dm:')) {
    const p = s.slice(3).split('|').map(revelaStr);
    if (p.length === 2) return 'dm:' + p.sort().join('|');
  }
  return s;
}
function revelar(x) {
  if (typeof x === 'string') return revelaStr(x);
  if (Array.isArray(x)) return x.map(revelar);
  if (x && typeof x === 'object') { for (const k of Object.keys(x)) x[k] = revelar(x[k]); return x; }
  return x;
}

function wsSend(ws, obj) {
  if (!ws || ws.readyState !== 1) return;
  // Quem não consegue receber (rede travada ou de propósito) não pode encher a memória do servidor.
  if (ws.bufferedAmount > 16 * 1024 * 1024) return ws.terminate();
  ws.send(JSON.stringify(ws.user ? ocultar(ws.user.email, obj) : obj));
}
function sendTo(email, obj) {
  const o = online.get(email);
  if (!o) return;
  const s = JSON.stringify(ocultar(email, obj));
  for (const ws of o.sockets) if (ws.readyState === 1) ws.send(s);
}
function serverMates(email) {
  const mates = new Set();
  for (const s of Object.values(db.servers)) if (s.members.includes(email)) for (const m of s.members) if (m !== email) mates.add(m);
  return mates;
}
function pushPresence(email) {
  const mates = serverMates(email);
  for (const [other] of online) {
    if (other === email) continue;
    if (db.users[other]?.contacts[email]) sendTo(other, { t: 'contact', contact: contactView(other, email) });
    if (mates.has(other)) sendTo(other, { t: 'serverMember', member: memberView(other, email) });
  }
}
function pushContacts(email) {
  const u = db.users[email];
  sendTo(email, { t: 'contacts', contacts: listContacts(email), groups: u.groups, requests: listRequests(email) });
}
function pushOneContact(viewer, target) {
  if (db.users[viewer]?.contacts[target]) sendTo(viewer, { t: 'contact', contact: contactView(viewer, target) });
}

/* -------------------------------------------------------- conversas */
const dmId = (a, b) => 'dm:' + [a, b].sort().join('|');
function chParse(id) {
  const [, sid, cid] = String(id).split(':');
  const s = db.servers[sid];
  const c = s?.channels.find(x => x.id === cid);
  return s && c ? { s, c } : null;
}
function convMembers(id) {
  if (id.startsWith('ch:')) {
    const p = chParse(id);
    return p && p.c.type === 'text' ? p.s.members : null;
  }
  if (id.startsWith('dm:')) {
    const m = id.slice(3).split('|');
    return m.length === 2 && m.every(e => db.users[e]) ? m : null;
  }
  return db.convs[id]?.members || null;
}
const convInfo = (id, viewer) => ({ id, group: !id.startsWith('dm:'), members: convMembers(id).map(m => memberView(viewer, m)) });
// Pode publicar nesta conversa? Conversa privada exige que os dois sejam contatos um do outro.
function canPost(u, id) {
  const members = convMembers(id);
  if (!u || !members?.includes(u.email) || gov.isPending(u) || u.suspended) return false;
  if (id.startsWith('dm:')) {
    const other = members.find(x => x !== u.email);
    if (!u.contacts[other] || !db.users[other]?.contacts[u.email]) return false;
  }
  return true;
}
const historyFor = (id, viewer, n = 60) => (db.messages[id] || []).filter(m => !m.hiddenFor?.includes(viewer)).slice(-n);

function storeMessage(convId, msg) {
  const arr = db.messages[convId] || (db.messages[convId] = []);
  arr.push(msg);
  if (arr.length > MAX_HISTORY) arr.splice(0, arr.length - MAX_HISTORY);
  save();
}

const COUNTS_AS_UNREAD = new Set(['text', 'nudge', 'wink', 'file', 'image', 'sticker', 'gif', 'jogo', 'roda', 'voz']);
// Jogo da velha: as 8 linhas que ganham o jogo.
const LINHAS_VELHA = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
// Caça-Bandeiras: 12×12 casas, 25 bandeiras escondidas; quem achar 13 primeiro ganha.
// Achou bandeira = ponto e joga de novo; casa vazia = mostra o número e passa a vez.
// Onde estão as bandeiras fica só no servidor (db.minas), nunca vai para os aparelhos.
const CB_LADO = 12, CB_MINAS = 25, CB_VENCE = 13;
function cbVizinhos(i) {
  const r = Math.floor(i / CB_LADO), c = i % CB_LADO, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const rr = r + dr, cc = c + dc;
    if ((dr || dc) && rr >= 0 && rr < CB_LADO && cc >= 0 && cc < CB_LADO) out.push(rr * CB_LADO + cc);
  }
  return out;
}
function cbNovo() {
  const n = CB_LADO * CB_LADO;
  const casas = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [casas[i], casas[j]] = [casas[j], casas[i]]; }
  const minas = Array(n).fill('0');
  for (const i of casas.slice(0, CB_MINAS)) minas[i] = '1';
  return minas.join('');
}
function cbAbrir(m, minas, pos, quem) {
  const ab = m.abertas.split('');
  if (minas[pos] === '1') {
    ab[pos] = quem;
    m.pontos[quem]++;
    if (m.pontos[quem] >= CB_VENCE) m.fim = quem;
  } else {
    const fila = [pos];
    while (fila.length) {
      const i = fila.pop();
      if (ab[i] !== '.') continue;
      const n = cbVizinhos(i).filter(v => minas[v] === '1').length;
      ab[i] = String(n);
      if (n === 0) for (const v of cbVizinhos(i)) if (ab[v] === '.') fila.push(v);
    }
    m.vez = quem === 'x' ? 'o' : 'x';
  }
  m.abertas = ab.join('');
  m.ultima = pos;
}
// Bandeiras de partidas que não existem mais (mensagem apagada, conversa removida, histórico cortado).
function limparMinas() {
  const vivas = new Set();
  for (const arr of Object.values(db.messages)) for (const m of arr) if (m.type === 'jogo' && m.jogo === 'bandeiras' && !m.fim && !m.removed) vivas.add(m.id);
  for (const id of Object.keys(db.minas)) if (!vivas.has(id)) delete db.minas[id];
}
setInterval(limparMinas, 6 * 3600 * 1000).unref();

/* ------------------------------------------------- "quantos estão no MSN agora" (estilo Steam) */
// Só números (ninguém é identificado); conta também quem está invisível.
function estatisticas() { return { online: online.size, contas: Object.keys(db.users).length }; }
let ultimasEstatisticas = '';
setInterval(() => {
  const s = estatisticas();
  const k = s.online + '/' + s.contas;
  if (k === ultimasEstatisticas) return;
  ultimasEstatisticas = k;
  for (const o of online.values()) for (const ws of o.sockets) wsSend(ws, { t: 'stats', ...s });
}, 30000).unref();
setTimeout(limparMinas, 30 * 1000).unref();
function fimDaVelha(t) {
  for (const [a, b, c] of LINHAS_VELHA) if (t[a] !== '.' && t[a] === t[b] && t[b] === t[c]) return t[a];
  return t.includes('.') ? null : 'empate';
}
function deliver(convId, from, payload) {
  const members = convMembers(convId);
  const hiddenFor = members.filter(x => x !== from && db.users[x]?.contacts[from]?.blocked);
  const m = { id: uid(8), from, ts: Date.now(), ...payload };
  if (hiddenFor.length) m.hiddenFor = hiddenFor;
  storeMessage(convId, m);
  const { hiddenFor: _h, ...pub } = m;
  for (const x of members) {
    if (hiddenFor.includes(x)) continue;
    if (x !== from && COUNTS_AS_UNREAD.has(m.type) && !convId.startsWith('ch:')) {
      const u = db.users[x];
      u.unread[convId] = (u.unread[convId] || 0) + 1;
    }
    sendTo(x, { t: 'msg', conv: { id: convId, members }, m: pub });
    // Contador de não lidas para todas as janelas da pessoa (a bolinha vermelha na lista).
    if (x !== from && db.users[x]?.unread[convId]) sendTo(x, { t: 'unread', conv: convId, n: db.users[x].unread[convId] });
  }
  return m;
}

function sendConvToAll(convId, focusFor) {
  for (const x of convMembers(convId)) {
    sendTo(x, { t: 'conv', conv: convInfo(convId, x), history: historyFor(convId, x), focus: x === focusFor, reveal: true });
  }
}

// Resposta: guarda só um resumo da mensagem citada (quem, tipo, começo do texto).
const RESPONDIVEIS = new Set(['text', 'image', 'sticker', 'gif', 'file', 'voz']);
function citacao(convId, replyId, viewer) {
  if (!replyId) return undefined;
  const o = (db.messages[convId] || []).find(x => x.id === String(replyId));
  if (!o || o.removed || o.hiddenFor?.includes(viewer) || !RESPONDIVEIS.has(o.type)) return undefined;
  const r = { id: o.id, from: o.from, type: o.type };
  if (o.type === 'text') r.text = clip(o.text, 160);
  if (o.type === 'sticker' && o.key) r.key = o.key;
  if (o.type === 'file') r.text = clip(o.file?.name, 80);
  return r;
}

/* -------------------------------------------------------- handlers WS */
// Limite genérico: no máximo `max` vezes por `janela` ms para cada chave. Conta a tentativa atual.
const limitesMapas = new Set();
function limiteAtingido(mapa, chave, max, janela) {
  limitesMapas.add(mapa);
  const agora = Date.now();
  const a = (mapa.get(chave) || []).filter(t => agora - t < janela);
  if (a.length >= max) { mapa.set(chave, a); return true; }
  a.push(agora);
  mapa.set(chave, a);
  return false;
}
const gruposCriados = new Map();
const errosConvite = new Map();
const nudgeTimes = new Map();
// Winks: no máximo 4 a cada 10 s por pessoa e conversa (ninguém fica soterrado de efeitos na tela).
const winkTimes = new Map();
const WINK_PROPRIO = /^u-([A-Za-z0-9_-]{10,40})$/;
const MAX_WINKS_PROPRIOS = 40;
const handlers = {
  status(u, d) {
    if (!STATUSES.includes(d.status)) return;
    u.status = d.status;
    online.get(u.email).status = d.status;
    save();
    sendTo(u.email, { t: 'me', me: meView(u) });
    pushPresence(u.email);
  },

  profile(u, d) {
    if ('name' in d) u.name = clip(d.name, 80).trim() || u.name;
    if ('pm' in d) u.pm = clip(d.pm, 140);
    if ('avatar' in d && (d.avatar === null || (typeof d.avatar === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(d.avatar) && d.avatar.length < 400000))) u.avatar = d.avatar;
    if ('accent' in d) u.accent = clip(d.accent, 40);
    if (d.font && typeof d.font === 'object') {
      u.font = {
        family: clip(d.font.family, 40) || 'Segoe UI',
        color: /^#[0-9a-f]{6}$/i.test(d.font.color) ? d.font.color : '#1b2a3a',
        bold: !!d.font.bold, italic: !!d.font.italic,
      };
    }
    if (d.music && typeof d.music === 'object') u.music = { on: !!d.music.on, text: clip(d.music.text, 100) };
    if ('som' in d) u.som = SONS_ASSINATURA.includes(d.som) ? d.som : '';
    save();
    sendTo(u.email, { t: 'me', me: meView(u) });
    pushPresence(u.email);
  },

  addContact(u, d, ws) {
    // Aceita o e-mail ou o código "nick#1234".
    const bruto = String(d.email || '').trim();
    let e = normEmail(bruto);
    const porCodigo = !bruto.includes('@');
    // Digitou o e-mail de verdade (já sabia): pode ver o e-mail mesmo antes de a pessoa aceitar.
    const sabiaEmail = !porCodigo && !chegouApelido;
    if (porCodigo) {
      const m = bruto.toLowerCase().replace(/\s+/g, '').match(/^([a-z0-9_.]{2,16})#(\d{4})$/);
      if (!m) return wsSend(ws, { t: 'err', text: 'Digite o e-mail ou o código da pessoa, no formato nick#1234.' });
      if (muitosChutes(u.email)) return wsSend(ws, { t: 'err', text: 'Muitas tentativas com códigos errados. Espere alguns minutos e confira o código com seu amigo.' });
      e = codigos.get(`${m[1]}#${m[2]}`) || '';
      if (!e || !db.users[e]) { chutesCodigo.get(u.email).push(Date.now()); return wsSend(ws, { t: 'err', text: `Não encontramos ninguém com o código ${m[1]}#${m[2]}. Confira com seu amigo.` }); }
    }
    if (e === u.email) return wsSend(ws, { t: 'err', text: 'Você não pode adicionar a si mesmo. 😅' });
    const t = db.users[e];
    if (!t) return wsSend(ws, { t: 'err', text: `Não encontramos nenhuma conta com o e-mail ${e}.` });
    if (u.contacts[e]) return wsSend(ws, { t: 'err', text: `${t.name} já está na sua lista de contatos.` });
    if (gov.isPending(u)) return wsSend(ws, { t: 'err', text: 'Sua conta precisa ser vinculada a um responsável antes de adicionar contatos.' });
    if (gov.isPending(t) || t.suspended) return wsSend(ws, { t: 'err', text: 'Não foi possível enviar o pedido para essa conta agora.' });
    // ECA Digital, Arts. 17-18: contas supervisionadas só fazem contato novo com autorização do responsável.
    if (gov.needsApproval(u, e)) return gov.askApproval(u, e, 'out', d.group, ws);
    if (!t.contacts[u.email] && gov.needsApproval(t, u.email)) return gov.askApproval(t, u.email, 'in', d.group, ws);
    addContactCore(u, e, d.group, ws, sabiaEmail);
  },

  // Troca o nick do código (o número fica, a não ser que o novo já esteja em uso).
  setNick(u, d, ws) {
    const nick = slugNick(d.nick);
    if (!nick) return wsSend(ws, { t: 'err', text: 'O nick precisa ter de 2 a 16 letras ou números (pode usar . e _).' });
    if (nick === u.nick) return;
    darCodigo(u, nick);
    save();
    sendTo(u.email, { t: 'me', me: meView(u) });
    wsSend(ws, { t: 'info', text: `Seu código agora é ${codigoDe(u)}.` });
  },

  respond(u, d) {
    const e = normEmail(d.email);
    if (!u.requests.includes(e)) return;
    u.requests = u.requests.filter(r => r !== e);
    if (db.users[e] && (d.accept || d.block)) {
      u.contacts[e] = { group: u.defaultGroup || u.groups[0].id, blocked: !d.accept };
    }
    save();
    pushContacts(u.email);
    if (db.users[e]?.contacts[u.email]) pushContacts(e);
  },

  remove(u, d) {
    const e = normEmail(d.email);
    if (!u.contacts[e]) return;
    delete u.contacts[e];
    save();
    pushContacts(u.email);
    if (db.users[e]?.contacts[u.email]) pushContacts(e);
  },

  block(u, d) {
    const e = normEmail(d.email);
    const c = u.contacts[e];
    if (!c) return;
    c.blocked = !!d.blocked;
    save();
    pushOneContact(u.email, e);
    pushOneContact(e, u.email);
  },

  move(u, d) {
    const c = u.contacts[normEmail(d.email)];
    const g = u.groups.find(x => x.id === d.group);
    if (!c || !g) return;
    c.group = g.id;
    save();
    pushOneContact(u.email, normEmail(d.email));
  },

  groupCreate(u, d) {
    const name = clip(d.name, 40).trim();
    if (!name || u.groups.length >= 30) return;
    u.groups.push({ id: uid(6), name });
    save();
    pushContacts(u.email);
  },

  groupRename(u, d) {
    const g = u.groups.find(x => x.id === d.id);
    const name = clip(d.name, 40).trim();
    if (!g || !name) return;
    g.name = name;
    save();
    pushContacts(u.email);
  },

  groupDelete(u, d, ws) {
    const g = u.groups.find(x => x.id === d.id);
    if (!g) return;
    if (u.groups.length <= 1) return wsSend(ws, { t: 'err', text: 'Você precisa ter pelo menos um grupo.' });
    u.groups = u.groups.filter(x => x !== g);
    if (u.defaultGroup === g.id || !u.groups.some(x => x.id === u.defaultGroup)) u.defaultGroup = u.groups[0].id;
    for (const c of Object.values(u.contacts)) if (c.group === g.id) c.group = u.defaultGroup;
    save();
    pushContacts(u.email);
  },

  open(u, d, ws) {
    let id;
    if (d.with) {
      const e = normEmail(d.with);
      if (!db.users[e] || e === u.email) return;
      if (!u.contacts[e] || !db.users[e].contacts[u.email]) return wsSend(ws, { t: 'err', text: 'Vocês precisam estar na lista de contatos um do outro para conversar.' });
      id = dmId(u.email, e);
    } else id = String(d.id || '');
    const members = convMembers(id);
    if (!members || !members.includes(u.email)) return;
    wsSend(ws, { t: 'conv', conv: convInfo(id, u.email), history: historyFor(id, u.email), focus: !!d.focus, reveal: !!(d.focus || d.reveal) });
  },

  read(u, d) {
    if (u.unread[d.conv]) { delete u.unread[d.conv]; save(); sendTo(u.email, { t: 'unread', conv: String(d.conv), n: 0 }); }
  },

  msg(u, d) {
    const id = String(d.conv || '');
    const text = clip(d.text, 4000);
    if (!canPost(u, id) || !text.trim()) return;
    deliver(id, u.email, { type: 'text', text, font: u.font, reply: citacao(id, d.reply, u.email) });
  },

  typing(u, d) {
    const id = String(d.conv || '');
    if (!canPost(u, id)) return;
    for (const x of convMembers(id)) {
      if (x !== u.email && !db.users[x]?.contacts[u.email]?.blocked) sendTo(x, { t: 'typing', conv: id, from: u.email });
    }
  },

  nudge(u, d, ws) {
    const id = String(d.conv || '');
    if (id.startsWith('ch:') || !canPost(u, id)) return;
    const key = u.email + ' ' + id;
    const now = Date.now();
    if (now - (nudgeTimes.get(key) || 0) < 5000) return wsSend(ws, { t: 'nudgeLimit', conv: id });
    nudgeTimes.set(key, now);
    deliver(id, u.email, { type: 'nudge' });
  },

  wink(u, d) {
    const id = String(d.conv || '');
    if (id.startsWith('ch:') || !canPost(u, id)) return;
    const k = String(d.wink || '');
    // Wink próprio ("u-<arquivo>"): um GIF/vídeo que alguém subiu como wink.
    const prop = WINK_PROPRIO.exec(k);
    const f = prop && db.files[prop[1]];
    if (!WINKS.includes(k) && f?.kind !== 'wink') return;
    const chave = u.email + ' ' + id;
    const now = Date.now();
    const recentes = (winkTimes.get(chave) || []).filter(t => now - t < 10000);
    if (recentes.length >= 4) return;
    recentes.push(now);
    winkTimes.set(chave, recentes);
    if (prop) deliver(id, u.email, { type: 'wink', wink: k, fileId: prop[1], wn: clip(f.name, 40) });
    else deliver(id, u.email, { type: 'wink', wink: k });
  },

  // "Meus winks": os que a pessoa subiu e os que ela guardou dos amigos (como o MSN, que guardava
  // os winks recebidos para a gente poder reenviar).
  winkAdd(u, d) {
    const fid = String(d.fileId || '');
    if (db.files[fid]?.kind !== 'wink') return;
    u.winks = [fid, ...(u.winks || []).filter(x => x !== fid && db.files[x])].slice(0, MAX_WINKS_PROPRIOS);
    save();
    sendTo(u.email, { t: 'me', me: meView(u) });
  },

  winkDel(u, d) {
    u.winks = (u.winks || []).filter(x => x !== d.fileId);
    save();
    sendTo(u.email, { t: 'me', me: meView(u) });
  },

  sticker(u, d) {
    const id = String(d.conv || '');
    if (!canPost(u, id)) return;
    if (d.fileId) {
      const f = db.files[d.fileId];
      if (!f || !['sticker', 'image'].includes(f.kind)) return;
      deliver(id, u.email, { type: 'sticker', fileId: d.fileId, reply: citacao(id, d.reply, u.email) });
    } else {
      deliver(id, u.email, { type: 'sticker', key: clip(d.key, 40), reply: citacao(id, d.reply, u.email) });
    }
  },

  gif(u, d) {
    const id = String(d.conv || '');
    if (!canPost(u, id)) return;
    let url;
    try { url = new URL(String(d.url)); } catch { return; }
    if (url.protocol !== 'https:' || !/(^|\.)giphy\.com$/.test(url.hostname)) return;
    deliver(id, u.email, { type: 'gif', url: url.href, w: Number(d.w) || 0, h: Number(d.h) || 0, title: clip(d.title, 120), reply: citacao(id, d.reply, u.email) });
  },

  image(u, d) {
    const id = String(d.conv || '');
    const f = db.files[d.fileId];
    if (!canPost(u, id) || !f || f.owner !== u.email || f.kind !== 'image') return;
    deliver(id, u.email, { type: 'image', fileId: d.fileId, w: Number(d.w) || 0, h: Number(d.h) || 0, meme: !!d.meme, reply: citacao(id, d.reply, u.email) });
  },

  // Clipe de voz (até 15 s), gravado no app e enviado como mensagem.
  voz(u, d) {
    const id = String(d.conv || '');
    const f = db.files[d.fileId];
    if (!canPost(u, id) || !f || f.owner !== u.email || f.kind !== 'voz' || f.conv !== id) return;
    deliver(id, u.email, { type: 'voz', fileId: d.fileId, dur: Math.max(0, Math.min(16, Math.round(Number(d.dur) || 0))), reply: citacao(id, d.reply, u.email) });
  },

  // Jogos clássicos dentro da conversa. O servidor guarda o tabuleiro e confere cada jogada.
  jogo(u, d) {
    const id = String(d.conv || '');
    if (id.startsWith('ch:') || !canPost(u, id) || !['velha', 'bandeiras'].includes(d.jogo)) return;
    const outros = convMembers(id).filter(x => x !== u.email);
    const o = outros.length === 1 ? outros[0] : null;
    if (d.jogo === 'velha') return deliver(id, u.email, { type: 'jogo', jogo: 'velha', x: u.email, o, tab: '.........', vez: 'x', fim: null });
    const m = deliver(id, u.email, { type: 'jogo', jogo: 'bandeiras', x: u.email, o, abertas: '.'.repeat(CB_LADO * CB_LADO), pontos: { x: 0, o: 0 }, vez: 'x', fim: null, ultima: -1 });
    db.minas[m.id] = cbNovo();
    save();
  },

  jogada(u, d, ws) {
    const id = String(d.conv || '');
    if (!canPost(u, id)) return;
    const m = (db.messages[id] || []).find(x => x.id === String(d.msg));
    if (!m || m.type !== 'jogo' || m.removed || m.fim || m.hiddenFor?.includes(u.email)) return;
    const pos = Number(d.pos);
    const band = m.jogo === 'bandeiras';
    const minas = band ? db.minas[m.id] : null;
    if (band && !minas) return;
    if (!Number.isInteger(pos) || pos < 0 || pos >= (band ? CB_LADO * CB_LADO : 9) || (band ? m.abertas : m.tab)[pos] !== '.') return;
    if (!m.o && u.email !== m.x) m.o = u.email; // em grupo: quem jogar primeiro vira o "O"
    if ((m.vez === 'x' ? m.x : m.o) !== u.email) return wsSend(ws, { t: 'info', text: 'Calma! Agora é a vez do outro jogador.' });
    if (band) {
      cbAbrir(m, minas, pos, m.vez);
      if (m.fim) delete db.minas[m.id];
    } else {
      m.tab = m.tab.slice(0, pos) + m.vez + m.tab.slice(pos + 1);
      m.fim = fimDaVelha(m.tab);
      if (!m.fim) m.vez = m.vez === 'x' ? 'o' : 'x';
    }
    save();
    const { hiddenFor: _h, ...pub } = m;
    for (const x of convMembers(id)) if (!m.hiddenFor?.includes(x)) sendTo(x, { t: 'msgAtualizada', conv: id, m: pub });
  },

  // Roda da decisão: o servidor sorteia (ninguém consegue "roubar" no resultado).
  roda(u, d) {
    const id = String(d.conv || '');
    if (id.startsWith('ch:') || !canPost(u, id) || !Array.isArray(d.opcoes)) return;
    const opcoes = d.opcoes.map(x => clip(String(x ?? '').trim(), 40)).filter(Boolean).slice(0, 8);
    if (opcoes.length < 2) return;
    deliver(id, u.email, { type: 'roda', opcoes, res: crypto.randomInt(opcoes.length) });
  },

  // Encaminhar: copia uma mensagem que a pessoa pode ver para outra conversa em que ela pode escrever.
  forward(u, d, ws) {
    const src = String(d.conv || '');
    const dest = String(d.to || '');
    if (!convMembers(src)?.includes(u.email) || !canPost(u, dest)) return;
    const o = (db.messages[src] || []).find(x => x.id === String(d.msg));
    if (!o || o.removed || o.hiddenFor?.includes(u.email)) return;
    let p;
    if (o.type === 'text') p = { type: 'text', text: o.text, font: u.font };
    else if (o.type === 'sticker') p = o.fileId ? { type: 'sticker', fileId: o.fileId } : { type: 'sticker', key: o.key };
    else if (o.type === 'gif') p = { type: 'gif', url: o.url, w: o.w, h: o.h, title: o.title };
    else if (o.type === 'image') p = { type: 'image', fileId: o.fileId, w: o.w, h: o.h };
    else return;
    deliver(dest, u.email, { ...p, fwd: true });
    wsSend(ws, { t: 'info', text: 'Mensagem encaminhada.' });
  },

  // Transferência de arquivo DIRETA (P2P), como no MSN antigo: o servidor só avisa que existe
  // um arquivo; o conteúdo vai do computador de quem envia direto para quem aceitar.
  file(u, d, ws) {
    const id = String(d.conv || '');
    if (!canPost(u, id)) return;
    const name = clip(d.name, 200).replace(/[\\/:*?"<>|\r\n]/g, '_') || 'arquivo';
    const size = Math.max(0, Math.floor(Number(d.size) || 0));
    if (!size || size > MAX_P2P_FILE) return wsSend(ws, { t: 'err', text: 'Arquivos podem ter até 4 GB.' });
    deliver(id, u.email, { type: 'file', file: { id: uid(10), name, size, p2p: true }, peer: ws.peerId });
  },

  ft(u, d, ws) { // sinalização da conexão direta do arquivo
    const target = peers.get(String(d.to || ''));
    const conv = String(d.conv || '');
    if (!target?.user || target === ws || !canPost(u, conv) || !convMembers(conv).includes(target.user.email)) return;
    // Só para um arquivo anunciado nesta conversa, e sempre com a janela que anunciou numa das pontas.
    const data = d.data;
    const fid = typeof data?.id === 'string' ? data.id : '';
    const oferta = fid && (db.messages[conv] || []).find(x => x.type === 'file' && x.file?.p2p && x.file.id === fid);
    if (!oferta || (oferta.peer !== ws.peerId && oferta.peer !== target.peerId)) return;
    if (!['req', 'gone', 'sdp', 'ice'].includes(data.type) || JSON.stringify(data).length > 16000) return;
    wsSend(target, { t: 'ft', from: ws.peerId, conv, data });
  },

  fileReply(u, d) {
    const id = String(d.conv || '');
    if (!canPost(u, id)) return;
    deliver(id, u.email, { type: 'filereply', ref: clip(d.ref, 30), accepted: !!d.accepted, name: clip(d.name, 200) });
  },

  react(u, d) {
    const id = String(d.conv || '');
    if (!canPost(u, id) || typeof d.emoji !== 'string') return;
    const m = (db.messages[id] || []).find(x => x.id === d.msg);
    const emoji = clip(d.emoji, 16);
    if (!m || !emoji) return;
    m.reactions = m.reactions || {};
    const list = m.reactions[emoji] || (m.reactions[emoji] = []);
    const i = list.indexOf(u.email);
    if (i >= 0) list.splice(i, 1); else list.push(u.email);
    if (!list.length) delete m.reactions[emoji];
    save();
    for (const x of convMembers(id)) sendTo(x, { t: 'react', conv: id, msg: m.id, reactions: m.reactions });
  },

  invite(u, d, ws) {
    const id = String(d.conv || '');
    const members = convMembers(id);
    const e = normEmail(d.email);
    const t = db.users[e];
    if (id.startsWith('ch:') || !canPost(u, id) || !t || members.includes(e)) return;
    // Só dá para chamar quem é seu contato dos dois lados (e ninguém bloqueou ninguém).
    if (!u.contacts[e] || u.contacts[e].blocked || !t.contacts[u.email] || t.contacts[u.email].blocked) return;
    if (gov.isPending(t) || t.suspended) return wsSend(ws, { t: 'err', text: 'Essa pessoa não pode entrar em conversas agora.' });
    // Conta supervisionada: só entra em grupo onde já conhece (ou o responsável aprovou) todo mundo.
    if (members.some(m => m !== e && !t.contacts[m] && gov.needsApproval(t, m))) {
      return wsSend(ws, { t: 'err', text: 'Essa pessoa tem supervisão familiar e não conhece todo mundo desta conversa.' });
    }
    if (members.length >= 20) return wsSend(ws, { t: 'err', text: 'Uma conversa pode ter no máximo 20 pessoas.' });
    let gid = id;
    if (id.startsWith('dm:')) {
      if (limiteAtingido(gruposCriados, u.email, 30, 24 * 3600e3)) return wsSend(ws, { t: 'err', text: 'Você criou grupos demais hoje. Tente amanhã.' });
      gid = 'g:' + uid(9);
      db.convs[gid] = { id: gid, members: [...members, e], created: Date.now() };
    } else {
      db.convs[gid].members.push(e);
    }
    storeMessage(gid, { id: uid(8), from: u.email, ts: Date.now(), type: 'sys', event: 'join', who: e });
    sendConvToAll(gid, u.email);
  },

  leave(u, d) {
    const id = String(d.conv || '');
    const c = db.convs[id];
    if (!c || !c.members.includes(u.email)) return;
    c.members = c.members.filter(x => x !== u.email);
    delete u.unread[id];
    if (!c.members.length) { delete db.convs[id]; delete db.messages[id]; save(); return; }
    storeMessage(id, { id: uid(8), from: u.email, ts: Date.now(), type: 'sys', event: 'leave', who: u.email });
    for (const x of c.members) sendTo(x, { t: 'conv', conv: convInfo(id, x), history: historyFor(id, x), focus: false, reveal: false });
  },

  stickerAdd(u, d) {
    const f = db.files[d.fileId];
    if (!f || f.owner !== u.email || f.kind !== 'sticker') return;
    u.stickers = (u.stickers || []).filter(x => x !== d.fileId);
    u.stickers.unshift(d.fileId);
    u.stickers = u.stickers.slice(0, 80);
    save();
    sendTo(u.email, { t: 'me', me: meView(u) });
  },

  stickerDel(u, d) {
    u.stickers = (u.stickers || []).filter(x => x !== d.fileId);
    save();
    sendTo(u.email, { t: 'me', me: meView(u) });
  },

  /* ------------------------------------------------ servidores */
  serverCreate(u, d, ws) {
    if (gov.blockedFromServers(u)) return wsSend(ws, { t: 'err', text: gov.isPending(u) ? 'Sua conta precisa ser vinculada a um responsável primeiro.' : 'Servidores estão desativados pela sua supervisão familiar.' });
    const mine = Object.values(db.servers).filter(s => s.owner === u.email).length;
    if (mine >= 20) return wsSend(ws, { t: 'err', text: 'Você já criou servidores demais (máximo 20).' });
    const s = {
      id: uid(6), name: clip(d.name, 40).trim() || `Servidor de ${u.name}`,
      icon: validIcon(d.icon) || '🌐', accent: clip(d.accent, 20) || 'aurora',
      owner: u.email, members: [u.email], invite: newInvite(), created: Date.now(),
      channels: [
        { id: uid(5), name: 'geral', type: 'text' }, { id: uid(5), name: 'memes', type: 'text' },
        { id: uid(5), name: 'Sala de voz', type: 'voice' }, { id: uid(5), name: 'Jogatina', type: 'voice' },
      ],
    };
    db.servers[s.id] = s;
    save();
    pushServerToAll(s);
    wsSend(ws, { t: 'serverOpen', id: s.id });
  },

  serverJoin(u, d, ws) {
    if (gov.blockedFromServers(u)) return wsSend(ws, { t: 'err', text: gov.isPending(u) ? 'Sua conta precisa ser vinculada a um responsável primeiro.' : 'Servidores estão desativados pela sua supervisão familiar.' });
    let code = clip(d.code, 200).trim();
    const m = code.match(/convite=([a-z0-9]+)/i);
    if (m) code = m[1];
    code = code.toLowerCase();
    // Ninguém fica chutando códigos: 10 erros em 10 min por conta e 30 por hora por IP.
    const erros = (errosConvite.get(u.email) || []).filter(t => Date.now() - t < 600000);
    const errosIp = (errosConvite.get('ip:' + ws.ip) || []).filter(t => Date.now() - t < 3600e3);
    if (erros.length >= 10 || errosIp.length >= 30) return wsSend(ws, { t: 'err', text: 'Muitos convites errados. Espere alguns minutos e confira o código.' });
    const s = code.length >= 6 && Object.values(db.servers).find(x => x.invite === code);
    if (!s) {
      errosConvite.set(u.email, [...erros, Date.now()]);
      errosConvite.set('ip:' + ws.ip, [...errosIp, Date.now()]);
      return wsSend(ws, { t: 'err', text: 'Convite inválido ou expirado. Peça um código novo para quem te convidou.' });
    }
    if (!s.members.includes(u.email)) {
      if (s.members.length >= 200) return wsSend(ws, { t: 'err', text: 'Esse servidor está lotado.' });
      s.members.push(u.email);
      save();
      const first = s.channels.find(c => c.type === 'text');
      if (first) deliver(`ch:${s.id}:${first.id}`, u.email, { type: 'sys', event: 'srvjoin', who: u.email });
      pushServerToAll(s);
    }
    wsSend(ws, { t: 'serverOpen', id: s.id });
  },

  serverLeave(u, d, ws) {
    const s = db.servers[d.id];
    if (!s || !s.members.includes(u.email)) return;
    if (s.owner === u.email) return wsSend(ws, { t: 'err', text: 'Você é o dono deste servidor. Para sair, exclua o servidor.' });
    removeFromServer(s, u.email, 'srvleave');
  },

  serverKick(u, d) {
    const s = db.servers[d.id];
    const e = normEmail(d.email);
    if (!s || s.owner !== u.email || e === u.email || !s.members.includes(e)) return;
    removeFromServer(s, e, 'srvkick');
  },

  serverDelete(u, d) {
    const s = db.servers[d.id];
    if (!s || s.owner !== u.email) return;
    deleteServer(s, `O servidor "${s.name}" foi excluído pelo dono.`);
  },

  serverUpdate(u, d) {
    const s = db.servers[d.id];
    if (!s || s.owner !== u.email) return;
    if ('name' in d) s.name = clip(d.name, 40).trim() || s.name;
    if ('icon' in d && validIcon(d.icon)) s.icon = validIcon(d.icon);
    if ('accent' in d) s.accent = clip(d.accent, 20);
    save();
    pushServerToAll(s);
  },

  inviteRegen(u, d) {
    const s = db.servers[d.id];
    if (!s || s.owner !== u.email) return;
    s.invite = newInvite();
    save();
    pushServerToAll(s);
  },

  channelCreate(u, d, ws) {
    const s = db.servers[d.server];
    if (!s || s.owner !== u.email) return;
    if (s.channels.length >= 50) return wsSend(ws, { t: 'err', text: 'Limite de 50 canais por servidor.' });
    const type = d.type === 'voice' ? 'voice' : 'text';
    const name = channelName(d.name, type);
    if (!name) return;
    const c = { id: uid(5), name, type };
    s.channels.push(c);
    save();
    pushServerToAll(s);
    if (type === 'text') wsSend(ws, { t: 'channelOpen', server: s.id, channel: c.id });
  },

  channelRename(u, d) {
    const s = db.servers[d.server];
    const c = s?.channels.find(x => x.id === d.channel);
    if (!c || s.owner !== u.email) return;
    const name = channelName(d.name, c.type);
    if (!name) return;
    c.name = name;
    save();
    pushServerToAll(s);
  },

  channelDelete(u, d, ws) {
    const s = db.servers[d.server];
    const c = s?.channels.find(x => x.id === d.channel);
    if (!c || s.owner !== u.email) return;
    if (c.type === 'text' && s.channels.filter(x => x.type === 'text').length <= 1) return wsSend(ws, { t: 'err', text: 'O servidor precisa ter pelo menos um canal de texto.' });
    s.channels = s.channels.filter(x => x !== c);
    closeRoom(`vc:${s.id}:${c.id}`);
    delete db.messages[`ch:${s.id}:${c.id}`];
    save();
    pushServerToAll(s);
  },

  serverInviteSend(u, d) {
    const s = db.servers[d.server];
    const e = normEmail(d.email);
    if (!s || !s.members.includes(u.email) || !db.users[e] || !canPost(u, dmId(u.email, e))) return;
    const icon = typeof s.icon === 'string' && s.icon.length < 20 ? s.icon : '🌐';
    deliver(dmId(u.email, e), u.email, { type: 'srvinvite', server: { id: s.id, name: s.name, icon, accent: s.accent }, code: s.invite });
  },

  /* -------------------------------------------- chamadas (WebRTC) */
  callJoin(u, d, ws) {
    const room = String(d.room || '');
    if (!roomAccess(room, u.email) || ws.room === room) return;
    leaveRoom(ws);
    let r = rooms.get(room);
    const isNew = !r;
    if (!r) { r = new Map(); rooms.set(room, r); roomMeta.set(room, { started: Date.now(), peak: 0, starter: u.email }); }
    if (r.size >= 12) return wsSend(ws, { t: 'err', text: 'Essa sala está cheia (máximo de 12 pessoas).' });
    const part = { peerId: ws.peerId, email: u.email, mic: !!d.mic, cam: !!d.cam, screen: false, deaf: false };
    const others = roomList(room);
    r.set(ws.peerId, part);
    ws.room = room;
    const meta = roomMeta.get(room);
    meta.peak = Math.max(meta.peak, new Set([...r.values()].map(p => p.email)).size);
    wsSend(ws, { t: 'callJoined', room, self: ws.peerId, peers: others, ice: iceFor(ws.host, u.email), relay: salaPrecisaRelay(room) });
    for (const o of others) wsSend(peers.get(o.peerId), { t: 'callPeer', room, peer: part });
    broadcastRoster(room);
    if (isNew && room.startsWith('conv:')) {
      const conv = room.slice(5);
      deliver(conv, u.email, { type: 'call', event: 'start', video: !!d.cam });
      for (const m of convMembers(conv)) {
        if (m !== u.email && !db.users[m]?.contacts[u.email]?.blocked) sendTo(m, { t: 'ring', conv, from: u.email, video: !!d.cam });
      }
    }
  },

  callLeave(u, d, ws) { leaveRoom(ws); },

  callState(u, d, ws) {
    const r = rooms.get(ws.room);
    const p = r?.get(ws.peerId);
    if (!p) return;
    p.mic = !!d.mic; p.cam = !!d.cam; p.screen = !!d.screen; p.deaf = !!d.deaf;
    for (const o of r.values()) if (o !== p) wsSend(peers.get(o.peerId), { t: 'callPeerState', room: ws.room, peer: p });
    broadcastRoster(ws.room);
  },

  rtc(u, d, ws) {
    const target = peers.get(String(d.to || ''));
    if (!target || !ws.room || target.room !== ws.room) return;
    wsSend(target, { t: 'rtc', from: ws.peerId, data: d.data });
  },

  callDecline(u, d) {
    const conv = String(d.conv || '');
    if (!canPost(u, conv)) return;
    for (const m of convMembers(conv)) if (m !== u.email) sendTo(m, { t: 'callDeclined', conv, from: u.email });
  },
};

/* ------------------------------------------------- servidores: utils */
function validIcon(icon) {
  if (typeof icon !== 'string' || !icon) return null;
  if (icon.length <= 16 && !/[<>"']/.test(icon)) return icon;
  if (/^data:image\/(png|jpeg|webp|gif);base64,/.test(icon) && icon.length < 300000) return icon;
  return null;
}
function newInvite() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let code;
  do { code = Array.from(crypto.randomBytes(10), b => abc[b % abc.length]).join(''); } while (Object.values(db.servers).some(s => s.invite === code));
  return code;
}
function channelName(name, type) {
  const n = clip(name, 30).trim();
  if (type === 'voice') return n;
  return n.toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}\-_]/gu, '').slice(0, 30);
}
function serverView(viewer, s) {
  const voice = {};
  for (const c of s.channels) if (c.type === 'voice') voice[c.id] = roomList(`vc:${s.id}:${c.id}`);
  return {
    id: s.id, name: s.name, icon: s.icon, accent: s.accent, owner: s.owner, invite: s.invite,
    channels: s.channels, members: s.members.map(m => memberView(viewer, m)), voice,
  };
}
const listServers = email => Object.values(db.servers).filter(s => s.members.includes(email)).map(s => serverView(email, s));
function pushServerToAll(s) {
  for (const m of s.members) sendTo(m, { t: 'server', server: serverView(m, s) });
}
function removeFromServer(s, email, event) {
  s.members = s.members.filter(m => m !== email);
  for (const c of s.channels) {
    const r = rooms.get(`vc:${s.id}:${c.id}`);
    if (r) for (const p of [...r.values()]) if (p.email === email) leaveRoom(peers.get(p.peerId));
  }
  save();
  const first = s.channels.find(c => c.type === 'text');
  if (first) deliver(`ch:${s.id}:${first.id}`, email, { type: 'sys', event, who: email });
  sendTo(email, { t: 'serverGone', id: s.id, reason: event === 'srvkick' ? `Você foi removido(a) do servidor "${s.name}".` : '' });
  pushServerToAll(s);
}

/* ---------------------------------------------------- salas de chamada */
const rooms = new Map();    // roomId -> Map(peerId -> participante)
const roomMeta = new Map(); // roomId -> { started, peak, starter }
const peers = new Map();    // peerId -> ws

function roomAccess(room, email) {
  if (room.startsWith('vc:')) {
    const [, sid, cid] = room.split(':');
    const s = db.servers[sid];
    const c = s?.channels.find(x => x.id === cid);
    return !!(s && c && c.type === 'voice' && s.members.includes(email));
  }
  if (room.startsWith('conv:')) return canPost(db.users[email], room.slice(5));
  return false;
}
const roomList = room => [...(rooms.get(room)?.values() || [])].map(p => ({ ...p }));

function broadcastRoster(room) {
  const participants = roomList(room);
  if (room.startsWith('vc:')) {
    const [, sid, cid] = room.split(':');
    const s = db.servers[sid];
    if (s) for (const m of s.members) sendTo(m, { t: 'voiceState', server: sid, channel: cid, participants });
  } else {
    const conv = room.slice(5);
    for (const m of convMembers(conv) || []) sendTo(m, { t: 'callState', conv, participants });
  }
}

function leaveRoom(ws) {
  const room = ws?.room;
  if (!room) return;
  ws.room = null;
  const r = rooms.get(room);
  if (!r) return;
  const me = r.get(ws.peerId);
  r.delete(ws.peerId);
  for (const o of r.values()) wsSend(peers.get(o.peerId), { t: 'callPeerLeft', room, peerId: ws.peerId });
  if (!r.size) {
    rooms.delete(room);
    const meta = roomMeta.get(room);
    roomMeta.delete(room);
    if (room.startsWith('conv:') && me && meta && convMembers(room.slice(5))) {
      deliver(room.slice(5), meta.starter, { type: 'call', event: meta.peak > 1 ? 'end' : 'missed', dur: Date.now() - meta.started });
    }
  }
  broadcastRoster(room);
}

function closeRoom(room) {
  const r = rooms.get(room);
  if (!r) return;
  for (const p of [...r.values()]) {
    const ws = peers.get(p.peerId);
    if (ws) { wsSend(ws, { t: 'callKicked', room }); leaveRoom(ws); }
  }
}

function activeCallsFor(email) {
  const out = [];
  for (const room of rooms.keys()) {
    if (room.startsWith('conv:') && convMembers(room.slice(5))?.includes(email)) out.push({ conv: room.slice(5), participants: roomList(room) });
  }
  return out;
}

/* ------------------------------------------- funções compartilhadas */
const MAX_P2P_FILE = 4 * 1024 * 1024 * 1024;

function addContactCore(u, e, groupId, ws, porEmail = false) {
  const t = db.users[e];
  if (!t || u.contacts[e]) return;
  const group = u.groups.find(g => g.id === groupId)?.id || u.defaultGroup || u.groups[0]?.id;
  u.contacts[e] = porEmail ? { group, blocked: false, porEmail: true } : { group, blocked: false };
  u.requests = u.requests.filter(r => r !== e);
  if (!t.contacts[u.email] && !t.requests.includes(u.email)) {
    t.requests.push(u.email);
    sendTo(e, { t: 'request', request: { email: u.email, name: u.name, avatar: u.avatar, accent: u.accent } });
  }
  save();
  pushContacts(u.email);
  pushOneContact(e, u.email);
  wsSend(ws, { t: 'info', text: t.contacts[u.email] ? `${t.name} foi adicionado(a) à sua lista.` : `Convite enviado para ${t.name}. Assim que aceitar, vocês poderão conversar.` });
}

function deleteServer(s, reason) {
  for (const c of s.channels) { closeRoom(`vc:${s.id}:${c.id}`); delete db.messages[`ch:${s.id}:${c.id}`]; }
  delete db.servers[s.id];
  save();
  for (const m of s.members) sendTo(m, { t: 'serverGone', id: s.id, reason: m === s.owner ? '' : reason });
}

// IP de quem acessa. Os cabeçalhos X-Forwarded-For / CF-Connecting-IP só valem quando a conexão vem
// de um proxy confiável: a própria máquina (cloudflared/Caddy) ou os IPs em PROXIES_CONFIAVEIS
// (ex.: um proxy reverso em outra máquina da rede local). Senão qualquer um poderia falsificar o IP registrado.
const semV6 = a => String(a || '').trim().replace(/^::ffff:/, '');
const isLoopback = a => ['127.0.0.1', '::1'].includes(semV6(a));
const CONFIAR_CF = process.env.CONFIAR_CLOUDFLARE === '1';
const PROXIES = new Set((process.env.PROXIES_CONFIAVEIS || '').split(/[\s,;]+/).map(semV6).filter(Boolean));
// Faixas IPv4 da Cloudflare (https://www.cloudflare.com/ips-v4): se o proxy local recebeu da Cloudflare
// (nuvem laranja), o IP real vem no CF-Connecting-IP.
const CF_V4 = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22']
  .map(c => { const [ip, bits] = c.split('/'); return [ip.split('.').reduce((n, o) => n * 256 + Number(o), 0), 2 ** (32 - Number(bits))]; });
const ipNum = a => /^\d+\.\d+\.\d+\.\d+$/.test(a) ? a.split('.').reduce((n, o) => n * 256 + Number(o), 0) : -1;
const daCloudflare = a => { const n = ipNum(semV6(a)); return n >= 0 && CF_V4.some(([base, tam]) => n >= base && n < base + tam); };
const clientIp = req => {
  const remote = semV6(req.socket.remoteAddress);
  if (!TRUST_PROXY || !(isLoopback(remote) || PROXIES.has(remote))) return remote;
  // CF-Connecting-IP só vale com CONFIAR_CLOUDFLARE=1 (túnel da Cloudflare): fora disso, qualquer um mandaria
  // esse cabeçalho por outro caminho (ex.: Tailscale Funnel, que também chega pelo loopback) e escolheria o IP.
  const cf = CONFIAR_CF ? semV6(req.headers['cf-connecting-ip']) : '';
  if (isLoopback(remote) && cf) return cf; // cloudflared na própria máquina
  const salto = semV6(String(req.headers['x-forwarded-for'] || '').split(',').pop()) || semV6(req.headers['x-real-ip']);
  if (cf && daCloudflare(salto)) return cf; // proxy local recebeu da Cloudflare
  return salto || remote;
};

const gov = governanca({
  db, save, sendTo, wsSend, online, convMembers, deliver, pushContacts, pushOneContact, meView, removeFromServer, deleteServer,
  leaveAllRooms: leaveRoom, addContactCore, DATA,
});
Object.assign(handlers, gov.handlers);

/* ------------------------------------------------------------- HTTP */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.webmanifest': 'application/manifest+json',
};

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('Arquivo grande demais'), { status: 413 })); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
async function readJson(req) {
  try { return JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}'); } catch { return {}; }
}

const uploadsPorConta = new Map();
const uploadsPorIp = new Map();
const MAX_BYTES_DIA = 300 * 1024 * 1024;
function discoLivre() {
  try { const st = fs.statfsSync(FILES); return st.bavail * st.bsize; } catch { return Infinity; }
}

const falhasLogin = new Map();
const cadastrosIp = new Map();
const CADASTROS_POR_IP = Math.max(1, Number(process.env.CADASTROS_POR_IP_HORA) || 5);
const cadastrosTotal = new Map();
const denunciasIp = new Map();
const denunciasTotal = new Map();
const loginAttempts = new Map();
const TENTATIVAS_MIN = Math.max(1, Number(process.env.TENTATIVAS_POR_MINUTO) || 20);
function tooManyAttempts(ip, max = TENTATIVAS_MIN) {
  const now = Date.now();
  const a = (loginAttempts.get(ip) || []).filter(t => now - t < 60000);
  a.push(now);
  loginAttempts.set(ip, a);
  return a.length > max;
}

/* ------------------------------ Entrar com o Google (OAuth 2.0 + PKCE + state em cookie) */
// O Google não deixa fazer login dentro de WebView, então o app abre o navegador do sistema e
// recebe a resposta num endereço local (127.0.0.1), como manda a RFC 8252.
const GOOGLE_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const GOOGLE_SECRET = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
const GOOGLE_TOKEN_URL = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token'; // trocado só nos testes
const googleAtivo = () => !!(GOOGLE_ID && GOOGLE_SECRET && URL_PUBLICA);
const gEstados = new Map();   // state -> { verifier, ts, porta, n, vincular }
const gTickets = new Map();   // ticket de uso único (2 min) -> resultado
const gPendentes = new Map(); // cadastro esperando nick/nascimento (30 min)
const gVinculos = new Map();  // pedido para ligar o Google a uma conta já logada (5 min)
function limparMapa(m, ms) { const t = Date.now(); for (const [k, v] of m) if (t - v.ts > ms) m.delete(k); }
function cookies(req) {
  const out = {};
  for (const p of String(req.headers.cookie || '').split(';')) {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  }
  return out;
}
const usuarioPorGoogle = sub => Object.values(db.users).find(u => u.google?.sub === sub);
function paginaGoogle(res, titulo, texto) {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'", 'Referrer-Policy': 'no-referrer' });
  res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>MSN 2026</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e7eef8;font:16px 'Segoe UI',system-ui,sans-serif;text-align:center">
<div style="max-width:420px;padding:24px"><h1 style="font-size:22px">${escHtml(titulo)}</h1><p style="color:#9fb0c6">${escHtml(texto)}</p></div>`);
}
async function trocarCodigoGoogle(code, verifier) {
  const r = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: GOOGLE_ID, client_secret: GOOGLE_SECRET, redirect_uri: URL_PUBLICA + '/api/google/volta', grant_type: 'authorization_code', code_verifier: verifier }),
    signal: AbortSignal.timeout(10000),
  });
  const d = await r.json().catch(() => ({}));
  const partes = String(d.id_token || '').split('.');
  if (!r.ok || partes.length !== 3) return null;
  // O id_token veio direto do Google por HTTPS (sem passar pelo navegador), então basta conferir os campos (OIDC Core 3.1.3.7).
  let p;
  try { p = JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8')); } catch { return null; }
  if (p.aud !== GOOGLE_ID || !['https://accounts.google.com', 'accounts.google.com'].includes(p.iss)) return null;
  if (!(p.exp * 1000 > Date.now()) || p.email_verified !== true || !p.sub || !validEmail(normEmail(p.email))) return null;
  return { sub: String(p.sub), email: normEmail(p.email), nome: clip(p.name || p.given_name || '', 80) };
}
function novaSessao(email) {
  const token = uid(24);
  db.tokens[token] = { email, ts: Date.now(), used: Date.now() };
  save();
  return token;
}

async function apiGoogle(req, res, url, route, ip) {
  if (!googleAtivo()) return json(res, 404, { error: 'O login com Google não está ligado neste servidor.' });

  if (route === '/api/google/inicio' && req.method === 'GET') {
    if (tooManyAttempts('g:' + ip, 40)) return paginaGoogle(res, 'Calma aí', 'Muitas tentativas. Espere um minuto e tente de novo.');
    limparMapa(gEstados, 10 * 60000);
    let doIp = 0;
    for (const e of gEstados.values()) if (e.ip === ip) doIp++;
    if (doIp >= 15 || gEstados.size > 20000) return paginaGoogle(res, 'Calma aí', 'Muitos logins abertos ao mesmo tempo. Espere uns minutos e tente de novo.');
    const porta = Number(url.searchParams.get('porta')) || 0;
    const n = String(url.searchParams.get('n') || '');
    if (porta && (!Number.isInteger(porta) || porta < 1024 || porta > 65535 || !/^[A-Za-z0-9_-]{16,64}$/.test(n))) return paginaGoogle(res, 'Link inválido', 'Abra o login pelo MSN 2026 de novo.');
    let vincular = null;
    const v = url.searchParams.get('vincular');
    if (v) {
      const pedido = gVinculos.get(v);
      gVinculos.delete(v);
      if (!pedido || Date.now() - pedido.ts > 5 * 60000) return paginaGoogle(res, 'Link vencido', 'Volte ao MSN 2026 e tente ligar o Google de novo.');
      vincular = pedido.email;
    }
    const state = uid(24);
    const verifier = crypto.randomBytes(32).toString('base64url');
    gEstados.set(state, { verifier, ts: Date.now(), porta, n, vincular, ip });
    const q = new URLSearchParams({
      client_id: GOOGLE_ID, redirect_uri: URL_PUBLICA + '/api/google/volta', response_type: 'code', scope: 'openid email profile',
      state, code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', prompt: 'select_account',
    });
    const seguro = URL_PUBLICA.startsWith('https:') ? '; Secure' : '';
    res.writeHead(302, {
      Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      // Prende o login a ESTE navegador: um link /volta de outra pessoa não funciona aqui (login CSRF).
      'Set-Cookie': `msn_g=${state}; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=600${seguro}`,
    });
    return res.end();
  }

  if (route === '/api/google/volta' && req.method === 'GET') {
    const state = String(url.searchParams.get('state') || '');
    const st = gEstados.get(state);
    gEstados.delete(state);
    const limpa = `msn_g=; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=0${URL_PUBLICA.startsWith('https:') ? '; Secure' : ''}`;
    if (!st || Date.now() - st.ts > 10 * 60000 || cookies(req).msn_g !== state) {
      res.setHeader('Set-Cookie', limpa);
      return paginaGoogle(res, 'Não deu certo', 'O login demorou demais ou foi aberto em outro navegador. Volte ao MSN 2026 e tente de novo.');
    }
    let resultado;
    const g = url.searchParams.get('error') ? null : await trocarCodigoGoogle(String(url.searchParams.get('code') || ''), st.verifier).catch(() => null);
    if (!g) resultado = { error: url.searchParams.get('error') === 'access_denied' ? 'Login com o Google cancelado.' : 'Não consegui confirmar sua conta Google. Tente de novo.' };
    else if (st.vincular) {
      const u = db.users[st.vincular];
      const outro = usuarioPorGoogle(g.sub);
      if (!u) resultado = { error: 'Conta não encontrada.' };
      else if (outro && outro !== u) resultado = { error: 'Essa conta Google já está ligada a outro MSN.' };
      else resultado = { vincular: u.email, sub: g.sub, gEmail: g.email };
    } else {
      const u = usuarioPorGoogle(g.sub);
      if (u) resultado = { entrar: u.email };
      // Já existe conta com senha nesse e-mail: não liga sozinho (quem criou a conta pode não ser o dono do e-mail).
      else if (db.users[g.email]) resultado = { error: 'Já existe uma conta com este e-mail. Entre com sua senha e depois ligue o Google em Menu › Privacidade e meus dados.' };
      else {
        limparMapa(gPendentes, 30 * 60000);
        const id = uid(24);
        gPendentes.set(id, { ...g, ts: Date.now() });
        resultado = { pendente: id, email: g.email, nome: g.nome };
      }
    }
    limparMapa(gTickets, 2 * 60000);
    const ticket = uid(24);
    // O ticket só vale para quem abriu o login: no navegador, junto com um cookie deste navegador;
    // no app, junto com o "n" secreto que só o app conhece. Assim um link #google= enviado por outra
    // pessoa não serve (login CSRF).
    const amarra = st.porta ? st.n : uid(24);
    gTickets.set(ticket, { ...resultado, amarra, ts: Date.now() });
    res.writeHead(302, {
      Location: st.porta ? `http://127.0.0.1:${st.porta}/msn-google?t=${ticket}&n=${st.n}` : `/#google=${ticket}`,
      'Set-Cookie': st.porta ? limpa : [limpa, `msn_gt=${amarra}; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=180${URL_PUBLICA.startsWith('https:') ? '; Secure' : ''}`],
      'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    });
    return res.end();
  }

  // O app troca o ticket (uso único) pela sessão. O token nunca aparece em URL.
  if (route === '/api/google/trocar' && req.method === 'POST') {
    if (tooManyAttempts('g:' + ip, 40)) return json(res, 429, { error: 'Muitas tentativas. Aguarde um minuto.' });
    const b = await readJson(req);
    const t = gTickets.get(String(b.ticket || ''));
    gTickets.delete(String(b.ticket || ''));
    if (!t || Date.now() - t.ts > 2 * 60000) return json(res, 400, { error: 'O login venceu. Tente de novo.' });
    const prova = String(b.n || cookies(req).msn_gt || '');
    if (prova.length !== t.amarra.length || !crypto.timingSafeEqual(Buffer.from(prova), Buffer.from(t.amarra))) return json(res, 400, { error: 'Este login não foi aberto aqui. Clique em “Entrar com o Google” de novo.' });
    if (t.error) return json(res, 400, { error: t.error });
    if (t.vincular) {
      // Ligar o Google exige a sessão da própria conta que pediu.
      const u = userFromToken(req.headers.authorization);
      if (!u || u.email !== t.vincular) return json(res, 403, { error: 'Entre na sua conta antes de ligar o Google.' });
      const outro = usuarioPorGoogle(t.sub);
      if (outro && outro !== u) return json(res, 409, { error: 'Essa conta Google já está ligada a outro MSN.' });
      u.google = { sub: t.sub, email: t.gEmail };
      gov.logAccess(u.email, ip, 'google ligado');
      save();
      return json(res, 200, { vinculado: true });
    }
    if (t.pendente) return json(res, 200, { pendente: t.pendente, email: t.email, nome: t.nome });
    const u = db.users[t.entrar];
    if (!u) return json(res, 400, { error: 'Conta não encontrada.' });
    if (u.suspended) return json(res, 403, { error: `Esta conta está suspensa. Motivo: ${u.suspended.reason}.` });
    gov.logAccess(u.email, ip, 'login google');
    return json(res, 200, { token: novaSessao(u.email), email: u.email });
  }

  // Primeiro login com o Google: só falta escolher o nick, a data de nascimento e aceitar os termos.
  if (route === '/api/google/concluir' && req.method === 'POST') {
    if (tooManyAttempts('g:' + ip, 40)) return json(res, 429, { error: 'Muitas tentativas. Aguarde um minuto.' });
    const b = await readJson(req);
    const p = gPendentes.get(String(b.pendente || ''));
    if (!p || Date.now() - p.ts > 30 * 60000) return json(res, 400, { error: 'O cadastro venceu. Entre com o Google de novo.' });
    const name = clip(b.name, 80).trim();
    const nick = slugNick(b.nick || name);
    const birth = String(b.birth || '');
    const age = gov.ageOf(birth);
    if (!name) return json(res, 400, { error: 'Escolha um nome de exibição.' });
    if (!nick) return json(res, 400, { error: 'O nick precisa de pelo menos 2 letras ou números.' });
    if (age === null || age > 120 || age < 0) return json(res, 400, { error: 'Informe sua data de nascimento.' });
    if (age < gov.CONFIG.idadeMinima) return json(res, 400, { error: `O MSN 2026 é para pessoas a partir de ${gov.CONFIG.idadeMinima} anos.` });
    if (!b.terms) return json(res, 400, { error: 'Para criar a conta, aceite os Termos de Uso e confirme que leu a Política de Privacidade.' });
    if (db.users[p.email] || usuarioPorGoogle(p.sub)) { gPendentes.delete(b.pendente); return json(res, 409, { error: 'Esta conta já existe. Entre com o Google de novo.' }); }
    gPendentes.delete(b.pendente);
    const u = db.users[p.email] = newUser(p.email, name, null, birth);
    u.google = { sub: p.sub, email: p.email };
    darCodigo(u, nick);
    gov.recordTerms(u);
    gov.logAccess(p.email, ip, 'cadastro google');
    return json(res, 200, { token: novaSessao(p.email), email: p.email });
  }

  // Ligar o Google a uma conta que já existe (precisa estar logado).
  if (route === '/api/google/vincular' && req.method === 'POST') {
    const u = userFromToken(req.headers.authorization);
    if (!u) return json(res, 401, { error: 'Sessão inválida.' });
    if (tooManyAttempts('x:' + ip, 10)) return json(res, 429, { error: 'Muitas tentativas. Aguarde um minuto.' });
    const b = await readJson(req);
    // Pede a senha de novo: quem roubou só a sessão não consegue pendurar o próprio Google na conta.
    if (u.pass && !(await checkPassword(u, b.password))) return json(res, 403, { error: 'Senha incorreta.' });
    limparMapa(gVinculos, 5 * 60000);
    for (const [k, e] of gVinculos) if (e.email === u.email) gVinculos.delete(k); // um pedido por conta
    const v = uid(24);
    gVinculos.set(v, { email: u.email, ts: Date.now() });
    return json(res, 200, { vincular: v });
  }
  if (route === '/api/google/desvincular' && req.method === 'POST') {
    const u = userFromToken(req.headers.authorization);
    if (!u) return json(res, 401, { error: 'Sessão inválida.' });
    if (!u.pass) return json(res, 400, { error: 'Crie uma senha antes: sem o Google você não teria como entrar.' });
    delete u.google;
    save();
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: 'Não encontrado.' });
}

async function api(req, res, url) {
  const route = url.pathname;
  const ip = clientIp(req);
  if (route.startsWith('/api/google/')) return apiGoogle(req, res, url, route, ip);

  if (route === '/api/register' && req.method === 'POST') {
    if (tooManyAttempts(ip)) return json(res, 429, { error: 'Muitas tentativas. Aguarde um minuto.' });
    // Contas em massa: no máximo 5 por IP por hora (CADASTROS_POR_IP_HORA) e 300 no servidor todo por hora.
    if (limiteAtingido(cadastrosIp, ip, CADASTROS_POR_IP, 3600e3) || limiteAtingido(cadastrosTotal, '*', 300, 3600e3)) {
      return json(res, 429, { error: 'Muitas contas novas criadas agora. Tente de novo mais tarde.' });
    }
    const b = await readJson(req);
    const email = normEmail(b.email);
    const name = clip(b.name, 80).trim();
    const password = String(b.password || '');
    const birth = String(b.birth || '');
    const age = gov.ageOf(birth);
    if (!validEmail(email)) return json(res, 400, { error: 'Digite um e-mail válido.' });
    if (!name) return json(res, 400, { error: 'Escolha um nome de exibição.' });
    const senha = checarSenha(password, { email, nome: name });
    if (!senha.ok) return json(res, 400, { error: senha.erro });
    if (age === null || age > 120 || age < 0) return json(res, 400, { error: 'Informe sua data de nascimento.' });
    if (age < gov.CONFIG.idadeMinima) return json(res, 400, { error: `O MSN 2026 é para pessoas a partir de ${gov.CONFIG.idadeMinima} anos.` });
    if (!b.terms) return json(res, 400, { error: 'Para criar a conta, aceite os Termos de Uso e confirme que leu a Política de Privacidade.' });
    if (db.users[email]) return json(res, 409, { error: 'Este e-mail já está cadastrado.' });
    const u = db.users[email] = newUser(email, name, password, birth);
    darCodigo(u, nickPadrao(u));
    gov.recordTerms(u);
    gov.logAccess(email, ip, 'cadastro');
    const token = uid(24);
    db.tokens[token] = { email, ts: Date.now(), used: Date.now() };
    save();
    return json(res, 200, { token, email });
  }

  if (route === '/api/login' && req.method === 'POST') {
    if (tooManyAttempts(ip)) return json(res, 429, { error: 'Muitas tentativas. Aguarde um minuto.' });
    const b = await readJson(req);
    const email = normEmail(b.email);
    const u = db.users[email];
    // Por conta: 10 senhas erradas em 15 min travam a conta por um tempo (mesmo trocando de IP).
    const falhas = (falhasLogin.get(email) || []).filter(t => Date.now() - t < 15 * 60000);
    if (falhas.length >= 10) return json(res, 429, { error: 'Muitas tentativas erradas nesta conta. Espere 15 minutos.' });
    const ok = await checkPassword(u, b.password);
    if (!ok) {
      if (u) { falhas.push(Date.now()); falhasLogin.set(email, falhas); }
      return json(res, 401, { error: 'O endereço de e-mail ou a senha não estão corretos.' });
    }
    falhasLogin.delete(email);
    if (u.suspended) return json(res, 403, { error: `Esta conta está suspensa. Motivo: ${u.suspended.reason}.${gov.CONFIG.contato ? ` Para contestar, escreva para ${gov.CONFIG.contato} informando o protocolo ${u.suspended.report || ''}.` : ''}` });
    gov.logAccess(email, ip, 'login');
    const token = uid(24);
    db.tokens[token] = { email, ts: Date.now(), used: Date.now() };
    save();
    return json(res, 200, { token, email });
  }

  if (route === '/api/logout' && req.method === 'POST') {
    delete db.tokens[req.headers.authorization || ''];
    save();
    return json(res, 200, { ok: true });
  }

  if (route === '/api/upload' && req.method === 'POST') {
    const u = userFromToken(req.headers.authorization);
    if (!u) return json(res, 401, { error: 'Sessão inválida.' });
    const kind = url.searchParams.get('kind');
    if (!['image', 'sticker', 'voz', 'wink'].includes(kind)) return json(res, 400, { error: 'Arquivos vão direto entre as pessoas (P2P), sem passar pelo servidor.' });
    if (gov.isPending(u)) return json(res, 403, { error: 'Sua conta precisa ser vinculada a um responsável primeiro.' });
    const conv = url.searchParams.get('conv') || '';
    if ((kind === 'file' || kind === 'voz') && !convMembers(conv)?.includes(u.email)) return json(res, 403, { error: 'Conversa inválida.' });
    const name = clip(url.searchParams.get('name') || 'arquivo', 200).replace(/[\\/:*?"<>|\r\n]/g, '_');
    const type = clip(req.headers['content-type'] || 'application/octet-stream', 100).split(';')[0].trim().toLowerCase();
    if (kind === 'voz' && !/^audio\/(webm|ogg|mp4|mpeg)$/.test(type)) return json(res, 400, { error: 'Formato de áudio não suportado.' });
    if (kind === 'wink' && !/^(image\/(png|jpeg|gif|webp)|video\/(mp4|webm))$/.test(type)) return json(res, 400, { error: 'O wink pode ser um GIF, WEBP, PNG, JPG, MP4 ou WEBM.' });
    if (kind !== 'file' && kind !== 'voz' && kind !== 'wink' && !/^image\/(png|jpeg|gif|webp)$/.test(type)) return json(res, 400, { error: 'Envie uma imagem PNG, JPG, GIF ou WEBP.' });
    // Cotas: ninguém enche o disco do servidor sozinho.
    const ipUp = clientIp(req);
    if (limiteAtingido(uploadsPorConta, u.email, 60, 3600e3) || limiteAtingido(uploadsPorIp, ipUp, 120, 3600e3)) {
      return json(res, 429, { error: 'Muitos envios em pouco tempo. Espere um pouco.' });
    }
    const hoje = Date.now() - 24 * 3600e3;
    const bytesHoje = Object.values(db.files).reduce((n, f) => n + (f.owner === u.email && f.ts > hoje ? f.size : 0), 0);
    if (bytesHoje > MAX_BYTES_DIA) return json(res, 429, { error: 'Você já enviou muita coisa hoje. Tente amanhã.' });
    if (discoLivre() < 1024 ** 3) return json(res, 507, { error: 'O servidor está sem espaço agora. Tente mais tarde.' });
    let body;
    try { body = await readBody(req, kind === 'file' ? MAX_UPLOAD : kind === 'voz' ? 1024 * 1024 : kind === 'wink' ? 6 * 1024 * 1024 : 8 * 1024 * 1024); } catch (e) { return json(res, e.status || 400, { error: 'O arquivo é grande demais.' }); }
    const id = uid(16);
    fs.writeFileSync(path.join(FILES, id), body);
    db.files[id] = { name, size: body.length, owner: u.email, conv, kind, type, ts: Date.now() };
    save();
    return json(res, 200, { id });
  }

  if (route === '/api/sounds' && req.method === 'GET') {
    let files = [];
    try { files = fs.readdirSync(path.join(PUBLIC, 'assets', 'sounds')).filter(f => /\.(mp3|wav|ogg)$/i.test(f)); } catch { /* sem pasta */ }
    return json(res, 200, { files });
  }

  if (route === '/api/gifs' && req.method === 'GET') {
    const gu = userFromToken(req.headers.authorization);
    if (!gu) return json(res, 401, { error: 'Sessão inválida.' });
    if (!GIPHY_KEY) return json(res, 200, { disabled: true, results: [] });
    const rating = gov.isMinor(gu) ? 'g' : 'pg-13'; // ECA Digital: conteúdo adequado à idade
    const q = clip(url.searchParams.get('q') || '', 80);
    const kind = url.searchParams.get('type') === 'stickers' ? 'stickers' : 'gifs';
    const endpoint = q
      ? `https://api.giphy.com/v1/${kind}/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=24&rating=${rating}&lang=pt`
      : `https://api.giphy.com/v1/${kind}/trending?api_key=${GIPHY_KEY}&limit=24&rating=${rating}`;
    try {
      const r = await fetch(endpoint);
      const data = await r.json();
      const results = (data.data || []).map(g => ({
        title: g.title,
        url: g.images?.fixed_height?.url,
        preview: g.images?.fixed_height_small?.url || g.images?.fixed_height?.url,
        w: Number(g.images?.fixed_height?.width) || 0,
        h: Number(g.images?.fixed_height?.height) || 0,
      })).filter(g => g.url);
      return json(res, 200, { results });
    } catch {
      return json(res, 502, { error: 'Não foi possível buscar GIFs agora.' });
    }
  }

  // ---- LGPD: informações públicas, portabilidade e exclusão
  if (route === '/api/info' && req.method === 'GET') {
    const C = gov.CONFIG;
    return json(res, 200, {
      controlador: C.controlador, contato: C.contato, termos: C.termosVersao, idadeMinima: C.idadeMinima, idadeVinculo: C.idadeVinculo,
      retencaoDias: { mensagens: C.ret.mensagens / 86400000, arquivos: C.ret.arquivos / 86400000, acessos: C.ret.acessos / 86400000, inatividade: C.ret.inatividade / 86400000 },
      gifs: !!GIPHY_KEY, categorias: gov.CATEGORIAS, google: googleAtivo(),
    });
  }

  if (route === '/api/me/dados' && req.method === 'GET') {
    const token = req.headers.authorization || '';
    const u = userFromToken(token);
    if (!u) return json(res, 401, { error: 'Sessão inválida.' });
    const origin = `${req.headers['x-forwarded-proto'] && TRUST_PROXY ? req.headers['x-forwarded-proto'] : req.socket.encrypted ? 'https' : 'http'}://${req.headers.host}`;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="meus-dados-msn2026.json"', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(ocultar(u.email, gov.exportData(u, origin, chaveArquivos(token))), null, 2));
  }

  if (route === '/api/me/excluir' && req.method === 'POST') {
    const u = userFromToken(req.headers.authorization);
    if (!u) return json(res, 401, { error: 'Sessão inválida.' });
    if (tooManyAttempts('x:' + ip, 10)) return json(res, 429, { error: 'Muitas tentativas. Aguarde um minuto.' });
    const b = await readJson(req);
    if (u.pass ? !(await checkPassword(u, b.password)) : String(b.confirmar || '').trim().toUpperCase() !== 'EXCLUIR') return json(res, 403, { error: u.pass ? 'Senha incorreta.' : 'Digite EXCLUIR para confirmar.' });
    gov.deleteAccount(u.email, 'pedido do titular');
    return json(res, 200, { ok: true });
  }

  // ---- Quantas pessoas estão no MSN agora (aparece na tela de entrar)
  if (route === '/api/estatisticas' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=30');
    return json(res, 200, estatisticas());
  }

  // ---- Atualização do app de Windows
  if (route === '/api/app/versao' && req.method === 'GET') {
    const v = versaoDoApp();
    if (!v) return json(res, 404, { error: 'Sem app de Windows neste servidor.' });
    return json(res, 200, v);
  }

  // ---- ECA Digital, Arts. 28-29: canal público de denúncia (não anônimo)
  if (route === '/api/denuncia' && req.method === 'POST') {
    if (tooManyAttempts(ip)) return json(res, 429, { error: 'Muitas tentativas. Aguarde um minuto.' });
    if (limiteAtingido(denunciasIp, ip, 10, 24 * 3600e3) || limiteAtingido(denunciasTotal, '*', 500, 24 * 3600e3)) {
      return json(res, 429, { error: 'Recebemos denúncias demais agora. Tente de novo amanhã ou escreva para o contato da Política de Privacidade.' });
    }
    const r = gov.publicReport(await readJson(req));
    return json(res, r.error ? 400 : 200, r);
  }

  return json(res, 404, { error: 'Não encontrado' });
}

// Links de arquivo usam uma chave só para arquivos (k), separada do token da sessão: se um link vazar
// (histórico, print, cópia), quem pegou não consegue entrar na conta.
const fkIndex = new Map();
let fkPronto = false;
function chaveArquivos(token) {
  const t = db.tokens[String(token || '')];
  if (!t) return '';
  if (!t.fk) { t.fk = uid(18); save(); }
  fkIndex.set(t.fk, String(token));
  return t.fk;
}
function userFromFileKey(k) {
  k = String(k || '');
  if (!k) return null;
  if (!fkPronto) { fkPronto = true; for (const [tok, v] of Object.entries(db.tokens)) if (v.fk) fkIndex.set(v.fk, tok); }
  const tok = fkIndex.get(k);
  if (!tok || db.tokens[tok]?.fk !== k) { fkIndex.delete(k); return null; }
  return userFromToken(tok);
}

function serveFile(req, res, url) {
  const id = url.pathname.slice('/files/'.length);
  const f = db.files[id];
  const u = userFromFileKey(url.searchParams.get('k'));
  if (!f || !u) { res.writeHead(404); return res.end(); }
  if ((f.kind === 'file' || f.kind === 'voz') && !convMembers(f.conv)?.includes(u.email)) { res.writeHead(403); return res.end(); }
  const p = path.join(FILES, id);
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  const inline = f.kind !== 'file';
  res.writeHead(200, {
    'Content-Type': inline ? f.type : 'application/octet-stream',
    'Content-Length': f.size,
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    'Cache-Control': 'private, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(p).pipe(res);
}

// Arquivos do app: comprimidos (brotli/gzip) e guardados na memória, com ETag.
// As páginas pedem "app.js?v=<versão>": enquanto a versão bate, o navegador nem pergunta de novo
// (cada janela de conversa do app abre sem baixar nada). Mudou o arquivo, muda a versão.
const zlib = require('zlib');
const COMPRIMIVEL = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest', '.txt']);
const DURAVEL = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.mp3', '.wav', '.ogg']);
const cacheEstatico = new Map(); // caminho -> { chave, buf, gz, br, etag }
function prepararEstatico(chaveCache, assinatura, ler, ext) {
  let c = cacheEstatico.get(chaveCache);
  if (c && c.chave === assinatura) return c;
  const buf = ler();
  c = { chave: assinatura, buf, gz: null, br: null, etag: '"' + crypto.createHash('sha256').update(buf).digest('base64url').slice(0, 22) + '"' };
  if (COMPRIMIVEL.has(ext) && buf.length > 600) {
    c.gz = zlib.gzipSync(buf, { level: 9 });
    // O brotli no máximo demora (~1 s no app.js): fica pronto em segundo plano; até lá vai o gzip.
    zlib.brotliCompress(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } }, (e, out) => { if (!e) c.br = out; });
  }
  if (cacheEstatico.size > 400) cacheEstatico.clear();
  cacheEstatico.set(chaveCache, c);
  return c;
}
function enviarEstatico(req, res, c, type, cacheControl) {
  const h = { 'Content-Type': type, 'Cache-Control': cacheControl, ETag: c.etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, h); return res.end(); }
  const aceita = String(req.headers['accept-encoding'] || '');
  let corpo = c.buf;
  if (c.br && /\bbr\b/.test(aceita)) { corpo = c.br; h['Content-Encoding'] = 'br'; }
  else if (c.gz && /\bgzip\b/.test(aceita)) { corpo = c.gz; h['Content-Encoding'] = 'gzip'; }
  h['Content-Length'] = corpo.length;
  res.writeHead(200, h);
  res.end(req.method === 'HEAD' ? undefined : corpo);
}
// Ao subir, já deixa os arquivos principais comprimidos: a primeira pessoa depois de um reinício não espera.
function aquecerEstaticos() {
  for (const f of ['app.js', 'style.css', 'icones.js', 'boot.js', 'senha.js']) {
    try { const p = path.join(PUBLIC, f); const st = fs.statSync(p); prepararEstatico(p, st.mtimeMs + ':' + st.size, () => fs.readFileSync(p), path.extname(f)); } catch { /* embutido no executável */ }
  }
}
setTimeout(aquecerEstaticos, 200).unref();
const ARQUIVOS_COM_VERSAO = /((?:href|src)=")(style\.css|boot\.js|senha\.js|icones\.js|app\.js)(")/g;

function serveStatic(req, res, url) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  const p = path.normalize(path.join(PUBLIC, rel));
  if (p !== PUBLIC && !p.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  const ext = path.extname(p).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  fs.stat(p, (err, st) => {
    try {
      if (!err && st.isFile()) {
        if (ext === '.html') return sendHtml(req, res, fs.readFileSync(p, 'utf8'));
        if (st.size > 8 * 1024 * 1024) {
          res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
          return req.method === 'HEAD' ? res.end() : fs.createReadStream(p).pipe(res);
        }
        const c = prepararEstatico(p, st.mtimeMs + ':' + st.size, () => fs.readFileSync(p), ext);
        const v = url.searchParams.get('v');
        const cc = v && v === versaoWeb() ? 'public, max-age=31536000, immutable' : DURAVEL.has(ext) ? 'public, max-age=86400' : 'no-cache';
        return enviarEstatico(req, res, c, type, cc);
      }
      if (sea) {
        try {
          const buf = Buffer.from(sea.getAsset('public' + rel.split(path.sep).join('/')));
          if (ext === '.html') return sendHtml(req, res, buf.toString('utf8'));
          return enviarEstatico(req, res, prepararEstatico('sea:' + rel, 'sea', () => buf, ext), type, 'no-cache');
        } catch { /* não embutido */ }
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404');
    } catch (e) { console.error('estático', e); if (!res.headersSent) res.writeHead(500); res.end(); }
  });
}

// O app de Windows para os amigos baixarem (link do convite). Basta copiar o MSN2026.exe
// para a pasta "downloads" ao lado do servidor.
// O app de Mac é o MSN2026-Mac.zip na mesma pasta (/baixar/mac).
function serveDownload(req, res, mac = false) {
  const nome = mac ? 'MSN2026-Mac.zip' : 'MSN2026.exe';
  const p = path.join(DOWNLOADS, nome);
  fs.stat(p, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(`O app de ${mac ? 'Mac' : 'Windows'} ainda não foi colocado neste servidor. Peça o ${nome} para quem te convidou.`);
    }
    res.writeHead(200, {
      'Content-Type': mac ? 'application/zip' : 'application/vnd.microsoft.portable-executable', 'Content-Length': st.size,
      'Content-Disposition': `attachment; filename="${nome}"`, 'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(p).pipe(res);
  });
}

// Versão do app de Windows que está em /baixar (o próprio .exe guarda "MSN2026-VERSAO:aaaammddhhmm").
// O app pergunta isto para saber se tem atualização; o SHA-256 permite conferir o download.
let cacheVersaoApp = { mtime: 0, info: null };
function versaoDoApp() {
  const p = path.join(DOWNLOADS, 'MSN2026.exe');
  let st;
  try { st = fs.statSync(p); } catch { return null; }
  let stSig = null;
  try { stSig = fs.statSync(p + '.sig').mtimeMs; } catch { /* sem assinatura */ }
  if (cacheVersaoApp.mtime === st.mtimeMs && cacheVersaoApp.size === st.size && cacheVersaoApp.sig === stSig) return cacheVersaoApp.info;
  let info = null;
  try {
    const buf = fs.readFileSync(p);
    const i = buf.indexOf(Buffer.from('MSN2026-VERSAO:', 'utf16le'));
    if (i >= 0) {
      const digitos = /^\d{8,14}/.exec(buf.subarray(i + 30, i + 30 + 28).toString('utf16le'));
      if (digitos) info = { versao: digitos[0], sha256: crypto.createHash('sha256').update(buf).digest('hex'), tamanho: buf.length };
      // Assinatura de quem compilou (MSN2026.exe.sig ao lado). Os apps 1.0+ só se atualizam com ela.
      let sig = '';
      try { sig = fs.readFileSync(p + '.sig', 'utf8').trim(); } catch { /* sem assinatura */ }
      if (info && /^[A-Za-z0-9+/=]{200,1400}$/.test(sig)) info.assinatura = sig;
    }
  } catch { /* arquivo sendo trocado */ }
  cacheVersaoApp = { mtime: st.mtimeMs, size: st.size, sig: stSig, info };
  return info;
}

// "Versão" do app web: muda quando app.js/style.css/index.html/icones.js mudam. Vai no hello; se mudar
// depois de uma reconexão, a página avisa "O MSN foi atualizado — Recarregar".
let cacheVersaoWeb = { quando: 0, v: '' };
function versaoWeb() {
  if (Date.now() - cacheVersaoWeb.quando < 2000) return cacheVersaoWeb.v;
  const h = crypto.createHash('sha256');
  for (const f of ['app.js', 'style.css', 'index.html', 'icones.js', 'boot.js', 'senha.js']) {
    try { const st = fs.statSync(path.join(PUBLIC, f)); h.update(f + st.mtimeMs + ':' + st.size); } catch { /* embutido */ }
  }
  cacheVersaoWeb = { quando: Date.now(), v: h.digest('hex').slice(0, 12) };
  return cacheVersaoWeb.v;
}

// Página do convite (/c/nick-1234): é o link que vai no WhatsApp. Mostra só o código (não diz se a
// conta existe nem o nome da pessoa) e dá os dois caminhos: baixar o app de Windows ou abrir no navegador.
function serveConvite(req, res, url) {
  let caminho = url.pathname;
  try { caminho = decodeURIComponent(caminho); } catch { /* % inválido */ }
  const m = /^\/c\/([a-z0-9_.]{2,16})[-#~](\d{4})\/?$/i.exec(caminho);
  if (!m) { res.writeHead(302, { Location: '/' }); return res.end(); }
  const nick = m[1].toLowerCase();
  const codigo = `${nick}#${m[2]}`;
  const base = URL_PUBLICA || '';
  const temExe = fs.existsSync(path.join(DOWNLOADS, 'MSN2026.exe'));
  const temMac = fs.existsSync(path.join(DOWNLOADS, 'MSN2026-Mac.zip'));
  const exeInfo = temExe ? versaoDoApp() : null;
  const e = escHtml;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(codigo)} te chamou no MSN 2026</title>
<meta name="description" content="Me adiciona no MSN 2026: ${e(codigo)}. Conversas, chamadas de voz e vídeo, sem anúncios.">
<meta property="og:title" content="${e(codigo)} te chamou no MSN 2026 💬">
<meta property="og:description" content="Conversas, chamadas de voz e vídeo e nudges. Baixe para Windows ou abra no navegador.">
${base ? `<meta property="og:image" content="${e(base)}/icons/icon-512.png"><meta property="og:url" content="${e(base)}/c/${e(nick)}-${m[2]}">` : ''}
<meta name="theme-color" content="#2f6bff"><link rel="icon" href="/logo.svg" type="image/svg+xml">
<style>
:root{color-scheme:light dark;--t:#0d1524;--m:#5b6678;--card:rgba(255,255,255,.62);--edge:rgba(255,255,255,.85);--bg:#eef2fb}
@media (prefers-color-scheme:dark){:root{--t:#eef2f8;--m:#a3afc2;--card:rgba(24,28,42,.62);--edge:rgba(255,255,255,.12);--bg:#0b0f1a}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;font:15px/1.45 "Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,sans-serif;color:var(--t);
background:radial-gradient(circle at 10% 0%,rgba(90,75,255,.35),transparent 45%),radial-gradient(circle at 100% 30%,rgba(23,209,160,.28),transparent 42%),radial-gradient(circle at 30% 110%,rgba(31,143,255,.3),transparent 52%),var(--bg)}
main{width:min(400px,100%);padding:28px 24px 22px;border-radius:28px;background:var(--card);border:1px solid var(--edge);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);box-shadow:0 30px 70px -30px rgba(20,40,90,.55);text-align:center}
img{width:72px;height:72px}h1{font:700 21px "Segoe UI Variable Display","Segoe UI",system-ui,sans-serif;margin:10px 0 4px}p{margin:0;color:var(--m)}
.cod{margin:18px 0 20px;padding:12px;border-radius:16px;background:var(--card);border:1px solid var(--edge);font:700 22px ui-monospace,Consolas,monospace;letter-spacing:.02em;user-select:all;color:var(--t)}
.cod small{display:block;font:500 12px system-ui,sans-serif;color:var(--m);letter-spacing:0;margin-bottom:2px}
a.b{display:flex;align-items:center;justify-content:center;gap:8px;height:46px;margin-top:10px;border-radius:14px;text-decoration:none;font-weight:600;color:var(--t);background:var(--card);border:1px solid var(--edge)}
a.b.p{color:#fff;border:0;background:linear-gradient(180deg,#5289ff,#2f6bff);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 14px 26px -14px rgba(47,107,255,.95)}
a.b small{font-weight:400;opacity:.8}.pe{margin-top:16px;font-size:12px}.pe a{color:var(--m)}
details.av{margin-top:10px;text-align:left;font-size:13px;color:var(--m);border-radius:14px;padding:8px 12px;background:var(--card);border:1px solid var(--edge)}
details.av summary{cursor:pointer;font-weight:600;color:var(--t);list-style-position:inside}details.av ol{margin:8px 0 4px;padding-left:20px}details.av li{margin:3px 0}
details.av b{color:var(--t)}details.av code{font:11px ui-monospace,Consolas,monospace;word-break:break-all}
</style></head><body><main>
<img src="/logo.svg" alt="">
<h1>Bora conversar no MSN 2026?</h1>
<p>Te chamaram para a lista de contatos. Entre e adicione este código:</p>
<div class="cod"><small>código do seu amigo</small>${e(codigo)}</div>
${temExe ? `<a class="b p" href="/baixar">⬇️ Baixar para Windows <small>(1,4 MB, sem instalar)</small></a>
<details class="av"><summary>O navegador ou o Windows deu aviso?</summary>
<p style="margin-top:6px">É normal com programa novo que ainda não tem assinatura digital paga. O MSN 2026 não instala nada, não pede administrador e guarda tudo numa pasta ao lado do .exe.</p>
<ol><li>No navegador (“não é baixado com frequência”): clique em <b>…</b> → <b>Manter</b>.</li>
<li>No Windows (“O Windows protegeu o computador”): <b>Mais informações</b> → <b>Executar assim mesmo</b>.</li></ol>
${exeInfo?.sha256 ? `<p>Código de verificação (SHA-256) desta versão: <code>${e(exeInfo.sha256)}</code></p>` : ''}</details>` : ''}
${temMac ? `<a class="b${temExe ? '' : ' p'}" href="/baixar/mac">⬇️ Baixar para Mac <small>(1 MB, Apple Silicon e Intel)</small></a>
<details class="av"><summary>O Mac disse que não pode abrir?</summary>
<p style="margin-top:6px">É porque o app não tem assinatura paga da Apple. Abra o zip, arraste o <b>MSN 2026</b> para Aplicativos e tente abrir uma vez. Depois vá em <b>Ajustes do Sistema → Privacidade e Segurança</b> e clique em <b>Abrir Mesmo Assim</b>.</p></details>` : ''}
<a class="b${temExe ? '' : ' p'}" href="/#amigo=${encodeURIComponent(codigo)}">🌐 Abrir no navegador ou celular</a>
<p class="pe"><a href="/privacidade.html">Privacidade</a> · <a href="/termos.html">Termos de Uso</a></p>
</main></body></html>`;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  if (req.method === 'HEAD') return res.end();
  res.end(html);
}

// Páginas públicas (política, termos, denúncia) recebem os dados de quem opera o servidor.
const escHtml = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function sendHtml(req, res, html) {
  const C = gov.CONFIG;
  const vars = {
    CONTROLADOR: C.controlador, CONTATO: C.contato || '(contato ainda não configurado)', TERMOS_VERSAO: C.termosVersao,
    IDADE_MINIMA: C.idadeMinima, IDADE_VINCULO: C.idadeVinculo, RET_MSG: C.ret.mensagens / 86400000, RET_ARQ: C.ret.arquivos / 86400000,
    RET_ACESSOS: Math.round(C.ret.acessos / 86400000), INATIVIDADE: Math.round(C.ret.inatividade / 86400000), GIFS: GIPHY_KEY ? 'ativada' : 'desativada',
  };
  const v = versaoWeb();
  const out = html.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? escHtml(vars[k]) : m))
    .replace(ARQUIVOS_COM_VERSAO, (m, a, f, z) => `${a}${f}?v=${v}${z}`);
  const buf = Buffer.from(out, 'utf8');
  const c = prepararEstatico('html:' + crypto.createHash('sha1').update(buf).digest('hex'), 'html', () => buf, '.html');
  enviarEstatico(req, res, c, 'text/html; charset=utf-8', 'no-cache');
}

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.giphy.com", "media-src 'self' blob: data:", "font-src 'self' data:",
  "connect-src 'self' ws: wss:", "worker-src 'self'", "manifest-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'",
].join('; ');

async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname.startsWith('/files/')) return serveFile(req, res, url);
    if (url.pathname === '/baixar' || url.pathname === '/baixar/MSN2026.exe') return serveDownload(req, res);
    if (url.pathname === '/baixar/mac' || url.pathname === '/baixar/MSN2026-Mac.zip') return serveDownload(req, res, true);
    if (url.pathname.startsWith('/c/')) return serveConvite(req, res, url);
    return serveStatic(req, res, url);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: 'Erro interno' });
  }
}

/* --------------------------------------------------------- WebSocket */
const wssList = [];
function attachWs(srv) {
  // Só aceita conexões vindas do próprio site (evita que outro site use a sessão de alguém).
  const allowed = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean));
  const verifyClient = ({ origin, req }) => {
    if (!origin) return true; // apps nativos e testes não mandam Origin; a sessão ainda exige token
    try { return new URL(origin).host === req.headers.host || allowed.has(origin); } catch { return false; }
  };
  const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 1024 * 1024, verifyClient });
  wss.on('connection', onConnection);
  wssList.push(wss);
}

// Credenciais da retransmissão valem 24 h: quem fica conectado dias seguidos recebe novas a cada 6 h.
setInterval(() => { for (const [email, o] of online) for (const ws of o.sockets) wsSend(ws, { t: 'ice', ice: iceFor(ws.host, email) }); }, 6 * 3600 * 1000).unref();

function onConnection(ws, req) {
  ws.host = req?.headers?.host || '';
  ws.ip = req ? clientIp(req) : '';
  ws.alive = true;
  ws.peerId = uid(8);
  ws.room = null;
  peers.set(ws.peerId, ws);
  ws.on('pong', () => { ws.alive = true; });
  let user = null;
  // Quem conecta e não entra na conta em 20 s é desconectado.
  const semLogin = setTimeout(() => { if (!user) ws.terminate(); }, 20000);
  // Balde de fichas: até 300 mensagens de uma vez (chamada em grupo troca muitas) e 50 por segundo em média.
  // Quem insiste acima disso cai.
  let fichas = 300;
  let ultimaFicha = Date.now();
  let excessos = 0;

  ws.on('message', raw => {
    const agora = Date.now();
    fichas = Math.min(300, fichas + (agora - ultimaFicha) * 0.05);
    ultimaFicha = agora;
    if (fichas < 1) {
      if (++excessos > 300) ws.close(1008, 'flood');
      return;
    }
    fichas--;
    let d;
    try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== 'object') return;

    if (!user) {
      if (d.t !== 'auth') return;
      const u = userFromToken(d.token);
      if (!u) { wsSend(ws, { t: 'authFail' }); return ws.close(); }
      if (gov.timeIsUp(u)) { wsSend(ws, { t: 'timeUp' }); return ws.close(); }
      user = u;
      ws.user = u;
      ws.fk = chaveArquivos(d.token);
      clearTimeout(semLogin);
      u.lastSeen = Date.now();
      gov.logAccess(u.email, ws.ip, 'conexao');
      const status = STATUSES.includes(d.status) ? d.status : u.status;
      const wasOnline = online.get(u.email);
      const before = wasOnline?.status;
      const entry = wasOnline || { sockets: new Set(), status };
      entry.sockets.add(ws);
      entry.status = status;
      online.set(u.email, entry);
      u.status = status;
      save();
      wsSend(ws, {
        t: 'hello', me: meView(u), contacts: listContacts(u.email), requests: listRequests(u.email), unread: u.unread,
        gifs: !!GIPHY_KEY, servers: listServers(u.email), calls: activeCallsFor(u.email), peerId: ws.peerId,
        https: HTTPS_PORT || 0, ice: iceFor(ws.host, u.email), relay: temTurn(), needTerms: u.terms?.version !== gov.CONFIG.termosVersao,
        info: { contato: gov.CONFIG.contato, controlador: gov.CONFIG.controlador }, versaoWeb: versaoWeb(),
        stats: estatisticas(), fk: ws.fk,
      });
      if (!wasOnline || before !== status) pushPresence(u.email);
      return;
    }

    // Segurança: nenhum campo pode ser "__proto__"/"constructor"/"prototype" (evita poluição de protótipo
    // em lookups como u.contacts[email]) e só handlers declarados podem ser chamados.
    if (!Object.prototype.hasOwnProperty.call(handlers, d.t)) return;
    for (const v of Object.values(d)) if (typeof v === 'string' && /^(__proto__|constructor|prototype)$/.test(v)) return;
    chegouApelido = false;
    revelar(d);
    try { handlers[d.t](user, d, ws); } catch (e) { console.error('handler', d.t, e); }
  });

  ws.on('close', () => {
    clearTimeout(semLogin);
    leaveRoom(ws);
    peers.delete(ws.peerId);
    if (!user) return;
    const o = online.get(user.email);
    if (!o) return;
    o.sockets.delete(ws);
    if (!o.sockets.size) {
      online.delete(user.email);
      pushPresence(user.email);
    }
  });
}

// Limpa da memória os registros de limite que já venceram (senão crescem para sempre).
setInterval(() => {
  const agora = Date.now();
  for (const mapa of [...limitesMapas, loginAttempts, chutesCodigo, falhasLogin, errosConvite]) {
    for (const [k, v] of mapa) if (!Array.isArray(v) || !v.some(t => agora - t < 24 * 3600e3)) mapa.delete(k);
  }
  for (const mapa of [nudgeTimes, winkTimes]) {
    for (const [k, v] of mapa) {
      const ultimo = Array.isArray(v) ? Math.max(0, ...v) : Number(v) || 0;
      if (agora - ultimo > 3600e3) mapa.delete(k);
    }
  }
}, 10 * 60000).unref();

setInterval(() => {
  for (const wss of wssList) {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }
}, 30000);

/* ------------------------------------------------------------- HTTPS */
// Câmera e microfone só funcionam em https (ou em localhost). Para quem entra
// pela rede local, o servidor cria um certificado próprio automaticamente.
function lanIps() {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  return ips;
}
async function loadCert() {
  const dir = path.join(DATA, 'cert');
  // CERT_EXTRA: nomes/IPs extras no certificado (ex.: o IP público, quando o HTTPS próprio fica exposto).
  const extra = (process.env.CERT_EXTRA || '').split(',').map(x => x.trim()).filter(Boolean);
  const ips = [...new Set([...lanIps(), ...extra])].sort();
  const isIp = v => /^[d.]+$/.test(v) || v.includes(':');
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
    // Só refaz o certificado se vencer ou se os nomes extras mudarem. Mudança de IP da rede local NÃO
    // refaz: o app de Windows fixa a impressão digital, então o certificado precisa ser estável.
    if ((meta.extra ?? '') === extra.join() && meta.expires > Date.now() + 30 * 86400000) {
      return { key: fs.readFileSync(path.join(dir, 'key.pem')), cert: fs.readFileSync(path.join(dir, 'cert.pem')) };
    }
  } catch { /* gera um novo */ }
  const selfsigned = require('selfsigned');
  const notAfter = new Date();
  notAfter.setFullYear(notAfter.getFullYear() + 2);
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'MSN 2026 (local)' }], {
    keySize: 2048, algorithm: 'sha256', notAfterDate: notAfter,
    extensions: [
      { name: 'basicConstraints', cA: false, critical: true },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, critical: true },
      { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, ...ips.map(v => (isIp(v) ? { type: 7, ip: v } : { type: 2, value: v }))] },
    ],
  });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'key.pem'), pems.private);
  fs.writeFileSync(path.join(dir, 'cert.pem'), pems.cert);
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ ips, extra: extra.join(), expires: notAfter.getTime() }));
  return { key: pems.private, cert: pems.cert };
}

/* ------------------------------------------------------------ início */
async function start() {
  if (CONNECT_TO) {
    openAppWindow(CONNECT_TO);
    setTimeout(() => process.exit(0), 1500);
    return;
  }
  const server = http.createServer(handler);
  attachWs(server);
  try {
    await new Promise((res, rej) => { server.once('error', rej); server.listen(PORT, '0.0.0.0', res); });
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    console.log('\n  O MSN 2026 já está rodando neste computador (porta ' + PORT + ').');
    if (OPEN_APP) openAppWindow('http://localhost:' + PORT);
    setTimeout(() => process.exit(0), 1500);
    return;
  }
  if (STUN_PORT) {
    startStun(STUN_PORT, err => console.warn(`  (STUN na porta UDP ${STUN_PORT} não iniciou: ${err.message})`));
  }
  gov.runRetention();
  setInterval(() => gov.runRetention(), 6 * 3600000);
  setInterval(() => gov.usageTick(), 60000);
  let httpsOk = false;
  if (HTTPS_PORT) {
    try {
      const tls = await loadCert();
      const secure = https.createServer(tls, handler);
      attachWs(secure);
      await new Promise((res, rej) => { secure.once('error', rej); secure.listen(HTTPS_PORT, '0.0.0.0', res); });
      httpsOk = true;
    } catch (e) {
      console.warn('  (Não foi possível iniciar o HTTPS:', e.message + ')');
    }
  }
  console.log(`\n  MSN 2026 rodando!\n  → Neste computador:  http://localhost:${PORT}`);
  for (const ip of lanIps()) {
    if (httpsOk) console.log(`  → Na rede local:     https://${ip}:${HTTPS_PORT}   (use este para chamadas com câmera/microfone)`);
    else console.log(`  → Na rede local:     http://${ip}:${PORT}   (chamadas de vídeo/voz exigem HTTPS)`);
  }
  if (httpsOk) console.log('    Na primeira vez o navegador avisa que o site "não é seguro": clique em Avançado → Continuar.');
  if (!GIPHY_KEY) console.log('\n  (Busca de GIFs desativada — defina GIPHY_API_KEY no .env para ativar)');
  console.log(`  → Chamadas e arquivos: P2P direto entre as pessoas · ${STUN_PORT ? `STUN próprio na porta UDP ${STUN_PORT}` : `STUN ${STUN_DOMINIO}`}${temTurn() ? ' · retransmissão (TURN) para esconder o IP de quem não é contato' : ''}`);
  if (PUBLIC_HOST) console.log(`  → Endereço público: ${PUBLIC_HOST}`);
  if (!gov.CONFIG.contato) console.log('  (LGPD: defina CONTATO_PRIVACIDADE no .env — é o canal obrigatório com os titulares)');
  if (!gov.CONFIG.admins.size) console.log('  (Moderação: defina ADMIN_EMAILS no .env para alguém poder analisar denúncias)');
  else console.log(`  → Moderação: o código de ativação está em ${path.join(DATA, 'codigo-moderacao.txt')} (digite no app em ☰ → Ativar moderação)`);
  console.log(sea ? '\n  Deixe esta janela aberta enquanto usa o MSN. Para encerrar, feche-a.\n' : '');
  if (OPEN_APP) openAppWindow('http://localhost:' + PORT);
}
start();
