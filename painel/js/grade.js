/* grade.js: acha os pontos na imagem endireitada. Grade de linhas, textura do crochê, blocos de pixel art
   e a peça num fundo liso. Só arrays, sem tocar na página. "im" é sempre {w, h, data}. */
(function () { 'use strict';
const { clamp, aplica, cantosTudo, cantosNaImagemToda, endireita } = window.Imagem;

/* ---------- perfis ---------- */
function cinza(im) { const d = im.data, n = im.w * im.h, g = new Float32Array(n); for (let i = 0; i < n; i++) g[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2]; return g; }
function deriv2(g, w, h, eixoX) { // segunda derivada: só as linhas finas aparecem
  const o = new Float32Array(w * h);
  if (eixoX) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = x > 0 ? g[i - 1] : g[i + 1], c = x < w - 1 ? g[i + 1] : g[i - 1]; o[i] = Math.abs(2 * g[i] - a - c); } }
  else { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = y > 0 ? g[i - w] : g[i + w], c = y < h - 1 ? g[i + w] : g[i - w]; o[i] = Math.abs(2 * g[i] - a - c); } }
  return o;
}
function perfil(a, w, h, eixoX) { const p = new Float64Array(eixoX ? w : h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p[eixoX ? x : y] += a[y * w + x]; const n = eixoX ? h : w; for (let i = 0; i < p.length; i++) p[i] /= n; return p; }
function passaAlta(p, r = 15) { const n = p.length, q = new Float64Array(n), c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + p[i]; for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n, i + r + 1); q[i] = p[i] - (c[b] - c[a]) / (b - a); } return q; }
function autocorr(q, maxLag) { const n = q.length, ac = new Float64Array(maxLag + 1); for (let l = 0; l <= maxLag; l++) { let s = 0; for (let i = 0; i + l < n; i++) s += q[i] * q[i + l]; ac[l] = s; } const z = ac[0] || 1; for (let l = 0; l <= maxLag; l++) ac[l] /= z; return ac; }
function periodoAC(ac, N, pmin = 4, minimo = .12, frac = .75) { // primeiro pico forte, afinado pela regressão dos múltiplos dele
  const lim = Math.floor(N / 4), pk = [];
  for (let l = pmin; l < lim && l < ac.length - 1; l++) if (ac[l] > ac[l - 1] && ac[l] >= ac[l + 1]) pk.push(l);
  if (!pk.length) return null;
  const top = Math.max(...pk.map(l => ac[l])); if (top < minimo) return null;
  const l = pk.find(l => ac[l] >= frac * top), xs = [], ys = [];
  const inclina = () => xs.reduce((s, x, i) => s + x * ys[i], 0) / xs.reduce((s, x) => s + x * x, 0);
  for (let m = 1; m < 80; m++) {
    const c = xs.length ? m * inclina() : m * l; if (c + 3 >= Math.min(ac.length - 2, N / 2)) break;
    const w = Math.max(1, Math.floor(.22 * l)); let k = Math.round(c - w);
    for (let t = Math.round(c - w); t <= Math.round(c + w); t++) if (ac[t] > ac[k]) k = t;
    const d = ac[k - 1] - 2 * ac[k] + ac[k + 1]; xs.push(m); ys.push(d < 0 ? k + .5 * (ac[k - 1] - ac[k + 1]) / d : k);
  }
  return { per: inclina(), forca: top };
}
function fase(q, per) { let b = -1e9, o = 0; for (let off = 0; off < per; off += .2) { let s = 0, n = 0; for (let x = off; x < q.length - .5; x += per) { s += q[Math.round(x)]; n++; } s /= n; if (s > b) { b = s; o = off; } } return o; }

