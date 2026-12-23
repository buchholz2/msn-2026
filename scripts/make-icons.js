'use strict';
// Gera os ícones do app a partir de public/logo.svg (PNG para o site/PWA e .ico para o app de Windows).
// Usa o Microsoft Edge em modo invisível para desenhar o SVG. Uso: npm run icons
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SVG = fs.readFileSync(path.join(ROOT, 'public', 'logo.svg'), 'utf8');
const OUT = path.join(ROOT, 'public', 'icons');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'msn-icones-'));
fs.mkdirSync(OUT, { recursive: true });

const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe']
  .find(p => fs.existsSync(p));
if (!edge) throw new Error('Precisa do Microsoft Edge instalado para gerar os ícones.');

// "maskable" (Android) e "apple": fundo até a borda, desenho menor no centro.
// O logo não tem fundo próprio: aqui ganha um fundo branco e encolhe para caber na "zona segura".
const cheio = svg => {
  const [x, y, w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const cx = x + w / 2, cy = y + h / 2;
  return svg.replace('</defs>', `</defs>\n  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>\n  <g transform="translate(${cx} ${cy}) scale(.72) translate(${-cx} ${-cy})">`)
    .replace('</svg>', '</g></svg>');
};

let nRender = 0;
function render(svg, size, file) {
  const html = path.join(TMP, `i${size}-${nRender}.html`);
  fs.writeFileSync(html, `<!doctype html><style>html,body{margin:0;background:transparent}img{display:block;width:${size}px;height:${size}px}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`);
  execFileSync(edge, ['--headless=new', '--disable-gpu', `--user-data-dir=${path.join(TMP, 'perfil' + (++nRender))}`, '--hide-scrollbars', '--default-background-color=00000000', `--window-size=${size},${size}`, `--screenshot=${file}`, 'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore', timeout: 60000 });
  // o Edge às vezes termina antes de gravar o arquivo: espera até 15 s
  for (let i = 0; i < 150 && !fs.existsSync(file); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  if (!fs.existsSync(file)) throw new Error('Falha ao gerar ' + file);
  return fs.readFileSync(file);
}

render(SVG, 192, path.join(OUT, 'icon-192.png'));
render(SVG, 512, path.join(OUT, 'icon-512.png'));
render(cheio(SVG), 512, path.join(OUT, 'maskable-512.png'));
render(cheio(SVG), 180, path.join(OUT, 'apple-touch-icon.png'));
console.log('ok ícones PNG');

// .ico com várias resoluções (PNG dentro)
const sizes = [16, 20, 24, 32, 40, 48, 64, 256];
// O Edge não abre janelas muito pequenas: desenha uma vez em 512 px e reduz com o System.Drawing do Windows.
const grande = path.join(TMP, 'ico512.png');
render(SVG, 512, grande);
function reduzir(sz) {
  const dst = path.join(TMP, `ico${sz}.png`);
  const ps = `Add-Type -AssemblyName System.Drawing; $s=[System.Drawing.Image]::FromFile('${grande}'); $b=New-Object System.Drawing.Bitmap ${sz},${sz};
$g=[System.Drawing.Graphics]::FromImage($b); $g.InterpolationMode='HighQualityBicubic'; $g.PixelOffsetMode='HighQuality'; $g.SmoothingMode='HighQuality'; $g.CompositingQuality='HighQuality';
$g.DrawImage($s,0,0,${sz},${sz}); $b.Save('${dst}',[System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose(); $s.Dispose()`;
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { stdio: 'ignore', timeout: 60000 });
  return fs.readFileSync(dst);
}
const imgs = sizes.map(sz => sz >= 192 ? render(SVG, sz, path.join(TMP, `ico${sz}.png`)) : reduzir(sz));
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
const dir = Buffer.alloc(16 * sizes.length);
let offset = 6 + dir.length;
sizes.forEach((sz, i) => {
  const e = i * 16;
  dir[e] = sz >= 256 ? 0 : sz; dir[e + 1] = sz >= 256 ? 0 : sz;
  dir.writeUInt16LE(1, e + 4); dir.writeUInt16LE(32, e + 6);
  dir.writeUInt32LE(imgs[i].length, e + 8); dir.writeUInt32LE(offset, e + 12);
  offset += imgs[i].length;
});
const ico = Buffer.concat([header, dir, ...imgs]);
fs.writeFileSync(path.join(ROOT, 'aplicativo', 'app.ico'), ico);
fs.writeFileSync(path.join(ROOT, 'public', 'favicon.ico'), ico);
fs.rmSync(TMP, { recursive: true, force: true });
console.log('ok aplicativo/app.ico');
