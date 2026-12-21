/* leitura.js: da imagem endireitada para o gráfico de pontos. Gráfico pronto, pixel art, peça e desenho.
   Só arrays, sem tocar na página. O gráfico é {w, h, c, pal, prot}: c tem uma cor de pal por ponto,
   pal é [{hex, nome}] e prot são os pontos de olhos e detalhes que a limpeza não apaga. */
(function () { 'use strict';
const { clamp, hex2rgb, rgb2hex, oklab, okParaHex, d2 } = window.Imagem;

/* ---------- presets: cada tipo de imagem já vem com o ajuste certo ---------- */
const PRE = {
  auto: { n: 'automático', tipo: 'imagem', cores: 'auto', limpar: true, fundo: true, leitura: 'auto', ch: 2 },
  grafico: { n: 'gráfico pronto', tipo: 'grafico', cores: 'auto', limpar: false },
  pixel: { n: 'pixel art', tipo: 'imagem', cores: 'auto', limpar: false, bloco: true },
  desenho: { n: 'desenho sem sombras', tipo: 'imagem', cores: 8, limpar: true, fundo: true, leitura: 'voto', ch: 2, largura: 60 },
  pintura: { n: 'pintura', tipo: 'imagem', cores: 7, limpar: true, fundo: true, leitura: 'voto', ch: 2, forte: true, largura: 60 },
  objeto: { n: 'boneco ou objeto', tipo: 'imagem', cores: 8, limpar: true, fundo: true, leitura: 'voto', ch: 2, brilho: true, largura: 60 },
  retrato: { n: 'retrato', tipo: 'imagem', cores: 12, limpar: true, fundo: true, leitura: 'media', ch: 1.4, largura: 100 },
  frase: { n: 'frase ou silhueta', tipo: 'imagem', cores: 2, limpar: true, fundo: false, leitura: 'voto', ch: 1, forte: true, largura: 60 },
  peca: { n: 'peça pronta', tipo: 'peca', cores: 6, limpar: true }
};
const novo = () => ({ src: null, cantos: null, reta: null, nx: 20, ny: 20, bloco: false, preset: 'auto', tipo: 'imagem', op: { pontoL: 1, pontoA: 1, medida: 'l', cm: 60, cores: 'auto', limpar: true, detalhes: true, fundo: true, contorno: 'auto', simbolos: false } });
function usaPreset(E, k) { // troca o tipo e os ajustes dele; a medida da peça só muda quando a pessoa escolhe (escolhePreset)
  const p = PRE[k]; E.preset = k; E.tipo = p.tipo; E.bloco = false; E.op.cores = p.cores; E.op.limpar = !!p.limpar; E.op.fundo = !!p.fundo;
  if (p.tipo == 'imagem' && !p.bloco && E.reta) window.Grade.conta(E);
}
function escolhePreset(E, k) { if (PRE[k].largura) E.op.cm = PRE[k].largura; usaPreset(E, k); }

/* ---------- cores ---------- */
function kmeans(pts, pesos, k, sorte = Math.random) {
  const n = pts.length; if (n <= k) return { cent: pts.map(p => p.slice()), lab: pts.map((_, i) => i) };
  const cent = []; let tot = 0; pesos.forEach(w => tot += w);
  let r = 0, a = 0; for (let i = 0; i < n; i++) { a += pesos[i]; if (a >= tot / 2) { r = i; break; } }
  cent.push(pts[r].slice()); const dist = pts.map(p => d2(p, cent[0]));
  while (cent.length < k) { let s = 0; for (let i = 0; i < n; i++) s += dist[i] * pesos[i]; let t = sorte() * s, i = 0; for (; i < n - 1; i++) { t -= dist[i] * pesos[i]; if (t <= 0) break; } cent.push(pts[i].slice()); for (let j = 0; j < n; j++) dist[j] = Math.min(dist[j], d2(pts[j], cent[cent.length - 1])); }
  const lab = new Int32Array(n);
  for (let it = 0; it < 30; it++) {
    let mud = 0; for (let i = 0; i < n; i++) { let b = 0, bd = 1e9; for (let c = 0; c < k; c++) { const d = d2(pts[i], cent[c]); if (d < bd) { bd = d; b = c; } } if (lab[i] != b) { lab[i] = b; mud++; } }
    const s = cent.map(() => [0, 0, 0, 0]); for (let i = 0; i < n; i++) { const c = s[lab[i]]; c[0] += pts[i][0] * pesos[i]; c[1] += pts[i][1] * pesos[i]; c[2] += pts[i][2] * pesos[i]; c[3] += pesos[i]; }
    cent.forEach((c, j) => { if (s[j][3]) c.splice(0, 3, s[j][0] / s[j][3], s[j][1] / s[j][3], s[j][2] / s[j][3]); }); if (!mud) break;
  }
  return { cent, lab };
}
function contaAuto(cel) { const p = []; cel.forEach(c => { const v = oklab(...c); if (!p.some(q => d2(q, v) < .0036)) p.push(v); }); return Math.max(2, p.length); }
const nomeCor = k => k == 0 ? 'fundo' : 'cor ' + (k <= 26 ? String.fromCharCode(64 + k) : k);
function fazGrafico(w, h, idx, hexes, cel) { // cor do grupo = mediana dos quadradinhos dele (fica fiel ao fio); a que mais aparece vem primeiro
  const usados = [...new Set(idx)].sort((a, b) => a - b), mapa = {}; usados.forEach((u, k) => mapa[u] = k);
  const c = new Uint8Array(w * h), grupos = usados.map(() => []); for (let i = 0; i < c.length; i++) { c[i] = mapa[idx[i]]; grupos[c[i]].push(cel[i]); }
  const pal = usados.map((u, k) => { const m = grupos[k].sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2])); return rgb2hex(m[m.length >> 1] || hex2rgb(hexes[u])); });
  const ord = pal.map((_, k) => k).sort((a, b) => grupos[b].length - grupos[a].length), inv = []; ord.forEach((o, k) => inv[o] = k);
  for (let i = 0; i < c.length; i++) c[i] = inv[c[i]];
  return { w, h, c, pal: ord.map((o, k) => ({ hex: pal[o], nome: nomeCor(k) })) };
}
function podaPaleta(c, pal) { // tira da lista as cores sem nenhum ponto; mapa[k] = novo lugar da cor k
  const n = pal.map(() => 0); for (const v of c) n[v]++;
  const vivos = pal.map((_, k) => k).filter(k => n[k] > 0), mapa = []; vivos.forEach((v, k) => mapa[v] = k);
  return { c: vivos.length == pal.length ? c : c.map(v => mapa[v]), pal: vivos.map(v => pal[v]), mapa };
}