/* ---------- textura (fft) ---------- */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const u = i + k, v = u + len / 2, tr = re[v] * cr - im[v] * ci, ti = re[v] * ci + im[v] * cr; re[v] = re[u] - tr; im[v] = im[u] - ti; re[u] += tr; im[u] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
  }
}
function acTextura(g, w, h, eixoX) {
  const N = eixoX ? w : h, M = eixoX ? h : w; let n = 1; while (n < 2 * N) n <<= 1;
  const soma = new Float64Array(n), passo = Math.max(1, Math.floor(M / 300));
  for (let t = 0; t < M; t += passo) {
    const re = new Float64Array(n), im = new Float64Array(n), linha = new Float64Array(N); let me = 0;
    for (let i = 0; i < N; i++) me += eixoX ? g[t * w + i] : g[i * w + t];
    me /= N; for (let i = 0; i < N; i++) linha[i] = (eixoX ? g[t * w + i] : g[i * w + t]) - me;
    const q = passaAlta(linha, 8); for (let i = 0; i < N; i++) re[i] = q[i];
    fft(re, im); for (let i = 0; i < n; i++) { re[i] = re[i] * re[i] + im[i] * im[i]; im[i] = 0; }
    fft(re, im); for (let i = 0; i < n; i++) soma[i] += re[i];
  }
  const ac = new Float64Array(Math.floor(N / 2)); for (let i = 0; i < ac.length; i++) ac[i] = soma[i] / soma[0]; return ac;
}

/* ---------- grade de linhas ---------- */
function linhas(g, w, h) { // tudo o que se mede das linhas, para não repetir a conta
  const lx = deriv2(g, w, h, true), ly = deriv2(g, w, h, false), qx = passaAlta(perfil(lx, w, h, true)), qy = passaAlta(perfil(ly, w, h, false));
  return { lx, ly, qx, qy, px: periodoAC(autocorr(qx, w >> 2), w), py: periodoAC(autocorr(qy, h >> 2), h) };
}
function semLinhas(L, w, h, pw) { // numa grade, quase toda linha tem traço; no pixel art, só onde a cor muda
  const { lx, qx } = L, o = fase(qx, pw); let cob = 0, tot = 0;
  for (let x = o; x < w - 1; x += pw) { const X = Math.round(x); for (let y = 0; y < h; y += 3) { tot++; if (Math.max(lx[y * w + X] || 0, lx[y * w + X + 1] || 0) > 8) cob++; } }
  return cob / Math.max(1, tot) < .45;
}
function gradeDeLinhas(g, w, h, pw, ph, L) { // devolve {quinas, nx, ny} na imagem endireitada, sem a faixa dos números
  // linha bem na beirada da imagem: a fase cai no fim do período, e a primeira fileira ficaria de fora
  const cedo = (o, per) => per - o < 1.5 ? o - per : o;
  const { lx, ly, qx, qy } = L, ox = cedo(fase(qx, pw), pw), oy = cedo(fase(qy, ph), ph), xs = [], ys = [];
  for (let x = ox; x <= w + 1.5; x += pw) xs.push(x); for (let y = oy; y <= h + 1.5; y += ph) ys.push(y);
  const nx = xs.length - 1, ny = ys.length - 1; if (nx < 2 || ny < 2) return null;
  const med = a => { a.sort((p, q) => p - q); return a[a.length >> 1] || 0; };
  const V = (j, i) => { const X = Math.min(w - 1, Math.round(xs[i])); if (xs[i] > w + 1) return 0; let s = 0, n = 0; for (let y = Math.floor(ys[j] + ph * .25); y < ys[j + 1] - ph * .25; y++) { let m = 0; for (let d = -1; d <= 1; d++) { const xx = X + d; if (xx >= 0 && xx < w) m = Math.max(m, lx[y * w + xx]); } s += m; n++; } return n ? s / n : 0; };
  const Hh = (j, i) => { const Y = Math.min(h - 1, Math.round(ys[j])); if (ys[j] > h + 1) return 0; let s = 0, n = 0; for (let x = Math.floor(xs[i] + pw * .25); x < xs[i + 1] - pw * .25; x++) { let m = 0; for (let d = -1; d <= 1; d++) { const yy = Y + d; if (yy >= 0 && yy < h) m = Math.max(m, ly[yy * w + x]); } s += m; n++; } return n ? s / n : 0; };
  // quadradinho com traço em 3 lados ou mais está dentro do gráfico
  const dentro = [];
  for (let j = 0; j < ny; j++) {
    dentro.push([]);
    for (let i = 0; i < nx; i++) {
      const a = [], b2 = [], pa = Math.max(1, Math.floor(pw / 12)), pb = Math.max(1, Math.floor(ph / 12));
      for (let y = Math.floor(ys[j] + ph * .3); y < ys[j + 1] - ph * .3; y += pb) for (let x = Math.floor(xs[i] + pw * .3); x < xs[i + 1] - pw * .3; x += pa) { a.push(lx[y * w + x]); b2.push(ly[y * w + x]); }
      const lim = Math.max(3, 2.5 * Math.max(1.5, med(a) + med(b2)));
      dentro[j].push((V(j, i) > lim) + (V(j, i + 1) > lim) + (Hh(j, i) > lim) + (Hh(j + 1, i) > lim) >= 3);
    }
  }
  const rr = [], cc = [];
  for (let j = 0; j < ny; j++) if (dentro[j].filter(Boolean).length > .5 * nx) rr.push(j);
  for (let i = 0; i < nx; i++) { let s = 0; for (let j = 0; j < ny; j++) s += dentro[j][i]; if (s > .5 * ny) cc.push(i); }
  let j0, j1, i0, i1;
  if (rr.length < 2 || cc.length < 2) { j0 = 0; i0 = 0; j1 = ny; i1 = nx; while (j1 > j0 + 2 && ys[j1] > h + 1) j1--; while (i1 > i0 + 2 && xs[i1] > w + 1) i1--; }
  else { j0 = rr[0]; j1 = rr[rr.length - 1] + 1; i0 = cc[0]; i1 = cc[cc.length - 1] + 1; }
  // fileira de números nas pontas: quase todo quadradinho com muita variação
  const ruido = (j, i) => { let s = 0, s2 = 0, n = 0; for (let y = Math.floor(ys[j] + ph * .2); y < ys[j + 1] - ph * .2; y++) for (let x = Math.floor(xs[i] + pw * .2); x < xs[i + 1] - pw * .2; x++) { const v = g[y * w + x]; s += v; s2 += v * v; n++; } return n ? Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)) : 0; };
  const todos = []; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) todos.push(ruido(j, i));
  const limR = Math.max(10, 3 * med(todos)), fr = l => l.filter(v => v > limR).length / l.length;
  const lin = j => { const a = []; for (let i = i0; i < i1; i++) a.push(ruido(j, i)); return a; }, col = i => { const a = []; for (let j = j0; j < j1; j++) a.push(ruido(j, i)); return a; };
  for (let mud = true; mud && j1 - j0 > 2 && i1 - i0 > 2;) { mud = false; if (fr(lin(j0)) > .6) { j0++; mud = true; } else if (fr(lin(j1 - 1)) > .6) { j1--; mud = true; } else if (fr(col(i0)) > .6) { i0++; mud = true; } else if (fr(col(i1 - 1)) > .6) { i1--; mud = true; } }
  return { quinas: [[xs[i0], ys[j0]], [xs[i1], ys[j0]], [xs[i1], ys[j1]], [xs[i0], ys[j1]]], nx: i1 - i0, ny: j1 - j0 };
}

