'use strict';
/*
 * Privacidade (LGPD), proteção de crianças e adolescentes (ECA Digital) e moderação.
 *
 * Fica num módulo separado para ser fácil de auditar. Recebe do servidor o "ctx" com
 * o banco de dados e as funções de envio. Referências legais nos comentários:
 *   LGPD = Lei 13.709/2018 · ECA Digital = Lei 15.211/2025 + Decreto 12.880/2026
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DIA = 86400000;
const envNum = (k, d) => (process.env[k] === undefined || process.env[k] === '' ? d : Number(process.env[k]));

// Lida só quando o servidor cria o módulo (depois de carregar o .env), não na hora do require.
const makeConfig = () => ({
  termosVersao: '1.1 (dez/2026)',
  controlador: process.env.CONTROLADOR_NOME || 'Administrador do MSN 2026',
  contato: process.env.CONTATO_PRIVACIDADE || '',
  admins: new Set((process.env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)),
  idadeMinima: envNum('IDADE_MINIMA', 12),
  idadeVinculo: 16, // ECA Digital, Art. 24: contas de até 16 anos vinculadas a um responsável
  ret: {
    mensagens: envNum('RETENCAO_MENSAGENS_DIAS', 180) * DIA,
    arquivos: envNum('RETENCAO_ARQUIVOS_DIAS', 180) * DIA,
    acessos: envNum('RETENCAO_ACESSOS_DIAS', 183) * DIA, // ~6 meses (Marco Civil, Art. 15)
    sessao: envNum('SESSAO_DIAS', 30) * DIA,
    inatividade: envNum('INATIVIDADE_DIAS', 730) * DIA,
    denuncias: 183 * DIA,
  },
});

const CATEGORIAS = {
  'abuso-sexual-infantil': 'Abuso ou exploração sexual de criança/adolescente',
  aliciamento: 'Aliciamento ou contato sexual com menor',
  assedio: 'Assédio ou intimidação (bullying)',
  violencia: 'Violência ou ameaça',
  odio: 'Discurso de ódio ou discriminação',
  autolesao: 'Incentivo a automutilação ou suicídio',
  golpe: 'Golpe, fraude ou perfil falso',
  spam: 'Spam',
  'menor-sem-responsavel': 'Conta de menor de 16 anos sem responsável',
  privacidade: 'Exposição de dados ou imagem sem permissão',
  outro: 'Outro motivo',
};

const uid = (n = 8) => crypto.randomBytes(n).toString('base64url');
const clip = (s, n) => String(s ?? '').slice(0, n);
const today = () => new Date().toLocaleDateString('sv-SE');

module.exports = function governanca(ctx) {
  const CONFIG = makeConfig();
  const { db, save, sendTo, wsSend, online, convMembers, deliver, pushContacts, pushOneContact, meView, removeFromServer, deleteServer, leaveAllRooms, DATA } = ctx;
  for (const k of ['approvals', 'reports', 'aceites', 'acessos']) if (!Array.isArray(db[k])) db[k] = [];

  // Chave para pseudonimizar registros que precisam sobreviver à exclusão da conta.
  const keyFile = path.join(DATA, '.segredo');
  let secret;
  try { secret = fs.readFileSync(keyFile); } catch { secret = crypto.randomBytes(32); fs.writeFileSync(keyFile, secret, { mode: 0o600 }); }
  const pseudo = email => crypto.createHmac('sha256', secret).update(String(email)).digest('base64url').slice(0, 22);

  /* ------------------------------------------------------------ idade */
  function ageOf(birth) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birth || '')) return null;
    const [y, m, d] = birth.split('-').map(Number);
    const now = new Date();
    let a = now.getFullYear() - y;
    if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) a--;
    return a;
  }
  const isMinor = u => { const a = ageOf(u?.birth); return a === null || a < 18; }; // sem data: trata como menor (mais protetivo)
  const needsGuardian = u => !!u && (!!u.forceGuardian || (ageOf(u.birth) ?? 0) <= CONFIG.idadeVinculo);
  const isPending = u => needsGuardian(u) && !(u.guardian && ctx.db.users[u.guardian]);
  const supervised = u => needsGuardian(u) && !isPending(u);
  // Como os e-mails não são verificados no cadastro, estar em ADMIN_EMAILS não basta: a pessoa ainda
  // precisa digitar o código de ativação que só aparece no terminal/pasta de dados do servidor.
  const isAdmin = u => !!u && CONFIG.admins.has(u.email) && u.adminOk === true;
  const codeFile = path.join(DATA, 'codigo-moderacao.txt');
  let adminCodeValue;
  try { adminCodeValue = fs.readFileSync(codeFile, 'utf8').trim(); } catch { /* gera abaixo */ }
  if (!adminCodeValue) { adminCodeValue = crypto.randomBytes(6).toString('base64url').toUpperCase().replace(/[^A-Z0-9]/g, '7').slice(0, 8); fs.writeFileSync(codeFile, adminCodeValue + '\n', { mode: 0o600 }); }
  const adminCode = () => adminCodeValue;
  const needsApproval = (ward, other) => supervised(ward) && !ward.supervision?.allowContacts && !(ward.approved || []).includes(other);
  const blockedFromServers = u => isPending(u) || (supervised(u) && !u.supervision?.allowServers);

  let tentativasVinculo = [];
  // Código que o responsável digita para vincular a conta do(a) menor: 8 caracteres, troca a cada 7 dias.
  function ensureLinkCode(u) {
    if (u.linkCode && Date.now() - (u.linkCodeTs || 0) < 7 * 864e5) return u.linkCode;
    const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let code;
    do { code = Array.from(crypto.randomBytes(8), b => abc[b % abc.length]).join(''); } while (Object.values(db.users).some(x => x.linkCode === code));
    u.linkCode = code;
    u.linkCodeTs = Date.now();
    save();
    return code;
  }

  function extendUser(u) {
    if (!u) return u;
    u.wards = u.wards || [];
    u.approved = u.approved || [];
    u.notices = u.notices || [];
    u.supervision = u.supervision || { allowContacts: false, allowServers: false, dailyMinutes: 0 };
    u.usage = u.usage || { day: '', minutes: 0 };
    return u;
  }
  for (const u of Object.values(db.users)) extendUser(u);

  function meExtra(u) {
    extendUser(u);
    const g = u.guardian && db.users[u.guardian];
    return {
      age: ageOf(u.birth), minor: isMinor(u), needsGuardian: needsGuardian(u), pending: isPending(u),
      linkCode: isPending(u) ? ensureLinkCode(u) : null,
      guardian: g ? { email: g.email, name: g.name } : null,
      supervision: supervised(u) ? u.supervision : null,
      wards: u.wards.filter(w => db.users[w]?.guardian === u.email).length,
      admin: isAdmin(u), adminPending: CONFIG.admins.has(u.email) && !isAdmin(u), terms: u.terms?.version || null, notices: u.notices.slice(-20),
    };
  }

  /* ---------------------------------------------- aceite dos termos */
  function recordTerms(u) {
    u.terms = { version: CONFIG.termosVersao, at: Date.now() };
    db.aceites.push({ h: pseudo(u.email), v: CONFIG.termosVersao, at: Date.now() });
    save();
  }

  /* ----------------------------------- registro de acessos (segurança) */
  function logAccess(email, ip, ev) {
    db.acessos.push({ e: email, ip: clip(ip, 64), ts: Date.now(), ev });
    if (db.acessos.length > 100000) db.acessos.splice(0, db.acessos.length - 100000);
  }

  /* ------------------------------------------------- supervisão familiar */
  function wardsView(g) {
    const now = today();
    return (g.wards || []).map(e => db.users[e]).filter(w => w && w.guardian === g.email).map(w => ({
      email: w.email, name: w.name, age: ageOf(w.birth), lastSeen: w.lastSeen || 0, online: online.has(w.email),
      minutesToday: w.usage?.day === now ? w.usage.minutes : 0, supervision: w.supervision,
      contacts: Object.keys(w.contacts).filter(c => db.users[c]).map(c => ({ email: c, name: db.users[c].name, adult: !isMinor(db.users[c]), mutual: !!db.users[c].contacts[w.email] })),
      servers: Object.values(db.servers).filter(s => s.members.includes(w.email)).map(s => ({ id: s.id, name: s.name })),
      approvals: db.approvals.filter(a => a.ward === w.email && db.users[a.other]).map(a => ({ id: a.id, other: a.other, name: db.users[a.other].name, adult: !isMinor(db.users[a.other]), dir: a.dir, at: a.at })),
    }));
  }
  const pushWards = gEmail => { const g = db.users[gEmail]; if (g) sendTo(gEmail, { t: 'wards', wards: wardsView(g) }); };
  const getWard = (g, email) => { const w = db.users[String(email || '').toLowerCase()]; return w && w.guardian === g.email && (g.wards || []).includes(w.email) ? w : null; };

  function askApproval(ward, other, dir, group, ws) {
    if (!db.approvals.some(a => a.ward === ward.email && a.other === other)) {
      db.approvals.push({ id: uid(), ward: ward.email, other, dir, group: group || null, at: Date.now() });
      save();
      pushWards(ward.guardian);
      sendTo(ward.guardian, { t: 'info', text: `${ward.name} tem um contato aguardando sua autorização em "Supervisão familiar".` });
    }
    wsSend(ws, { t: 'info', text: dir === 'out' ? 'Pedimos autorização ao seu responsável. Quando ele aprovar, o pedido de amizade é enviado.' : 'Pedido enviado. A pessoa vai receber quando puder.' });
  }

  /* ------------------------------------------- avisos ao usuário */
  function addNotice(email, notice) {
    const u = db.users[email];
    if (!u) return;
    extendUser(u);
    u.notices.push({ id: uid(), at: Date.now(), ...notice });
    u.notices = u.notices.slice(-20);
    save();
    sendTo(email, { t: 'me', me: meView(u) });
  }

  /* ------------------------------------------------------- moderação */
  function notifyAdmins() {
    const open = db.reports.filter(r => r.status === 'aberta' || r.appeal?.status === 'pendente').length;
    for (const a of CONFIG.admins) sendTo(a, { t: 'modPing', open });
  }
  function snapshotOf(m) {
    if (m.fileId && db.files[m.fileId]) db.files[m.fileId].preserve = true;
    return { type: m.type, text: m.text, fileId: m.fileId, url: m.url, key: m.key, file: m.file, ts: m.ts, from: m.from };
  }
  function findMsg(conv, id) { return (db.messages[conv] || []).find(x => x.id === id); }
  function suspend(email, reason, reportId) {
    const u = db.users[email];
    if (!u) return;
    u.suspended = { reason, at: Date.now(), report: reportId };
    for (const t of Object.keys(db.tokens)) if (db.tokens[t].email === email) delete db.tokens[t];
    const o = online.get(email);
    if (o) for (const ws of o.sockets) { wsSend(ws, { t: 'suspended', reason }); ws.close(); }
    save();
  }
  const reportView = r => ({
    ...r,
    byName: r.by ? db.users[r.by]?.name || '(conta excluída)' : r.reporter?.nome,
    targetName: r.target?.email ? db.users[r.target.email]?.name : r.target?.author ? db.users[r.target.author]?.name : r.target?.name,
    categoryLabel: CATEGORIAS[r.category] || r.category,
  });

  /* ------------------------------------------- exclusão de conta */
  function deleteAccount(email, motivo) {
    const u = db.users[email];
    if (!u) return;
    const o = online.get(email);
    if (o) for (const ws of o.sockets) { wsSend(ws, { t: 'accountDeleted', motivo }); leaveAllRooms(ws); ws.close(); }
    online.delete(email);
    for (const t of Object.keys(db.tokens)) if (db.tokens[t].email === email) delete db.tokens[t];
    // Conversas: apaga as mensagens da pessoa e as conversas privadas dela.
    for (const conv of Object.keys(db.messages)) {
      if (conv.startsWith('dm:') && conv.slice(3).split('|').includes(email)) { delete db.messages[conv]; continue; }
      db.messages[conv] = db.messages[conv].filter(m => m.from !== email);
    }
    for (const [id, c] of Object.entries(db.convs)) {
      c.members = c.members.filter(m => m !== email);
      if (!c.members.length) { delete db.convs[id]; delete db.messages[id]; }
    }
    // Servidores: transfere os que ela criou (ou apaga se ficar vazio) e sai dos outros.
    for (const s of Object.values(db.servers)) {
      if (!s.members.includes(email)) continue;
      if (s.owner === email) {
        const next = s.members.find(m => m !== email);
        if (!next) { deleteServer(s, ''); continue; }
        s.owner = next;
        sendTo(next, { t: 'info', text: `Você agora é o dono do servidor "${s.name}".` });
      }
      removeFromServer(s, email, 'srvleave', true);
    }
    // Arquivos enviados por ela (exceto os preservados por denúncia de abuso — ECA Digital, Art. 27).
    for (const [id, f] of Object.entries(db.files)) {
      if (f.owner !== email || f.preserve) continue;
      try { fs.unlinkSync(path.join(DATA, 'files', id)); } catch { /* já não existe */ }
      delete db.files[id];
    }
    // Contatos, pedidos, supervisão.
    for (const other of Object.values(db.users)) {
      if (other.email === email) continue;
      let changed = false;
      if (other.contacts[email]) { delete other.contacts[email]; changed = true; }
      if (other.requests.includes(email)) { other.requests = other.requests.filter(r => r !== email); changed = true; }
      if (other.wards?.includes(email)) { other.wards = other.wards.filter(w => w !== email); pushWards(other.email); }
      if (other.guardian === email) { other.guardian = null; other.linkCode = null; changed = true; addNotice(other.email, { kind: 'semResponsavel', reason: 'A conta do seu responsável foi excluída. Peça a um responsável para vincular sua conta de novo.' }); }
      if (changed) pushContacts(other.email);
    }
    db.approvals = db.approvals.filter(a => a.ward !== email && a.other !== email);
    db.aceites.push({ h: pseudo(email), v: null, at: Date.now(), ev: 'conta-excluida', motivo });
    delete db.users[email];
    save();
  }

  /* --------------------------------------------- portabilidade (Art. 18) */
  function convLabel(conv, email) {
    if (conv.startsWith('dm:')) { const other = conv.slice(3).split('|').find(x => x !== email); return `Conversa com ${db.users[other]?.name || other}`; }
    if (conv.startsWith('ch:')) { const [, sid, cid] = conv.split(':'); const s = db.servers[sid]; return `Servidor ${s?.name || sid} · #${s?.channels.find(c => c.id === cid)?.name || cid}`; }
    return 'Conversa em grupo';
  }
  function exportData(u, origin, token) {
    const e = u.email;
    const mensagens = [];
    for (const [conv, list] of Object.entries(db.messages)) {
      for (const m of list) {
        if (m.from !== e) continue;
        mensagens.push({ conversa: convLabel(conv, e), em: new Date(m.ts).toISOString(), tipo: m.type, texto: m.text, arquivo: m.file?.name, gif: m.url, figurinha: m.key, imagem: m.fileId ? `${origin}/files/${m.fileId}?k=${token}` : undefined, removidaPelaModeracao: m.removed ? true : undefined });
      }
    }
    return {
      sobre: 'Seus dados no MSN 2026 (LGPD, Art. 18, II e V). Gerado a pedido do titular.',
      geradoEm: new Date().toISOString(),
      controlador: CONFIG.controlador, contato: CONFIG.contato || undefined,
      conta: { email: e, nome: u.name, mensagemPessoal: u.pm, ouvindo: u.music, nascimento: u.birth, criadaEm: new Date(u.created).toISOString(), ultimoAcesso: u.lastSeen ? new Date(u.lastSeen).toISOString() : null, status: u.status, cena: u.accent, fonte: u.font, temImagemDeExibicao: !!u.avatar, imagemDeExibicao: u.avatar || undefined },
      termosAceitos: u.terms,
      grupos: u.groups.map(g => g.name),
      contatos: Object.entries(u.contacts).map(([c, v]) => ({ email: c, nome: db.users[c]?.name, grupo: u.groups.find(g => g.id === v.group)?.name, bloqueado: v.blocked })),
      pedidosRecebidos: u.requests,
      servidores: Object.values(db.servers).filter(s => s.members.includes(e)).map(s => ({ nome: s.name, dono: s.owner === e })),
      mensagens,
      arquivosEnviados: Object.entries(db.files).filter(([, f]) => f.owner === e).map(([id, f]) => ({ nome: f.name, tipo: f.type, tamanho: f.size, em: new Date(f.ts).toISOString(), link: `${origin}/files/${id}?k=${token}` })),
      supervisao: { responsavel: u.guardian || null, configuracoes: supervised(u) ? u.supervision : null, contasSupervisionadas: (u.wards || []).filter(w => db.users[w]).map(w => ({ email: w, nome: db.users[w].name })) },
      registrosDeAcesso: db.acessos.filter(a => a.e === e).map(a => ({ em: new Date(a.ts).toISOString(), ip: a.ip, evento: a.ev })),
      denunciasFeitas: db.reports.filter(r => r.by === e).map(r => ({ em: new Date(r.at).toISOString(), categoria: CATEGORIAS[r.category], situacao: r.status })),
    };
  }

  /* ------------------------------------------------------- retenção */
  function runRetention() {
    const now = Date.now();
    let changed = 0;
    for (const conv of Object.keys(db.messages)) {
      const before = db.messages[conv].length;
      db.messages[conv] = db.messages[conv].filter(m => now - m.ts < CONFIG.ret.mensagens);
      changed += before - db.messages[conv].length;
      if (!db.messages[conv].length) delete db.messages[conv];
    }
    const kept = new Set();
    for (const u of Object.values(db.users)) for (const s of [...(u.stickers || []), ...(u.winks || [])]) kept.add(s);
    for (const conv of Object.values(db.messages)) for (const m of conv) if (m.fileId) kept.add(m.fileId);
    for (const [id, f] of Object.entries(db.files)) {
      // Arquivo que não está em nenhuma mensagem, figurinha ou wink: some depois de 1 dia (upload órfão).
      if (f.preserve || kept.has(id) || now - f.ts < Math.min(CONFIG.ret.arquivos, 24 * 3600e3)) continue;
      try { fs.unlinkSync(path.join(DATA, 'files', id)); } catch { /* ok */ }
      delete db.files[id];
      changed++;
    }
    for (const [t, v] of Object.entries(db.tokens)) if (now - (v.used || v.ts) > CONFIG.ret.sessao) { delete db.tokens[t]; changed++; }
    const n = db.acessos.length;
    db.acessos = db.acessos.filter(a => now - a.ts < CONFIG.ret.acessos);
    changed += n - db.acessos.length;
    db.approvals = db.approvals.filter(a => now - a.at < 30 * DIA);
    db.reports = db.reports.filter(r => r.status === 'aberta' || r.appeal?.status === 'pendente' || (r.preserve && now < (r.preserveUntil || r.at + CONFIG.ret.denuncias)) || now - (r.resolvedAt || r.at) < CONFIG.ret.denuncias);
    for (const u of Object.values(db.users)) {
      if (u.notices?.length) u.notices = u.notices.filter(x => now - x.at < 90 * DIA);
      if (CONFIG.ret.inatividade && !online.has(u.email) && now - (u.lastSeen || u.created) > CONFIG.ret.inatividade) { deleteAccount(u.email, 'inatividade'); changed++; }
    }
    if (changed) save();
    return changed;
  }

  /* ------------------------------------------------ handlers (WebSocket) */
  const handlers = {
    acceptTerms(u, d, ws) { recordTerms(u); wsSend(ws, { t: 'me', me: meView(u) }); },

    adminActivate(u, d, ws) {
      if (!CONFIG.admins.has(u.email)) return;
      const now = Date.now();
      u._adminTries = (u._adminTries || []).filter(t => now - t < 600000);
      if (u._adminTries.length >= 5) return wsSend(ws, { t: 'err', text: 'Muitas tentativas. Aguarde 10 minutos.' });
      u._adminTries.push(now);
      if (String(d.code || '').trim().toUpperCase() !== adminCodeValue) return wsSend(ws, { t: 'err', text: 'Código de ativação incorreto.' });
      u.adminOk = true;
      delete u._adminTries;
      save();
      wsSend(ws, { t: 'me', me: meView(u) });
      wsSend(ws, { t: 'info', text: 'Moderação ativada para a sua conta.' });
    },

    dismissNotice(u, d) { extendUser(u); u.notices = u.notices.filter(n => n.id !== d.id); save(); sendTo(u.email, { t: 'me', me: meView(u) }); },

    linkWard(u, d, ws) {
      if (isMinor(u) || isPending(u)) return wsSend(ws, { t: 'err', text: 'Só pessoas maiores de 18 anos podem ser responsáveis por outra conta.' });
      const now = Date.now();
      u._linkTries = (u._linkTries || []).filter(t => now - t < 60000);
      if (u._linkTries.length >= 5) return wsSend(ws, { t: 'err', text: 'Muitas tentativas. Aguarde um minuto.' });
      u._linkTries.push(now);
      // Também por IP e no servidor todo: várias contas juntas não conseguem chutar códigos.
      tentativasVinculo = tentativasVinculo.filter(t => now - t.ts < 3600e3);
      if (tentativasVinculo.filter(t => t.ip === ws.ip).length >= 20 || tentativasVinculo.length >= 500) {
        return wsSend(ws, { t: 'err', text: 'Muitas tentativas. Tente de novo mais tarde.' });
      }
      tentativasVinculo.push({ ip: ws.ip, ts: now });
      const code = clip(d.code, 12).trim().toUpperCase();
      const w = code.length >= 6 && Object.values(db.users).find(x => x.linkCode && x.linkCode === code && isPending(x) && now - (x.linkCodeTs || now) < 7 * 864e5);
      if (!w) return wsSend(ws, { t: 'err', text: 'Código não encontrado. Confira o código que aparece na conta do(a) menor.' });
      if (w.email === u.email) return;
      extendUser(w);
      w.guardian = u.email;
      w.linkCode = null;
      w.supervision = { allowContacts: false, allowServers: false, dailyMinutes: w.supervision?.dailyMinutes || 0 };
      u.wards = [...new Set([...(u.wards || []), w.email])];
      save();
      sendTo(w.email, { t: 'me', me: meView(w) });
      sendTo(w.email, { t: 'info', text: `Sua conta foi vinculada a ${u.name}. Agora você já pode usar o MSN! 🎉` });
      sendTo(u.email, { t: 'me', me: meView(u) });
      wsSend(ws, { t: 'info', text: `${w.name} agora está na sua Supervisão familiar.` });
      pushWards(u.email);
    },

    wards(u, d, ws) { wsSend(ws, { t: 'wards', wards: wardsView(u) }); },

    wardSettings(u, d) {
      const w = getWard(u, d.ward);
      if (!w) return;
      const before = w.supervision || {};
      w.supervision = {
        allowContacts: !!d.allowContacts, allowServers: !!d.allowServers,
        dailyMinutes: Math.max(0, Math.min(1440, Math.round(Number(d.dailyMinutes) || 0))),
      };
      if (before.allowServers && !w.supervision.allowServers) {
        for (const s of Object.values(db.servers)) if (s.members.includes(w.email)) { if (s.owner === w.email) deleteServer(s, 'O servidor foi fechado pela supervisão familiar.'); else removeFromServer(s, w.email, 'srvleave'); }
      }
      save();
      sendTo(w.email, { t: 'me', me: meView(w) });
      pushWards(u.email);
    },

    wardApprove(u, d) {
      const a = db.approvals.find(x => x.id === d.id);
      const w = a && getWard(u, a.ward);
      if (!w) return;
      db.approvals = db.approvals.filter(x => x !== a);
      const other = db.users[a.other];
      if (d.ok && other) {
        w.approved = [...new Set([...(w.approved || []), a.other])];
        if (a.dir === 'out') ctx.addContactCore(w, a.other, a.group, null);
        else ctx.addContactCore(other, w.email, a.group, null);
        sendTo(w.email, { t: 'info', text: `Seu responsável autorizou o contato com ${other.name}.` });
      } else if (a.dir === 'out') {
        sendTo(w.email, { t: 'info', text: 'Seu responsável não autorizou esse contato.' });
      }
      save();
      pushWards(u.email);
    },

    wardRemoveContact(u, d) {
      const w = getWard(u, d.ward);
      const e = String(d.email || '').toLowerCase();
      if (!w || !db.users[e]) return;
      delete w.contacts[e];
      delete db.users[e].contacts[w.email];
      w.approved = (w.approved || []).filter(x => x !== e);
      save();
      pushContacts(w.email);
      pushContacts(e);
      pushWards(u.email);
    },

    wardLeaveServer(u, d) {
      const w = getWard(u, d.ward);
      const s = db.servers[d.server];
      if (!w || !s || !s.members.includes(w.email)) return;
      if (s.owner === w.email) deleteServer(s, 'O servidor foi fechado pela supervisão familiar.'); else removeFromServer(s, w.email, 'srvleave');
      pushWards(u.email);
    },

    wardDelete(u, d) {
      const w = getWard(u, d.ward);
      if (!w) return;
      deleteAccount(w.email, 'pedido do responsável legal');
      u.wards = (u.wards || []).filter(x => x !== w.email);
      save();
      pushWards(u.email);
    },

    unlinkWard(u, d, ws) {
      const w = getWard(u, d.ward);
      if (!w) return;
      if (needsGuardian(w)) return wsSend(ws, { t: 'err', text: 'Contas de até 16 anos precisam ficar vinculadas a um responsável.' });
      w.guardian = null;
      u.wards = u.wards.filter(x => x !== w.email);
      save();
      sendTo(w.email, { t: 'me', me: meView(w) });
      pushWards(u.email);
    },

    report(u, d, ws) {
      if ((u.unfounded || 0) >= 10) return wsSend(ws, { t: 'err', text: 'Suas denúncias estão temporariamente bloqueadas por uso indevido. Fale com a moderação pelo canal de contato.' });
      if (db.reports.filter(r => r.by === u.email && Date.now() - r.at < DIA).length >= 15) return wsSend(ws, { t: 'err', text: 'Você atingiu o limite de denúncias por hoje.' });
      const category = CATEGORIAS[d.category] ? d.category : 'outro';
      let target;
      if (d.msg) {
        const conv = String(d.conv || '');
        if (!convMembers(conv)?.includes(u.email)) return;
        const m = findMsg(conv, d.msg);
        if (!m) return;
        target = { type: 'msg', conv, msg: m.id, author: m.from, snapshot: snapshotOf(m) };
      } else if (d.user) {
        const e = String(d.user).toLowerCase();
        if (!db.users[e] || e === u.email) return;
        target = { type: 'user', email: e };
      } else if (d.server) {
        const s = db.servers[d.server];
        if (!s || !s.members.includes(u.email)) return;
        target = { type: 'server', id: s.id, name: s.name, owner: s.owner };
      } else return;
      const r = { id: uid(), at: Date.now(), by: u.email, category, desc: clip(d.desc, 2000), target, status: 'aberta', preserve: category === 'abuso-sexual-infantil' || category === 'aliciamento' };
      db.reports.push(r);
      save();
      notifyAdmins();
      wsSend(ws, { t: 'info', text: `Denúncia enviada (protocolo ${r.id}). Obrigado por ajudar a manter o MSN seguro.` });
    },

    appeal(u, d, ws) {
      const r = db.reports.find(x => x.id === d.report);
      const subject = r && (r.target.author || r.target.email || r.target.owner);
      if (!r || subject !== u.email || r.appeal) return;
      r.appeal = { at: Date.now(), text: clip(d.text, 2000), status: 'pendente' };
      save();
      notifyAdmins();
      wsSend(ws, { t: 'info', text: 'Contestação enviada. Uma pessoa da moderação vai revisar a decisão.' });
    },

    modList(u, d, ws) {
      if (!isAdmin(u)) return;
      wsSend(ws, { t: 'modList', reports: db.reports.slice(-300).reverse().map(reportView), categorias: CATEGORIAS });
    },

    modAction(u, d, ws) {
      if (!isAdmin(u)) return;
      const r = db.reports.find(x => x.id === d.id);
      if (!r) return;
      const reason = clip(d.reason, 500).trim() || 'Violação dos Termos de Uso';
      const t = r.target;
      const subject = t.author || t.email || t.owner;
      switch (d.action) {
        case 'remover': {
          if (t.type !== 'msg') break;
          const m = findMsg(t.conv, t.msg);
          if (m) {
            for (const k of ['text', 'fileId', 'url', 'key', 'file', 'title', 'w', 'h', 'font']) delete m[k];
            m.removed = { at: Date.now(), reason };
            // Quem respondeu a ela também perde a citação do conteúdo removido.
            for (const x of db.messages[t.conv] || []) if (x.reply?.id === m.id) { delete x.reply.text; delete x.reply.key; x.reply.removed = true; }
            for (const x of convMembers(t.conv) || []) sendTo(x, { t: 'msgRemoved', conv: t.conv, msg: m.id });
          }
          r.status = 'removido';
          addNotice(subject, { kind: 'remocao', report: r.id, reason, what: 'Uma mensagem sua foi removida pela moderação.' });
          break;
        }
        case 'suspender':
          suspend(subject, reason, r.id);
          r.status = 'suspenso';
          break;
        case 'reativar':
          if (db.users[subject]) { db.users[subject].suspended = null; }
          r.status = 'reativado';
          break;
        case 'vinculo':
          if (db.users[subject]) {
            db.users[subject].forceGuardian = true;
            db.users[subject].guardian = null;
            addNotice(subject, { kind: 'vinculo', report: r.id, reason: 'Encontramos indícios de que esta conta é de alguém com até 16 anos. Para continuar, a conta precisa ser vinculada a um responsável. Se houve engano, conteste.' });
          }
          r.status = 'vinculo-exigido';
          break;
        case 'fechar-servidor':
          if (t.type === 'server' && db.servers[t.id]) deleteServer(db.servers[t.id], 'O servidor foi fechado pela moderação.');
          r.status = 'servidor-fechado';
          addNotice(subject, { kind: 'servidor', report: r.id, reason, what: `O servidor "${t.name}" foi fechado pela moderação.` });
          break;
        case 'arquivar':
          r.status = 'arquivada';
          if (d.unfounded && r.by && db.users[r.by]) db.users[r.by].unfounded = (db.users[r.by].unfounded || 0) + 1;
          break;
        case 'pf':
          r.reportedPF = { at: Date.now() };
          r.preserve = true;
          r.preserveUntil = Date.now() + CONFIG.ret.denuncias;
          break;
        case 'restaurar': {
          const m = t.type === 'msg' && findMsg(t.conv, t.msg);
          if (m && m.removed && t.snapshot) {
            delete m.removed;
            Object.assign(m, Object.fromEntries(Object.entries(t.snapshot).filter(([k]) => ['text', 'fileId', 'url', 'key', 'file'].includes(k))));
          }
          if (r.status === 'suspenso' && db.users[subject]) db.users[subject].suspended = null;
          if (r.status === 'vinculo-exigido' && db.users[subject]) { db.users[subject].forceGuardian = false; }
          if (r.appeal) r.appeal.status = 'aceita';
          r.status = 'revertida';
          addNotice(subject, { kind: 'contestacao', report: r.id, reason: 'Sua contestação foi aceita e a decisão foi revertida.' });
          break;
        }
        case 'manter':
          if (r.appeal) r.appeal.status = 'negada';
          addNotice(subject, { kind: 'contestacao', report: r.id, reason: `Sua contestação foi analisada e a decisão foi mantida. Motivo: ${reason}` });
          break;
        default: return;
      }
      r.resolvedAt = Date.now();
      r.resolvedBy = u.email;
      r.resolution = reason;
      save();
      if (db.users[subject]) sendTo(subject, { t: 'me', me: meView(db.users[subject]) });
      handlers.modList(u, d, ws);
      notifyAdmins();
    },
  };

  /* ---------------------------------------------- denúncia pública */
  function publicReport(b) {
    const nome = clip(b.nome, 120).trim();
    const contato = clip(b.contato, 160).trim();
    const descricao = clip(b.descricao, 4000).trim();
    if (!nome || !contato) return { error: 'Informe seu nome e um contato. A lei não permite denúncias anônimas neste canal (ECA Digital, Art. 29, § 2º).' };
    if (!descricao) return { error: 'Descreva o que aconteceu.' };
    const category = CATEGORIAS[b.categoria] ? b.categoria : 'outro';
    const r = {
      id: uid(), at: Date.now(), by: null, reporter: { nome, contato, relacao: clip(b.relacao, 60) },
      category, desc: descricao, target: { type: 'externo', conteudo: clip(b.conteudo, 1000) }, status: 'aberta',
      preserve: category === 'abuso-sexual-infantil' || category === 'aliciamento',
    };
    db.reports.push(r);
    save();
    notifyAdmins();
    return { ok: true, protocolo: r.id };
  }

  /* ------------------------------------------- tempo de uso (supervisão) */
  function usageTick() {
    const day = today();
    for (const [email, o] of online) {
      const u = db.users[email];
      if (!u) continue;
      u.lastSeen = Date.now();
      if (!supervised(u) || !u.supervision?.dailyMinutes) continue;
      if (u.usage?.day !== day) u.usage = { day, minutes: 0 };
      u.usage.minutes++;
      if (u.usage.minutes >= u.supervision.dailyMinutes) for (const ws of o.sockets) { wsSend(ws, { t: 'timeUp' }); ws.close(); }
    }
    save();
  }
  const timeIsUp = u => supervised(u) && u.supervision?.dailyMinutes > 0 && u.usage?.day === today() && u.usage.minutes >= u.supervision.dailyMinutes;

  return {
    CONFIG, CATEGORIAS, ageOf, isMinor, needsGuardian, isPending, supervised, isAdmin, needsApproval, blockedFromServers,
    extendUser, meExtra, recordTerms, logAccess, askApproval, pushWards, deleteAccount, exportData, runRetention,
    handlers, publicReport, usageTick, timeIsUp, notifyAdmins, adminCode,
  };
};