/* ---------- limpeza ---------- */
const viz4 = (q, x, y, w, h) => [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, y > 0 ? q - w : -1, y < h - 1 ? q + w : -1];
function limpa(c, w, h, prot = new Set()) { // ponto sozinho no meio de uma cor
  const o = c.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (prot.has(y * w + x)) continue; const v = c[y * w + x], soma = {}; let igual = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const u = c[Y * w + X]; if (u == v) igual++; soma[u] = (soma[u] || 0) + 1; }
    if (igual == 0) { let b = v, bn = 0; for (const u in soma) if (soma[u] > bn) { bn = soma[u]; b = +u; } if (bn >= 5) o[y * w + x] = b; }
  }
  return o;
}
function limpaForte(c0, w, h, min, prot = new Set()) { // mancha com menos de min pontos vira a cor que mais encosta nela
  const c = c0.slice(), vis = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (vis[s]) continue; const cor = c[s], reg = [s]; vis[s] = 1;
    for (let t = 0; t < reg.length; t++) { const q = reg[t]; for (const z of viz4(q, q % w, (q / w) | 0, w, h)) if (z >= 0 && !vis[z] && c[z] == cor) { vis[z] = 1; reg.push(z); } }
    if (reg.length >= min || reg.some(q => prot.has(q))) continue;
    const viz = {}; reg.forEach(q => { for (const z of viz4(q, q % w, (q / w) | 0, w, h)) if (z >= 0 && c[z] != cor) viz[c[z]] = (viz[c[z]] || 0) + 1; });
    let b = -1, bn = 0; for (const k in viz) if (viz[k] > bn) { bn = viz[k]; b = +k; } if (b >= 0) reg.forEach(q => c[q] = b);
  }
  return c;
}

/* ---------- detalhe pequeno e forte (olho, nariz, boca, botão): ganha pelo menos 1 ponto, e a limpeza não apaga ----------
   lab: cor de cada unidade da origem (w×h); cada ponto do gráfico cobre sx×sy unidades; dist(a,b): diferença entre duas cores.
   Devolve {idx, prot}. */
