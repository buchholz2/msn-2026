'use strict';
// Gera mac/icone-1024.png (ícone do app de Mac no formato do macOS: quadrado arredondado com o logo).
// Usa o Microsoft Edge em modo invisível para desenhar. Uso: node scripts/icone-mac.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const logo = fs.readFileSync(path.join(ROOT, 'public', 'logo.svg'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'msn-icone-mac-'));
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
if (!edge) throw new Error('Precisa do Microsoft Edge instalado.');
const html = path.join(TMP, 'icone.html');
const saida = path.join(ROOT, 'mac', 'icone-1024.png');
fs.writeFileSync(html, `<!doctype html><style>html,body{margin:0;background:transparent;width:1024px;height:1024px}
.q{position:absolute;left:100px;top:92px;width:824px;height:824px;border-radius:186px;background:linear-gradient(180deg,#ffffff,#eef3fb);
box-shadow:0 10px 24px rgba(0,0,0,.28),inset 0 0 0 1px rgba(0,0,0,.06);display:grid;place-items:center}
img{width:640px;height:640px}</style><div class="q"><img src="data:image/svg+xml;base64,${logo.toString('base64')}"></div>`);
execFileSync(edge, ['--headless=new', '--disable-gpu', `--user-data-dir=${path.join(TMP, 'perfil')}`, '--hide-scrollbars', '--default-background-color=00000000', '--window-size=1024,1024', `--screenshot=${saida}`, 'file:///' + html.split(path.sep).join('/')], { stdio: 'ignore', timeout: 60000 });
for (let i = 0; i < 150 && !fs.existsSync(saida); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
console.log(fs.existsSync(saida) ? 'mac/icone-1024.png pronto' : 'falhou');
