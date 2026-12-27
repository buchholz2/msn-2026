'use strict';
// Testes de ponta a ponta do MSN 2026: sobe um servidor temporário, roda os fluxos e apaga tudo.
//   npm test
const path = require('path');
const os = require('os');
const fs = require('fs');
const { spawn, spawnSync } = require('child_process');
const WebSocket = require('ws');
const PORT = 3900 + Math.floor(Math.random() * 90);
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'msn-teste-'));
const B = 'http://localhost:' + PORT;
const ENV_FILE = path.join(DATA, 'teste.env');
// Google de mentira: o "code" é "sub|email|nome" e vira um id_token como o do Google.
const http = require('http');
const FAKE_G = PORT + 200;
const fakeGoogle = http.createServer((q, s) => {
  let b = '';
  q.on('data', c => { b += c; });
  q.on('end', () => {
    const f = new URLSearchParams(b);
    const [sub, email, name] = (f.get('code') || '').split('|');
    const ok = f.get('client_secret') === 'segredo' && (f.get('code_verifier') || '').length >= 43 && sub;
    const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    s.writeHead(ok ? 200 : 400, { 'Content-Type': 'application/json' });
    s.end(JSON.stringify(ok ? { id_token: b64({ alg: 'RS256' }) + '.' + b64({ iss: 'https://accounts.google.com', aud: 'teste-id', sub, email, email_verified: true, name, exp: Date.now() / 1000 + 3600 }) + '.x' } : { error: 'invalid_grant' }));
  });
}).listen(FAKE_G);
fs.writeFileSync(ENV_FILE, ['ADMIN_EMAILS=adm@t.com', 'CONTATO_PRIVACIDADE=privacidade@exemplo.com', ''].join('\n'));
// Testa o servidor já compilado (npm run build:servidor); MSN_SERVIDOR=<executável> testa outro.
const EXE = process.platform === 'win32' ? '.exe' : '';
const servidor = process.env.MSN_SERVIDOR || ['release', 'rapido'].map(d => path.join(__dirname, '..', 'target', d, 'msn-servidor' + EXE)).filter(f => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];   // o compilado mais recente
if (!servidor) { console.error('Compile o servidor primeiro: npm run build:servidor'); process.exit(1); }
const OPCOES = {
  cwd: path.join(__dirname, '..'),
  // O contato e os moderadores vêm de um .env de teste (garante que o servidor lê o .env antes de configurar a LGPD).
  env: { ...process.env, PORT: String(PORT), HTTPS_PORT: '0', STUN_PORT: String(PORT + 100), MSN_DATA: DATA, MSN_ENV_FILE: ENV_FILE, MSN_DOWNLOADS: path.join(DATA, 'downloads'), GIPHY_API_KEY: '', CADASTROS_POR_IP_HORA: '1000', TENTATIVAS_POR_MINUTO: '1000', TURN_SECRET: 'segredo-de-teste', TURN_URL: 'turns:turn.exemplo.test:8443?transport=tcp', CONTATO_PRIVACIDADE: '', ADMIN_EMAILS: '',
    GOOGLE_CLIENT_ID: 'teste-id', GOOGLE_CLIENT_SECRET: 'segredo', URL_PUBLICA: B, GOOGLE_TOKEN_URL: `http://localhost:${FAKE_G}/token` },
};
// Senha redefinida por quem cuida do servidor: banco à parte, com o servidor parado.
const DATA_R = fs.mkdtempSync(path.join(os.tmpdir(), 'msn-teste-r-'));
const PORTA_R = PORT + 400;
const envR = { ...OPCOES.env, PORT: String(PORTA_R), STUN_PORT: '0', MSN_DATA: DATA_R };
const redefinir = (quem, senha) => spawnSync(servidor, ['--no-open', '--redefinir=' + quem], { ...OPCOES, env: envR, input: senha + '\n', encoding: 'utf8', timeout: 20000 });
const srv = spawn(servidor, ['--no-open'], { ...OPCOES, stdio: 'ignore' });
const finish = code => { srv.kill(); fakeGoogle.close(); setTimeout(() => { try { fs.rmSync(DATA, { recursive: true, force: true }); fs.rmSync(DATA_R, { recursive: true, force: true }); } catch {} process.exit(code); }, 300); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const post = (p, b, tok) => fetch(B + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: tok } : {}) }, body: JSON.stringify(b) }).then(async r => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
let pass = 0, fail = 0;
const ok = (c, l) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + l); };
const year = new Date().getFullYear();
async function client(email, name, birth) {
  let r = await post('/api/register', { email, name, password: 'Senha-forte-1', birth, terms: true });
  if (!r.token) throw new Error('register ' + email + ' ' + JSON.stringify(r));
  const ws = new WebSocket(B.replace('http', 'ws') + '/ws');
  const inbox = [];
  await new Promise(res => { ws.on('open', () => ws.send(JSON.stringify({ t: 'auth', token: r.token }))); ws.on('message', m => { const d = JSON.parse(m); inbox.push(d); if (d.t === 'hello') res(); }); });
  return { email, token: r.token, ws, inbox, send: o => ws.send(JSON.stringify(o)), last: t => [...inbox].reverse().find(d => d.t === t), all: t => inbox.filter(d => d.t === t), close: () => ws.close() };
}
(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(B + '/api/info'); break; } catch { await sleep(100); } }
  // cadastro
  ok((await post('/api/register', { email: 'x@t.com', name: 'X', password: 'Senha-forte-1', birth: `${year - 10}-01-01`, terms: true })).status === 400, 'menor de 12 anos não cria conta');
  ok((await post('/api/register', { email: 'y@t.com', name: 'Y', password: 'Senha-forte-1', birth: '2000-01-01' })).status === 400, 'cadastro exige aceite dos termos');
  ok((await post('/api/register', { email: 'z@t.com', name: 'Z', password: 'curta', birth: '2000-01-01', terms: true })).status === 400, 'senha curta recusada');
  ok(/maiúscula/.test((await post('/api/register', { email: 'z@t.com', name: 'Z', password: 'senha-forte-1', birth: '2000-01-01', terms: true })).error), 'senha sem maiúscula recusada');
  ok(/comum/.test((await post('/api/register', { email: 'z@t.com', name: 'Z', password: 'Abcd1234!', birth: '2000-01-01', terms: true })).error), 'senha comum recusada');
  ok(/nome ou o seu e-mail/.test((await post('/api/register', { email: 'zezinho@t.com', name: 'Zé', password: 'Zezinho!2026', birth: '2000-01-01', terms: true })).error), 'senha com o e-mail recusada');
  const pessoa = await post('/api/register', { email: 'pessoa@t.com', name: 'F', password: 'minha frase bem comprida', birth: '2000-01-01', terms: true });
  ok(pessoa.token, 'frase-senha longa aceita sem símbolos');

  const adm = await client('adm@t.com', 'Admin', '1990-05-05');
  const mae = await client('mae@t.com', 'Mãe', '1985-03-03');
  const ana = await client('ana@t.com', 'Ana', '1995-02-02');
  const kid = await client('kid@t.com', 'Kid', `${year - 14}-01-01`);
  const helloKid = kid.last('hello');
  ok(helloKid.me.pending && helloKid.me.linkCode?.length === 8, 'conta de 14 anos fica pendente com código');
  ok(helloKid.ice?.[0]?.urls?.[0] === `stun:localhost:${PORT + 100}`, 'ICE usa o STUN próprio (nada do Google)');
  ok(!helloKid.ice.some(s => JSON.stringify(s).includes('google')), 'sem STUN de terceiros por padrão');

  kid.send({ t: 'addContact', email: 'ana@t.com' }); await sleep(150);
  ok(/vinculada a um responsável/.test(kid.last('err')?.text || ''), 'pendente não adiciona contatos');
  ana.send({ t: 'addContact', email: 'kid@t.com' }); await sleep(150);
  ok(/Não foi possível/.test(ana.last('err')?.text || ''), 'ninguém adiciona conta pendente');
  kid.send({ t: 'serverCreate', name: 'x' }); await sleep(150);
  ok(/responsável/.test(kid.last('err')?.text || ''), 'pendente não cria servidor');

  // vínculo
  ana.send({ t: 'addContact', email: 'mae@t.com' }); await sleep(100); mae.send({ t: 'respond', email: 'ana@t.com', accept: true }); await sleep(100);
  mae.send({ t: 'linkWard', code: helloKid.me.linkCode }); await sleep(200);
  ok(kid.last('me')?.me.guardian?.email === 'mae@t.com' && !kid.last('me').me.pending, 'responsável vincula com o código');
  ok(mae.last('wards')?.wards?.[0]?.email === 'kid@t.com', 'responsável vê a conta supervisionada');

  // contato precisa de autorização
  kid.send({ t: 'addContact', email: 'ana@t.com' }); await sleep(200);
  ok(/autorização/.test(kid.last('info')?.text || ''), 'contato novo do menor vai para autorização');
  const appr = mae.last('wards').wards[0].approvals[0];
  ok(appr && appr.other === 'ana@t.com' && appr.adult === true, 'responsável vê que o contato é adulto');
  ok(!ana.all('request').some(r => r.request.name === 'Kid'), 'pedido ainda não chegou na adulta');
  mae.send({ t: 'wardApprove', id: appr.id, ok: true }); await sleep(250);
  const pedidoKid = ana.all('request').find(r => r.request.name === 'Kid')?.request;
  ok(pedidoKid, 'após autorizar, pedido chega');
  ok(pedidoKid?.email.endsWith('@oculto.invalid'), 'privacidade: pedido de amizade não mostra o e-mail de quem pediu');
  ana.send({ t: 'respond', email: pedidoKid?.email, accept: true }); await sleep(200);
  ok(ana.last('contacts')?.contacts.some(c => c.email === 'kid@t.com'), 'privacidade: aceitou pelo apelido → viram contatos e o e-mail aparece');

  // privacidade de menor em servidor + DM só entre contatos
  mae.send({ t: 'wardSettings', ward: 'kid@t.com', allowContacts: false, allowServers: true, dailyMinutes: 0 }); await sleep(150);
  adm.send({ t: 'serverCreate', name: 'Geral' }); await sleep(200);
  const srv = adm.last('server').server;
  kid.send({ t: 'serverJoin', code: srv.invite }); await sleep(250);
  const kidAsSeen = adm.last('server').server.members.find(m => m.name === 'Kid');
  ok(kidAsSeen?.email.endsWith('@oculto.invalid'), 'privacidade: membro de servidor que não é contato não mostra o e-mail');
  ok(kidAsSeen && kidAsSeen.minor && kidAsSeen.avatar === null && kidAsSeen.pm === '', 'perfil de menor protegido para não-contatos');
  adm.send({ t: 'open', with: 'kid@t.com' }); await sleep(150);
  ok(/contatos um do outro/.test(adm.last('err')?.text || ''), 'não-contato não abre conversa privada');
  const dmFake = 'dm:' + ['adm@t.com', 'kid@t.com'].sort().join('|');
  const before = kid.all('msg').length;
  adm.send({ t: 'msg', conv: dmFake, text: 'oi' }); await sleep(150);
  ok(kid.all('msg').length === before, 'mensagem de não-contato bloqueada');
  adm.send({ t: 'callJoin', room: 'conv:' + dmFake, mic: true }); await sleep(150);
  ok(!adm.last('callJoined'), 'chamada de não-contato bloqueada');

  // arquivo P2P: servidor não guarda conteúdo
  const dmAK = 'dm:' + ['ana@t.com', 'kid@t.com'].sort().join('|');
  ana.send({ t: 'file', conv: dmAK, name: 'foto.zip', size: 123456 }); await sleep(200);
  const fm = kid.last('msg')?.m;
  ok(fm?.type === 'file' && fm.file.p2p && fm.peer && !fm.file.url, 'arquivo é oferta P2P (sem upload)');
  const up = await fetch(`${B}/api/upload?kind=file&conv=${encodeURIComponent(dmAK)}&name=x.txt`, { method: 'POST', headers: { Authorization: ana.token, 'Content-Type': 'text/plain' }, body: 'x' });
  ok(up.status === 400, 'servidor recusa upload de arquivo comum');
  kid.send({ t: 'ft', to: fm.peer, conv: dmAK, data: { type: 'req', id: fm.file.id } }); await sleep(150);
  ok(ana.last('ft')?.data?.type === 'req' && ana.last('ft').from, 'sinalização P2P chega em quem enviou');
  adm.send({ t: 'ft', to: fm.peer, conv: dmAK, data: { type: 'req', id: 'x' } }); await sleep(150);
  ok(ana.all('ft').length === 1, 'terceiro não consegue sinalizar transferência alheia');

  // limite de tempo
  mae.send({ t: 'wardSettings', ward: 'kid@t.com', allowContacts: false, allowServers: true, dailyMinutes: 30 }); await sleep(150);
  ok(kid.last('me')?.me.supervision?.dailyMinutes === 30, 'menor vê o limite (transparência)');

  // denúncia e moderação
  ana.send({ t: 'msg', conv: dmAK, text: 'mensagem ruim' }); await sleep(150);
  const bad = kid.last('msg').m;
  ok(kid.last('unread')?.conv === dmAK && kid.last('unread').n >= 1 && !ana.all('unread').some(u => u.conv === dmAK && u.n), 'não lidas: quem recebe é avisado (bolinha vermelha), quem mandou não');
  kid.send({ t: 'read', conv: dmAK }); await sleep(150);
  ok(kid.last('unread')?.n === 0, 'não lidas: ler zera o contador em todas as janelas');
  const winksAntes = kid.all('msg').filter(x => x.m.type === 'wink').length;
  ana.send({ t: 'wink', conv: dmAK, wink: 'fogos' }); ana.send({ t: 'wink', conv: dmAK, wink: '<img>' }); await sleep(150);
  const winks = kid.all('msg').filter(x => x.m.type === 'wink').slice(winksAntes);
  ok(winks.length === 1 && winks[0].m.wink === 'fogos', 'wink novo (fogos) chega; nome fora da lista é ignorado');
  ana.send({ t: 'wink', conv: dmAK, wink: 'mosca' }); await sleep(150);
  ok(kid.last('msg').m.wink === 'mosca', 'winks inspirados nos clássicos (sapo guloso) chegam');

  // Winks próprios: um GIF/vídeo que a pessoa sobe vira wink (toca na tela inteira de quem recebe).
  const gif = Buffer.from('474946383961010001000000002c00000000010001000002024401003b', 'hex');
  const subirWink = tipo => fetch(`${B}/api/upload?kind=wink&name=${encodeURIComponent('Gordinho do pum')}`, { method: 'POST', headers: { Authorization: ana.token, 'Content-Type': tipo }, body: gif });
  ok((await subirWink('application/x-shockwave-flash')).status === 400, 'wink próprio: formato fora da lista (Flash) é recusado');
  const wid = (await (await subirWink('image/gif')).json()).id;
  ana.send({ t: 'winkAdd', fileId: wid }); await sleep(150);
  ok(ana.last('me').me.winks?.[0]?.id === wid && ana.last('me').me.winks[0].n === 'Gordinho do pum', 'wink próprio: entra em "Meus winks"');
  ana.send({ t: 'wink', conv: dmAK, wink: 'u-' + wid }); await sleep(150);
  const wm = kid.last('msg').m;
  ok(wm.type === 'wink' && wm.wink === 'u-' + wid && wm.fileId === wid && wm.wn === 'Gordinho do pum', 'wink próprio chega com o arquivo e o nome');
  const wf = await fetch(`${B}/files/${wid}?k=${encodeURIComponent(kid.last('hello').fk)}`);
  ok(wf.status === 200 && wf.headers.get('content-type') === 'image/gif', 'quem recebe consegue baixar o wink próprio');
  kid.send({ t: 'winkAdd', fileId: wid }); await sleep(150);
  ok(kid.last('me').me.winks?.some(w => w.id === wid), 'quem recebe pode guardar o wink nos seus (como no MSN)');
  ana.send({ t: 'wink', conv: dmAK, wink: 'manivela' }); await sleep(150);
  ok(kid.last('msg').m.wink !== 'manivela' && /maiores de 18/.test(ana.last('err')?.text), 'wink mal-educado não vai para conversa com menor de idade');
  const antesLimite = kid.all('msg').filter(x => x.m.type === 'wink').length;
  ana.send({ t: 'wink', conv: dmAK, wink: 'u-AAAAAAAAAAAAAAAAAAAAAA' });
  for (const w of ['roqueiro', 'pum', 'porco', 'vomito', 'beijoca']) ana.send({ t: 'wink', conv: dmAK, wink: w });
  await sleep(150);
  ok(kid.all('msg').filter(x => x.m.type === 'wink').slice(antesLimite).map(x => x.m.wink).join() === 'roqueiro,pum,porco,vomito,beijoca', 'winks: dá para mandar vários em seguida, na ordem (arquivo inexistente é ignorado)');
  for (let i = 0; i < 6; i++) ana.send({ t: 'wink', conv: dmAK, wink: 'fogos' });
  await sleep(150);
  ok(kid.all('msg').filter(x => x.m.type === 'wink').length === winksAntes + 10 && /Calma/.test(ana.last('err')?.text), 'winks: o limite (10 em 20 s) segura a enxurrada e avisa quem mandou');

  // Jogo da Velha: o servidor confere a vez, a casa e quem ganhou.
  ana.send({ t: 'jogo', conv: dmAK, jogo: 'velha' }); await sleep(150);
  const jg = kid.last('msg').m;
  ok(jg.type === 'jogo' && jg.x === 'ana@t.com' && jg.o === 'kid@t.com' && jg.tab === '.........', 'jogo da velha: começa com X para quem chamou e O para o outro');
  const atualizacoes = () => kid.all('msgAtualizada').filter(x => x.m.id === jg.id);
  kid.send({ t: 'jogada', conv: dmAK, msg: jg.id, pos: 0 }); await sleep(150);
  ok(atualizacoes().length === 0, 'jogo da velha: jogar fora da vez é recusado');
  for (const [quem, pos] of [[ana, 4], [kid, 0], [ana, 3], [kid, 1], [ana, 5]]) { quem.send({ t: 'jogada', conv: dmAK, msg: jg.id, pos }); await sleep(120); }
  const fimJg = atualizacoes().at(-1)?.m;
  ok(fimJg?.tab === 'oo.xxx...' && fimJg.fim === 'x', 'jogo da velha: três em linha vence');
  kid.send({ t: 'jogada', conv: dmAK, msg: jg.id, pos: 8 }); await sleep(120);
  ok(atualizacoes().at(-1).m.tab === 'oo.xxx...', 'jogo da velha: depois do fim ninguém joga');
  adm.send({ t: 'jogada', conv: dmAK, msg: jg.id, pos: 8 }); await sleep(100);
  ok(atualizacoes().at(-1).m.tab === 'oo.xxx...', 'jogo da velha: quem não está na conversa não joga');

  // Caça-Bandeiras: as bandeiras ficam só no servidor; achou = ponto e joga de novo.
  ana.send({ t: 'jogo', conv: dmAK, jogo: 'bandeiras' }); await sleep(150);
  const cb = kid.last('msg').m;
  ok(cb.jogo === 'bandeiras' && cb.abertas.length === 144 && cb.pontos.x === 0 && !JSON.stringify(cb).includes('minas'), 'caça-bandeiras: começa fechado e sem mandar onde estão as bandeiras');
  const cbAtual = () => kid.all('msgAtualizada').filter(x => x.m.id === cb.id).at(-1)?.m || cb;
  kid.send({ t: 'jogada', conv: dmAK, msg: cb.id, pos: 0 }); await sleep(120);
  ok(cbAtual() === cb, 'caça-bandeiras: jogar fora da vez é recusado');
  let coerente = true, jogadas = 0;
  while (!cbAtual().fim && jogadas < 200) {
    const e = cbAtual();
    const pos = e.abertas.indexOf('.');
    const antes = e.pontos[e.vez];
    (e.vez === 'x' ? ana : kid).send({ t: 'jogada', conv: dmAK, msg: cb.id, pos }); await sleep(40);
    const d = cbAtual();
    if (d === e) { coerente = false; break; }
    const achou = d.abertas[pos] === e.vez;
    if (achou ? !(d.pontos[e.vez] === antes + 1 && (d.vez === e.vez || d.fim)) : !(/\d/.test(d.abertas[pos]) && d.vez !== e.vez)) coerente = false;
    jogadas++;
  }
  const cbFim = cbAtual();
  const bandeiras = [...cbFim.abertas].filter(c => c === 'x' || c === 'o').length;
  ok(coerente && cbFim.fim && cbFim.pontos[cbFim.fim] === 13 && bandeiras === cbFim.pontos.x + cbFim.pontos.o, 'caça-bandeiras: achar bandeira dá ponto e outra jogada; casa vazia passa a vez; 13 vence');
  ok(!kid.all('msgAtualizada').some(x => JSON.stringify(x).includes('minas')), 'caça-bandeiras: nenhuma atualização revela as bandeiras');

  // Som de assinatura: só da lista do servidor; os contatos recebem para tocar quando a pessoa entra.
  ana.send({ t: 'profile', som: 'fanfarra' }); await sleep(150);
  ok(ana.last('me').me.som === 'fanfarra' && kid.all('contact').some(x => x.contact.email === 'ana@t.com' && x.contact.som === 'fanfarra'), 'som de assinatura: contato fica sabendo qual tocar');
  ana.send({ t: 'profile', som: '<script>' }); await sleep(120);
  ok(ana.last('me').me.som === '', 'som de assinatura: nome fora da lista vira o padrão');

  // Roda da Decisão: o sorteio é do servidor.
  ana.send({ t: 'roda', conv: dmAK, opcoes: ['Pizza', 'Sushi', '  ', 'Açaí'] }); await sleep(150);
  const rd = kid.last('msg').m;
  ok(rd.type === 'roda' && rd.opcoes.length === 3 && Number.isInteger(rd.res) && rd.res >= 0 && rd.res < 3, 'roda da decisão: sorteio no servidor, opções vazias somem');
  ana.send({ t: 'roda', conv: dmAK, opcoes: ['Sozinha'] }); await sleep(120);
  ok(kid.last('msg').m.id === rd.id, 'roda da decisão: precisa de pelo menos 2 opções');

  // Clipe de voz: só áudio, só para quem está na conversa.
  const subirVoz = (c, tipo = 'audio/webm;codecs=opus') => fetch(`${B}/api/upload?kind=voz&conv=${encodeURIComponent(dmAK)}&name=clipe`, { method: 'POST', headers: { Authorization: c.token, 'Content-Type': tipo }, body: Buffer.from('OggS-falso') });
  const vz = await subirVoz(ana).then(r => r.json());
  ok(!!vz.id, 'clipe de voz: áudio sobe para a conversa');
  ok((await subirVoz(adm)).status === 403 && (await subirVoz(ana, 'text/html')).status === 400, 'clipe de voz: quem não está na conversa ou outro formato é recusado');
  ana.send({ t: 'voz', conv: dmAK, fileId: vz.id, dur: 7 }); await sleep(150);
  ok(kid.last('msg').m.type === 'voz' && kid.last('msg').m.dur === 7, 'clipe de voz: chega como mensagem');
  ok((await fetch(`${B}/files/${vz.id}?k=${kid.last('hello').fk}`)).status === 200 && (await fetch(`${B}/files/${vz.id}?k=${adm.last('hello').fk}`)).status === 403, 'clipe de voz: só quem está na conversa ouve');
  kid.send({ t: 'read', conv: dmAK }); await sleep(100);
  kid.send({ t: 'read', conv: dmAK }); await sleep(100);
  ana.send({ t: 'msg', conv: dmAK, text: 'respondendo', reply: bad.id }); await sleep(150);
  const resp = kid.last('msg').m;
  ok(resp.reply?.id === bad.id && resp.reply.text === 'mensagem ruim' && resp.reply.from === 'ana@t.com', 'responder: a resposta leva a citação da mensagem');
  ana.send({ t: 'msg', conv: dmAK, text: 'x', reply: 'nao-existe' }); await sleep(150);
  ok(kid.last('msg').m.text === 'x' && !kid.last('msg').m.reply, 'responder: citação de mensagem inexistente é ignorada');
  ana.send({ t: 'msg', conv: dmAK, text: 'olha esse meme' }); await sleep(150);
  const paraEnc = kid.last('msg').m;
  const canal = `ch:${srv.id}:${srv.channels.find(c => c.type === 'text').id}`;
  kid.send({ t: 'forward', conv: dmAK, msg: paraEnc.id, to: canal }); await sleep(150);
  const fw = adm.all('msg').filter(x => x.conv.id === canal).pop()?.m;
  ok(fw?.fwd && fw.text === 'olha esse meme' && fw.from === kidAsSeen?.email, 'encaminhar: copia a mensagem para outra conversa');
  const noCanal = adm.all('msg').filter(x => x.conv.id === canal).length;
  adm.send({ t: 'forward', conv: dmAK, msg: paraEnc.id, to: canal }); await sleep(150);
  ok(adm.all('msg').filter(x => x.conv.id === canal).length === noCanal, 'encaminhar: não dá para encaminhar de conversa alheia');
  kid.send({ t: 'report', conv: dmAK, msg: bad.id, category: 'assedio', desc: 'me incomodou' }); await sleep(150);
  ok(/Denúncia enviada/.test(kid.last('info')?.text || ''), 'denúncia enviada');
  adm.send({ t: 'modList' }); await sleep(150);
  ok(!adm.last('modList'), 'e-mail na lista de admins não basta sem o código');
  adm.send({ t: 'adminActivate', code: 'ERRADO' }); await sleep(150);
  ok(/incorreto/.test(adm.last('err')?.text || ''), 'código de moderação errado é recusado');
  adm.send({ t: 'adminActivate', code: fs.readFileSync(path.join(DATA, 'codigo-moderacao.txt'), 'utf8').trim() }); await sleep(150);
  adm.send({ t: 'modList' }); await sleep(150);
  const rep = adm.last('modList').reports[0];
  ok(rep.target.snapshot.text === 'mensagem ruim', 'denúncia guarda cópia da mensagem');
  adm.send({ t: 'modAction', id: rep.id, action: 'remover', reason: 'Assédio' }); await sleep(200);
  ok(kid.last('msgRemoved')?.msg === bad.id, 'mensagem removida para todos');
  kid.send({ t: 'open', with: 'ana@t.com' }); await sleep(150);
  const citou = kid.last('conv').history.find(x => x.id === resp.id);
  ok(citou?.reply?.removed && !citou.reply.text, 'resposta perde a citação do conteúdo removido pela moderação');
  const notice = ana.last('me')?.me.notices?.find(n => n.report === rep.id);
  ok(notice && notice.reason === 'Assédio', 'autor recebe aviso com motivo');
  ana.send({ t: 'appeal', report: rep.id, text: 'foi brincadeira' }); await sleep(150);
  adm.send({ t: 'modList' }); await sleep(150);
  ok(adm.last('modList').reports[0].appeal?.status === 'pendente', 'contestação registrada');
  ana.send({ t: 'modList' }); await sleep(100);
  ok(ana.all('modList').length === 0, 'não-admin não vê moderação');
  const pub = await post('/api/denuncia', { descricao: 'algo' });
  ok(pub.status === 400, 'denúncia pública anônima recusada');
  const pub2 = await post('/api/denuncia', { nome: 'Fulano', contato: 'f@x.com', relacao: 'vitima', categoria: 'assedio', descricao: 'algo', conteudo: 'servidor X' });
  ok(pub2.protocolo, 'denúncia pública com identificação aceita');

  // portabilidade e exclusão
  const exp = await fetch(B + '/api/me/dados', { headers: { Authorization: ana.token } });
  const data = await exp.json();
  ok(exp.status === 200 && data.conta.email === 'ana@t.com' && data.mensagens.length >= 1 && data.registrosDeAcesso.length >= 1, 'exportação de dados completa');
  ok(!JSON.stringify(data).includes('"pass"') && !JSON.stringify(data).includes('salt'), 'exportação não vaza hash de senha');
  ok((await post('/api/me/excluir', { password: 'errada' }, ana.token)).status === 403, 'exclusão exige senha');
  const del = await post('/api/me/excluir', { password: 'Senha-forte-1' }, ana.token); await sleep(200);
  ok(del.ok, 'conta excluída');
  ok((await post('/api/login', { email: 'ana@t.com', password: 'Senha-forte-1' })).status === 401, 'login da conta excluída falha');
  ok(!kid.last('contacts')?.contacts?.some(c => c.email === 'ana@t.com'), 'contato some da lista de quem ficou');

  // código nick#1234 para adicionar amigos
  const leo = await client('leo@t.com', 'Léo Silva (L)', '1993-04-04');
  const bia = await client('bia@t.com', 'Bia', '1996-06-06');
  const codLeo = leo.last('hello').me.codigo, codBia = bia.last('hello').me.codigo;
  ok(/^leosilva#\d{4}$/.test(codLeo) && /^bia#\d{4}$/.test(codBia), 'conta nova ganha código nick#1234 a partir do nome');
  leo.send({ t: 'addContact', email: ` ${codBia.toUpperCase()} ` }); await sleep(200);
  ok(bia.last('request')?.request?.name === 'Léo Silva (L)', 'adicionar pelo código (maiúsculas e espaços tanto faz) envia o pedido');
  ok(bia.last('request')?.request?.email.endsWith('@oculto.invalid') && leo.last('contacts')?.contacts.some(c => c.name === 'Bia' && c.email.endsWith('@oculto.invalid')), 'privacidade: adicionar pelo código não revela o e-mail de nenhum dos dois antes de aceitar');
  leo.send({ t: 'addContact', email: 'ninguem#0000' }); await sleep(120);
  ok(/Não encontramos ninguém com o código/.test(leo.last('err')?.text), 'código inexistente avisa');
  leo.send({ t: 'addContact', email: 'bia1234' }); await sleep(120);
  ok(/formato nick#1234/.test(leo.last('err')?.text), 'formato inválido avisa');
  bia.send({ t: 'setNick', nick: 'Bia.Rocha!' }); await sleep(150);
  const novoBia = bia.last('me')?.me?.codigo;
  ok(novoBia === `bia.rocha#${codBia.split('#')[1]}`, 'trocar o nick mantém o número');
  for (let i = 0; i < 16; i++) leo.send({ t: 'addContact', email: `chute#${1000 + i}` });
  await sleep(250);
  mae.send({ t: 'addContact', email: codBia }); await sleep(150);
  ok(/Não encontramos/.test(mae.last('err')?.text), 'código antigo deixa de valer depois de trocar o nick');
  leo.send({ t: 'addContact', email: novoBia }); await sleep(150);
  ok(/Muitas tentativas/.test(leo.last('err')?.text), 'muitos chutes de código são bloqueados por um tempo');
  ok((await fetch(B + '/baixar')).status === 404, 'link de download avisa quando o app não está no servidor');
  const pg = await fetch(B + '/c/leosilva-1234').then(async r => ({ s: r.status, t: await r.text() }));
  ok(pg.s === 200 && pg.t.includes('leosilva#1234') && pg.t.includes('#amigo=leosilva%231234') && !pg.t.includes('Léo'), 'página do convite mostra o código sem revelar a pessoa');
  const xss = await fetch(B + '/c/%3Cscript%3E-1234', { redirect: 'manual' });
  ok(xss.status === 302, 'página do convite recusa código inválido');
  [leo, bia].forEach(c => c.close());

  // cabeçalhos e páginas
  const page = await fetch(B + '/privacidade.html');
  const html = await page.text();
  ok(page.headers.get('content-security-policy')?.includes("frame-ancestors 'none'") && page.headers.get('x-frame-options') === 'DENY', 'cabeçalhos de segurança');
  ok(html.includes('privacidade@exemplo.com') && !html.includes('{{CONTATO}}'), 'política mostra o contato configurado');
  const evil = await new Promise(res => { const w = new WebSocket(B.replace('http', 'ws') + '/ws', { headers: { Origin: 'https://site-malicioso.com' } }); w.on('open', () => res('aberto')); w.on('error', () => res('bloqueado')); });
  ok(evil === 'bloqueado', 'WebSocket de outro site bloqueado');

  // supervisão: responsável exclui conta do menor
  mae.send({ t: 'wardDelete', ward: 'kid@t.com' }); await sleep(250);
  ok(kid.last('accountDeleted')?.motivo === 'pedido do responsável legal', 'responsável exclui a conta do menor');

  // segurança
  mae.send({ t: 'block', email: '__proto__', blocked: true });
  mae.send({ t: 'move', email: '__proto__', group: 'x' });
  await sleep(150);
  const probe = await fetch(B + '/api/info').then(r => r.json());
  ok(probe.blocked === undefined && probe.group === undefined && !probe.categorias?.blocked, 'mensagens com __proto__ são ignoradas e o servidor segue saudável');
  ok((await fetch(B + '/%2e%2e/package.json')).status !== 200 && (await fetch(B + '/..%2fpackage.json')).status !== 200, 'arquivos fora de public/ bloqueados');
  ok((await fetch(B + '/files/__proto__?k=x')).status === 404, 'rota de arquivos resiste a __proto__');

  // Entrar com o Google
  const gInicio = async (q = '') => {
    const r = await fetch(B + '/api/google/inicio' + q, { redirect: 'manual' });
    const loc = r.headers.get('location') || '';
    return { r, loc, state: new URL(loc, B).searchParams.get('state'), cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
  };
  const gVolta = (st, code, cookie) => fetch(`${B}/api/google/volta?state=${st}&code=${encodeURIComponent(code)}`, { redirect: 'manual', headers: cookie ? { Cookie: cookie } : {} });
  const gCookieT = v => (v.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).find(c => c.startsWith('msn_gt=')) || '';
  const gTicket = v => (v.headers.get('location') || '').match(/google=([\w-]+)/)?.[1];
  const gTrocar = (ticket, cookie, tok, extra = {}) => fetch(B + '/api/google/trocar', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(tok ? { Authorization: tok } : {}) }, body: JSON.stringify({ ticket, ...extra }) }).then(async r => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
  const gLogin = async code => {
    const i = await gInicio();
    const v = await gVolta(i.state, code, i.cookie);
    return gTrocar(gTicket(v), gCookieT(v));
  };
  ok((await fetch(B + '/api/info').then(r => r.json())).google === true, 'info avisa que o login com Google está ligado');
  const gi = await gInicio();
  ok(gi.r.status === 302 && gi.loc.startsWith('https://accounts.google.com/') && gi.loc.includes('code_challenge_method=S256') && /HttpOnly/.test(gi.r.headers.get('set-cookie') || ''), 'Google: início usa PKCE e prende o state num cookie');
  const semCookie = await gVolta(gi.state, 'g1|gu@gmail.com|Gu', '');
  ok(semCookie.status === 200 && !semCookie.headers.get('location'), 'Google: volta sem o cookie do mesmo navegador é recusada (login CSRF)');
  const outro = await gInicio();
  ok(!(await gVolta(outro.state, 'g1|gu@gmail.com|Gu', gi.cookie)).headers.get('location'), 'Google: cookie de outro login não serve');
  const i1 = await gInicio();
  const v1 = await gVolta(i1.state, 'g1|gu@gmail.com|Gu Silva', i1.cookie);
  const t1 = gTicket(v1);
  const p1 = await gTrocar(t1, gCookieT(v1));
  ok(p1.pendente && p1.email === 'gu@gmail.com' && p1.nome === 'Gu Silva' && !p1.token, 'Google: primeiro login pede nick antes de criar a conta');
  ok((await gTrocar(t1, gCookieT(v1))).status === 400, 'Google: ticket só vale uma vez');
  const ix = await gInicio();
  const vx = await gVolta(ix.state, 'g9|atacante@gmail.com|Mau', ix.cookie);
  ok(/não foi aberto aqui/.test((await gTrocar(gTicket(vx), '')).error || ''), 'Google: link #google= mandado por outra pessoa não loga a vítima (login CSRF)');
  ok((await post('/api/google/concluir', { pendente: p1.pendente, name: 'Gu', nick: 'gugu', birth: '2000-01-01' })).status === 400, 'Google: cadastro exige aceite dos termos');
  const c1 = await post('/api/google/concluir', { pendente: p1.pendente, name: 'Gu', nick: 'Gugu!', birth: '2000-01-01', terms: true });
  ok(!!c1.token, 'Google: cadastro concluído com nick e nascimento');
  const gws = new WebSocket(B.replace('http', 'ws') + '/ws');
  const gHello = await new Promise(res => { gws.on('open', () => gws.send(JSON.stringify({ t: 'auth', token: c1.token }))); gws.on('message', m => { const d = JSON.parse(m); if (d.t === 'hello') res(d); }); });
  ok(/^gugu#\d{4}$/.test(gHello.me.codigo) && gHello.me.temSenha === false && gHello.me.google === true, 'Google: conta nova tem o nick escolhido e não tem senha');
  ok((await post('/api/login', { email: 'gu@gmail.com', password: '' })).status === 401 && (await post('/api/login', { email: 'gu@gmail.com' })).status === 401, 'Google: conta sem senha não entra por senha vazia');
  ok(!!(await gLogin('g1|gu@gmail.com|Gu')).token, 'Google: segundo login entra direto');
  ok(/Já existe uma conta/.test((await gLogin('g2|pessoa@t.com|F')).error || ''), 'Google: não toma conta com senha só pelo e-mail');
  ok((await post('/api/google/vincular', { password: 'errada' }, pessoa.token)).status === 403, 'Google: ligar pede a senha da conta');
  const vin = await post('/api/google/vincular', { password: 'minha frase bem comprida' }, pessoa.token);
  const iv = await gInicio('?vincular=' + vin.vincular);
  const vv = await gVolta(iv.state, 'g2|pessoa.outra@gmail.com|F', iv.cookie);
  ok((await gTrocar(gTicket(vv), gCookieT(vv))).status === 403, 'Google: ligar sem a sessão da conta é recusado (link CSRF)');
  const vin2 = await post('/api/google/vincular', { password: 'minha frase bem comprida' }, pessoa.token);
  const iv2 = await gInicio('?vincular=' + vin2.vincular);
  const vv2 = await gVolta(iv2.state, 'g2|pessoa.outra@gmail.com|F', iv2.cookie);
  ok((await gTrocar(gTicket(vv2), gCookieT(vv2), pessoa.token)).vinculado === true, 'Google: conta com senha liga o Google estando logada');
  ok((await gLogin('g2|pessoa.outra@gmail.com|F')).email === 'pessoa@t.com', 'Google: depois de ligado, entra na conta certa');
  ok((await gInicio('?porta=5000&n=curto')).r.status === 200, 'Google (app): porta sem nonce válido é recusada');
  const ia = await gInicio('?porta=5000&n=abcdefghijklmnopqrstuv');
  const la = (await gVolta(ia.state, 'g1|gu@gmail.com|Gu', ia.cookie)).headers.get('location') || '';
  ok(/^http:\/\/127\.0\.0\.1:5000\/msn-google\?t=[\w-]+&n=abcdefghijklmnopqrstuv$/.test(la), 'Google (app): resposta volta só para 127.0.0.1 com o nonce do app');
  const ta = la.match(/t=([\w-]+)/)?.[1];
  ok((await gTrocar(ta, '', '', { n: 'outroNonceQualquer123' })).status === 400 && !!(await (async () => { const ib = await gInicio('?porta=5001&n=abcdefghijklmnopqrstuv'); const lb = (await gVolta(ib.state, 'g1|gu@gmail.com|Gu', ib.cookie)).headers.get('location') || ''; return gTrocar(lb.match(/t=([\w-]+)/)?.[1], '', '', { n: 'abcdefghijklmnopqrstuv' }); })()).token, 'Google (app): ticket só vale com o nonce do app');
  ok((await post('/api/me/excluir', { confirmar: 'excluir' }, c1.token)).ok === true, 'Google: conta sem senha se exclui digitando EXCLUIR');
  gws.close();

  // Atualização do app de Windows
  ok((await fetch(B + '/api/app/versao')).status === 404, 'versão do app: 404 sem .exe no servidor');
  fs.mkdirSync(path.join(DATA, 'downloads'), { recursive: true });
  const exeFalso = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(5000), Buffer.from('MSN2026-VERSAO:202612011230', 'utf16le'), Buffer.from([0x01, 0x22]), Buffer.alloc(300)]);
  fs.writeFileSync(path.join(DATA, 'downloads', 'MSN2026.exe'), exeFalso);
  const ver = await fetch(B + '/api/app/versao').then(r => r.json());
  ok(ver.versao === '202612011230' && ver.tamanho === exeFalso.length && ver.sha256 === require('crypto').createHash('sha256').update(exeFalso).digest('hex'), 'versão do app: lê a versão de dentro do .exe, com SHA-256 e tamanho');
  ok(/^[0-9a-f]{12}$/.test(mae.last('hello')?.versaoWeb || ''), 'hello leva a versão do app web (aviso de recarregar)');

  // ---- Segurança da versão 1.0
  const s1 = await client('s1@t.com', 'S1', '1990-01-01');
  const s2 = await client('s2@t.com', 'S2', '1990-01-01');
  const s3 = await client('s3@t.com', 'S3', '1990-01-01');
  const amigos = async (a, b) => { a.send({ t: 'addContact', email: b.email }); await sleep(120); b.send({ t: 'respond', email: a.email, accept: true }); await sleep(120); };
  await amigos(s1, s2); await amigos(s2, s3);
  s3.send({ t: 'addContact', email: 's1@t.com' }); await sleep(150); // s1 não aceita: contato só de um lado
  const dm23 = 'dm:s2@t.com|s3@t.com';
  const dm12 = 'dm:s1@t.com|s2@t.com';
  s3.send({ t: 'invite', conv: dm23, email: 's1@t.com' }); await sleep(200);
  ok(!s1.all('conv').some(c => c.conv?.members?.some(m => m.email === 's3@t.com')), 'convite: não dá para pôr num grupo quem não te aceitou como contato');
  s3.send({ t: 'typing', conv: 'dm:s1@t.com|s3@t.com' }); await sleep(150);
  ok(!s1.all('typing').length, 'digitando: quem não é contato dos dois lados não aparece');
  s1.send({ t: 'ft', to: s2.last('hello').peerId, conv: dm12, data: { type: 'req', id: 'inventado' } }); await sleep(150);
  ok(!s2.all('ft').length, 'P2P: sinalização para arquivo que não foi anunciado é bloqueada');
  s1.send({ t: 'file', conv: dm12, name: 'foto.zip', size: 1234 }); await sleep(200);
  const oferta = s2.all('msg').map(x => x.m).find(m => m.type === 'file' && m.file?.name === 'foto.zip');
  s2.send({ t: 'ft', to: s1.last('hello').peerId, conv: dm12, data: { type: 'req', id: oferta?.file?.id } }); await sleep(150);
  ok(s1.all('ft').some(x => x.data?.id === oferta?.file?.id), 'P2P: pedido do arquivo anunciado chega em quem anunciou');
  s2.send({ t: 'ft', to: s3.last('hello').peerId, conv: dm12, data: { type: 'req', id: oferta?.file?.id } }); await sleep(150);
  ok(!s3.all('ft').length, 'P2P: não dá para mandar sinalização para quem está fora da conversa');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const img = await fetch(`${B}/api/upload?kind=image&name=p.png`, { method: 'POST', headers: { Authorization: s2.token, 'Content-Type': 'image/png' }, body: png }).then(r => r.json());
  ok((await fetch(`${B}/files/${img.id}?token=${s2.token}`)).status === 404, 'link de arquivo não aceita mais o token da sessão');
  ok((await fetch(`${B}/files/${img.id}?k=${s2.last('hello').fk}`)).status === 200 && s2.last('hello').fk !== s2.token, 'link de arquivo usa uma chave própria (k), diferente do token');
  await post('/api/register', { email: 's4@t.com', name: 'S4', password: 'Senha-forte-1', birth: '1990-01-01', terms: true });
  for (let i = 0; i < 10; i++) await post('/api/login', { email: 's4@t.com', password: 'Errada-123' + i });
  ok((await post('/api/login', { email: 's4@t.com', password: 'Senha-forte-1' })).status === 429, 'login: 10 senhas erradas travam a conta por 15 min');
  ok((await post('/api/login', { email: 's1@t.com', password: 'Senha-forte-1' })).token, 'login: as outras contas continuam entrando');
  {
    const R = 'http://localhost:' + PORTA_R, arq = path.join(DATA_R, 'db.json');
    const postR = (p, b) => fetch(R + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(async r => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
    let s;
    const subir = async () => { s = spawn(servidor, ['--no-open'], { ...OPCOES, env: envR, stdio: 'ignore' }); for (let i = 0; i < 50; i++) { try { await fetch(R + '/api/info'); break; } catch { await sleep(100); } } };
    const parar = async () => { await sleep(700); const fim = new Promise(r => s.once('exit', r)); s.kill(); await fim; };
    await subir();
    const v = await postR('/api/register', { email: 'vera@t.com', name: 'Vera', password: 'Senha-forte-1', birth: '1990-01-01', terms: true });
    await postR('/api/register', { email: 'outra@t.com', name: 'Outra', password: 'Senha-forte-1', birth: '1990-01-01', terms: true });
    await sleep(700);
    const comServidor = redefinir('vera@t.com', '123');
    ok(comServidor.status === 1 && (await postR('/api/login', { email: 'vera@t.com', password: 'Senha-forte-1' })).token, 'redefinir: com o servidor rodando não mexe em nada');
    await parar();
    ok(redefinir('ninguem#0000', '123').status === 1, 'redefinir: conta que não existe é recusada');
    const { nick, tag } = JSON.parse(fs.readFileSync(arq)).users['vera@t.com'];
    ok(redefinir(nick + '#' + tag, '123').status === 0, 'redefinir: senha provisória pelo código da conta');
    ok(!Object.values(JSON.parse(fs.readFileSync(arq)).tokens).some(t => t.email === 'vera@t.com'), 'redefinir: encerra as sessões abertas');
    await subir();
    const l = await postR('/api/login', { email: 'vera@t.com', password: '123' });
    ok(l.status === 403 && l.trocarSenha === true && !l.token, 'senha provisória não entra: pede a senha nova');
    ok((await postR('/api/login', { email: 'vera@t.com', password: 'Senha-forte-1' })).status === 401, 'senha antiga deixa de valer');
    ok((await postR('/api/senha', { email: 'vera@t.com', password: 'errada', nova: 'Nova-forte-2' })).status === 401, 'criar senha exige a provisória certa');
    ok((await postR('/api/senha', { email: 'vera@t.com', password: '123', nova: '123' })).status === 400 && (await postR('/api/senha', { email: 'vera@t.com', password: '123', nova: 'curta' })).status === 400, 'senha nova segue as regras');
    const n = await postR('/api/senha', { email: 'vera@t.com', password: '123', nova: 'Nova-forte-2' });
    ok(n.token && (await postR('/api/login', { email: 'vera@t.com', password: 'Nova-forte-2' })).token, 'senha nova criada: entra na hora e no próximo login');
    ok((await postR('/api/login', { email: 'vera@t.com', password: '123' })).status === 401 && (await postR('/api/senha', { email: 'vera@t.com', password: 'Nova-forte-2', nova: 'Outra-forte-3' })).status === 400, 'provisória só serve uma vez');
    ok(v.token && (await postR('/api/login', { email: 'outra@t.com', password: 'Senha-forte-1' })).token, 'redefinir não mexe nas outras contas');
    await parar();
    redefinir('vera@t.com', '123');
    const db = JSON.parse(fs.readFileSync(arq)); db.users['vera@t.com'].provisoria = 1; fs.writeFileSync(arq, JSON.stringify(db));
    await subir();
    ok(/venceu/.test((await postR('/api/login', { email: 'vera@t.com', password: '123' })).error) && /venceu/.test((await postR('/api/senha', { email: 'vera@t.com', password: '123', nova: 'Nova-forte-2' })).error), 'senha provisória vence');
    await parar();
  }
  for (let i = 0; i < 10; i++) s3.send({ t: 'serverJoin', code: 'chute' + i + 'abcdef' });
  await sleep(250);
  s3.send({ t: 'serverJoin', code: 'outrochute123' }); await sleep(150);
  ok(/Muitos convites errados/.test(s3.last('err')?.text || ''), 'servidores: chutar códigos de convite é bloqueado');
  const flood = new WebSocket(B.replace('http', 'ws') + '/ws');
  await new Promise(r => flood.on('open', r));
  flood.send(JSON.stringify({ t: 'auth', token: s1.token }));
  await sleep(150);
  const caiu = new Promise(r => flood.on('close', () => r(true)));
  for (let i = 0; i < 1200; i++) flood.send(JSON.stringify({ t: 'typing', conv: dm12 }));
  ok(await Promise.race([caiu, sleep(3000).then(() => false)]), 'flood: conexão que manda mensagens demais é derrubada');
  const chaveTeste = require('crypto').generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  fs.writeFileSync(path.join(DATA, 'downloads', 'MSN2026.exe.sig'), require('crypto').sign('sha256', exeFalso, chaveTeste).toString('base64'));
  const verSig = await fetch(B + '/api/app/versao').then(r => r.json());
  ok(/^[A-Za-z0-9+/=]{300,}$/.test(verSig.assinatura || ''), 'versão do app: leva a assinatura digital do .exe');
  // Privacidade do e-mail em grupo: s2 junta s1 e s3 (que não são contatos entre si).
  s2.send({ t: 'invite', conv: dm12, email: 's3@t.com' }); await sleep(250);
  const grupoS1 = s1.all('conv').map(x => x.conv).filter(c => c?.group && c.members?.length === 3).pop();
  const s3visto = grupoS1?.members.find(m => m.name === 'S3');
  ok(grupoS1 && s3visto?.email.endsWith('@oculto.invalid') && grupoS1.members.some(m => m.email === 's2@t.com') && !JSON.stringify(s1.all('conv')).includes('s3@t.com'), 'privacidade: no grupo, quem não é contato aparece com apelido, sem e-mail');
  s3.send({ t: 'msg', conv: grupoS1?.id, text: 'oi grupo' }); await sleep(150);
  const msgS1 = s1.all('msg').map(x => x.m).find(m => m.text === 'oi grupo');
  ok(msgS1 && msgS1.from === s3visto?.email && !JSON.stringify(s1.all('msg')).includes('s3@t.com'), 'privacidade: mensagem no grupo chega sem o e-mail de quem não é contato');
  s1.send({ t: 'callJoin', room: 'conv:' + grupoS1?.id, mic: true }); await sleep(150);
  ok(s1.last('callJoined')?.relay === true, 'retransmissão: chamada em grupo com quem não é contato esconde o IP de todos');
  s1.send({ t: 'callLeave' }); await sleep(100);
  s1.send({ t: 'addContact', email: msgS1?.from }); await sleep(200);
  ok(s1.last('contacts')?.contacts.some(c => c.email === 's3@t.com'), 'privacidade: adicionar pelo apelido funciona (e, aceitos dos dois lados, o e-mail aparece)');
  // Retransmissão (TURN): credencial temporária própria e quando ela é obrigatória.
  const turnS1 = (s1.last('hello').ice || []).find(x => [].concat(x.urls).some(u => /^turns:/.test(u)));
  const [expira] = String(turnS1?.username || '').split(':');
  ok(turnS1 && s1.last('hello').relay === true && Number(expira) > Date.now() / 1000 + 3600 && turnS1.credential === require('crypto').createHmac('sha1', 'segredo-de-teste').update(turnS1.username).digest('base64') && !turnS1.username.includes('s1@'), 'retransmissão: hello traz credencial TURN temporária (sem o e-mail)');
  s1.send({ t: 'callJoin', room: 'conv:' + dm12, mic: true }); await sleep(150);
  ok(s1.last('callJoined')?.relay === false, 'retransmissão: chamada entre contatos vai direto (não gasta o servidor)');
  s1.send({ t: 'callLeave' }); await sleep(100);
  ok((await fetch(B + '/baixar/mac')).status === 404, 'download do Mac: 404 enquanto não tem o zip no servidor');
  // Arquivos do site: comprimidos, com ETag e, quando vêm com a versão no endereço, guardados para sempre.
  const cru = (p, h = {}) => new Promise((res, rej) => http.get(B + p, { headers: h }, r => { const bs = []; r.on('data', c => bs.push(c)); r.on('end', () => res({ s: r.statusCode, h: r.headers, b: Buffer.concat(bs) })); }).on('error', rej));
  const inicio = await cru('/', { 'Accept-Encoding': 'gzip' });
  const vApp = /src="app\.js\?v=([^"]+)"/.exec(require('zlib').gunzipSync(inicio.b).toString())?.[1];
  ok(inicio.h['content-encoding'] === 'gzip' && inicio.h['cache-control'] === 'no-cache' && inicio.h.etag && vApp && /href="style\.css\?v=/.test(require('zlib').gunzipSync(inicio.b).toString()), 'site: a página vem comprimida e aponta para os arquivos com a versão');
  let appV;   // o brotli fica pronto em segundo plano logo depois de o servidor subir
  for (let i = 0; i < 40; i++) { appV = await cru('/app.js?v=' + vApp, { 'Accept-Encoding': 'br' }); if (appV.h['content-encoding']) break; await sleep(150); }
  const appPuro = await cru('/app.js');
  ok(appV.h['content-encoding'] === 'br' && /immutable/.test(appV.h['cache-control']) && appV.b.length < appPuro.b.length / 3 && require('zlib').brotliDecompressSync(appV.b).equals(appPuro.b), 'site: app.js com versão vai comprimido (brotli) e fica guardado no computador');
  ok(appPuro.h['cache-control'] === 'no-cache' && !appPuro.h['content-encoding'] && (await cru('/app.js?v=errada')).h['cache-control'] === 'no-cache', 'site: sem a versão certa no endereço, nada de guardar para sempre');
  const de304 = await cru('/app.js', { 'If-None-Match': appPuro.h.etag });
  ok(de304.s === 304 && de304.b.length === 0, 'site: arquivo que não mudou responde 304 (não baixa de novo)');
  // Winks 3D: vídeo em pedaços (Range), guardado no computador, e só nomes de wink são aceitos.
  const wk = await cru('/winks/coroa.mp4?v=1'), pedaco = await cru('/winks/coroa.mp4?v=1', { Range: 'bytes=0-99' });
  ok(wk.s === 200 && wk.h['content-type'] === 'video/mp4' && /immutable/.test(wk.h['cache-control']) && pedaco.s === 206 && pedaco.b.equals(wk.b.subarray(0, 100)), 'winks 3D: o vídeo vem guardável e aceita pedaços');
  const leve = await cru('/winks/gol.leve.mp4?v=2', { Range: 'bytes=0-9' });
  ok(leve.s === 206 && leve.h['content-type'] === 'video/mp4' && (await cru('/winks/gol.outro.mp4')).s === 404, 'winks 3D: versão leve para celular e internet lenta');
  ok((await cru('/winks/coroa.webp')).h['content-type'] === 'image/webp' && (await Promise.all(['/winks/', '/winks/naotem.mp4', '/winks/coroa.txt', '/winks/..%2f.env', '/winks/%2e%2e/package.json', '/winks/../package.json'].map(p => cru(p)))).every(r => r.s === 404), 'winks 3D: nada além dos winks sai dessa pasta');
  // Janela de conversa: login e pedido da conversa na mesma leva (sem esperar o hello).
  const wsJ = new WebSocket(B.replace('http', 'ws') + '/ws');
  const vindas = [];
  wsJ.on('message', m => vindas.push(JSON.parse(m)));
  await new Promise(res => wsJ.on('open', res));
  wsJ.send(JSON.stringify({ t: 'auth', token: s1.token })); wsJ.send(JSON.stringify({ t: 'open', id: dm12, focus: true }));
  await sleep(200);
  ok(vindas.findIndex(d => d.t === 'hello') >= 0 && vindas.findIndex(d => d.t === 'conv' && d.conv?.id === dm12) > vindas.findIndex(d => d.t === 'hello'), 'janela de conversa: login e conversa pedidos juntos chegam em ordem');
  wsJ.close();
  [s1, s2, s3].forEach(c => c.close());

  console.log(`\n${pass} ok, ${fail} falhas`);
  [adm, mae, kid].forEach(c => c.close());
  finish(fail ? 1 : 0);
})().catch(e => { console.error(e); finish(1); });