function protegeDetalhes(lab, w, h, idx0, nx, ny, BG, dist, ignora) {
  const idx = idx0.slice(), sx = w / nx, sy = h / ny, cel = sx * sy, s = Math.max(1, Math.floor(Math.min(sx, sy) / 6)), W = Math.ceil(w / s), H = Math.ceil(h / s), L = new Int16Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = lab[Math.min(h - 1, y * s) * w + Math.min(w - 1, x * s)]; L[y * W + x] = (v == BG || v == ignora) ? -1 : v; }
  const vis = new Uint8Array(W * H), prot = new Map(), f = [];
  for (let st = 0; st < W * H; st++) {
    if (vis[st] || L[st] < 0) continue; const c = L[st]; f.length = 0; f.push(st); vis[st] = 1; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, mx = 0, my = 0, borda = false;
    for (let t = 0; t < f.length; t++) {
      const q = f[t], x = q % W, y = (q / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); mx += x; my += y; if (x == 0 || y == 0 || x == W - 1 || y == H - 1) borda = true;
      for (const z of viz4(q, x, y, W, H)) if (z >= 0 && !vis[z] && L[z] == c) { vis[z] = 1; f.push(z); }
    }
    const A = f.length * s * s, bw = (x1 - x0 + 1) * s, bh = (y1 - y0 + 1) * s;
    if (borda || A < .15 * cel || A > 1.6 * cel || A < .45 * bw * bh || Math.max(bw / bh, bh / bw) > 2.2 || Math.max(bw / sx, bh / sy) > 1.8) continue;
    const cx = Math.min(nx - 1, Math.floor((mx / f.length + .5) * s / sx)), cy = Math.min(ny - 1, Math.floor((my / f.length + .5) * s / sy)), k = cy * nx + cx, atual = idx[k];
    if (atual == c) continue; const ct = dist(c, atual); if (ct < .25) continue;
    // o ponto vizinho já tem essa cor? então o detalhe já aparece
    if (viz4(k, cx, cy, nx, ny).some(z => z >= 0 && idx[z] == c)) continue;
    const sc = ct * Math.min(1, A / cel), ant = prot.get(k); if (ant && ant.sc >= sc) continue; prot.set(k, { c, sc });
  }
  // poucos de verdade: no máximo 1 a cada 40 pontos, os mais fortes primeiro
  const lista = [...prot.entries()].sort((a, b) => b[1].sc - a[1].sc).slice(0, Math.max(4, Math.floor(nx * ny / 40)));
  lista.forEach(([k, v]) => idx[k] = v.c); return { idx, prot: new Set(lista.map(e => e[0])) };
}

/* ---------- gráfico, pixel art e peça: leva para o tamanho pedido ---------- */
function tamanhoFinal(w, h, op) {
  if (op.medida == 'n') return [w, h]; const L = Math.max(5, +op.cm || 60), a = op.pontoL, b = op.pontoA;
  if (op.medida == 'a') { const h1 = Math.max(2, Math.round(L / b)); return [Math.max(2, Math.round(h1 * (w / h) * (b / a))), h1]; }
  const w1 = Math.max(2, Math.round(L / a)); return [w1, Math.max(2, Math.round(w1 * (h / w) * (a / b)))];
}
function aplicaTamanho(g, w1, h1, detalhes) {
  const { w, h } = g; if (w1 == w && h1 == h) return g;
  let c = new Uint8Array(w1 * h1), prot; const K = g.pal.length, v = new Float64Array(K);
  for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) {
    const a0 = x * w / w1, a1 = (x + 1) * w / w1, b0 = y * h / h1, b1 = (y + 1) * h / h1; v.fill(0);
    for (let yy = Math.floor(b0); yy < Math.ceil(b1); yy++) for (let xx = Math.floor(a0); xx < Math.ceil(a1); xx++) { const f = (Math.min(a1, xx + 1) - Math.max(a0, xx)) * (Math.min(b1, yy + 1) - Math.max(b0, yy)); if (f > 0) v[g.c[yy * w + xx]] += f; }
    let b = 0; for (let k = 1; k < K; k++) if (v[k] > v[b]) b = k; c[y * w1 + x] = b;
  }
  if (detalhes && w1 < w) { const lab = g.pal.map(p => oklab(...hex2rgb(p.hex))), r = protegeDetalhes(g.c, w, h, c, w1, h1, 0, (a, b) => Math.sqrt(d2(lab[a], lab[b])), -1); c = r.idx; prot = r.prot; }
  if (detalhes) prot = guardaCores(g, c, w1, h1, prot);
  const r = podaPaleta(c, g.pal); return { w: w1, h: h1, c: r.c, pal: r.pal, prot };
}

