// Gera public/logo.svg: dois bonequinhos (verde atrás, azul na frente), anel colorido e balão de conversa.
// Coordenadas na escala da imagem de referência (1250 px); o viewBox recorta o desenho num quadrado.
const fs = require('fs');
const out = process.argv[2] || require('path').join(__dirname, '..', 'public', 'logo.svg'); // depois: npm run icons
const r = n => Math.round(n * 10) / 10;

// Anel: faixa entre duas elipses giradas, afinando até virar ponta no fim da direita.
const C = [605, 802], ang = -12.6 * Math.PI / 180;
const cosA = Math.cos(ang), sinA = Math.sin(ang);
// b = [metade de cima (atrás, mais aberta), metade de baixo (frente)] — dá a sensação de perspectiva
const pt = (a, b, t) => {
  const s = Math.sin(t), x = a * Math.cos(t), y = (s < 0 ? b[0] : b[1]) * s;
  return [C[0] + x * cosA - y * sinA, C[1] + x * sinA + y * cosA];
};
const OUT = { a: 515, b: [196, 136] }, IN = { a: 458, b: [150, 100] };
const T0 = 214 * Math.PI / 180, T1 = -62 * Math.PI / 180; // da esquerda (atrás) até a ponta (atrás)
function faixa(ta, tb) {
  const n = 90, ext = [], int = [];
  for (let i = 0; i <= n; i++) {
    const t = ta + (tb - ta) * i / n;
    const fim = (t - T1) / (75 * Math.PI / 180); // afina nos últimos 75°
    const k = Math.max(0, Math.min(1, fim));
    const kk = Math.pow(k, 0.75);
    const o = pt(OUT.a, OUT.b, t);
    // a borda interna encosta na externa conforme chega na ponta
    const ia = OUT.a + (IN.a - OUT.a) * kk, ib = OUT.b.map((v, j) => v + (IN.b[j] - v) * kk);
    ext.push(o); int.push(pt(ia, ib, t));
  }
  const pts = ext.concat(int.reverse());
  return 'M' + pts.map(p => r(p[0]) + ' ' + r(p[1])).join('L') + 'Z';
}
const anelTodo = faixa(T0, T1);
const anelFrente = faixa(Math.PI - 0.02, 0.02); // metade de baixo: passa na frente dos bonecos

const corpoVerde = 'M160 1000V880C160 752 258 664 382 664C506 664 604 752 604 880V1000Z';
const corpoAzul = 'M370 945C370 776 492 662 646 662C800 662 918 776 918 905V955C918 1004 884 1028 826 1031L640 1035C530 1035 452 1018 410 994C384 979 370 965 370 945Z';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="90 100 1040 1040">
  <defs>
    <linearGradient id="vc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b7f43a"/><stop offset=".55" stop-color="#3fcf45"/><stop offset="1" stop-color="#0a9460"/></linearGradient>
    <linearGradient id="vb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a6ef38"/><stop offset=".5" stop-color="#35c64a"/><stop offset="1" stop-color="#078a5c"/></linearGradient>
    <linearGradient id="ac" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#28f0ff"/><stop offset=".5" stop-color="#0aa2f5"/><stop offset="1" stop-color="#0636ec"/></linearGradient>
    <linearGradient id="ab" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22e6ff"/><stop offset=".45" stop-color="#0a98f4"/><stop offset="1" stop-color="#063ce8"/></linearGradient>
    <linearGradient id="an" gradientUnits="userSpaceOnUse" x1="110" y1="900" x2="1100" y2="640"><stop offset="0" stop-color="#ffe600"/><stop offset=".33" stop-color="#ffb21a"/><stop offset=".62" stop-color="#ff5a7a"/><stop offset=".85" stop-color="#f23ac0"/><stop offset="1" stop-color="#c62ff0"/></linearGradient>
    <linearGradient id="bl" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#f4f9ff"/><stop offset="1" stop-color="#8cc8ff"/></linearGradient>
    <linearGradient id="pt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f86ff"/><stop offset="1" stop-color="#0a4fe0"/></linearGradient>
    <linearGradient id="br" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="corte"><path d="M0 0H1300V${r(C[1]-1)}H0Z" transform="rotate(-12.6 605 802)"/><ellipse cx="605" cy="802" rx="${(OUT.a+IN.a)/2}" ry="${(OUT.b[1]+IN.b[1])/2}" transform="rotate(-12.6 605 802)"/></clipPath>
    <clipPath id="verde"><circle cx="372" cy="540" r="136"/><path d="${corpoVerde}"/></clipPath>
  </defs>
  <path d="${anelTodo}" fill="url(#an)"/>
  <path d="${corpoVerde}" fill="url(#vb)" clip-path="url(#corte)"/>
  <circle cx="372" cy="540" r="136" fill="url(#vc)"/>
  <g clip-path="url(#verde)" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="16"><path d="${corpoAzul}"/><circle cx="651" cy="512" r="166"/></g>
  <path d="${corpoAzul}" fill="url(#ab)"/>
  <circle cx="651" cy="512" r="166" fill="url(#ac)"/>
  <path d="${corpoAzul}" fill="url(#br)"/>
  <circle cx="651" cy="512" r="166" fill="url(#br)"/>
  <path d="${anelFrente}" fill="url(#an)"/>
  <path d="M952 205C1047 205 1120 260 1120 330C1120 400 1047 455 952 455H902L847 488C838 493 830 487 832 478L836 437C805 415 785 375 785 330C785 260 858 205 952 205Z" fill="url(#bl)" stroke="#fff" stroke-width="6"/>
  <circle cx="885" cy="330" r="25" fill="url(#pt)"/><circle cx="954" cy="330" r="25" fill="url(#pt)"/><circle cx="1021" cy="330" r="25" fill="url(#pt)"/>
</svg>
`;
fs.writeFileSync(out, svg);
console.log('ok', svg.length, 'bytes');