/* ---------- blocos: cada quadrado do desenho é um ponto, sem linha de grade ---------- */
function bordasCor(im, eixoX) {
  const d = im.data, w = im.w, h = im.h, p = new Float64Array(eixoX ? w : h);
  if (eixoX) { for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) { const i = (y * w + x) * 4, j = i - 4; p[x] += Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]); } }
  else { for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = i - w * 4; p[y] += Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]); } }
  return p;
}
function blocos(im) {
  const w = im.w, h = im.h, ex = bordasCor(im, true), ey = bordasCor(im, false), qx = passaAlta(ex, 12), qy = passaAlta(ey, 12), px = periodoAC(autocorr(qx, w >> 2), w, 4, .25, .6), py = periodoAC(autocorr(qy, h >> 2), h, 4, .25, .6);
  if (!px || !py || px.per < 4 || py.per < 4 || px.per / py.per > 1.6 || py.per / px.per > 1.6) return null;
  const ox = fase(qx, px.per), oy = fase(qy, py.per);
  // quanto das mudanças de cor cai em cima das linhas dos blocos
  const conc = (e, per, o) => { let a = 0, t = 0; for (let i = 0; i < e.length; i++) { t += e[i]; let d = ((i - o) % per + per) % per; d = Math.min(d, per - d); if (d <= 1.5) a += e[i]; } return a / Math.max(1e-9, t); };
  const lim = Math.max(.55, 3 / Math.min(px.per, py.per) + .25); if (conc(ex, px.per, ox) < lim || conc(ey, py.per, oy) < lim) return null;
  return { pw: px.per, ph: py.per, ox, oy };
}
function gradeDeBlocos(im, b) { // devolve {quinas, nx, ny}, com 1 volta de fundo quando a borda é lisa
  const w = im.w, h = im.h, d = im.data, { pw, ph } = b, xs = [], ys = [];
  for (let x = b.ox % pw; x <= w - pw * .5; x += pw) xs.push(x); for (let y = b.oy % ph; y <= h - ph * .5; y += ph) ys.push(y);
  const cor = (j, i) => { const a = [0, 0, 0]; let n = 0; for (let y = Math.floor(ys[j] + ph * .3); y < Math.min(h, ys[j] + ph * .7); y++) for (let x = Math.floor(xs[i] + pw * .3); x < Math.min(w, xs[i] + pw * .7); x++) { const k = (y * w + x) * 4; a[0] += d[k]; a[1] += d[k + 1]; a[2] += d[k + 2]; n++; } return a.map(v => v / Math.max(1, n)); };
  const nx = xs.length, ny = ys.length, volta = [];
  for (let i = 0; i < nx; i++) volta.push(cor(0, i), cor(ny - 1, i)); for (let j = 0; j < ny; j++) volta.push(cor(j, 0), cor(j, nx - 1));
  const bg = [0, 1, 2].map(t => { const v = volta.map(c => c[t]).sort((x, y) => x - y); return v[v.length >> 1]; });
  const longe = c => Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) >= 30, eFundo = (j, i) => !longe(cor(j, i));
  let j0 = 0, j1 = ny, i0 = 0, i1 = nx;
  if (volta.filter(longe).length / volta.length < .08) {
    const linhaVazia = j => { for (let i = i0; i < i1; i++) if (!eFundo(j, i)) return false; return true; }, colVazia = i => { for (let j = j0; j < j1; j++) if (!eFundo(j, i)) return false; return true; };
    while (j1 - j0 > 2 && linhaVazia(j0)) j0++; while (j1 - j0 > 2 && linhaVazia(j1 - 1)) j1--; while (i1 - i0 > 2 && colVazia(i0)) i0++; while (i1 - i0 > 2 && colVazia(i1 - 1)) i1--;
    j0 = Math.max(0, j0 - 1); i0 = Math.max(0, i0 - 1); j1 = Math.min(ny, j1 + 1); i1 = Math.min(nx, i1 + 1);
  }
  const X = i => clamp(i < nx ? xs[i] : xs[nx - 1] + pw, 0, w), Y = j => clamp(j < ny ? ys[j] : ys[ny - 1] + ph, 0, h);
  return { quinas: [[X(i0), Y(j0)], [X(i1), Y(j0)], [X(i1), Y(j1)], [X(i0), Y(j1)]], nx: i1 - i0, ny: j1 - j0 };
}

