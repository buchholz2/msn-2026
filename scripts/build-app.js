'use strict';
/*
 * Gera dist/MSN2026.exe — o aplicativo portátil para Windows (~1,5 MB, sem instalação).
 *
 *   npm run build:app -- --servidor=https://203-0-113-10.sslip.io
 *
 * O endereço do servidor fica gravado no .exe (dá para trocar depois pelo menu da bandeja,
 * ou colocando um arquivo servidor.txt ao lado do .exe). Precisa do .NET SDK 8+ só para gerar;
 * quem for usar o .exe não precisa de nada além do Windows 10/11.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'desktop');
const DIST = path.join(ROOT, 'dist');
const arg = name => (process.argv.find(a => a.startsWith(`--${name}=`)) || '').split('=').slice(1).join('=');
// --servidor aceita vários endereços separados por vírgula (ex.: o público e o da rede local).
const servidores = (arg('servidor') || process.env.MSN_SERVIDOR || '').split(/[\s,;]+/).filter(Boolean)
  .map(s => (/^https?:\/\//i.test(s) ? s : 'https://' + s).replace(/\/+$/, ''));
for (const s of servidores) if (/["\\]/.test(s) || !URL.canParse(s)) throw new Error('Endereço do servidor inválido: ' + s);
const servidor = servidores.join(' ');

// --certificado=auto busca a impressão digital do certificado no primeiro servidor que responder
// e grava no .exe (o app só aceita esse certificado; ninguém precisa clicar em "confiar").
async function fingerprint() {
  let fp = arg('certificado');
  if (fp !== 'auto') return fp && /^[0-9A-F:]{95}$/i.test(fp) ? fp.toUpperCase() : '';
  const tls = require('tls');
  const crypto = require('crypto');
  for (const s of servidores) {
    const u = new URL(s);
    const got = await new Promise(res => {
      const c = tls.connect({ host: u.hostname, port: Number(u.port) || 443, rejectUnauthorized: false, timeout: 3000 }, () => {
        const raw = c.getPeerCertificate().raw;
        c.end();
        res(crypto.createHash('sha256').update(raw).digest('hex').toUpperCase().match(/../g).join(':'));
      });
      c.on('error', () => res(''));
      c.on('timeout', () => { c.destroy(); res(''); });
    });
    if (got) { console.log(`Certificado de ${s}: ${got.slice(0, 23)}…`); return got; }
  }
  throw new Error('Não consegui ler o certificado de nenhum servidor.');
}

// Assinatura das atualizações: o .exe só aceita uma versão nova assinada por esta chave.
// A chave PRIVADA fica fora do repositório (na pasta do usuário de quem compila); a PÚBLICA vai dentro do .exe.
// Mesmo que alguém invada o servidor e troque o MSN2026.exe de lá, os apps não instalam (falta a assinatura).
const crypto = require('crypto');
const os = require('os');
const CHAVE = process.env.MSN_CHAVE_ASSINATURA || path.join(os.homedir(), '.msn2026', 'assinatura-atualizacao.pem');
function chavePrivada() {
  if (!fs.existsSync(CHAVE)) {
    const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
    fs.mkdirSync(path.dirname(CHAVE), { recursive: true });
    fs.writeFileSync(CHAVE, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
    console.log(`Chave de assinatura nova criada em ${CHAVE}\n  GUARDE UMA CÓPIA: sem ela, os apps já instalados não aceitam mais atualizações suas.`);
  }
  return crypto.createPrivateKey(fs.readFileSync(CHAVE));
}
const b64 = s => Buffer.from(s, 'base64url').toString('base64');

(async () => {
const cert = await fingerprint();
const priv = chavePrivada();
const jwk = crypto.createPublicKey(priv).export({ format: 'jwk' });
const chavePublica = `<RSAKeyValue><Modulus>${b64(jwk.n)}</Modulus><Exponent>${b64(jwk.e)}</Exponent></RSAKeyValue>`;
// Versão = data e hora do build (aaaammddhhmm). O servidor lê a "MSN2026-VERSAO:" de dentro do .exe
// para saber se tem versão nova (atualização automática).
const agora = new Date();
const dois = n => String(n).padStart(2, '0');
const versao = `${agora.getFullYear()}${dois(agora.getMonth() + 1)}${dois(agora.getDate())}${dois(agora.getHours())}${dois(agora.getMinutes())}`;
fs.writeFileSync(path.join(APP, 'Build.cs'),
  `// Gerado por scripts/build-app.js — servidor(es), certificado padrão e versão gravados no .exe.\nnamespace Msn2026 { internal static class Build { public const string ServidorPadrao = "${servidor}"; public const string CertificadoPadrao = "${cert}"; public const string Versao = "${versao}"; public const string Marca = "MSN2026-VERSAO:" + Versao; public const string ChaveAtualizacao = "${chavePublica}"; } }\n`);

console.log(`Gerando o aplicativo${servidor ? ` para ${servidor}` : ' (vai perguntar o servidor na primeira vez)'}…`);
// A versão do build vai também nas propriedades do arquivo (botão direito → Propriedades → Detalhes).
execFileSync('dotnet', ['build', '-c', 'Release', '-nologo', '-v', 'q', `-p:InformationalVersion=${versao}`], { cwd: APP, stdio: 'inherit' });

fs.mkdirSync(DIST, { recursive: true });
const exe = path.join(DIST, 'MSN2026.exe');
// O .exe antigo pode estar aberto: o Windows deixa renomear um executável em uso, então ele sai da frente.
try { fs.copyFileSync(path.join(APP, 'bin', 'Release', 'net48', 'MSN2026.exe'), exe); } catch (e) {
  if (e.code !== 'EBUSY' && e.code !== 'EPERM') throw e;
  const velho = exe + '.' + Date.now() + '.antigo';
  fs.renameSync(exe, velho);
  fs.copyFileSync(path.join(APP, 'bin', 'Release', 'net48', 'MSN2026.exe'), exe);
  console.log('(o MSN2026.exe antigo estava aberto; ficou como ' + path.basename(velho) + ')');
}
// Assinatura (RSA-SHA256 do .exe inteiro, em base64) ao lado: vai junto para a pasta downloads/ do servidor.
const assinatura = crypto.sign('sha256', fs.readFileSync(exe), priv).toString('base64');
fs.writeFileSync(exe + '.sig', assinatura + '\n');
console.log('Assinatura da atualização: dist/MSN2026.exe.sig');
fs.writeFileSync(path.join(DIST, 'LEIA-ME.txt'), [
  'MSN 2026 — aplicativo portátil para Windows',
  '===========================================',
  '',
  'É só dar dois cliques em MSN2026.exe. Não precisa instalar nada.',
  '',
  '• Tudo o que o app grava neste computador fica na pasta "MSN2026-dados", ao lado do .exe.',
  '  Não quer mais? Apague o .exe e essa pasta. Pronto, não sobra nada.',
  '  (Ou use o menu da bandeja: "Sair e apagar os dados deste computador".)',
  '• Fechar no X deixa o MSN na bandeja (perto do relógio), como o MSN antigo.',
  '  Para sair de verdade: botão direito no ícone da bandeja → Sair.',
  '• Funciona de pendrive. Cada cópia do .exe tem sua própria pasta de dados.',
  servidor ? `• Servidor configurado: ${servidores.join('  ou  ')} (o app usa o que responder)` : '• Na primeira vez ele pergunta o endereço do servidor.',
  '  Para trocar: botão direito no ícone da bandeja → Trocar servidor.',
  '',
  'Chamadas de voz e vídeo, compartilhamento de tela e arquivos vão DIRETO entre',
  'você e a outra pessoa (P2P), usando a sua própria internet.',
  '',
  'O Windows pode avisar na primeira vez (o .exe não tem assinatura digital paga):',
  'clique em "Mais informações" → "Executar assim mesmo".',
  '',
].join('\r\n'));
console.log(`\nPronto!  ${path.relative(ROOT, exe)}  (${(fs.statSync(exe).size / 1048576).toFixed(1)} MB)\n`);
})().catch(e => { console.error(e.message); process.exit(1); });