function guardaCores(g, c, w1, h1, prot = new Set()) { // cor com 4 pontos ou mais não some ao diminuir: cada mancha dela volta com o comprimento certo
  const { w, h } = g, tem = g.pal.map(() => 0), tinha = g.pal.map(() => 0); for (const v of c) tem[v]++; for (const v of g.c) tinha[v]++;
  const some = tinha.map((_, k) => k).filter(k => !tem[k] && tinha[k] >= 4).sort((a, b) => tinha[b] - tinha[a]), vis = new Uint8Array(w * h);
  for (const k of some) for (let s = 0; s < w * h; s++) {
    if (vis[s] || g.c[s] != k) continue; const m = [s], cobre = new Map(); vis[s] = 1; let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let t = 0; t < m.length; t++) {
      const x = m[t] % w, y = (m[t] / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let b = Math.floor(y * h1 / h); b < (y + 1) * h1 / h; b++) for (let a = Math.floor(x * w1 / w); a < (x + 1) * w1 / w; a++) { const f = (Math.min((x + 1) * w1 / w, a + 1) - Math.max(x * w1 / w, a)) * (Math.min((y + 1) * h1 / h, b + 1) - Math.max(y * h1 / h, b)); if (f > 1e-9) cobre.set(b * w1 + a, (cobre.get(b * w1 + a) || 0) + f); }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, z = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !vis[z] && g.c[z] == k) { vis[z] = 1; m.push(z); } }
    }
    const n = Math.max(1, Math.round(Math.max((x1 - x0 + 1) * w1 / w, (y1 - y0 + 1) * h1 / h)));
    // só entra onde não apaga o último ponto de outra cor
    [...cobre].sort((a, b) => Math.abs(b[1] - a[1]) < 1e-6 ? a[0] - b[0] : b[1] - a[1]).filter(([q]) => tem[c[q]] > 1 && !prot.has(q)).slice(0, n).forEach(([q]) => { tem[c[q]]--; c[q] = k; tem[k]++; prot.add(q); });
  }
  return prot;
}

/* ---------- fundo liso: cresce a partir da borda enquanto a cor muda devagar e continua parecida com a da borda ----------
   L: cor de cada pixel (3 números). Devolve {marca, cor} ou null, quando não dá para confiar que é fundo. */
function fundoLiso(L, w, h) {
  const s = Math.min(1, 400 / Math.max(w, h)), W = Math.max(4, Math.round(w * s)), H = Math.max(4, Math.round(h * s)), S = new Float32Array(W * H * 3), cnt = new Float32Array(W * H), mn = new Float32Array(W * H).fill(9);
  const menor = (x, y) => Math.min(H - 1, (y * s) | 0) * W + Math.min(W - 1, (x * s) | 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = menor(x, y), i = y * w + x; S[q * 3] += L[i * 3]; S[q * 3 + 1] += L[i * 3 + 1]; S[q * 3 + 2] += L[i * 3 + 2]; cnt[q]++; if (L[i * 3] < mn[q]) mn[q] = L[i * 3]; }
  for (let q = 0; q < W * H; q++) for (let t = 0; t < 3; t++) S[q * 3 + t] /= Math.max(1, cnt[q]);
  const dist = (a, b) => Math.sqrt((S[a * 3] - S[b * 3]) ** 2 + (S[a * 3 + 1] - S[b * 3 + 1]) ** 2 + (S[a * 3 + 2] - S[b * 3 + 2]) ** 2);
  const borda = []; for (let x = 0; x < W; x++) borda.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) borda.push(y * W, y * W + W - 1);
  const ref = [0, 1, 2].map(t => { const v = borda.map(q => S[q * 3 + t]).sort((a, b) => a - b); return v[v.length >> 1]; }), longe = q => Math.sqrt((S[q * 3] - ref[0]) ** 2 + (S[q * 3 + 1] - ref[1]) ** 2 + (S[q * 3 + 2] - ref[2]) ** 2);
  // tolerância conforme o fundo: liso (papel, estúdio) aceita pouca variação; com textura (pelúcia, sala) aceita mais
  const lb = borda.map(longe).sort((a, b) => a - b), var90 = lb[Math.floor(lb.length * .9)], var60 = lb[Math.floor(lb.length * .6)], passos = [];
  for (let q = 0; q < borda.length - 2; q += 2) passos.push(dist(borda[q], borda[q + 2])); passos.sort((a, b) => a - b);
  const tolL = clamp(2 * var90, .06, .2), tolP = clamp(2.5 * (passos[passos.length >> 1] || 0), .012, .045);
  const F = new Uint8Array(W * H), pilha = []; borda.forEach(q => { if (!F[q] && longe(q) < tolL) { F[q] = 1; pilha.push(q); } });
  // linha escura segura a enchente (ref - mn)
  while (pilha.length) { const q = pilha.pop(); for (const z of viz4(q, q % W, (q / W) | 0, W, H)) if (z >= 0 && !F[z] && dist(q, z) < tolP && longe(z) < tolL && ref[0] - mn[z] < .2) { F[z] = 1; pilha.push(z); } }
  let nf = 0; for (let q = 0; q < W * H; q++) nf += F[q];
  if (!((var90 < .12 || var60 < .02) && nf > .03 * W * H && nf < (var60 < .02 ? .88 : .6) * W * H)) return null;
  const marca = new Uint8Array(w * h), acc = [0, 0, 0]; let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (F[menor(x, y)]) { const i = y * w + x; marca[i] = 1; acc[0] += L[i * 3]; acc[1] += L[i * 3 + 1]; acc[2] += L[i * 3 + 2]; n++; }
  return { marca, cor: acc.map(v => v / n) };
}

