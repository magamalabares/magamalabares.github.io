// Onde cada ponto fica no 3D e no mapa. Sem DOM e sem three: tudo em números, a partir do JSON da receita.
// No 3D, x é a direita de quem olha de frente, y é para cima e z sai pelo rosto. Vetores são [x, y, z].
(function (raiz) {
  "use strict";
  const R = typeof module !== "undefined" && module.exports ? require("./receita.js") : raiz.GatinhosReceita;
  const VOLTA = Math.PI * 2;
  const ACHATA = .97;                           // o corpo é um tico mais baixo que largo
  const INICIO = .35, SOBRA = .3;               // folga das pontas: a 1ª carreira não fica em cima do anel

  // ---------- vetores ----------
  const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const vezes = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tamanho = a => Math.hypot(a[0], a[1], a[2]);
  const unit = a => vezes(a, 1 / (tamanho(a) || 1));
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // ---------- superfície ----------
  // Superelipse: expoente 2 é um círculo; maior que isso vai ficando quadradinho, como o pão.
  const pot = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), 2 / e);
  // Tabela ângulo → comprimento de arco, para andar sobre a curva em passos iguais.
  function tabela(fx, fy, n, a0, a1) {
    const t = [[a0, 0]]; let x = fx(a0), y = fy(a0), s = 0;
    for (let i = 1; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, X = fx(a), Y = fy(a); s += Math.hypot(X - x, Y - y); t.push([a, s]); x = X; y = Y; }
    t.total = s; return t;
  }
  function inverte(t, f) {
    f = Math.min(Math.max(f, 0), 1) * t.total; let a = 0, b = t.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (t[m][1] < f) a = m; else b = m; }
    const p = t[a], q = t[b]; return p[0] + (q[0] - p[0]) * (f - p[1]) / ((q[1] - p[1]) || 1);
  }
  // superficie(s, u): s vai do anel do rosto (0) ao fim do bumbum (1); u é a volta, com 0 no alto.
  function superficie(forma) {
    const { raio: A, meio_comprimento: B, expoente_perfil: e1, expoente_secao: e2 } = forma;
    const perfil = tabela(a => A * pot(Math.sin(a), e1), a => B * pot(Math.cos(a), e1), 3000, 0, Math.PI);
    const secao = tabela(a => pot(Math.cos(a), e2), a => pot(Math.sin(a), e2), 4000, 0, VOLTA);
    return (s, u) => {
      const a = inverte(perfil, s), ro = A * pot(Math.sin(a), e1), z = B * pot(Math.cos(a), e1);
      let v = .25 + u; v -= Math.floor(v); const c = inverte(secao, v);
      return [ro * pot(Math.cos(c), e2), ro * pot(Math.sin(c), e2) * ACHATA, z];
    };
  }

  /* Coloca os pontos da receita no corpo. Cada um ganha:
   *   u: posição na volta (0 = alto do gatinho); largura: a do ponto, na superfície;
   *   pos: centro; t: sentido do trabalho; b: da carreira dele para a próxima; nn: para fora do corpo.
   * Canhota é o mesmo trabalho visto no espelho: só o x troca de sinal. */
  function pontos(receita, { inclinacao, canhota = false } = {}) {
    const sup = superficie(receita.forma), N = receita.corpo.carreiras.length, d = .004;
    const e = canhota ? a => [-a[0], a[1], a[2]] : a => a;
    return R.expandir(receita).map(p => {
      const u = (p.i + .5) / p.n - R.topo(receita, p.r, inclinacao), s = (p.r - INICIO) / (N + SOBRA), pos = sup(s, u);
      const dt = menos(sup(s, u + .01), sup(s, u - .01)), t = unit(dt);
      const b = unit(menos(sup(Math.min(s + d, .999), u), sup(Math.max(s - d, .001), u)));
      let nn = unit(cruz(t, b)); if (ponto(nn, pos) < 0) nn = vezes(nn, -1);
      return { ...p, u, largura: tamanho(dt) / .02 / p.n, pos: e(pos), t: e(t), b: e(b), nn: e(nn) };
    });
  }

  // Pontos que seguram as peças: { patinhas: [id], rabo: id, orelhas: { esquerda_do_gato: id, direita_do_gato: id } }.
  // Na canhota as alças que a receita dá para a orelha esquerda caem do lado direito do gatinho, e vice-versa.
  function pecas(receita, pts, canhota = false) {
    const meio = l => l.length ? l[l.length >> 1].id : null, o = receita.orelhas, orelhas = {};
    if (o && o.pontos) for (const [lado, outro] of [["esquerda_do_gato", "direita_do_gato"], ["direita_do_gato", "esquerda_do_gato"]]) {
      const [de, ate] = o.pontos[canhota ? outro : lado];
      orelhas[lado] = meio(pts.filter(p => p.r === o.carreira && p.i >= de - 1 && p.i < ate));
    }
    return { patinhas: pts.filter(p => p.op === "pipoca").map(p => p.id), rabo: meio(pts.filter(p => p.op === "pb com rabo")), orelhas };
  }

  // ---------- mapa ----------
  const M = { largura: 340, faixa: 312, alto: 12, anel: 17.2, miolo: 2, margem: 7.2, vaoCima: 3.2, vaoBaixo: 2, pe: 4 };

  /* Planificação: bumbum (círculo) em cima, corpo (faixa) no meio, rosto (círculo) embaixo.
   *   celulas: { id, r, i, op, p: contorno, c: centro, arco } (arco só nos círculos, para desenhar curvas de verdade)
   *   vs: V dos aumentos e das diminuições; marcas: patinhas, orelhas e rabo; olhos: centros dos dois. */
  function mapa(receita, pts, { canhota = false } = {}) {
    const { rosto, corpo, bumbum } = receita.mapa, N = bumbum[1], cx = M.largura / 2, x = canhota ? v => 2 * cx - v : v => v;
    const raioB = M.miolo + (bumbum[1] - bumbum[0] + 1) * M.anel, raioR = M.miolo + (rosto[1] - rosto[0] + 1) * M.anel;
    const yB = M.margem + raioB, yF = yB + raioB + M.vaoCima, linhas = corpo[1] - corpo[0] + 1, yR = yF + linhas * M.alto + raioR + M.vaoBaixo;
    const parte = r => r <= rosto[1] ? "rosto" : r >= bumbum[0] ? "bumbum" : "corpo";
    // ponto do mapa na altura r (fracionária, 0,5 é o meio da 1ª carreira) e na volta u
    function lugar(qual, r, u) {
      const f = VOLTA * u;
      if (qual === "corpo") return [x(cx - u * M.faixa), yF + (corpo[1] + .5 - r) * M.alto];
      const raio = M.miolo + (qual === "rosto" ? r - .5 : N + .5 - r) * M.anel, sinal = qual === "rosto" ? 1 : -1;
      return [x(cx - raio * Math.sin(f)), (sinal > 0 ? yR : yB) - sinal * raio * Math.cos(f)];
    }
    const celulas = pts.map(q => {
      const qual = parte(q.r), meia = .5 / q.n, base = { id: q.id, r: q.r, i: q.i, op: q.op, c: lugar(qual, q.r, q.u) };
      if (qual === "corpo") {
        const a = lugar(qual, q.r + .5, q.u + meia), b = lugar(qual, q.r - .5, q.u - meia);
        return { ...base, p: [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]] };
      }
      const r0 = qual === "rosto" ? q.r - .5 : q.r + .5, r1 = qual === "rosto" ? q.r + .5 : q.r - .5, p = [], n = 5;
      for (let k = 0; k <= n; k++) p.push(lugar(qual, r0, q.u - meia + k / n / q.n));
      for (let k = n; k >= 0; k--) p.push(lugar(qual, r1, q.u - meia + k / n / q.n));
      const raio = r => M.miolo + (qual === "rosto" ? r - .5 : N + .5 - r) * M.anel;
      return { ...base, p, arco: { raios: [raio(r0), raio(r1)], cantos: [p[0], p[n], p[n + 1], p[2 * n + 1]], horario: (qual === "bumbum") !== canhota } };
    });
    const vs = [];
    for (const q of pts) {
      const qual = parte(q.r), v = l => vs.push({ id: q.id, r: q.r, i: q.i, p: l.map(([r, u]) => lugar(qual, r, u)) });
      if (q.op === "aum" && !q.parte) { const z = pts[q.id + 1]; v([[q.r + .2, q.u], [q.r - .32, (q.u + z.u) / 2], [q.r + .2, z.u]]); }
      else if (q.op === "dim") { const a = .22 / q.n; v([[q.r - .25, q.u - a], [q.r + .25, q.u], [q.r - .25, q.u + a]]); }
    }
    const p = pecas(receita, pts, canhota), marca = tipo => id => ({ tipo, id, p: celulas[id].c });
    const marcas = [...p.patinhas.map(marca("patinha")), ...Object.values(p.orelhas).filter(id => id != null).map(marca("orelha")), ...(p.rabo == null ? [] : [marca("rabo")(p.rabo)])];
    // os olhos ficam na altura aprovada, proporcional ao círculo do rosto
    const olhos = [-1, 1].map(l => [cx + l * raioR * .4716, yR - raioR / 11]);
    return { largura: M.largura, altura: yR + raioR + M.pe, celulas, vs, marcas, olhos, bumbum: { x: cx, y: yB, raio: raioB }, rosto: { x: cx, y: yR, raio: raioR }, faixa: { y: yF, altura: linhas * M.alto, linha: M.alto } };
  }

  const F = { superficie, pontos, pecas, mapa, ACHATA };
  if (typeof module !== "undefined" && module.exports) module.exports = F; else raiz.GatinhosForma = F;
})(globalThis);
