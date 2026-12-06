// Simulador da mola da garra-pinça (elementos finitos 2D, tensão plana).
// Sem dependências de tela: roda no worker do navegador e no Node (testes).
//
// Entrada: meia peça (x >= 0), em mm, como lista de anéis [[x,y],...] (o primeiro é o contorno,
// os outros são furos). A peça é simétrica em x = 0. A carga é a haste empurrando a parede da
// fenda da nervura (x = s/2) para fora, entre y0 e y1, com força F (N) em cada lado.
// Saída: rigidez k (N por mm de abertura total da fenda), tensão máxima por newton (MPa/N)
// e o mapa de tensão por triângulo.
import { Delaunator, Constrainautor } from '../vendor/malha.js';

// ---------- geometria 2D
function pontoDentro(x, y, aneis) {
  let dentro = false;
  for (const r of aneis) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
  }
  return dentro;
}

function distSeg2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  let t = L > 0 ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + t * dx - px, qy = ay + t * dy - py;
  return qx * qx + qy * qy;
}

// Reamostra cada anel: mantém os vértices, divide lados maiores que hb e acrescenta pontos extras
// (ex.: começo e fim da carga) que caem em cima de um lado.
function reamostrar(aneis, hb, extras) {
  const out = [];
  for (const r of aneis) {
    const n = r.length, novo = [];
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n];
      novo.push(a);
      const ts = [];
      for (const e of extras) {
        const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
        if (L2 < 1e-12) continue;
        const t = ((e[0] - a[0]) * dx + (e[1] - a[1]) * dy) / L2;
        if (t > 1e-6 && t < 1 - 1e-6 && distSeg2(e[0], e[1], a[0], a[1], b[0], b[1]) < 1e-10) ts.push(t);
      }
      ts.push(1);
      ts.sort((p, q) => p - q);
      let t0 = 0;
      for (const t1 of ts) {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) * (t1 - t0);
        const m = Math.max(1, Math.ceil(L / hb));
        for (let k = 1; k <= m; k++) {
          const t = t0 + ((t1 - t0) * k) / m;
          if (t < 1 - 1e-9) novo.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
        t0 = t1;
      }
    }
    // tira pontos repetidos/colados
    const limpo = [];
    for (const p of novo) {
      const q = limpo[limpo.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4) limpo.push(p);
    }
    if (limpo.length > 2 && Math.hypot(limpo[0][0] - limpo.at(-1)[0], limpo[0][1] - limpo.at(-1)[1]) < 1e-4) limpo.pop();
    out.push(limpo);
  }
  return out;
}

