'use strict';
/*
 * Gera dist/servidor/MSN2026-Servidor.exe — o SERVIDOR num executável único (para quem hospeda no Windows).
 * O aplicativo de quem conversa é outro: npm run build:app
 *
 *   npm run build:servidor-exe
 *
 * Como funciona: junta o servidor num arquivo só (esbuild), embute a pasta public/
 * como "assets" e injeta tudo numa cópia do próprio node.exe (Node SEA).
 * Ao abrir o .exe, ele inicia o servidor e abre o MSN numa janela própria do Edge
 * (modo aplicativo, sem barra de navegador) — leve, sem carregar um Chromium extra.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const BUILD = path.join(ROOT, 'build');
const DIST = path.join(ROOT, 'dist', 'servidor');
const isWin = process.platform === 'win32';
const exeName = isWin ? 'MSN2026-Servidor.exe' : 'msn2026-servidor';
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: isWin });

fs.rmSync(BUILD, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });

console.log('1/4  Juntando o servidor num arquivo só…');
require('esbuild').buildSync({
  entryPoints: [path.join(ROOT, 'server.js')],
  bundle: true, platform: 'node', format: 'cjs', target: 'node20',
  outfile: path.join(BUILD, 'server.cjs'), logLevel: 'warning',
});

console.log('2/4  Embutindo os arquivos do site…');
const assets = {};
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (!/LEIA-ME\.txt$/.test(name)) assets[path.relative(ROOT, p).split(path.sep).join('/')] = p;
  }
})(path.join(ROOT, 'public'));
const config = {
  main: path.join(BUILD, 'server.cjs'),
  output: path.join(BUILD, 'sea-prep.blob'),
  disableExperimentalSEAWarning: true,
  useCodeCache: false,
  assets,
};
fs.writeFileSync(path.join(BUILD, 'sea-config.json'), JSON.stringify(config, null, 2));
execFileSync(process.execPath, ['--experimental-sea-config', path.join(BUILD, 'sea-config.json')], { cwd: ROOT, stdio: 'inherit' });

console.log('3/4  Criando o executável…');
const exe = path.join(DIST, exeName);
fs.copyFileSync(process.execPath, exe);
if (!isWin) fs.chmodSync(exe, 0o755);
const postject = path.join(ROOT, 'node_modules', '.bin', isWin ? 'postject.cmd' : 'postject');
const args = [`"${exe}"`, 'NODE_SEA_BLOB', `"${config.output}"`, '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2', '--overwrite'];
if (process.platform === 'darwin') args.push('--macho-segment-name', 'NODE_SEA');
run(`"${postject}"`, args);

console.log('4/4  Arquivos de apoio…');
if (!fs.existsSync(path.join(DIST, '.env'))) fs.copyFileSync(path.join(ROOT, '.env.example'), path.join(DIST, '.env'));
fs.writeFileSync(path.join(DIST, 'LEIA-ME.txt'), [
  'MSN 2026 — aplicativo',
  '=====================',
  '',
  `1) Dê dois cliques em ${exeName}.`,
  '   Abre uma janela preta (o servidor) e, em seguida, a janela do MSN.',
  '   Deixe a janela preta aberta enquanto usa. Para encerrar tudo, feche-a.',
  '',
  '2) Seus dados (contas, conversas, arquivos) ficam na pasta "data", ao lado do executável.',
  '   Para levar o MSN para outro PC, copie o executável junto com essa pasta.',
  '',
  '3) Amigos na mesma rede Wi-Fi entram pelo endereço https://SEU-IP:3443 que aparece na janela preta.',
  '   (No celular: abrir o endereço, aceitar o aviso do certificado e "Adicionar à tela inicial".)',
  '',
  '4) Só quer usar o MSN de um amigo, sem criar um servidor no seu PC?',
  `   Crie um atalho para:  ${exeName} --connect=https://ENDERECO-DO-AMIGO:3443`,
  '',
  'Opções:',
  `   ${exeName} --no-open     inicia só o servidor, sem abrir a janela`,
  '   Arquivo .env             chave do GIPHY, portas e servidor TURN (opcional)',
  '',
  'O Windows pode mostrar um aviso na primeira vez (o executável não tem assinatura digital).',
  'Clique em "Mais informações" → "Executar assim mesmo".',
  '',
].join('\r\n'));

const mb = (fs.statSync(exe).size / 1048576).toFixed(0);
console.log(`\nPronto!  ${path.relative(ROOT, exe)}  (${mb} MB)\n`);
