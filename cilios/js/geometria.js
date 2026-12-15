// Nº 6 · Gerador de cílios · geometria, mesa, STL e .zip.
// Porte de ferramentas/cilios_ref.py (a referência): mesmas funções, parâmetros, presets e regras.
// Sem DOM: a página (app.js) e o teste (testes/testar.js) usam este mesmo arquivo.
// M é o módulo do manifold-3d já com setup() feito. O buffer do shapely vira CrossSection.offset com cantos redondos.
// Medidas em mm, centro do olho em (0, 0). O desenho é o olho DIREITO da imagem, com o canto de fora em +x.
(function (raiz, fabrica) {
  const G = fabrica();
  if (typeof module === "object" && module.exports) module.exports = G;
  else raiz.CiliosGeo = G;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MESA_MM = 180;
  const VAO_MM = 4;
  // Segmentos por volta: Point.buffer(r, 16) do shapely = 64; buffer(s, 32) = 128; buffer(R, 64) = 256.
  const SEG_PONTA = 64, SEG_SUAVE = 128, SEG_OLHO = 256;

  // ---------- Contas (numpy) ----------
  const rad = a => (a * Math.PI) / 180;
  const ang = a => [Math.cos(rad(a)), Math.sin(rad(a))];
  const clip01 = x => Math.min(1, Math.max(0, x));
  function linspace(a, b, n) {
    if (n === 1) return [a];
    const passo = (b - a) / (n - 1);
    return Array.from({ length: n }, (_, i) => (i === n - 1 ? b : a + i * passo));
  }
  // np.interp com xp crescente
  function interp(x, xp, fp) {
    const n = xp.length;
    if (x <= xp[0]) return fp[0];
    if (x >= xp[n - 1]) return fp[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xp[m] <= x) lo = m; else hi = m; }
    const d = xp[hi] - xp[lo];
    return d === 0 ? fp[lo] : fp[lo] + ((x - xp[lo]) * (fp[hi] - fp[lo])) / d;
  }
  // np.gradient(pts, axis=0) normalizado: diferença central no meio, de um lado só nas pontas.
  function tangentes(pts) {
    const n = pts.length;
    return pts.map((_, i) => {
      const a = pts[i === 0 ? 0 : i - 1], b = pts[i === n - 1 ? n - 1 : i + 1];
      const div = i === 0 || i === n - 1 ? 1 : 2;
      const tx = (b[0] - a[0]) / div, ty = (b[1] - a[1]) / div, l = Math.hypot(tx, ty);
      return [tx / l, ty / l];
    });
  }
  const normais = pts => tangentes(pts).map(([tx, ty]) => [-ty, tx]);

  // ---------- Memória do manifold ----------
  // Cada objeto do wasm precisa de delete(); o lixo junta os temporários de uma conta.
  function lixeira() {
    const itens = [];
    const g = x => (itens.push(x), x);
    g.limpar = (...manter) => { for (const x of itens) if (!manter.includes(x) && !x.isDeleted?.()) x.delete(); itens.length = 0; };
    return g;
  }

  // ---------- Traços ----------
  // Linha central com largura variável e pontas redondas.
  function pincel(M, pts, w) {
    const CS = M.CrossSection, g = lixeira();
    const meia = w.map(x => x / 2), nr = normais(pts), n = pts.length;
    const lado1 = pts.map((p, i) => [p[0] + nr[i][0] * meia[i], p[1] + nr[i][1] * meia[i]]);
    const lado2 = pts.map((p, i) => [p[0] - nr[i][0] * meia[i], p[1] - nr[i][1] * meia[i]]).reverse();
    const corpo = g(new CS([lado1.concat(lado2)], "NonZero"));
    const p0 = g(g(CS.circle(meia[0], SEG_PONTA)).translate(pts[0]));
    const p1 = g(g(CS.circle(Math.max(meia[n - 1], 0.01), SEG_PONTA)).translate(pts[n - 1]));
    const r = CS.union([corpo, p0, p1]);
    g.limpar();
    return r;
  }

  // Linha que sai de p0 na direção d0 (graus) e curva aos poucos: n + 1 pontos.
  function caminho(p0, d0, comp, curva, n = 30) {
    let d = d0;
    const c = [[p0[0], p0[1]]];
    for (let i = 0; i < n; i++) {
      d += curva / n;
      const [cx, cy] = ang(d), u = c[c.length - 1];
      c.push([u[0] + (comp / n) * cx, u[1] + (comp / n) * cy]);
    }
    return c;
  }

  // ---------- Parâmetros ----------
  const PADRAO = Object.freeze({
    olho_d: 12.0, haste_d: 4.5, folga_furo: 0.2, base_recuo: 0.4,
    // pálpebra
    arco_raio: 1.8,       // raio do arco em múltiplos do raio do olho (maior = mais reto)
    arco_ini: -0.95,      // começo do traço (x em raios do olho; negativo = lado de dentro)
    arco_fim: 1.55,       // fim do traço (passa do olho no canto de fora)
    arco_inclina: 8,      // graus: canto de fora mais alto
    arco_asa: 0.0,        // quanto a ponta de fora sobe a mais (mm), como delineado
    arco_larg: 1.7,       // largura máxima do traço
    arco_dentro: 0.35,    // largura no começo
    arco_pico: 0.72,      // onde fica a largura máxima (0..1)
    // cílios de cima: [posição 0..1 ao longo do traço (na redonda, ângulo na borda do olho), direção em graus, comprimento]
    cilios: [[0.55, 70, 2.6], [0.75, 50, 3.0], [0.92, 30, 3.2]],
    cil_curva: -22,       // curva ao longo do cílio (negativo = ponta vai para fora)
    cil_base: 1.5,        // largura na raiz
    cil_ponta: 0.28,      // largura na ponta
    cil_forma: "ponta",   // ponta | gota (ponta redonda e gorda)
    cil_par: false,       // cílios em pares (tufos)
    // cílios de baixo
    baixo: false, baixo_ini: -12, baixo_fim: -58, baixo_larg: 0.9,
    baixo_cilios: [[-22, 1.8], [-40, 1.4]],
    suaviza: 0.3,
    cil_folga_fim: 0.6,   // nenhum cílio passa da ponta do traço menos esta folga
    escala_auto: true,    // medidas de desenho acompanham o diâmetro do olho (base 12 mm)
    // versão redonda
    redondo: false, red_ini: 150, red_fim: 2, red_ponta: 2.8, red_asa_dir: 12, red_asa_curva: 14,
  });

  // Os modelos são desenhados para olho de 12 mm; para outro olho, as medidas de desenho escalam juntas.
  // Não escalam: haste, folga do furo, recuo da base. Larguras nunca ficam abaixo do mínimo imprimível.
  function escalar(p) {
    const k = p.olho_d / 12.0;
    const q = { ...p };
    if (!(p.escala_auto ?? true) || k === 1) return q;
    for (const c of ["arco_larg", "arco_dentro", "cil_base", "red_ponta", "baixo_larg", "suaviza", "cil_folga_fim"]) {
      if (c in q) q[c] = q[c] * k;
    }
    q.arco_larg = Math.max(1.0, q.arco_larg);
    q.cil_base = Math.max(0.9, q.cil_base);
    q.cilios = p.cilios.map(([f, d, L]) => [f, d, L * k]);
    q.baixo_cilios = p.baixo_cilios.map(([a, L]) => [a, L * k]);
    return q;
  }

  // ---------- Contornos ----------
  const areaAnel = a => { let s = 0; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
  function distanciaAnel(anel, [x, y]) {
    let d = Infinity;
    for (let i = 0; i < anel.length; i++) {
      const [ax, ay] = anel[i], [bx, by] = anel[(i + 1) % anel.length];
      const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
      const t = l2 ? clip01(((x - ax) * vx + (y - ay) * vy) / l2) : 0;
      d = Math.min(d, Math.hypot(ax + t * vx - x, ay + t * vy - y));
    }
    return d;
  }

  // ---------- O cílio ----------
  // Devolve { peca, visivel, R, p, cilios }: peca e visivel são CrossSection (o chamador apaga).
  function cilio(M, p0) {
    const CS = M.CrossSection, g = lixeira();
    const p = escalar(p0);
    const R = p.olho_d / 2, W = p.arco_larg;
    let pts, wRed;
    if (p.redondo) {
      // pálpebra acompanha a borda do olho (borda de dentro sempre 0,3 mm atrás do olho)
      const aS = linspace(p.red_ini, p.red_fim, 140), ta = linspace(0, 1, aS.length);
      let wa = ta.map(t => p.arco_dentro + (W - p.arco_dentro) * Math.sin((clip01(t / 0.85) * Math.PI) / 2) ** 1.3);
      pts = aS.map((a, i) => { const r = R - 0.3 + wa[i] / 2, [c, s] = ang(a); return [r * c, r * s]; });
      // sem cauda: o traço termina afinando; a ponta de fora vira uma asa separada (abaixo)
      wa = wa.map((x, i) => (ta[i] < 0.8 ? x : x * (1 - ((ta[i] - 0.8) / 0.2) * 0.55)));
      wRed = wa;
    } else {
      const Rl = p.arco_raio * R, cy = R - 0.35 + W * 0.5 - Rl;
      const xs = linspace(p.arco_ini * R, p.arco_fim * R, 160);
      let ys = xs.map(x => cy + Math.sqrt(Math.max(Rl ** 2 - x ** 2, 0)));
      if (p.arco_asa) ys = ys.map((y, i) => y + p.arco_asa * clip01((xs[i] - R * 0.9) / (p.arco_fim * R - R * 0.9)) ** 2);
      const th = rad(p.arco_inclina), c = Math.cos(th), s = Math.sin(th);
      pts = xs.map((x, i) => { const dy = ys[i] - R; return [c * x - s * dy, s * x + c * dy + R]; });
    }
    // reamostra por comprimento (posições dos cílios ficam uniformes)
    const seg = [0];
    for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const u = linspace(0, seg[seg.length - 1], 200);
    const xs0 = pts.map(q => q[0]), ys0 = pts.map(q => q[1]);
    if (p.redondo) wRed = u.map(v => interp(v, seg, wRed));
    pts = u.map(v => [interp(v, seg, xs0), interp(v, seg, ys0)]);
    const t = linspace(0, 1, pts.length), pk = p.arco_pico, w0 = p.arco_dentro;
    let w = t.map(x => (x < pk
      ? w0 + (W - w0) * Math.sin((clip01(x / pk) * Math.PI) / 2) ** 1.4
      : 0.25 + (W - 0.25) * Math.cos((clip01((x - pk) / (1 - pk)) * Math.PI) / 2) ** 1.2));
    if (p.redondo) w = wRed;
    const partes = [g(pincel(M, pts, w))];
    if (p.redondo && p.red_ponta > 0) {
      const a0 = p.red_fim + 6, rr = R - 0.3 + W / 2, [ca, sa] = ang(a0), [dx, dy] = ang(p.red_asa_dir);
      const c = caminho([rr * ca - dx * 0.8, rr * sa - dy * 0.8], p.red_asa_dir, p.red_ponta + 0.8, p.red_asa_curva);
      const tt = linspace(0, 1, c.length);
      partes.push(g(pincel(M, c, tt.map(x => 0.25 + (W * 1.05 - 0.25) * (1 - x) ** 1.3))));
    }
    const nr = normais(pts);
    // regra fixa: nenhum cílio passa da ponta de fora do traço, menos cil_folga_fim
    const xLim = Math.max(...partes.map(q => q.bounds().max[0])) - (p.cil_folga_fim ?? 0.6);
    const lista = [];
    for (const [f, d0, L] of p.cilios) {
      lista.push([f, d0, L]);
      if (p.cil_par) lista.push([Math.max(0, f - 0.05), d0 + 14, L * 0.8]);
    }
    const xMax = c => Math.max(...c.map(q => q[0]));
    const infoCilios = [];
    for (const [f, d0, L] of lista) {
      let i;
      if (p.redondo) {         // f = ângulo na borda do olho
        let melhor = Infinity;
        pts.forEach((q, j) => {
          const v = Math.abs((Math.atan2(q[1], q[0]) * 180) / Math.PI - f) + (Math.hypot(q[0], q[1]) < R + W ? 0 : 999);
          if (v < melhor) { melhor = v; i = j; }
        });
      } else {
        i = Math.trunc(f * (pts.length - 1));
      }
      const raiz = [pts[i][0] + nr[i][0] * w[i] * 0.15, pts[i][1] + nr[i][1] * w[i] * 0.15];
      let c = caminho(raiz, d0, L, p.cil_curva);
      let giro = 0;
      while (xMax(c) > xLim && giro < 40) {             // gira o cílio para cima até caber
        giro += 2; c = caminho(raiz, d0 + giro, L, p.cil_curva);
      }
      let LL = L;
      while (xMax(c) > xLim && LL > 0.8) {               // se ainda passar, encurta
        LL -= 0.1; c = caminho(raiz, d0 + giro, LL, p.cil_curva);
      }
      const tt = linspace(0, 1, c.length);
      const ww = p.cil_forma === "gota"
        ? tt.map(x => 0.95 + (p.cil_base - 0.95) * (1 - x) ** 0.7)
        : tt.map(x => p.cil_ponta + (p.cil_base - p.cil_ponta) * (1 - x) ** 1.4);
      partes.push(g(pincel(M, c, ww)));
      infoCilios.push({ giro, comprimento: LL, xMax: xMax(c) });
    }
    if (p.baixo) {
      const ab = linspace(p.baixo_ini, p.baixo_fim, 50), tb = linspace(0, 1, 50);
      partes.push(g(pincel(M, ab.map(a => { const [c, s] = ang(a); return [(R + 0.1) * c, (R + 0.1) * s]; }),
        tb.map(x => 0.3 + p.baixo_larg * Math.sin(((1 - x) * Math.PI) / 2) ** 1.2))));
      for (const [a, L] of p.baixo_cilios) {
        const [c0, s0] = ang(a), c = caminho([(R + 0.2) * c0, (R + 0.2) * s0], a + 8, L, 10), tt = linspace(0, 1, c.length);
        partes.push(g(pincel(M, c, tt.map(x => 0.25 + 0.85 * (1 - x) ** 1.5))));
      }
    }
    // suavização: buffer(+s) e buffer(−s) deixam as emendas suaves
    const s = p.suaviza;
    let vis = g(g(g(CS.union(partes)).offset(s, "Round", 2, SEG_SUAVE)).offset(-s, "Round", 2, SEG_SUAVE));
    // encosto no olho (só no arco): a pálpebra baixa até ficar 0,3 mm atrás da borda, para se ligar à base
    if (!p.redondo) {
      const comps = vis.decompose().map(g);
      const lid = comps.reduce((a, b) => (b.bounds().max[1] > a.bounds().max[1] ? b : a));
      const externo = lid.toPolygons().reduce((a, b) => (areaAnel(b) > areaAnel(a) ? b : a));
      const rLid = distanciaAnel(externo, [0, 0]);
      if (rLid > R - 0.3) vis = g(vis.translate([0, -(rLid - (R - 0.3))]));
    }
    const olho = g(CS.circle(R, SEG_OLHO));
    const base = g(CS.circle(R - p.base_recuo, SEG_OLHO));
    // ponte: fecho convexo de tudo, cortado pelo disco de raio R − 0,1 (fica escondida atrás do olho)
    const ponte = g(g(g(CS.union([vis, base])).hull()).intersect(g(CS.circle(R - 0.1, SEG_OLHO))));
    const furo = g(CS.circle(p.haste_d / 2 + p.folga_furo, SEG_OLHO));
    const peca = g(CS.union([vis, base, ponte])).subtract(furo);
    const visivel = vis.subtract(olho);
    g.limpar();
    return { peca, visivel, R, p, xLim, cilios: infoCilios };
  }

  // Par: o esquerdo é o espelho em x. Devolve [direito, esquerdo] com { peca, visivel }.
  function par(M, p) {
    const d = cilio(M, p);
    const e = { ...d, peca: d.peca.mirror([1, 0]), visivel: d.visivel.mirror([1, 0]) };
    return [d, e];
  }

  // Peça inteira (um polígono só) e com o furo da haste aberto no centro.
  function conferirPeca(M, peca, p) {
    const partes = peca.decompose();
    const inteira = partes.length === 1;
    partes.forEach(x => x.delete());
    const rFuro = p.haste_d / 2 + p.folga_furo;
    const furos = peca.toPolygons().filter(a => areaAnel(a) < 0);
    const furo = furos.find(a => distanciaAnel(a, [0, 0]) > rFuro - 0.05 && Math.abs(areaAnel(a)) < Math.PI * (rFuro + 0.05) ** 2);
    return { inteira, temFuro: !!furo, furos: furos.length };
  }

  // ---------- Modelos aprovados ----------
  const E = kw => ({ ...PADRAO, ...kw });
  const comum = { arco_larg: 1.6, arco_dentro: 0.3, arco_pico: 0.7, cil_base: 1.35, cil_ponta: 0.22, suaviza: 0.42 };
  const CL = { ...comum, cilios: [[0.5, 80, 2.5], [0.65, 62, 2.8], [0.79, 44, 3.0]], cil_curva: -24 };
  const DC = { ...comum, arco_raio: 2.3, cilios: [[0.6, 70, 2.8], [0.77, 50, 3.0]], cil_curva: -24 };
  const LQ = { ...comum, arco_raio: 1.6, cil_base: 1.2, cilios: [[0.22, 108, 1.7], [0.36, 94, 2.1], [0.5, 80, 2.5], [0.64, 64, 2.8], [0.78, 48, 3.0]], cil_curva: -20 };
  // versão redonda: pálpebra acompanha o olho; posições recalculadas no novo caminho
  const RCL = { ...comum, redondo: true, cilios: [[68, 84, 2.5], [46, 62, 2.95], [26, 40, 3.2]], cil_curva: -22 };
  const RDC = { ...comum, redondo: true, red_ini: 135, cilios: [[52, 68, 2.9], [30, 46, 3.3]], cil_curva: -22 };
  const RLQ = { ...comum, redondo: true, red_ini: 160, cil_base: 1.2, cilios: [[120, 116, 1.7], [98, 98, 2.15], [76, 80, 2.6], [54, 62, 2.95], [33, 44, 3.2]], cil_curva: -20 };
  const MODELOS = [
    { id: "classico-arco", nome: "Clássico · arco", p: E(CL) },
    { id: "classico-redondo", nome: "Clássico · redondo", p: E(RCL) },
    { id: "dois-arco", nome: "Dois cílios · arco", p: E(DC) },
    { id: "dois-redondo", nome: "Dois cílios · redondo", p: E(RDC) },
    { id: "leque-arco", nome: "Leque · arco", p: E(LQ) },
    { id: "leque-redondo", nome: "Leque · redondo", p: E(RLQ) },
  ];

  // ---------- Mesa ----------
  // caixas: [{ l, a }]. Prateleiras da esquerda para a direita, VAO_MM entre peças, conjunto centralizado.
  function arrumar(caixas) {
    let x = 0, y = 0, alturaLinha = 0, largura = 0;
    const pos = [];
    for (const c of caixas) {
      if (x > 0 && x + c.l > MESA_MM + 1e-9) { y += alturaLinha + VAO_MM; x = 0; alturaLinha = 0; }
      pos.push([x, y]);
      x += c.l + VAO_MM;
      alturaLinha = Math.max(alturaLinha, c.a);
      largura = Math.max(largura, x - VAO_MM);
    }
    const altura = caixas.length ? y + alturaLinha : 0;
    const cabe = largura <= MESA_MM + 1e-9 && altura <= MESA_MM + 1e-9;
    const dx = cabe ? (MESA_MM - largura) / 2 : 0, dy = cabe ? (MESA_MM - altura) / 2 : 0;
    // primeira prateleira no fundo da mesa (y alto)
    return { pos: pos.map(([px, py], i) => [dx + px, dy + altura - py - caixas[i].a]), cabe, largura, altura, x0: dx, y0: dy };
  }

  const caixaDe = cs => { const { min, max } = cs.bounds(); return { x0: min[0], y0: min[1], x1: max[0], y1: max[1], l: max[0] - min[0], a: max[1] - min[1] }; };

  // Pares na mesa, na ordem direito, esquerdo, direito, esquerdo...
  // Devolve { pecas: [{ lado, caixa, desloc }], mesa } sem gerar sólidos.
  function mesa(caixaDireito, caixaEsquerdo, pares) {
    const lados = [];
    for (let i = 0; i < pares; i++) lados.push("direito", "esquerdo");
    const caixas = lados.map(l => (l === "direito" ? caixaDireito : caixaEsquerdo));
    const m = arrumar(caixas);
    return {
      pecas: lados.map((lado, i) => ({ lado, caixa: caixas[i], pos: m.pos[i], desloc: [m.pos[i][0] - caixas[i].x0, m.pos[i][1] - caixas[i].y0] })),
      mesa: m,
    };
  }

  // Sólido de todos os pares arrumados na mesa. pecas: [direito, esquerdo] (CrossSection).
  function gerarMesa(M, direito, esquerdo, pares, espessura) {
    const arr = mesa(caixaDe(direito), caixaDe(esquerdo), pares);
    const d = M.Manifold.extrude(direito, espessura), e = M.Manifold.extrude(esquerdo, espessura);
    const partes = arr.pecas.map(q => (q.lado === "direito" ? d : e).translate([q.desloc[0], q.desloc[1], 0]));
    const solido = M.Manifold.compose(partes);
    partes.forEach(x => x.delete()); d.delete(); e.delete();
    return { solido, ...arr };
  }

  // Peça sozinha, com o canto da caixa em (0, 0).
  function gerarPeca(M, cs, espessura) {
    const { min } = cs.bounds();
    const m = M.Manifold.extrude(cs, espessura), r = m.translate([-min[0], -min[1], 0]);
    m.delete();
    return r;
  }

  // ---------- STL binário ----------
  function stl(solido, titulo = "magamalabares cilios") {
    const { vertProperties: v, triVerts: t, numProp: np } = solido.getMesh();
    const n = t.length / 3;
    const buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
    new Uint8Array(buf, 0, 80).set(new TextEncoder().encode(titulo).slice(0, 80));
    dv.setUint32(80, n, true);
    let o = 84;
    for (let i = 0; i < n; i++) {
      const a = t[3 * i] * np, b = t[3 * i + 1] * np, c = t[3 * i + 2] * np;
      const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
      const wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1;
      dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true);
      o += 12;
      for (const k of [a, b, c]) {
        dv.setFloat32(o, v[k], true); dv.setFloat32(o + 4, v[k + 1], true); dv.setFloat32(o + 8, v[k + 2], true);
        o += 12;
      }
      o += 2;
    }
    return new Uint8Array(buf);
  }

  // ---------- .zip (sem compressão) ----------
  const TABELA_CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(d) {
    let c = 0xffffffff;
    for (let i = 0; i < d.length; i++) c = TABELA_CRC[(c ^ d[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // arquivos: [{ nome, dados: Uint8Array | string }]
  function zip(arquivos, data = new Date()) {
    const enc = new TextEncoder();
    const hora = (data.getHours() << 11) | (data.getMinutes() << 5) | (data.getSeconds() >> 1);
    const dia = ((data.getFullYear() - 1980) << 9) | ((data.getMonth() + 1) << 5) | data.getDate();
    const locais = [], centrais = [];
    let desloc = 0;
    for (const a of arquivos) {
      const nome = enc.encode(a.nome);
      const dados = typeof a.dados === "string" ? enc.encode(a.dados) : a.dados;
      const crc = crc32(dados);
      const loc = new DataView(new ArrayBuffer(30));
      loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true);
      loc.setUint16(8, 0, true); loc.setUint16(10, hora, true); loc.setUint16(12, dia, true);
      loc.setUint32(14, crc, true); loc.setUint32(18, dados.length, true); loc.setUint32(22, dados.length, true);
      loc.setUint16(26, nome.length, true); loc.setUint16(28, 0, true);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
      cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true); cen.setUint16(12, hora, true); cen.setUint16(14, dia, true);
      cen.setUint32(16, crc, true); cen.setUint32(20, dados.length, true); cen.setUint32(24, dados.length, true);
      cen.setUint16(28, nome.length, true); cen.setUint32(42, desloc, true);
      locais.push(new Uint8Array(loc.buffer), nome, dados);
      centrais.push(new Uint8Array(cen.buffer), nome);
      desloc += 30 + nome.length + dados.length;
    }
    const tamCentral = centrais.reduce((s, q) => s + q.length, 0);
    const fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true);
    fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
    fim.setUint32(12, tamCentral, true); fim.setUint32(16, desloc, true);
    const partes = [...locais, ...centrais, new Uint8Array(fim.buffer)];
    const out = new Uint8Array(partes.reduce((s, q) => s + q.length, 0));
    let o = 0;
    for (const q of partes) { out.set(q, o); o += q.length; }
    return out;
  }

  return {
    MESA_MM, VAO_MM, PADRAO, MODELOS, E, escalar, pincel, caminho, cilio, par, conferirPeca, areaAnel,
    caixaDe, arrumar, mesa, gerarMesa, gerarPeca, stl, zip, crc32,
  };
});