export function malhar(aneis, { h = 0.25, hb = 0.12, extras = [] } = {}) {
  const contorno = reamostrar(aneis, hb, extras);
  const pts = [], segs = [];
  for (const r of contorno) {
    const base = pts.length;
    r.forEach(p => pts.push(p));
    for (let i = 0; i < r.length; i++) segs.push([base + i, base + ((i + 1) % r.length)]);
  }
  // segmentos do contorno num grid, para medir a distância dos pontos de dentro
  let xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity;
  for (const [x, y] of pts) { xmin = Math.min(xmin, x); ymin = Math.min(ymin, y); xmax = Math.max(xmax, x); ymax = Math.max(ymax, y); }
  const cel = 1.0, nx = Math.ceil((xmax - xmin) / cel) + 1, ny = Math.ceil((ymax - ymin) / cel) + 1;
  const grade = Array.from({ length: nx * ny }, () => []);
  segs.forEach(([i, j], s) => {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    const i0 = Math.floor((Math.min(ax, bx) - xmin) / cel), i1 = Math.floor((Math.max(ax, bx) - xmin) / cel);
    const j0 = Math.floor((Math.min(ay, by) - ymin) / cel), j1 = Math.floor((Math.max(ay, by) - ymin) / cel);
    for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) grade[b * nx + a].push(s);
  });
  const longe = (x, y, d) => {
    const a = Math.floor((x - xmin) / cel), b = Math.floor((y - ymin) / cel), d2 = d * d;
    for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
      const aa = a + da, bb = b + db;
      if (aa < 0 || bb < 0 || aa >= nx || bb >= ny) continue;
      for (const s of grade[bb * nx + aa]) {
        const [i, j] = segs[s];
        if (distSeg2(x, y, pts[i][0], pts[i][1], pts[j][0], pts[j][1]) < d2) return false;
      }
    }
    return true;
  };
  // pontos de dentro numa grade triangular
  const dy = h * Math.sqrt(3) / 2;
  for (let row = 0, y = ymin + dy / 2; y < ymax; y += dy, row++) {
    for (let x = xmin + (row % 2 ? h / 2 : 0); x < xmax; x += h) {
      if (pontoDentro(x, y, contorno) && longe(x, y, 0.55 * Math.min(h, hb * 2))) pts.push([x, y]);
    }
  }
  const coords = new Float64Array(pts.length * 2);
  pts.forEach(([x, y], i) => { coords[2 * i] = x; coords[2 * i + 1] = y; });
  const del = new Delaunator(coords);
  const con = new Constrainautor(del);
  for (const [i, j] of segs) con.constrainOne(i, j);
  const T = del.triangles, tris = [];
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2];
    const cx = (coords[2 * a] + coords[2 * b] + coords[2 * c]) / 3;
    const cy = (coords[2 * a + 1] + coords[2 * b + 1] + coords[2 * c + 1]) / 3;
    const area = (coords[2 * b] - coords[2 * a]) * (coords[2 * c + 1] - coords[2 * a + 1]) - (coords[2 * c] - coords[2 * a]) * (coords[2 * b + 1] - coords[2 * a + 1]);
    if (Math.abs(area) < 1e-12) continue;
    if (pontoDentro(cx, cy, contorno)) tris.push(area > 0 ? [a, b, c] : [a, c, b]);
  }
  // reindexa só os pontos usados
  const usado = new Int32Array(pts.length).fill(-1), P = [];
  for (const t of tris) for (let k = 0; k < 3; k++) if (usado[t[k]] < 0) { usado[t[k]] = P.length / 2; P.push(coords[2 * t[k]], coords[2 * t[k] + 1]); }
  return { pts: Float64Array.from(P), tris: Uint32Array.from(tris.flatMap(t => t.map(i => usado[i]))) };
}

// ---------- elementos P2 (6 nós)
function montarP2(malha) {
  const { pts, tris } = malha;
  const nv = pts.length / 2, ne = tris.length / 3;
  const arestas = new Map();
  const X = Array.from(pts);
  const el = new Int32Array(ne * 6);
  const meio = (a, b) => {
    const key = a < b ? a * 1e7 + b : b * 1e7 + a;
    let m = arestas.get(key);
    if (m === undefined) {
      m = X.length / 2;
      X.push((pts[2 * a] + pts[2 * b]) / 2, (pts[2 * a + 1] + pts[2 * b + 1]) / 2);
      arestas.set(key, m);
    }
    return m;
  };
  for (let e = 0; e < ne; e++) {
    const a = tris[3 * e], b = tris[3 * e + 1], c = tris[3 * e + 2];
    el.set([a, b, c, meio(a, b), meio(b, c), meio(c, a)], 6 * e);
  }
  return { X: Float64Array.from(X), el, nv, nn: X.length / 2, ne };
}

// gradientes das funções de forma P2 num ponto (L1,L2,L3), com ∇L constantes
function gradP2(L, gL) {
  const [L1, L2, L3] = L;
  const g = new Float64Array(12);
  const set = (i, ax, ay) => { g[2 * i] = ax; g[2 * i + 1] = ay; };
  set(0, (4 * L1 - 1) * gL[0], (4 * L1 - 1) * gL[1]);
  set(1, (4 * L2 - 1) * gL[2], (4 * L2 - 1) * gL[3]);
  set(2, (4 * L3 - 1) * gL[4], (4 * L3 - 1) * gL[5]);
  set(3, 4 * (L2 * gL[0] + L1 * gL[2]), 4 * (L2 * gL[1] + L1 * gL[3]));
  set(4, 4 * (L3 * gL[2] + L2 * gL[4]), 4 * (L3 * gL[3] + L2 * gL[5]));
  set(5, 4 * (L1 * gL[4] + L3 * gL[0]), 4 * (L1 * gL[5] + L3 * gL[1]));
  return g;
}

