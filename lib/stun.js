'use strict';
/*
 * Servidor STUN mínimo (RFC 5389, só "Binding").
 *
 * Serve para cada pessoa descobrir o próprio endereço público, e assim as chamadas
 * e os arquivos irem DIRETO entre os computadores (P2P). Ele só responde "seu IP e porta
 * vistos daqui são X" — nenhum áudio, vídeo, tela ou arquivo passa por aqui.
 * Usar um STUN próprio evita mandar o IP das pessoas para serviços de terceiros.
 */
const dgram = require('dgram');

const MAGIC = 0x2112a442;
const BINDING_REQUEST = 0x0001;
const BINDING_SUCCESS = 0x0101;
const XOR_MAPPED_ADDRESS = 0x0020;
const SOFTWARE = 0x8022;

function ipv6Bytes(addr) {
  const [head, tail] = addr.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined && tail ? tail.split(':') : [];
  const groups = tail === undefined ? h : [...h, ...Array(8 - h.length - t.length).fill('0'), ...t];
  const buf = Buffer.alloc(16);
  groups.forEach((g, i) => buf.writeUInt16BE(parseInt(g || '0', 16), i * 2));
  return buf;
}

function xorAddress(address, port, tid) {
  let addr = address;
  if (addr.startsWith('::ffff:') && addr.includes('.')) addr = addr.slice(7);
  const xport = port ^ (MAGIC >>> 16);
  if (!addr.includes(':')) {
    const n = addr.split('.').reduce((a, p) => (a << 8) + Number(p), 0) >>> 0;
    const v = Buffer.alloc(8);
    v.writeUInt8(0, 0);
    v.writeUInt8(0x01, 1);
    v.writeUInt16BE(xport, 2);
    v.writeUInt32BE((n ^ MAGIC) >>> 0, 4);
    return v;
  }
  const ip = ipv6Bytes(addr.split('%')[0]);
  const key = Buffer.concat([Buffer.from([0x21, 0x12, 0xa4, 0x42]), tid]);
  const v = Buffer.alloc(20);
  v.writeUInt8(0, 0);
  v.writeUInt8(0x02, 1);
  v.writeUInt16BE(xport, 2);
  for (let i = 0; i < 16; i++) v[4 + i] = ip[i] ^ key[i];
  return v;
}

function attr(type, value) {
  const pad = (4 - (value.length % 4)) % 4;
  const a = Buffer.alloc(4 + value.length + pad);
  a.writeUInt16BE(type, 0);
  a.writeUInt16BE(value.length, 2);
  value.copy(a, 4);
  return a;
}

/** Monta a resposta para um pedido "Binding". Devolve null se a mensagem não for um pedido válido. */
function response(msg, rinfo) {
  if (msg.length < 20 || (msg[0] & 0xc0) !== 0) return null;
  if (msg.readUInt16BE(0) !== BINDING_REQUEST || msg.readUInt32BE(4) !== MAGIC) return null;
  const tid = msg.subarray(8, 20);
  const body = Buffer.concat([
    attr(XOR_MAPPED_ADDRESS, xorAddress(rinfo.address, rinfo.port, tid)),
    attr(SOFTWARE, Buffer.from('MSN 2026')),
  ]);
  const header = Buffer.alloc(20);
  header.writeUInt16BE(BINDING_SUCCESS, 0);
  header.writeUInt16BE(body.length, 2);
  header.writeUInt32BE(MAGIC, 4);
  tid.copy(header, 8);
  return Buffer.concat([header, body]);
}

function startStun(port, onError) {
  const sockets = [];
  for (const type of ['udp4', 'udp6']) {
    const sock = dgram.createSocket({ type, ipv6Only: type === 'udp6', reuseAddr: false });
    sock.on('message', (msg, rinfo) => {
      const out = response(msg, rinfo);
      if (out) sock.send(out, rinfo.port, rinfo.address);
    });
    sock.on('error', err => { try { sock.close(); } catch { /* ignore */ } if (type === 'udp4') onError?.(err); });
    sock.bind(port);
    sockets.push(sock);
  }
  return sockets;
}

module.exports = { startStun, response };