/* ---------- desenho e foto ----------
   op: {fundo, contorno: 'auto' | 'manter' | 'tirar', detalhes, sorte} dos ajustes, mais {ch, leitura, brilho} do preset */
function lerDesenho(im, nx, ny, k, op) {
  const d = im.data, w = im.w, h = im.h, pw = w / nx, ph = h / ny, N = w * h, L = new Float32Array(N * 3), CH = op.ch || 2; // cor pesa o dobro da claridade: sombra não vira cor nova
  for (let i = 0; i < N; i++) { const o = oklab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); L[i * 3] = o[0]; L[i * 3 + 1] = o[1] * CH; L[i * 3 + 2] = o[2] * CH; }
  let fundo = new Uint8Array(N), bgCor = null; // 1: fundo, 2: brilho
  if (op.fundo) { const f = fundoLiso(L, w, h); if (f) { fundo = f.marca; bgCor = f.cor; k = Math.max(2, k - 1); } }
  if (op.brilho) {
    const Ls = []; for (let i = 0; i < N; i += 7) if (!fundo[i]) Ls.push(L[i * 3]); Ls.sort((a, b) => a - b); const lim = Ls[Math.floor(Ls.length * .985)] || 2;
    for (let i = 0; i < N; i++) if (!fundo[i] && L[i * 3] >= lim && Math.hypot(L[i * 3 + 1], L[i * 3 + 2]) / CH < .04) fundo[i] = 2;
  }
  // paleta: k-means++ numa amostra dos pixels que não são fundo
  const passo = Math.max(1, Math.floor(N / 40000)), am = []; for (let i = 0; i < N; i += passo) if (!fundo[i]) am.push([L[i * 3], L[i * 3 + 1], L[i * 3 + 2]]);
  let best = null; for (let t = 0; t < 3; t++) { const r = kmeans(am, am.map(() => 1), Math.min(k, am.length), op.sorte); let e = 0; am.forEach((p, i) => e += d2(p, r.cent[r.lab[i]])); if (!best || e < best.e) best = { ...r, e }; }
  const cent = best.cent.slice(); if (bgCor) cent.push(bgCor);
  const K = cent.length, BG = bgCor ? K - 1 : -1, lab = new Uint8Array(N), freq = new Float64Array(K);
  for (let i = 0; i < N; i++) { let b = 0; if (fundo[i] == 1 && BG >= 0) b = BG; else if (fundo[i] == 2) b = 255; else { let bd = 1e9; for (let c = 0; c < (bgCor ? K - 1 : K); c++) { const q = (L[i * 3] - cent[c][0]) ** 2 + (L[i * 3 + 1] - cent[c][1]) ** 2 + (L[i * 3 + 2] - cent[c][2]) ** 2; if (q < bd) { bd = q; b = c; } } } lab[i] = b; if (b != 255) freq[b]++; }
  for (let c = 0; c < K; c++) freq[c] /= N;
  const espessura = () => { // grossura média das manchas de cada cor, em pixels
    const e = new Float64Array(K).fill(99), ar = new Float64Array(K), bd = new Float64Array(K);
    for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) { const q = y * w + x, c = lab[q]; if (c == 255) continue; ar[c]++; if (lab[q - 1] != c || lab[q + 1] != c || lab[q - w] != c || lab[q + w] != c) bd[c]++; }
    for (let c = 0; c < K; c++) if (bd[c]) e[c] = 2 * ar[c] / bd[c]; return e;
  };
  const celM = Math.min(pw, ph), croma = c => Math.hypot(cent[c][1], cent[c][2]) / CH;
  // peça pequena: sombras da mesma cor viram uma cor só
  const peq = Math.max(nx, ny) <= 48 && op.leitura != 'media';
  if (peq) {
    const m = cent.map((_, c) => c), ach = c => m[c] == c ? c : (m[c] = ach(m[c])), e0 = espessura(), ord = m.filter(c => c != BG && e0[c] >= .3 * celM).sort((a, b) => freq[b] - freq[a]);
    for (const a of ord) for (const b of ord) {
      if (a == b || b < a && freq[b] >= freq[a] || freq[b] > freq[a]) continue; const A = ach(a), B = ach(b); if (A == B) continue;
      const da = Math.hypot(cent[A][1] - cent[B][1], cent[A][2] - cent[B][2]) / CH, dl = Math.abs(cent[A][0] - cent[B][0]), mesma = croma(A) > .035 && croma(B) > .035 ? da < .045 && dl < .25 : croma(A) <= .035 && croma(B) <= .035 && dl < .1;
      if (mesma && cent[B][0] > .3 && cent[A][0] > .3) m[B] = A;
    }
    for (let c = 0; c < K; c++) m[c] = ach(c);
    freq.fill(0); for (let i = 0; i < N; i++) if (lab[i] != 255) freq[lab[i] = m[lab[i]]]++; for (let c = 0; c < K; c++) freq[c] /= N;
  }
  const espC = espessura(), fina = c => espC[c] < .3 * celM;
  // contorno: a cor mais escura e sem cor, quando forma linha fina. Linha mais fina que meio ponto vira tracejado:
  // ou some (tirar) ou ganha espessura de 1 ponto (manter)
  let OUT = -1, modo = 'normal', escura = 1e9;
  for (let c = 0; c < K; c++) { if (c == BG || freq[c] < .004) continue; if ((cent[c][0] < .42 && croma(c) < .08 || cent[c][0] < .7 && espC[c] < Math.max(6, .3 * celM)) && cent[c][0] < escura) { escura = cent[c][0]; OUT = c; } }
  if (OUT >= 0) { const esp = espC[OUT]; modo = op.contorno; if (modo == 'auto') modo = esp >= celM * .9 ? 'normal' : esp < celM * .3 ? 'tirar' : 'manter'; if (esp >= celM * 1.5 && modo != 'tirar') modo = 'normal'; }
  // cor de cada grupo: a média, com um pouco mais de vida (a sombra puxa tudo para o cinza)
  const hex = cent.map((c, t) => { const viva = t == BG ? 1 : 1.12; return okParaHex([c[0], c[1] / CH * viva, c[2] / CH * viva]); });
  // cada ponto: a cor que mais aparece nele, mas cor rara (linha, olho, detalhe) ganha peso se ocupar uma boa parte.
  // foto (pouca área de cor chapada) usa a média do ponto, que dá rosto e cabelo mais lisos
  let idx = new Uint8Array(nx * ny); const votos = new Float64Array(nx * ny * K), quantos = new Float64Array(nx * ny), media = new Float32Array(nx * ny * 3); let pureza = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = j * nx + i, v = votos.subarray(p * K, p * K + K), o = p * 3, y0 = Math.floor(j * ph), y1 = Math.min(h, Math.ceil((j + 1) * ph)), x0 = Math.floor(i * pw), x1 = Math.min(w, Math.ceil((i + 1) * pw)); let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const q = y * w + x; if (lab[q] == 255) continue; v[lab[q]]++; n++; media[o] += L[q * 3]; media[o + 1] += L[q * 3 + 1]; media[o + 2] += L[q * 3 + 2]; }
    quantos[p] = n = Math.max(1, n); media[o] /= n; media[o + 1] /= n; media[o + 2] /= n; pureza += Math.max(...v) / n;
  }
  const foto = op.leitura == 'media' || (!peq && op.leitura != 'voto' && pureza / (nx * ny) < .72);
  for (let p = 0; p < nx * ny; p++) {
    const v = votos.subarray(p * K, p * K + K), o = p * 3; let n = quantos[p];
    if (foto) { if (BG >= 0 && v[BG] / n > .5) { idx[p] = BG; continue; } let b = 0, bd = 1e9; for (let c = 0; c < K; c++) { if (c == BG) continue; const q = (media[o] - cent[c][0]) ** 2 + (media[o + 1] - cent[c][1]) ** 2 + (media[o + 2] - cent[c][2]) ** 2; if (q < bd) { bd = q; b = c; } } idx[p] = b; continue; }
    if (OUT >= 0 && modo == 'tirar' && v[OUT] / n < .55) { n = Math.max(1, n - v[OUT]); v[OUT] = 0; }
    if (OUT >= 0 && modo == 'manter' && v[OUT] / n >= .12) { idx[p] = OUT; continue; }
    let b = 0, bs = -1, maj = 0; for (let c = 0; c < K; c++) { if (v[c] > v[maj]) maj = c; const f = v[c] / n; if (f < .22 || c == BG) continue; const sc = fina(c) && c != OUT ? f : f / Math.sqrt(freq[c] + 1e-4); if (sc > bs) { bs = sc; b = c; } }
    idx[p] = bs < 0 || v[maj] / n > .7 && maj == BG ? maj : b;
  }
  if (peq && OUT >= 0 && BG >= 0 && modo != 'normal') { const fora = foraDaBorda(lab, w, h, nx, ny, BG); idx = contornoPorFora(idx, nx, ny, BG, OUT, fora); }
  let prot; if (op.detalhes) { const r = protegeDetalhes(lab, w, h, idx, nx, ny, BG, (a, b) => Math.sqrt(d2(cent[a], cent[b])) / 1.4, 255); idx = r.idx; prot = r.prot; }
  const rgb = hex.map(hex2rgb), g = fazGrafico(nx, ny, idx, hex, Array.from(idx, c => rgb[c])); g.prot = prot; return g;
}
function contornoPorFora(idx, nx, ny, BG, OUT, fora) { // peça pequena: 1 ponto de contorno, contínuo, em volta da figura
  const o = idx.slice();
  for (let k = 0; k < nx * ny; k++) if (idx[k] == BG ? viz4(k, k % nx, (k / nx) | 0, nx, ny).some(z => z >= 0 && idx[z] != BG && idx[z] != OUT) : fora[k]) o[k] = OUT;
  return o;
}
function foraDaBorda(lab, w, h, nx, ny, BG) { // pontos da beirada que ainda têm fundo do lado de fora: a figura acaba ali, não foi cortada
  const f = new Uint8Array(nx * ny), pw = w / nx, ph = h / ny;
  const lado = (n, passo, ponto, cel) => { for (let i = 0; i < n; i++) { let a = 0, t = 0; for (let q = Math.floor(i * passo); q < (i + 1) * passo - .001; q++) { t++; if (lab[ponto(q)] == BG) a++; } if (a > t / 2) f[cel(i)] = 1; } };
  lado(nx, pw, x => x, i => i); lado(nx, pw, x => (h - 1) * w + x, i => (ny - 1) * nx + i); lado(ny, ph, y => y * w, j => j * nx); lado(ny, ph, y => y * w + w - 1, j => j * nx + nx - 1); return f;
}