function geomTri(X, el, e) {
  const a = el[6 * e], b = el[6 * e + 1], c = el[6 * e + 2];
  const x1 = X[2 * a], y1 = X[2 * a + 1], x2 = X[2 * b], y2 = X[2 * b + 1], x3 = X[2 * c], y3 = X[2 * c + 1];
  const det = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
  const A = det / 2;
  // ∇L1, ∇L2, ∇L3
  const gL = [(y2 - y3) / det, (x3 - x2) / det, (y3 - y1) / det, (x1 - x3) / det, (y1 - y2) / det, (x2 - x1) / det];
  return { A, gL };
}

const Q3 = [[2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]];
// regra de 6 pontos (grau 4) para a tensão
const Q6 = (() => {
  const a = 0.445948490915965, b = 0.091576213509771;
  return [[a, a, 1 - 2 * a], [a, 1 - 2 * a, a], [1 - 2 * a, a, a], [b, b, 1 - 2 * b], [b, 1 - 2 * b, b], [1 - 2 * b, b, b]];
})();

// ---------- ordem RCM dos nós (reduz a banda)
function rcm(nn, el, ne) {
  const viz = Array.from({ length: nn }, () => new Set());
  for (let e = 0; e < ne; e++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (i !== j) viz[el[6 * e + i]].add(el[6 * e + j]);
  const grau = viz.map(s => s.size);
  const ordem = [], visto = new Uint8Array(nn);
  while (ordem.length < nn) {
    let ini = -1;
    for (let i = 0; i < nn; i++) if (!visto[i] && (ini < 0 || grau[i] < grau[ini])) ini = i;
    // pseudo-periférico: anda duas vezes até o último da BFS
    for (let rep = 0; rep < 2; rep++) {
      const fila = [ini], v2 = new Uint8Array(nn); v2[ini] = 1;
      for (let q = 0; q < fila.length; q++) for (const w of viz[fila[q]]) if (!v2[w] && !visto[w]) { v2[w] = 1; fila.push(w); }
      ini = fila[fila.length - 1];
    }
    const fila = [ini]; visto[ini] = 1;
    for (let q = 0; q < fila.length; q++) {
      const u = fila[q];
      const ns = [...viz[u]].filter(w => !visto[w]).sort((p, r) => grau[p] - grau[r]);
      for (const w of ns) { visto[w] = 1; fila.push(w); }
    }
    ordem.push(...fila);
  }
  ordem.reverse();
  const pos = new Int32Array(nn);
  ordem.forEach((n, i) => { pos[n] = i; });
  return pos;
}

// ---------- solver: Cholesky em perfil (envelope)
function resolver(nd, first, montarCB, f) {
  // first[i] = primeira coluna guardada na linha i
  const ini = new Float64Array(nd + 1);
  for (let i = 0; i < nd; i++) ini[i + 1] = ini[i] + (i - first[i] + 1);
  const A = new Float64Array(ini[nd]);
  const at = (i, j) => ini[i] + (j - first[i]); // j <= i
  montarCB((i, j, v) => { if (j <= i) A[at(i, j)] += v; });
  // fatoração L L^T no lugar
  for (let i = 0; i < nd; i++) {
    const fi = first[i], oi = ini[i] - fi;
    for (let j = fi; j < i; j++) {
      const fj = first[j], oj = ini[j] - fj;
      let s = A[oi + j];
      for (let k = Math.max(fi, fj); k < j; k++) s -= A[oi + k] * A[oj + k];
      A[oi + j] = s / A[oj + j];
    }
    let d = A[oi + i];
    for (let k = fi; k < i; k++) d -= A[oi + k] * A[oi + k];
    if (!(d > 0)) throw new Error('matriz não positiva na linha ' + i);
    A[oi + i] = Math.sqrt(d);
  }
  const x = Float64Array.from(f);
  for (let i = 0; i < nd; i++) {
    const fi = first[i], oi = ini[i] - fi;
    let s = x[i];
    for (let k = fi; k < i; k++) s -= A[oi + k] * x[k];
    x[i] = s / A[oi + i];
  }
  for (let i = nd - 1; i >= 0; i--) {
    const fi = first[i], oi = ini[i] - fi;
    x[i] /= A[oi + i];
    const xi = x[i];
    for (let k = fi; k < i; k++) x[k] -= A[oi + k] * xi;
  }
  return x;
}

// ---------- análise
export function analisar(aneis, { s, y0, y1, F = 1, esp = 3, E = 3000, nu = 0.35, h = 0.25, hb = 0.12, comMapa = false } = {}) {
  const t0 = Date.now();
  const malha = malhar(aneis, { h, hb, extras: [[s / 2, y0], [s / 2, y1]] });
  const { X, el, nn, ne } = montarP2(malha);
  const tMalha = Date.now() - t0;
  const c = E / (1 - nu * nu);
  const D = [c, c * nu, 0, c * nu, c, 0, 0, 0, (c * (1 - nu)) / 2];
  const pos = rcm(nn, el, ne);
  const nd = 2 * nn;
  const dof = (n, k) => 2 * pos[n] + k;
  // apoios: simetria u_x = 0 em x = 0 ; u_y = 0 num nó de x = 0
  const fixo = new Uint8Array(nd);
  let umY = -1;
  for (let n = 0; n < nn; n++) if (Math.abs(X[2 * n]) < 1e-5) { fixo[dof(n, 0)] = 1; if (umY < 0) umY = n; }
  if (umY < 0) throw new Error('sem nós no eixo de simetria');
  fixo[dof(umY, 1)] = 1;
  // envelope
  const first = new Int32Array(nd);
  for (let i = 0; i < nd; i++) first[i] = i;
  for (let e = 0; e < ne; e++) {
    let mn = Infinity;
    const ds = [];
    for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { const d = dof(el[6 * e + i], k); ds.push(d); mn = Math.min(mn, d); }
    for (const d of ds) if (mn < first[d]) first[d] = mn;
  }
  // carga: arestas de contorno na parede x = s/2 com o meio entre y0 e y1
  const f = new Float64Array(nd);
  const tr = F / ((y1 - y0) * esp); // tração por espessura (modelo de espessura 1)
  let Faplicada = 0;
  const naParede = n => Math.abs(X[2 * n] - s / 2) < 1e-5;
  const contaAresta = new Map();
  for (let e = 0; e < ne; e++) {
    const L = [[0, 1, 3], [1, 2, 4], [2, 0, 5]];
    for (const [a, b, m] of L) {
      const na = el[6 * e + a], nb = el[6 * e + b], nm = el[6 * e + m];
      contaAresta.set(nm, (contaAresta.get(nm) || 0) + 1);
    }
  }
  for (let e = 0; e < ne; e++) {
    for (const [a, b, m] of [[0, 1, 3], [1, 2, 4], [2, 0, 5]]) {
      const na = el[6 * e + a], nb = el[6 * e + b], nm = el[6 * e + m];
      if (contaAresta.get(nm) !== 1) continue; // só aresta de contorno
      if (!naParede(na) || !naParede(nb)) continue;
      const ym = X[2 * nm + 1];
      if (ym < y0 - 1e-9 || ym > y1 + 1e-9) continue;
      const len = Math.abs(X[2 * nb + 1] - X[2 * na + 1]);
      const P = tr * len;
      f[dof(na, 0)] += P / 6; f[dof(nb, 0)] += P / 6; f[dof(nm, 0)] += (4 * P) / 6;
      Faplicada += P * esp;
    }
  }
  for (let i = 0; i < nd; i++) if (fixo[i]) f[i] = 0;
  // matriz
  const montar = add => {
    for (let e = 0; e < ne; e++) {
      const { A, gL } = geomTri(X, el, e);
      const K = new Float64Array(144);
      for (const L of Q3) {
        const g = gradP2(L, gL), w = A / 3;
        // B (3x12)
        for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
          const gxi = g[2 * i], gyi = g[2 * i + 1], gxj = g[2 * j], gyj = g[2 * j + 1];
          // Bi^T D Bj
          const k11 = gxi * (D[0] * gxj) + gyi * (D[8] * gyj);
          const k12 = gxi * (D[1] * gyj) + gyi * (D[8] * gxj);
          const k21 = gyi * (D[3] * gxj) + gxi * (D[8] * gyj);
          const k22 = gyi * (D[4] * gyj) + gxi * (D[8] * gxj);
          K[(2 * i) * 12 + 2 * j] += w * k11; K[(2 * i) * 12 + 2 * j + 1] += w * k12;
          K[(2 * i + 1) * 12 + 2 * j] += w * k21; K[(2 * i + 1) * 12 + 2 * j + 1] += w * k22;
        }
      }
      const ds = [];
      for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) ds.push(dof(el[6 * e + i], k));
      for (let p = 0; p < 12; p++) {
        if (fixo[ds[p]]) continue;
        for (let q = 0; q < 12; q++) { if (fixo[ds[q]]) continue; add(ds[p], ds[q], K[p * 12 + q]); }
      }
    }
    for (let i = 0; i < nd; i++) if (fixo[i]) add(i, i, 1);
  };
  const u = resolver(nd, first, montar, f);
  // abertura: média de u_x nos vértices da parede carregada (como no Python)
  let soma = 0, cont = 0;
  for (let n = 0; n < malha.pts.length / 2; n++) {
    const y = X[2 * n + 1];
    if (naParede(n) && y > y0 && y < y1) { soma += u[dof(n, 0)]; cont++; }
  }
  const abertura = (2 * soma) / cont;
  const parede = [];
  for (let n = 0; n < nn; n++) if (naParede(n)) parede.push([X[2 * n + 1], u[dof(n, 0)]]);
  parede.sort((p, q) => p[0] - q[0]);
  // tensão de von Mises nos 6 pontos de Gauss
  const vmEl = new Float32Array(ne);
  let vmMax = 0;
  for (let e = 0; e < ne; e++) {
    const { gL } = geomTri(X, el, e);
    let m = 0;
    for (const L of Q6) {
      const g = gradP2(L, gL);
      let ex = 0, ey = 0, gxy = 0;
      for (let i = 0; i < 6; i++) {
        const n = el[6 * e + i], ux = u[dof(n, 0)], uy = u[dof(n, 1)];
        ex += g[2 * i] * ux; ey += g[2 * i + 1] * uy; gxy += g[2 * i + 1] * ux + g[2 * i] * uy;
      }
      const sx = D[0] * ex + D[1] * ey, sy = D[3] * ex + D[4] * ey, txy = D[8] * gxy;
      const vm = Math.sqrt(sx * sx - sx * sy + sy * sy + 3 * txy * txy);
      if (vm > m) m = vm;
    }
    vmEl[e] = m;
    if (m > vmMax) vmMax = m;
  }
  const Freal = Faplicada || F;
  const res = {
    k: Freal / abertura, // N/mm (espessura esp)
    vmPorN: vmMax / Freal, // MPa por N
    Faplicada,
    nos: nn, elementos: ne, ms: Date.now() - t0, msMalha: tMalha,
  };
  res.parede = parede; // [y, deslocamento x] na parede da fenda, para 1 N
  if (comMapa) res.mapa = { pts: malha.pts, tris: malha.tris, vm: Array.from(vmEl, v => v / Freal) };
  return res;
}
