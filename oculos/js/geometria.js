// Nº 12 · Gerador de óculos · geometria, mesa, STL, 3MF e .zip.
// Sem DOM: a página (app.js) e o teste (testes/testar.js) usam este mesmo arquivo.
// M é o módulo do manifold-3d já com setup() feito.
// Medidas em mm. A armação é vista de frente, com o centro da ponte em (0, 0) e os olhos em (±s, 0).
// Tudo sai plano: a armação deitada com a frente na mesa e as hastes deitadas de lado.
(function (raiz, fabrica) {
  const G = fabrica();
  if (typeof module === "object" && module.exports) module.exports = G;
  else raiz.OculosGeo = G;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MESA_MM = 180;          // área útil da A1 mini
  const VAO_MM = 4;             // entre as peças na mesa
  const SEG = 128;              // segmentos por volta nos arcos
  const PAREDE_ENCAIXE = 1.2;   // material em volta do furo da haste (3 linhas de 0,4 mm)
  const ESPIGA_ALT = 1.2;       // altura da espiga que entra no furo
  const HASTE_ALT = 2.4;        // altura da haste logo atrás da armação (encosta na armação)
  const HASTE_PONTA = 1.2;      // altura na ponta da haste
  const MIN_LINHA = 1.0;        // largura mínima impressa (aro, ponte)

  // ---------- Contas ----------
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // Catmull-Rom uniforme. Fechada: passa por todos os pontos e volta ao primeiro.
  function splineFechada(p, n = 24) {
    const N = p.length, out = [];
    for (let i = 0; i < N; i++) {
      const p0 = p[(i - 1 + N) % N], p1 = p[i], p2 = p[(i + 1) % N], p3 = p[(i + 2) % N];
      for (let k = 0; k < n; k++) out.push(cr(p0, p1, p2, p3, k / n));
    }
    return out;
  }
  // Aberta: vai do primeiro ao último ponto (as pontas ficam com canto).
  function splineAberta(p, n = 24) {
    const N = p.length, out = [];
    const ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
    const q = [ext(p[0], p[1]), ...p, ext(p[N - 1], p[N - 2])];
    for (let i = 1; i < q.length - 2; i++) for (let k = 0; k < n; k++) out.push(cr(q[i - 1], q[i], q[i + 1], q[i + 2], k / n));
    out.push(p[N - 1]);
    return out;
  }
  function cr(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return [0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3));
  }
  function retArred(l, a, r, n = 12) {
    r = Math.min(r, l / 2 - 1e-6, a / 2 - 1e-6);
    const out = [];
    const cantos = [[l / 2 - r, a / 2 - r, 0], [-l / 2 + r, a / 2 - r, 90], [-l / 2 + r, -a / 2 + r, 180], [l / 2 - r, -a / 2 + r, 270]];
    for (const [cx, cy, a0] of cantos) for (let k = 0; k <= n; k++) {
      const t = ((a0 + (90 * k) / n) * Math.PI) / 180;
      out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
    }
    return out;
  }
  const areaAnel = a => { let s = 0; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
  function distanciaAnel(anel, [x, y]) {
    let d = Infinity;
    for (let i = 0; i < anel.length; i++) {
      const [ax, ay] = anel[i], [bx, by] = anel[(i + 1) % anel.length];
      const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
      const t = l2 ? clamp(((x - ax) * vx + (y - ay) * vy) / l2, 0, 1) : 0;
      d = Math.min(d, Math.hypot(ax + t * vx - x, ay + t * vy - y));
    }
    return d;
  }
  // Pontos em que os anéis cruzam a reta horizontal y.
  function cruzamentosY(aneis, y) {
    const xs = [];
    for (const a of aneis) for (let i = 0; i < a.length; i++) {
      const [x0, y0] = a[i], [x1, y1] = a[(i + 1) % a.length];
      if ((y0 - y) * (y1 - y) <= 0 && y0 !== y1) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
    }
    return xs;
  }

  // ---------- Memória do manifold ----------
  function lixeira() {
    const itens = [];
    const g = x => (itens.push(x), x);
    g.limpar = (...manter) => { for (const x of itens) if (!manter.includes(x) && !x.isDeleted?.()) x.delete(); itens.length = 0; };
    return g;
  }

  // Traço com largura que muda ao longo do caminho e pontas redondas.
  function pincel(M, pts, w) {
    const CS = M.CrossSection, g = lixeira(), n = pts.length;
    const nr = pts.map((_, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
      return [-ty / l, tx / l];
    });
    const lado1 = pts.map((p, i) => [p[0] + nr[i][0] * w[i] / 2, p[1] + nr[i][1] * w[i] / 2]);
    const lado2 = pts.map((p, i) => [p[0] - nr[i][0] * w[i] / 2, p[1] - nr[i][1] * w[i] / 2]).reverse();
    const corpo = g(new CS([lado1.concat(lado2)], "NonZero"));
    const p0 = g(g(CS.circle(w[0] / 2, 48)).translate(pts[0]));
    const p1 = g(g(CS.circle(w[n - 1] / 2, 48)).translate(pts[n - 1]));
    const r = CS.union([corpo, p0, p1]);
    g.limpar();
    return r;
  }

  // ---------- Modelos ----------
  // Cada modelo tem o contorno de fora da lente direita (centro em 0, +x é o lado de fora), desenhado
  // em W0 × H0 e esticado para a largura e a altura pedidas. Números vindos do projeto em CAD aprovado.
  const MODELOS = [
    {
      id: "redonda", nome: "redonda", W0: 22, H0: 22, ponte: 6.5, hasteY: 0.32,
      contorno: (W, H) => Array.from({ length: SEG }, (_, i) => { const t = (2 * Math.PI * i) / SEG; return [(W / 2) * Math.cos(t), (H / 2) * Math.sin(t)]; }),
    },
    {
      id: "gatinho", nome: "gatinho", W0: 26, H0: 19, lente12: 28, ponte: 5.5, hasteY: 0.55, cantoRedondo: 0.8,
      contorno: (W, H) => {
        const kx = W / 26, ky = H / 19;
        const p = [[14, 10], [5, 9], [-5, 8.5], [-11.5, 4.5], [-12, -1.5], [-7.5, -7.5], [1, -9], [8.5, -6.5], [12.5, 0], [14, 10]];
        // centro da caixa em 0: x de −12 a 14 → desloca 1; y de −9 a 10 → desloca 0,5
        return splineAberta(p.map(([x, y]) => [(x - 1) * kx, (y - 0.5) * ky])).slice(0, -1);
      },
    },
    {
      id: "retangular", nome: "retangular", W0: 24, H0: 18, ponte: 4.5, hasteY: 0.42,
      contorno: (W, H) => retArred(W, H, H * 0.28),
    },
    {
      // contorno, ponte e asa traçados da foto de referência (armação panto "high frame"):
      // lente um pouco mais larga que alta, ponte em sela abaixo do topo e asa que continua a linha de cima
      id: "panto", nome: "panto", W0: 22.15, H0: 20.42, ponte: 7.2, ponteTipo: "sela", hasteY: 0.45, asaTopo: 6.6, aro: 1.4,
      contorno: (W, H) => {
        const kx = W / 22.15, ky = H / 20.42;
        const p = [[-10.98, 0], [-11.03, 1.94], [-10.69, 3.89], [-9.92, 5.73], [-8.72, 7.32], [-7.18, 8.56], [-5.43, 9.4], [-3.6, 9.89],
          [-1.78, 10.12], [0, 10.19], [1.79, 10.15], [3.62, 9.94], [5.47, 9.48], [7.26, 8.65], [8.84, 7.42], [10.06, 5.81], [10.82, 3.94],
          [11.12, 1.96], [11.0, 0], [10.54, -1.86], [9.84, -3.58], [8.93, -5.16], [7.83, -6.57], [6.55, -7.81], [5.09, -8.82], [3.48, -9.57],
          [1.77, -10.05], [0, -10.23], [-1.78, -10.12], [-3.53, -9.7], [-5.18, -8.98], [-6.69, -7.97], [-8.0, -6.71], [-9.1, -5.25],
          [-9.97, -3.63], [-10.6, -1.87]];
        return splineFechada(p.map(([x, y]) => [(x - 0.045) * kx, (y + 0.02) * ky]), 8);
      },
      asa: (kx, ky) => [[6.0, 9.2], [8.08, 8.36], [10.13, 7.42], [11.37, 7.0], [12.2, 6.8], [13.0, 6.55], [13.68, 6.14], [13.68, 4.57],
        [13.0, 3.79], [12.2, 3.42], [11.78, 2.93], [11.37, 1.52], [10.96, -0.25], [9.0, 0], [6.0, 7.0]].map(([x, y]) => [x * kx, y * ky]),
    },
  ];
  const modeloDe = id => MODELOS.find(m => m.id === id) || MODELOS[0];

  // Medidas padrão para um olho: a abertura da lente cresce junto com o olho (os modelos são para olho de 12 mm)
  // e o aro fica igual.
  function padrao(id, olho = 12) {
    const m = modeloDe(id), k = olho / 12;
    const aro = m.aro || 1.8, lente = +((m.lente12 || m.W0) * k + 2 * aro * (1 - k)).toFixed(1);
    return {
      modelo: m.id, olho, distancia: Math.ceil(Math.max(30 * k, lente + 2) * 2) / 2,
      lente, altura: 100, aro, ponte: +(m.ponte * k).toFixed(1),
      hastes: true, haste_comp: Math.round(22 * k), folga: 0.15, espessura: 1.6,
    };
  }

  // ---------- A armação ----------
  // p: { modelo, olho, distancia, lente, altura (%), aro, ponte, hastes, haste_comp, folga, espessura }
  // Devolve { armacao (CrossSection), haste (CrossSection ou null), info }. O chamador apaga as duas.
  function oculos(M, p) {
    const CS = M.CrossSection, g = lixeira(), m = modeloDe(p.modelo);
    const s = p.distancia / 2, W = p.lente, rim = p.aro, R = p.olho / 2;
    // a abertura mantém a proporção do modelo, seja qual for o aro; a altura (%) estica só a abertura
    const H = (m.H0 / m.W0) * Math.max(W - 2 * rim, 1) * (p.altura / 100) + 2 * rim;

    // contorno de fora da lente direita
    let lenteD = g(new CS([m.contorno(W, H)], "NonZero"));
    if (m.cantoRedondo) lenteD = g(g(lenteD.offset(-m.cantoRedondo, "Round", 2, SEG)).offset(m.cantoRedondo, "Round", 2, SEG));
    lenteD = g(lenteD.translate([s, 0]));
    const janelaD = g(lenteD.offset(-rim, "Round", 2, SEG));
    const meioD = g(lenteD.offset(-rim / 2, "Round", 2, SEG));
    const cx = lenteD.bounds(), yTopo = cx.max[1], yBase = cx.min[1];

    // ponte: arco que sai do meio do aro, do lado do nariz, e passa pela altura pedida
    const ay = clamp(0.45 * (yTopo - rim / 2), 0, yTopo - rim);
    const xsP = cruzamentosY(meioD.toPolygons(), ay);
    const ax = Math.min(...xsP);
    const topo = Math.max(p.ponte, ay - 2);
    const cy = 2 * topo - ay;
    const arco = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40, u = 1 - t;
      return [u * u * -ax + 2 * u * t * 0 + t * t * ax, u * u * ay + 2 * u * t * cy + t * t * ay];
    });
    let ponte;
    if (m.ponteTipo === "sela") {
      // faixa grossa entre as lentes, abaixo do topo, com o topo quase reto
      const esp = Math.max(1.3 * rim, MIN_LINHA + 0.3), xe = s;          // vai até o centro de cada lente
      const topoS = p.ponte, baseS = p.ponte - esp, cai = 0.3;
      const cima = Array.from({ length: 21 }, (_, i) => { const x = -xe + (2 * xe * i) / 20; return [x, topoS - cai * (x / xe) ** 2]; });
      const baixo = cima.map(([x, y]) => [x, y - esp]).reverse();
      ponte = g(new CS([cima.concat(baixo)], "NonZero"));
    } else {
      ponte = g(pincel(M, arco, arco.map(() => rim)));
    }

    // ponteira: aba do lado de fora, onde a haste entra; o furo atravessa a aba
    const ty = m.hasteY * (yTopo - rim);
    const xo = Math.max(...cruzamentosY(lenteD.toPolygons(), ty));
    const furoL = p.espessura + 2 * p.folga, furoA = ESPIGA_ALT + 2 * p.folga;
    let aba = null, furo = null, centroFuro = null;
    const kx = W / m.W0, ky = H / m.H0;
    const asa = m.asa ? g(g(new CS([m.asa(kx, ky)], "NonZero")).translate([s, 0])) : null;
    if (p.hastes) {
      const abaL = furoL + 2 * PAREDE_ENCAIXE, abaA = Math.max(furoA + 2 * PAREDE_ENCAIXE, HASTE_ALT + 1.2);
      let yf = ty;
      if (m.asa) yf = Math.min(ty, m.asaTopo * ky - abaA / 2);          // a aba fica embaixo da linha de cima da asa
      const xoF = Math.max(...cruzamentosY(lenteD.toPolygons(), yf));
      const xf = xoF + furoL / 2 + 0.2;
      centroFuro = [xf, yf];
      const caixaAba = g(g(new CS([retArred(abaL + 1.0, abaA, 0.9)], "NonZero")).translate([xf - 0.5, yf]));
      aba = asa ? g(CS.union([asa, caixaAba])) : caixaAba;
      furo = g(g(new CS([retArred(furoL, furoA, 0.2)], "NonZero")).translate([xf, yf]));
    } else if (asa) {
      aba = asa;
    }

    const metadeD = [lenteD];
    if (aba) metadeD.push(aba);
    const direita = g(CS.union(metadeD));
    const esquerda = g(direita.mirror([1, 0]));
    const janelas = g(CS.union([janelaD, g(janelaD.mirror([1, 0]))]));
    let cheia = g(CS.union([direita, esquerda, ponte]));
    if (m.ponteTipo === "sela") cheia = g(g(cheia.offset(0.8, "Round", 2, SEG)).offset(-0.8, "Round", 2, SEG));   // filetes nas emendas
    let armacao = g(cheia.subtract(janelas));
    if (furo) armacao = g(armacao.subtract(g(CS.union([furo, g(furo.mirror([1, 0]))]))));

    // haste deitada de lado: x ao longo da haste, y na altura. A espiga (x < 0) entra no furo.
    let haste = null;
    if (p.hastes) {
      const L = p.haste_comp, esp = Math.max(p.espessura - 0.2, 0.6);
      const pts = Array.from({ length: 31 }, (_, i) => [(L * i) / 30, 0]);
      const ws = pts.map((_, i) => HASTE_ALT + (HASTE_PONTA - HASTE_ALT) * (i / 30) ** 1.2);
      const corpo = g(pincel(M, pts, ws));
      const ombro = g(new CS([[[0, -HASTE_ALT / 2], [Math.min(2, L / 3), -HASTE_ALT / 2], [Math.min(2, L / 3), HASTE_ALT / 2], [0, HASTE_ALT / 2]]], "NonZero"));
      const corte = g(new CS([[[-5, -5], [0, -5], [0, 5], [-5, 5]]], "NonZero"));
      const espiga = g(new CS([[[-esp, -ESPIGA_ALT / 2], [0.01, -ESPIGA_ALT / 2], [0.01, ESPIGA_ALT / 2], [-esp, ESPIGA_ALT / 2]]], "NonZero"));
      haste = CS.union([g(g(CS.union([corpo, ombro])).subtract(corte)), espiga]);
    }

    // conferências
    const polJanela = janelaD.toPolygons();
    const folgaOlho = Math.min(...polJanela.map(a => distanciaAnel(a, [s, 0]))) - R;
    const vaoLentes = 2 * Math.min(...lenteD.toPolygons().flat().map(q => q[0]));
    const partes = armacao.decompose(); const inteira = partes.length === 1; partes.forEach(x => x.delete());
    const larguraPonte = rim;
    const info = {
      s, W, H, folgaOlho, vaoLentes, inteira, larguraPonte, centroFuro, furo: p.hastes ? [furoL, furoA] : null,
      caixa: caixaDe(armacao), caixaHaste: haste ? caixaDe(haste) : null, ponte: { ax, ay, topo },
    };
    g.limpar(armacao);
    return { armacao, haste, info };
  }

  // ---------- Mesa ----------
  const caixaDe = cs => { const { min, max } = cs.bounds(); return { x0: min[0], y0: min[1], x1: max[0], y1: max[1], l: max[0] - min[0], a: max[1] - min[1] }; };

  // itens: [{ tipo, caixa }]. Prateleiras, das peças mais altas para as mais baixas, conjunto centralizado.
  function arrumar(itens) {
    const ordem = itens.map((it, i) => i).sort((a, b) => itens[b].caixa.a - itens[a].caixa.a || a - b);
    let x = 0, y = 0, alturaLinha = 0, largura = 0;
    const pos = new Array(itens.length);
    for (const i of ordem) {
      const c = itens[i].caixa;
      if (x > 0 && x + c.l > MESA_MM + 1e-9) { y += alturaLinha + VAO_MM; x = 0; alturaLinha = 0; }
      pos[i] = [x, y];
      x += c.l + VAO_MM;
      alturaLinha = Math.max(alturaLinha, c.a);
      largura = Math.max(largura, x - VAO_MM);
    }
    const altura = itens.length ? y + alturaLinha : 0;
    const cabe = largura <= MESA_MM + 1e-9 && altura <= MESA_MM + 1e-9;
    const dx = cabe ? (MESA_MM - largura) / 2 : 0, dy = cabe ? (MESA_MM - altura) / 2 : 0;
    return {
      pecas: itens.map((it, i) => {
        const [px, py] = pos[i], c = it.caixa;
        const canto = [dx + px, dy + altura - py - c.a];       // primeira prateleira no fundo da mesa
        return { tipo: it.tipo, caixa: c, canto, desloc: [canto[0] - c.x0, canto[1] - c.y0] };
      }),
      mesa: { cabe, largura, altura, x0: dx, y0: dy },
    };
  }

  function mesa(caixaArmacao, caixaHaste, quantidade) {
    const itens = [];
    for (let i = 0; i < quantidade; i++) {
      itens.push({ tipo: "armacao", caixa: caixaArmacao });
      if (caixaHaste) itens.push({ tipo: "haste", caixa: caixaHaste }, { tipo: "haste", caixa: caixaHaste });
    }
    return arrumar(itens);
  }

  // Sólidos de cada peça já no lugar da mesa: [{ tipo, nome, solido }]. O chamador apaga.
  function pecasNaMesa(M, armacao, haste, quantidade, espessura) {
    const arr = mesa(caixaDe(armacao), haste ? caixaDe(haste) : null, quantidade);
    const sa = M.Manifold.extrude(armacao, espessura), sh = haste ? M.Manifold.extrude(haste, espessura) : null;
    let na = 0, nh = 0;
    const pecas = arr.pecas.map(q => {
      const base = q.tipo === "armacao" ? sa : sh;
      const nome = q.tipo === "armacao" ? `armacao-${++na}` : `haste-${++nh}`;
      return { tipo: q.tipo, nome, solido: base.translate([q.desloc[0], q.desloc[1], 0]) };
    });
    sa.delete(); if (sh) sh.delete();
    return { ...arr, pecas };
  }

  // Peça sozinha, com o canto da caixa em (0, 0).
  function pecaSozinha(M, cs, espessura) {
    const { min } = cs.bounds();
    const m = M.Manifold.extrude(cs, espessura), r = m.translate([-min[0], -min[1], 0]);
    m.delete();
    return r;
  }

  // ---------- STL binário ----------
  function stl(solidos, titulo = "magamalabares oculos") {
    const lista = Array.isArray(solidos) ? solidos : [solidos];
    const malhas = lista.map(s => s.getMesh());
    const n = malhas.reduce((t, m) => t + m.triVerts.length / 3, 0);
    const buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
    new Uint8Array(buf, 0, 80).set(new TextEncoder().encode(titulo).slice(0, 80));
    dv.setUint32(80, n, true);
    let o = 84;
    for (const { vertProperties: v, triVerts: t, numProp: np } of malhas) {
      for (let i = 0; i < t.length / 3; i++) {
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
    }
    return new Uint8Array(buf);
  }

  // ---------- 3MF ----------
  // Um objeto por peça, já no lugar da mesa de 180 × 180 mm (o Bambu Studio abre na mesma posição).
  // pecas: [{ nome, solido }]
  function tresMF(pecas, titulo = "magamalabares oculos") {
    const escXml = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
    const f = x => (Math.round(x * 1e4) / 1e4).toString();
    const partes = [];
    partes.push('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n');
    partes.push(`<metadata name="Title">${escXml(titulo)}</metadata>\n<metadata name="Application">magamalabares</metadata>\n<resources>\n`);
    pecas.forEach((pc, i) => {
      const { vertProperties: v, triVerts: t, numProp: np } = pc.solido.getMesh();
      const vs = [], ts = [];
      for (let k = 0; k < v.length / np; k++) vs.push(`<vertex x="${f(v[k * np])}" y="${f(v[k * np + 1])}" z="${f(v[k * np + 2])}"/>`);
      for (let k = 0; k < t.length / 3; k++) ts.push(`<triangle v1="${t[3 * k]}" v2="${t[3 * k + 1]}" v3="${t[3 * k + 2]}"/>`);
      partes.push(`<object id="${i + 1}" type="model" name="${escXml(pc.nome)}"><mesh><vertices>${vs.join("")}</vertices><triangles>${ts.join("")}</triangles></mesh></object>\n`);
    });
    partes.push("</resources>\n<build>\n");
    pecas.forEach((_, i) => partes.push(`<item objectid="${i + 1}"/>\n`));
    partes.push("</build>\n</model>\n");
    return zip([
      { nome: "[Content_Types].xml", dados: '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>\n' },
      { nome: "_rels/.rels", dados: '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>\n' },
      { nome: "3D/3dmodel.model", dados: partes.join("") },
    ]);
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
    MESA_MM, VAO_MM, MIN_LINHA, ESPIGA_ALT, HASTE_ALT, PAREDE_ENCAIXE, MODELOS, modeloDe, padrao, oculos,
    caixaDe, arrumar, mesa, pecasNaMesa, pecaSozinha, stl, tresMF, zip, crc32, areaAnel, splineFechada, splineAberta,
  };
});