/* ---------- gráfico pronto, pixel art e peça: uma cor por quadradinho ---------- */
function lerQuadros(im, nx, ny, op) { // op: {bloco, grafico, simbolos, cores, sorte}
  const d = im.data, w = im.w, pw = w / nx, ph = im.h / ny, simb = op.simbolos, graf = op.grafico || op.bloco, nAuto = op.cores == 'auto';
  const pix = (j, i, ins, anel) => {
    const o = [], x0 = i * pw, y0 = j * ph, a = Math.floor(x0 + pw * ins), b = Math.ceil(x0 + pw * (1 - ins)), c = Math.floor(y0 + ph * ins), e = Math.ceil(y0 + ph * (1 - ins));
    for (let y = c; y < e; y++) for (let x = a; x < b; x++) { if (anel) { const fx = (x - x0) / pw, fy = (y - y0) / ph; if (fx > .25 && fx < .75 && fy > .3 && fy < .7) continue; } const k = (y * w + x) * 4; o.push([d[k], d[k + 1], d[k + 2]]); }
    return o;
  };
  const meio = a => [0, 1, 2].map(t => { const v = a.map(p => p[t]).sort((x, y) => x - y); return v[a.length >> 1]; });
  const cel = new Array(nx * ny), rui = new Float32Array(nx * ny), idx = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const t = j * nx + i, p = pix(j, i, op.bloco ? .25 : graf ? .18 : .22, false); if (!p.length) { cel[t] = [255, 255, 255]; continue; }
    let s = 0, s2 = 0; p.forEach(q => { const v = .3 * q[0] + .59 * q[1] + .11 * q[2]; s += v; s2 += v * v; }); rui[t] = Math.sqrt(Math.max(0, s2 / p.length - (s / p.length) ** 2));
    cel[t] = meio(p);
    if (simb) { const bg = cel[t], fora = p.filter(q => Math.abs(q[0] - bg[0]) + Math.abs(q[1] - bg[1]) + Math.abs(q[2] - bg[2]) > 90 && !(Math.max(...q) - Math.min(...q) < 25 && q[0] < 150)); if (fora.length > .12 * p.length) cel[t] = meio(fora); }
  }
  if (!graf || simb || !nAuto) {
    const k = nAuto ? (graf ? Math.min(12, contaAuto(cel)) : 6) : +op.cores, lab = cel.map(c => oklab(...c)), r = kmeans(lab, lab.map(() => 1), k, op.sorte);
    for (let i = 0; i < idx.length; i++) idx[i] = r.lab[i]; return fazGrafico(nx, ny, idx, r.cent.map(okParaHex), cel);
  }
  // paleta dos quadradinhos limpos, depois voto
  const r = [...rui].sort((a, b) => a - b), lim = Math.max(10, 3 * r[r.length >> 1]), lab = cel.map(c => oklab(...c)), limCor = op.bloco && r[r.length >> 1] < 4 ? .0008 : .0036, cnt = []; let pal = [];
  const perto = o => { let b = -1, bd = 1e9; pal.forEach((p, t) => { const q = d2(o, p); if (q < bd) { bd = q; b = t; } }); return [b, bd]; };
  const ordem = [...cel.keys()].filter(k => rui[k] <= lim).sort((a, b) => rui[a] - rui[b]);
  for (const k of ordem) { const [b, bd] = perto(lab[k]); if (b >= 0 && bd < limCor) { cnt[b]++; const p = pal[b]; for (let z = 0; z < 3; z++) p[z] += (lab[k][z] - p[z]) / cnt[b]; } else { pal.push(lab[k].slice()); cnt.push(1); } }
  pal = pal.filter((p, t) => cnt[t] >= Math.max(2, .0005 * ordem.length)); if (!pal.length) pal = [[1, 0, 0]];
  for (let k = 0; k < idx.length; k++) { const v = pal.map(() => 0); (rui[k] > lim ? pix((k / nx) | 0, k % nx, .18, true) : [cel[k]]).forEach(q => v[perto(oklab(...q))[0]]++); idx[k] = v.indexOf(Math.max(...v)); }
  return fazGrafico(nx, ny, idx, pal.map(okParaHex), cel);
}

