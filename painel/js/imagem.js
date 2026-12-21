/* imagem.js: cores, girar, espelhar, cantos, homografia e endireitar. Só arrays, sem tocar na página.
   Uma imagem aqui é {w, h, data}, com data em RGBA, do jeito que o canvas entrega. */
(function () { 'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- cores ---------- */
const hex2rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb2hex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
function oklab(r, g, b) {
  r = lin(r); g = lin(g); b = lin(b);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .8086757660 * s];
}
function okParaHex(o) {
  const l = (o[0] + .3963377774 * o[1] + .2158037573 * o[2]) ** 3, m = (o[0] - .1055613458 * o[1] - .0638541728 * o[2]) ** 3, s = (o[0] - .0894841775 * o[1] - 1.291485548 * o[2]) ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, g = -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, b = -.0041960863 * l - .7034186147 * m + 1.707614701 * s;
  const f = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(v, 0), 1 / 2.4) - .055);
  return rgb2hex([f(r), f(g), f(b)]);
}
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/* ---------- girar, espelhar e reduzir ---------- */
function gira(im) { // um quarto de volta para a direita
  const { w, h, data } = im, W = h, H = w, a = new Uint32Array(data.buffer, data.byteOffset, w * h), o = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[x * W + (W - 1 - y)] = a[y * w + x];
  return { w: W, h: H, data: new Uint8ClampedArray(o.buffer) };
}
function espelha(im) {
  const { w, h, data } = im, a = new Uint32Array(data.buffer, data.byteOffset, w * h), o = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + (w - 1 - x)] = a[y * w + x];
  return { w, h, data: new Uint8ClampedArray(o.buffer) };
}
function reduz(im, W, H) { // média de cada pedaço; na página quem faz isso é o canvas
  const { w, h, data } = im, o = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.floor(x * w / W), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / W)), y0 = Math.floor(y * h / H), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / H)), s = [0, 0, 0, 0];
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) for (let k = 0; k < 4; k++) s[k] += data[(v * w + u) * 4 + k];
    for (let k = 0; k < 4; k++) o[(y * W + x) * 4 + k] = s[k] / ((x1 - x0) * (y1 - y0));
  }
  return { w: W, h: H, data: o };
}

/* ---------- cantos e perspectiva ---------- */
const cantosTudo = im => [[0, 0], [im.w, 0], [im.w, im.h], [0, im.h]];
const cantosNaImagemToda = (c, im) => Math.abs(c[0][0]) + Math.abs(c[0][1]) + Math.abs(c[2][0] - im.w) + Math.abs(c[2][1] - im.h) < 4;
function homografia(de, para) { // acha H com para = H(de)
  const A = [], B = [];
  for (let i = 0; i < 4; i++) { const [x, y] = de[i], [u, v] = para[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
    for (let r = 0; r < 8; r++) if (r != c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
  }
  return [...B.map((b, i) => b / A[i][i]), 1];
}
const aplica = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
function endireita(im, c) { // devolve o que está dentro dos cantos como retângulo, e H (do retângulo para a imagem)
  const L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let w = Math.max(L(c[0], c[1]), L(c[3], c[2])), h = Math.max(L(c[0], c[3]), L(c[1], c[2]));
  const k = Math.min(1, 1600 / Math.max(w, h)); w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
  const H = homografia([[0, 0], [w, 0], [w, h], [0, h]], c), sd = im.data, SW = im.w, SH = im.h, od = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ww = H[6] * (x + .5) + H[7] * (y + .5) + H[8];
    let u = (H[0] * (x + .5) + H[1] * (y + .5) + H[2]) / ww - .5, v = (H[3] * (x + .5) + H[4] * (y + .5) + H[5]) / ww - .5;
    u = clamp(u, 0, SW - 1.001); v = clamp(v, 0, SH - 1.001);
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i = (y0 * SW + x0) * 4, j = i + SW * 4, o = (y * w + x) * 4;
    for (let k = 0; k < 3; k++) od[o + k] = (sd[i + k] * (1 - fx) + sd[i + 4 + k] * fx) * (1 - fy) + (sd[j + k] * (1 - fx) + sd[j + 4 + k] * fx) * fy;
    od[o + 3] = 255;
  }
  return { w, h, data: od, H };
}

/* ---------- a florzinha que abre a página ---------- */
const FLOR = ['......................', '.........AA...........', '........AAAA..........', '...AA...ABBA...AA.....', '..AAAA..ABBA..AAAA....', '..ABBAA.AAAA.AABBA....', '..ABBBAA.AA.AABBBA....', '...ABBBAA..AABBBA.....', '....AAAAACCAAAAA......', '.......ACCCCA.........', '...AAAAACCCCAAAAA.....', '..ABBBAAACCAAABBBA....', '..ABBAA..DD..AABBA....', '...AA....DD....AA.....', '.........DD...........', '......EE.DD...........', '.....EEEEDD...........', '......EEEDD...EE......', '.........DD.EEEE......', '.........DDEEE........', '.........DD...........', '......................'];
const FLOR_COR = { '.': '#fff6f8', A: '#8e1b3d', B: '#f5a3bd', C: '#f2c14e', D: '#3f7d4e', E: '#6fae6b' };
function florzinha() { // gráfico com linhas de grade; embaixo sobra a faixa dos números, que a página escreve
  const s = 24, m = 28, nx = FLOR[0].length, ny = FLOR.length, w = nx * s + m + 2, h = ny * s + m + 2, data = new Uint8ClampedArray(w * h * 4).fill(255);
  const poe = (x, y, c) => { const k = (y * w + x) * 4; data[k] = c[0]; data[k + 1] = c[1]; data[k + 2] = c[2]; }, cinza = [183, 183, 183];
  FLOR.forEach((l, j) => [...l].forEach((q, i) => { const c = hex2rgb(FLOR_COR[q]); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) poe(i * s + x, j * s + y, c); }));
  for (let i = 0; i <= nx; i++) for (let y = 0; y < ny * s; y++) poe(i * s, y, cinza);
  for (let j = 0; j <= ny; j++) for (let x = 0; x < nx * s; x++) poe(x, j * s, cinza);
  return { w, h, data, s, nx, ny };
}

window.Imagem = { clamp, hex2rgb, rgb2hex, oklab, okParaHex, d2, gira, espelha, reduz, cantosTudo, cantosNaImagemToda, homografia, aplica, endireita, florzinha, FLOR };
})();