/* ---------- fundo liso em volta: acha a peça (ou o desenho, com reto) e devolve os 4 cantos, ou null ---------- */
function acharPeca(im, reto, reduz) {
  const k = Math.min(1, 320 / Math.max(im.w, im.h)), w = Math.max(8, Math.round(im.w * k)), h = Math.max(8, Math.round(im.h * k)), d = reduz(im, w, h).data;
  const borda = []; for (let i = 0; i < w; i++) borda.push(i, (h - 1) * w + i); for (let j = 0; j < h; j++) borda.push(j * w, j * w + w - 1);
  const bg = [0, 1, 2].map(t => { const v = borda.map(i => d[i * 4 + t]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const longe = i => Math.abs(d[i * 4] - bg[0]) + Math.abs(d[i * 4 + 1] - bg[1]) + Math.abs(d[i * 4 + 2] - bg[2]) > 45;
  if (borda.filter(longe).length / borda.length > .25) return null;
  let m = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) m[i] = longe(i) ? 1 : 0;
  const naImagem = p => [clamp(p[0], 0, im.w), clamp(p[1], 0, im.h)];
  if (reto) {
    let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let i = 0; i < w * h; i++) { if (!m[i]) continue; const X = i % w, Y = (i / w) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    if (x1 < 0) return null;
    const mg = 2; x0 = Math.max(0, x0 - mg); y0 = Math.max(0, y0 - mg); x1 = Math.min(w - 1, x1 + mg); y1 = Math.min(h - 1, y1 + mg);
    if ((x1 - x0) * (y1 - y0) > .95 * w * h) return null;
    return [[x0 / k, y0 / k], [(x1 + 1) / k, y0 / k], [(x1 + 1) / k, (y1 + 1) / k], [x0 / k, (y1 + 1) / k]].map(naImagem);
  }
  const passa = (m, er) => { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { let v = er ? 1 : 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = m[clamp(y + dy, 0, h - 1) * w + clamp(X + dx, 0, w - 1)]; if (er) v &= q; else v |= q; } o[y * w + X] = v; } return o; };
  m = passa(passa(m, 1), 1); m = passa(passa(m, 0), 0); // tira fios finos (corda, bastão) e fecha buracos
  const rot = new Int32Array(w * h).fill(-1); let melhor = -1, maior = 0, n = 0;
  for (let i = 0; i < w * h; i++) {
    if (!m[i] || rot[i] >= 0) continue; let t = 0; const f = [i]; rot[i] = n;
    while (f.length) { const q = f.pop(); t++; const X = q % w, Y = (q / w) | 0; for (const z of [X > 0 ? q - 1 : -1, X < w - 1 ? q + 1 : -1, Y > 0 ? q - w : -1, Y < h - 1 ? q + w : -1]) if (z >= 0 && m[z] && rot[z] < 0) { rot[z] = n; f.push(z); } }
    if (t > maior) { maior = t; melhor = n; } n++;
  }
  if (maior < .08 * w * h || maior > .97 * w * h) return null;
  // quinas: a peça costuma ser um quadrilátero quase reto
  const q = [[1e9, 0, 0], [-1e9, 0, 0], [-1e9, 0, 0], [1e9, 0, 0]];
  for (let i = 0; i < w * h; i++) { if (rot[i] != melhor) continue; const X = i % w + .5, Y = ((i / w) | 0) + .5, a = X + Y, b = X - Y; if (a < q[0][0]) q[0] = [a, X, Y]; if (b > q[1][0]) q[1] = [b, X, Y]; if (a > q[2][0]) q[2] = [a, X, Y]; if (b < q[3][0]) q[3] = [b, X, Y]; }
  // a corda e o bastão às vezes passam da peça: aperta cada canto um pouco para dentro
  const cx = (q[0][1] + q[2][1]) / 2, cy = (q[0][2] + q[2][2]) / 2;
  return q.map(([, X, Y]) => naImagem([(X + (cx - X) * .01) / k, (Y + (cy - Y) * .01) / k]));
}

/* ---------- estado e o caminho inteiro ----------
   E = {src, cantos, reta, nx, ny, bloco, preset, tipo, op, reduz}
   op = {pontoL, pontoA, medida: 'l' | 'a' | 'n', cm, cores: 'auto' | número, limpar, detalhes, fundo, contorno, simbolos} */
const TAM = '{tam}';
function conta(E) { // desenho e foto: a conta de pontos sai do tamanho pedido
  const { pontoL, pontoA, medida, cm } = E.op, L = Math.max(5, +cm || 60), r = E.reta;
  if (medida == 'a') { E.ny = Math.max(2, Math.round(L / pontoA)); E.nx = Math.max(2, Math.round(E.ny * (r.w / r.h) * (pontoA / pontoL))); }
  else { E.nx = Math.max(2, Math.round(L / pontoL)); E.ny = Math.max(2, Math.round(E.nx * (r.h / r.w) * (pontoL / pontoA))); }
}
function poeCantos(E, c) { E.cantos = c; E.reta = endireita(E.src, c); if (E.tipo == 'imagem' && !E.bloco) conta(E); }
function poeImagem(E, im) { E.src = im; poeCantos(E, cantosTudo(im)); }
function usa(E, g) { const H = E.reta.H, c = g.quinas.map(p => aplica(H, p[0], p[1])); E.nx = g.nx; E.ny = g.ny; poeCantos(E, c); }
function usaBlocos(E, b) { const g = gradeDeBlocos(E.reta, b); E.bloco = true; usa(E, g); return TAM; }

function acharGrade(E, cortou) { // muda cantos, nx, ny e, se for o caso, o tipo. Devolve o aviso; {tam} é o tamanho da peça
  const im = E.reta, w = im.w, h = im.h, P = E.op, usaPreset = window.Leitura.usaPreset, PRE = window.Leitura.PRE;
  const corta = reto => { if (cortou || !cantosNaImagemToda(E.cantos, E.src)) return false; const c = acharPeca(E.src, reto, E.reduz || window.Imagem.reduz); if (c) poeCantos(E, c); return !!c; };
  E.bloco = false; let b;
  if (E.tipo == 'imagem' && PRE[E.preset].bloco) { if ((b = blocos(im))) return usaBlocos(E, b); conta(E); return 'Não foi possível identificar os quadrados do desenho. Informar os pontos e as carreiras em "ajustes da leitura".'; }
  const g = cinza(im);
  if (E.tipo == 'imagem' && E.preset == 'auto') { // gráfico com linhas aberto como desenho: lê como gráfico
    const L = linhas(g, w, h), { px, py } = L;
    if (px && py && px.forca > .7 && py.forca > .7 && px.per >= 5 && py.per >= 5 && px.per / py.per < 1.6 && py.per / px.per < 1.6 && !semLinhas(L, w, h, px.per)) { usaPreset(E, 'grafico'); return 'Gráfico com grade identificado: o tipo de imagem foi alterado. ' + acharGrade(E, cortou); }
    if ((b = blocos(im))) return usaBlocos(E, b);
  }
  if (E.tipo != 'grafico' && corta(E.tipo == 'imagem')) return acharGrade(E, true);
  if (E.tipo == 'imagem') { if ((b = blocos(im))) return usaBlocos(E, b); conta(E); return TAM; }
  if (E.tipo == 'peca' || P.simbolos) {
    const px = periodoAC(acTextura(g, w, h, true), w, 4, .04, .6), py = periodoAC(acTextura(g, w, h, false), h, 4, .04, .6);
    if (!px || !py) return 'Não foi possível identificar os pontos da peça. Informar os pontos e as carreiras em "ajustes da leitura".';
    // o ponto de crochê e o bordado alternam de um ponto para o outro: a textura costuma repetir a cada 2 pontos.
    // escolhe entre o período e a metade: o par mais parecido com o formato do ponto, e na dúvida o mais fino
    const alvo = E.tipo == 'peca' ? Math.log(P.pontoL / P.pontoA) : 0, op = [];
    for (const fx of [1, .5]) for (const fy of [1, .5]) { const a = px.per * fx, b = py.per * fy; if (a < 5 || b < 5) continue; op.push({ a, b, e: Math.abs(Math.log(a / b) - alvo), f: fx * fy }); }
    op.sort((p, q) => Math.abs(p.e - q.e) < .15 ? p.f - q.f : p.e - q.e); const o = op[0] || { a: px.per, b: py.per };
    if (E.tipo == 'peca') { E.nx = Math.max(2, Math.round(w / o.a)); E.ny = Math.max(2, Math.round(h / o.b)); return 'Conferir, em "ajustes da leitura", se as linhas coincidem com os pontos.'; }
    const r = gradeDeLinhas(g, w, h, o.a, o.b, linhas(g, w, h)); if (!r) return 'As células do gráfico são pequenas demais. Usar uma imagem com mais resolução.'; usa(E, r); return TAM;
  }
  const L = linhas(g, w, h), { px, py } = L, torta = !px || !py || px.per / py.per > 2.2 || py.per / px.per > 2.2 || px.per < 4 || py.per < 4;
  if ((b = blocos(im)) && (torta || semLinhas(L, w, h, px.per))) return usaBlocos(E, b);
  if (torta) { const c = corta(false); usaPreset(E, 'peca'); return 'A imagem parece ser a foto de uma peça: o tipo foi alterado para "peça pronta". ' + acharGrade(E, cortou || c); }
  const r = gradeDeLinhas(g, w, h, px.per, py.per, L); if (!r) return 'As células do gráfico são pequenas demais. Usar uma imagem com mais resolução.'; usa(E, r); return TAM;
}

window.Grade = { cinza, deriv2, perfil, passaAlta, autocorr, periodoAC, fase, fft, acTextura, linhas, semLinhas, gradeDeLinhas, blocos, gradeDeBlocos, acharPeca, conta, poeCantos, poeImagem, acharGrade };
})();