/* ---------- o caminho inteiro: estado (ver grade.js) → gráfico ---------- */
const eDesenho = E => E.tipo == 'imagem' && !E.bloco;
function ler(E, cores = E.op.cores) {
  const op = E.op, p = PRE[E.preset], poda = (g, c) => ({ ...g, ...podaPaleta(c, g.pal) }); let g;
  if (eDesenho(E)) {
    g = lerDesenho(E.reta, E.nx, E.ny, cores == 'auto' ? 8 : +cores, { ...p, fundo: op.fundo, contorno: op.contorno, detalhes: op.detalhes, sorte: E.sorte });
    if (p.forte) g = poda(g, limpaForte(g.c, g.w, g.h, 3, g.prot));
    if (op.limpar) g = poda(g, limpa(g.c, g.w, g.h, g.prot));
    return g;
  }
  g = lerQuadros(E.reta, E.nx, E.ny, { bloco: E.bloco, grafico: E.tipo == 'grafico', simbolos: op.simbolos, cores, sorte: E.sorte });
  if (op.limpar) g = poda(g, limpa(g.c, g.w, g.h));
  return aplicaTamanho(g, ...tamanhoFinal(g.w, g.h, op), op.detalhes);
}
function versoes(E) { // desenho e foto: Simples, Médio e Detalhado, só as que saem diferentes. O resto dá uma versão só
  const m = { nome: 'médio', g: ler(E) }; if (!eDesenho(E)) return [m];
  const n = m.g.pal.length, s = { nome: 'simples', g: ler(E, Math.max(2, Math.min(12, n - 2))) }, d = { nome: 'detalhado', g: ler(E, Math.min(12, n + 3)) }, res = [];
  for (const o of [s, m, d]) if (!res.some(q => q.g.pal.length == o.g.pal.length && q.g.c.every((v, k) => v == o.g.c[k]))) res.push(o);
  return res;
}

window.Leitura = { PRE, novo, usaPreset, escolhePreset, kmeans, contaAuto, nomeCor, fazGrafico, podaPaleta, limpa, limpaForte, protegeDetalhes, tamanhoFinal, aplicaTamanho, guardaCores, fundoLiso, lerDesenho, contornoPorFora, lerQuadros, eDesenho, ler, versoes };
})();
