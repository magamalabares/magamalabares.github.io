// Suportes para casal: dois amigurumis lado a lado numa base só (oval, deque de ripas, cerquinha, arco e coração).
// Script comum (não é módulo): cria globalThis.SinintCasal. O gerador (app.js) entrega o manifold em init().
//
// Segue a lógica do gerador: cada amigurumi tem o tamanho escolhido nas mesmas fichas (8 a 30 cm) e usa, da tabela
// do gerador (jt), o raio do palanque (R), a haste em T (rod, off) e o arame dos pinos (fio). A fixação é a mesma para
// os dois: garra no pescoço (haste em T com o pé das bases finas), pino central ou pinos nos pés (arame no furo).
//
// Medidas em mm. x para a direita, y para trás, z para cima; a frente da base (onde ficam os nomes) fica em -y.
// O amigurumi 0 é o da esquerda (visto de frente) e o 1 é o da direita. Cada um ocupa o círculo do palanque do seu
// tamanho. De partida, os dois círculos ficam centrados em x = 0, na linha y = 0, olhando para a frente. Cada um pode
// mudar de lugar (cx: distância ao centro da base; frente: quanto avança) e virar (giro: graus, positivo para o par). Os pinos têm
// ainda o passo (quanto o pé esquerdo fica à frente do direito) e a garra, o giroGarra (a haste em volta do pescoço).
(function (root) {
  'use strict';

  const MODELOS = [
    { id: 'c_oval', nome: 'oval' },
    { id: 'c_deque', nome: 'deque de ripas' },
    { id: 'c_cerca', nome: 'cerquinha' },
    { id: 'c_arco', nome: 'arco' },
    { id: 'c_coracao', nome: 'coração' },
  ];
  const eh = id => MODELOS.some(m => m.id === id);

  // as mesmas do gerador (app.js): kw, Sf, Vw, fp
  const FURO_MAX = 8, CHAO_T = 2, CHAO_FIO = 1.5, TAMPA = 0.24;
  const MESA = 176;             // o que dá para usar da mesa de 180 mm (o mesmo do suporte 3 pinos)
  const VAO = 5;                // entre as peças na mesa
  const PAREDE = 1.2;           // parede mínima (3 linhas de 0,4 mm)
  const FOLGA = 0.2;            // dos encaixes novos (rasgo da cerca, colunas e arco), de cada lado
  const RESSALTO = 5;           // altura do ressalto que segura a cerca
  const RASGO = 8;              // profundidade do rasgo da cerca
  const CERCA = 2.4;            // espessura da cerca
  const CURSO = 12;             // quanto a garra desce pela estaca, abaixo da altura escolhida
  const ESPIGA = 10;            // espiga da coluna do arco (entra no encaixe do arco)
  const COLUNA = { larg: 12, esp: 5 }, FAIXA_ARCO = 12;
  // altura de cada tamanho de amigurumi (a de 17–20 é a da garra: 114 mm ≈ 2/3 de 17 cm)
  const ALTURA = { 8: 80, 10: 100, 12: 120, '17\u201320': 170, 25: 250, 30: 300 };
  const LADO = ['esquerda', 'direita'];

  let M = null;
  const init = m => { M = m; };
  const P = () => root.SinintPinca;

  // ---------- medidas que saem dos tamanhos ----------
  // espessura da base: a do palanque fino do maior amigurumi + 2 mm (oval e cerquinha) ou + 4 mm (os outros).
  // Com pinos, ao menos 7 mm, para o furo do arame ter 5,5 mm.
  function espessura(modelo, J, segura) {
    const fino = Math.max(J[0].fino, J[1].fino), t = fino + (modelo === 'c_oval' || modelo === 'c_cerca' ? 2 : 4);
    return segura === 'garra' ? t : Math.max(t, 7);
  }
  // centros dos dois amigurumis: os círculos dos palanques ficam centrados em x = 0
  const posicoes = (J, d) => [(J[0].R - J[1].R - d) / 2, (J[0].R - J[1].R + d) / 2];
  // posição de partida de cada um: distância ao centro da base, avanço e giro
  const lugaresPadrao = (J0, J1) => { const xs = posicoes([J0, J1], distanciaPadrao(J0, J1)); return [-xs[0], xs[1]].map(cx => ({ cx: Math.round(cx * 2) / 2, frente: 0, giro: 0 })); };
  // da linha dos amigurumis (y = 0) à cerca, ao arco ou à borda de trás, conforme o modelo
  const fundoPadrao = (modelo, J) => { const R = Math.max(J[0].R, J[1].R); return modelo === 'c_cerca' ? Math.ceil(R) + 10 : modelo === 'c_arco' ? Math.round(0.2 * R) : Math.ceil(R) + 2; };
  // distância de partida: os dois palanques lado a lado, com 12 mm entre eles, sem passar da mesa
  const distanciaPadrao = (J0, J1) => Math.max(Math.round(Math.max(J0.R, J1.R)), Math.min(Math.round(J0.R + J1.R + 12), Math.floor(158 - J0.R - J1.R)));
  // altura das colunas do arco: a do maior amigurumi + 1 cm, até 20 cm (a coluna ainda cabe na diagonal da mesa)
  const arcoPadrao = (t0, t1) => Math.min(200, Math.max(ALTURA[t0], ALTURA[t1]) + 10);
  // afastamento da haste atrás de cada pescoço: o do gerador. Com as garras nas estacas, as duas ficam na mesma cerca.
  const offPadrao = J => J.off || Math.round(0.55 * J.R);
  function offs(modelo, J, estacas) {
    if (modelo === 'c_cerca' && estacas) { const F = Math.max(offPadrao(J[0]), offPadrao(J[1])); return J.map(() => ({ off0: F, offMax: F })); }
    return J.map(j => ({ off0: offPadrao(j), offMax: offPadrao(j) + 6 }));
  }

  // ---------- memória do manifold ----------
  function lixeira() {
    const itens = [];
    const g = x => { if (x && typeof x.delete === 'function') itens.push(x); return x; };
    g.limpar = (...manter) => { for (const x of itens) if (!manter.includes(x)) { try { x.delete(); } catch { } } itens.length = 0; };
    return g;
  }

  // ---------- contornos ----------
  function splineFechada(p, n = 16) {
    const N = p.length, out = [];
    for (let i = 0; i < N; i++) {
      const p0 = p[(i - 1 + N) % N], p1 = p[i], p2 = p[(i + 1) % N], p3 = p[(i + 2) % N];
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    return out;
  }
  // coração visto de cima, ponta para a frente (-y), 170 mm de largura na escala 1: dois lóbulos redondos, lados quase
  // retos até a ponta e recorte fundo em cima; a ponta e o recorte são arredondados para a borda da laje
  const MEIO_CORACAO = [[[0, 36], [6, 60], [24, 74], [45, 74]], [[45, 74], [69, 74], [85, 55], [85, 31]], [[85, 31], [85, -6], [44, -38], [0, -86]]];
  let coracaoPts = null;
  function coracao() {
    if (coracaoPts) return coracaoPts;
    const meia = [];
    for (const [a, b, c, d] of MEIO_CORACAO) for (let i = 0; i < 60; i++) {
      const v = i / 60, u = 1 - v;
      meia.push([0, 1].map(k => u * u * u * a[k] + 3 * u * u * v * b[k] + 3 * u * v * v * c[k] + v * v * v * d[k]));
    }
    const pts = [...meia, [0, -86], ...meia.slice(1).reverse().map(([x, y]) => [-x, y])];
    const passos = [new M.CrossSection([pts], 'NonZero')];
    for (const d of [-9, 9 + 5, -5]) passos.push(passos[passos.length - 1].offset(d, 'Round', 2, 160));
    passos.push(passos[passos.length - 1].simplify(0.01));
    coracaoPts = passos[passos.length - 1].toPolygons()[0].map(([x, y]) => [x, y]);
    passos.forEach(c => c.delete());
    return coracaoPts;
  }
  // coraçãozinho vazado do portão da cerca (ponta para baixo)
  const PORTAO = splineFechada([[0, -4.5], [3.6, -0.6], [4.4, 2.2], [2.6, 3.8], [0, 2.4], [-2.6, 3.8], [-4.4, 2.2], [-3.6, -0.6]], 12);

  const circ = (r, x = 0, y = 0, n = 96) => M.CrossSection.circle(r, n).translate([x, y]);
  const ret = (x0, y0, x1, y1) => M.CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0]);
  const retR = (l, a, r, cx = 0, cy = 0) => {
    r = Math.min(r, l / 2 - 0.01, a / 2 - 0.01);
    const q = M.CrossSection.square([l - 2 * r, a - 2 * r], true);
    return (r > 0 ? q.offset(r, 'Round', 2, 48) : q).translate([cx, cy]);
  };
  const elipse = (w, d, cx = 0, cy = 0) => M.CrossSection.circle(1, 240).scale([w / 2, d / 2]).translate([cx, cy]);
  const poligono = pts => new M.CrossSection([pts], 'NonZero');

  // laje com a borda de cima arredondada (raio r) e 0,3 mm de chanfro embaixo (pé de elefante).
  // A malha é montada direto quando o contorno é uma volta só; senão, fatias empilhadas.
  function laje(cs, t, r, g) {
    try { const m = lajeMalha(cs, t, r); if (m) return g(m); } catch { }
    return lajeFatias(cs, t, r, g);
  }
  function lajeMalha(cs, t, r) {
    const polys = cs.toPolygons();
    if (polys.length !== 1) return null;
    const ch = 0.3, rr = Math.max(0, Math.min(r, t - ch - 0.5));
    const perfil = [[0, -ch], [ch, 0]];
    if (rr > 0) {
      perfil.push([t - rr, 0]);
      const nA = Math.max(4, Math.ceil(rr / 0.3));
      for (let k = 1; k <= nA; k++) { const a = (k / nA) * Math.PI / 2; perfil.push([t - rr + rr * Math.sin(a), -(rr - rr * Math.cos(a))]); }
    } else perfil.push([t, 0]);
    return loft(polys[0], perfil);
  }
  // sólido de um contorno repetido em cada altura do perfil [[z, d]], deslocado d pela normal de cada ponto
  function loft(anel0, perfil, limite = 1.6) {
    let anel = anel0.filter((q, i) => { const o = anel0[(i + 1) % anel0.length]; return Math.hypot(o[0] - q[0], o[1] - q[1]) > 1e-4; });
    let area = 0;
    for (let i = 0; i < anel.length; i++) { const a = anel[i], b = anel[(i + 1) % anel.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) anel = anel.slice().reverse();
    const n = anel.length;
    const desl = anel.map((q, i) => {
      const a = anel[(i - 1 + n) % n], b = anel[(i + 1) % n];
      const e1 = [q[0] - a[0], q[1] - a[1]], e2 = [b[0] - q[0], b[1] - q[1]];
      const l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
      const n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2];
      let mx = n1[0] + n2[0], my = n1[1] + n2[1];
      const lm = Math.hypot(mx, my) || 1;
      mx /= lm; my /= lm;
      const c = mx * n1[0] + my * n1[1], k = Math.min(limite, 1 / Math.max(c, 0.3));
      return [mx * k, my * k];
    });
    const L = perfil.length, vp = new Float32Array(L * n * 3);
    perfil.forEach(([z, d], l) => { for (let i = 0; i < n; i++) { const o = 3 * (l * n + i); vp[o] = anel[i][0] + desl[i][0] * d; vp[o + 1] = anel[i][1] + desl[i][1] * d; vp[o + 2] = z; } });
    const tv = [];
    for (let l = 0; l < L - 1; l++) for (let i = 0; i < n; i++) {
      const a = l * n + i, b = l * n + ((i + 1) % n), c = (l + 1) * n + i, d = (l + 1) * n + ((i + 1) % n);
      tv.push(a, b, d, a, d, c);
    }
    for (const [l, inverte] of [[0, true], [L - 1, false]]) {
      const pts = [];
      for (let i = 0; i < n; i++) pts.push([vp[3 * (l * n + i)], vp[3 * (l * n + i) + 1]]);
      for (const [a, b, c] of M.triangulate([pts], 1e-6)) inverte ? tv.push(l * n + a, l * n + c, l * n + b) : tv.push(l * n + a, l * n + b, l * n + c);
    }
    const m = new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: vp, triVerts: new Uint32Array(tv) }));
    if (m.status() !== 'NoError' || m.genus() !== 0 || m.volume() <= 0) { m.delete(); return null; }
    return m;
  }
  function lajeFatias(cs, t, r, g) {
    const partes = [], ch = 0.3, rr = Math.max(0, Math.min(r, t - ch - 0.5));
    for (let k = 0; k < 2; k++) {
      const z0 = (k * ch) / 2, d = -ch + ((k + 1) * ch) / 2;
      partes.push(g(g(g(cs.offset(d - 1e-3, 'Round', 2, 32)).extrude(ch / 2 + 0.002)).translate([0, 0, z0])));
    }
    partes.push(g(g(cs.extrude(t - ch - rr + 0.004)).translate([0, 0, ch - 0.002])));
    if (rr > 0) {
      const n = Math.max(3, Math.ceil(rr / 0.4));
      for (let k = 0; k < n; k++) {
        const z0 = t - rr + (k * rr) / n, z1 = t - rr + ((k + 1) * rr) / n, u = z1 - (t - rr);
        const fatia = g(cs.offset(-(rr - Math.sqrt(Math.max(0, rr * rr - u * u))), 'Round', 2, 32));
        if (fatia.area() > 0.01) partes.push(g(g(fatia.extrude(z1 - z0 + (k < n - 1 ? 0.002 : 0))).translate([0, 0, z0])));
      }
    }
    return g(M.Manifold.union(partes));
  }

  // ---------- nomes e data ----------
  // separa os nomes em duas linhas: antes de " & ", " e " ou " + ", ou no espaço mais perto do meio
  function duasLinhas(s) {
    const m = s.match(/^(.+?)\s+(&|e|E|\+|y)\s+(.+)$/);
    if (m) return [m[1], `${m[2]} ${m[3]}`];
    const es = [...s.matchAll(/ /g)].map(x => x.index);
    if (!es.length) return null;
    const k = es.reduce((a, b) => (Math.abs(b - s.length / 2) < Math.abs(a - s.length / 2) ? b : a));
    return [s.slice(0, k), s.slice(k + 1)];
  }
  // Bloco de nomes (6 mm) e data (4,5 mm), centrado em x = 0, com o topo em y = 0. wMax: largura disponível.
  // texto(str, altura, espaço) → { cs, w, faltando }: a fonte arredondada do gerador (Fredoka), com a base em y = 0.
  const LETRA = 6, LETRA_DATA = 4.5;
  function blocoTexto(nomes, data, wMax, texto, g) {
    nomes = (nomes || '').trim(); data = (data || '').trim();
    if (!nomes && !data) return null;
    const avisos = [], faltando = new Set(), largura = (s, h) => { const q = texto(s, h, 0.04 * h); g(q.cs); return q.w; };
    let linhas = [], hN = LETRA;
    if (nomes) {
      const um = largura(nomes, hN), par = duasLinhas(nomes);
      const dois = par ? Math.max(...par.map(l => largura(l, hN))) : Infinity;
      const s1 = Math.min(hN, (hN * wMax) / um), s2 = Math.min(hN, (hN * wMax) / dois);
      if (s1 >= 0.8 * hN || s1 >= s2) { linhas = [nomes]; hN = s1; } else { linhas = par; hN = s2; }
      if (hN < 3) { hN = 3; avisos.push('Os nomes ficam mais largos que a frente da base. A base foi alargada.'); }
      else if (hN < LETRA - 0.05) avisos.push(`Os nomes foram reduzidos para ${fmt(hN)} mm de altura${linhas.length > 1 ? ', em duas linhas' : ''}.`);
    }
    let hD = LETRA_DATA;
    if (data) { const w = largura(data, hD); if (w > wMax) hD = Math.max(3, (hD * wMax) / w); }
    const pecas = [];
    let y = 0;
    const por = (s, h) => { const t = texto(s, h, 0.04 * h); t.faltando.forEach(c => faltando.add(c)); return g(g(t.cs).translate([-t.w / 2, 0])); };
    linhas.forEach((l, i) => { y -= i === 0 ? hN : 1.45 * hN; pecas.push(g(por(l, hN).translate([0, y]))); });
    if (data) { y -= linhas.length ? hD + 0.75 * hN : hD; pecas.push(g(por(data, hD).translate([0, y]))); }
    if (faltando.size) avisos.push(`A fonte não tem ${[...faltando].map(c => `“${c}”`).join(', ')}, que não ${faltando.size === 1 ? 'será gravado' : 'serão gravados'}.`);
    let cs = g(M.CrossSection.union(pecas));
    if (cs.isEmpty()) return null;
    cs = g(cs.translate([0, -cs.bounds().max[1]]));
    const bb = cs.bounds();
    return { cs, w: bb.max[0] - bb.min[0], h: bb.max[1] - bb.min[1], x0: bb.min[0], linhas: linhas.length, hN, hD, avisos };
  }

  // ---------- ajuste do coração ao que ele precisa conter ----------
  // R(θ): distância da origem até a borda na direção θ; a escala que contém q é |q| / R(θ(q)).
  const N_RAIOS = 1440;
  let raiosCoracao = null;
  function raios(pts) {
    const R = new Float64Array(N_RAIOS);
    for (let k = 0; k < N_RAIOS; k++) {
      const a = (2 * Math.PI * k) / N_RAIOS, dx = Math.cos(a), dy = Math.sin(a);
      let tMin = Infinity;
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
        const ex = x1 - x0, ey = y1 - y0, den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const t = (x0 * ey - y0 * ex) / den, u = (x0 * dy - y0 * dx) / den;
        if (t > 0 && u >= 0 && u <= 1) tMin = Math.min(tMin, t);
      }
      R[k] = tMin;
    }
    return R;
  }
  const raioEm = (R, a) => { const f = ((((a / (2 * Math.PI)) % 1) + 1) % 1) * N_RAIOS, k = Math.floor(f) % N_RAIOS; return Math.min(R[k], R[(k + 1) % N_RAIOS]); };
  function escalaMin(R, pts, cy) {
    let s = 0;
    for (const [x, y] of pts) { const dy = y - cy; s = Math.max(s, Math.hypot(x, dy) / raioEm(R, Math.atan2(dy, x))); }
    return s;
  }

  // ---------- peças desenhadas no plano ----------
  // peça plana desenhada em (u, v), impressa deitada com espessura w: no mundo, u → x, v → z e w → y (para trás)
  const emPe = (m, x, y, z, g) => g(g(g(m.rotate([90, 0, 0])).mirror([0, 1, 0])).translate([x, y, z]));
  // T da haste no plano da peça: aba na face w = 0 (a da frente, virada para o amigurumi), de v0 a v1
  function prismaT(rod, u, v0, v1, g) {
    const T = P().medidasT(rod), h2 = T.tot / 2, cs = g(P().perfilT(rod));
    const uw = g(new M.CrossSection(cs.toPolygons().map(a => a.map(([x, y]) => [x, h2 - y])), 'NonZero'));
    return g(g(g(g(uw.extrude(v1 - v0)).rotate([90, 0, 0])).mirror([0, 1, 0])).translate([u, v0, 0]));
  }

  // O pé da haste e o furo em T são feitos de muitas fatias e só mudam com a haste e a espessura: ficam prontos, com o
  // eixo da haste em (0, 0), para a base responder rápido quando o amigurumi muda de lugar.
  const prontas = new Map();
  function pronta(tipo, args, fazer) {
    const k = JSON.stringify([tipo, ...args]);
    if (!prontas.has(k)) {
      if (prontas.size >= 24) { const [k0, v0] = prontas.entries().next().value; v0.delete(); prontas.delete(k0); }
      const m = fazer(); m.isEmpty(); prontas.set(k, m);
    }
    return prontas.get(k);
  }
  const torrePronta = (rod, h, tipo) => pronta('torre', [rod, h, tipo], () => P().torre(rod, h, 0, tipo));
  const pegadaPronta = (rod, h, tipo) => pronta('pegada', [rod, h, tipo], () => P().pegada(rod, h, tipo));
  const furoPronto = (rod, zt, prof, tampa) => pronta('furo', [rod, zt, prof, tampa], () => P().furoT(rod, zt, prof, 0, tampa));

  // ---------- montagem ----------
  // p: { modelo, tams: [t0, t1], J: [jt[t0], jt[t1]], fundo, segura, tampa, tipoPe, nomes, data, arcoAlt, postes, estacas,
  //      lados: [{ cx, frente, giro, giroGarra, passo, pesc, garraH, hasteH, central, vao, pesE, pesD, off }], texto }
  // Devolve { m (a base sem o selo), t, topo, contorno, areaSelo, centroSelo, lados, extras, info, avisos, erros }.
  // lados[i]: { x, y, ang, angG } (ang: giro no mundo, em graus; angG: o da garra com a haste) e, nos pinos, { pts, alts, cortes, prof, furo, fioD }; na garra, { haste: { x, y, zt, prof, L, rod, off } } na garra.
  // extras: [{ id, nome, montada, impressa }] (cerca, colunas e arco), impressas deitadas a partir de z = 0.
  function montar(p) {
    const g = lixeira(), J = p.J, garra = p.segura === 'garra', modelo = p.modelo;
    const estacas = garra && modelo === 'c_cerca' && !!p.estacas;   // garras nas estacas da cerca: sem avanço e sem giro
    const lugar = p.lados.map((L, i) => ({ x: i ? L.cx : -L.cx, y: estacas ? 0 : -L.frente, ang: estacas ? 0 : i ? -L.giro : L.giro }));
    lugar.forEach((q, i) => { const gg = p.lados[i].giroGarra || 0; q.angG = estacas ? 0 : q.ang + (i ? -gg : gg); });
    const dist = lugar[1].x - lugar[0].x, espaco = p.fundo;
    // (dx, dy) no amigurumi que olha para a frente → no lugar dele, já virado
    const noLugar = (q, dx, dy, ang = q.ang) => { const a = ang * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a); return [q.x + c * dx - sn * dy, q.y + sn * dx + c * dy]; };
    const t = espessura(modelo, J, p.segura), Rmax = Math.max(J[0].R, J[1].R);
    const hMax = Math.max(ALTURA[p.tams[0]], ALTURA[p.tams[1]]);
    const avisos = [], erros = [], info = { modelo, t, dist, estacas };
    const tipoPe = p.tipoPe || P().peAtual();

    // ----- o que a base precisa conter: os dois palanques, os furos e os pés das hastes -----
    const req = J.map((j, i) => g(circ(j.R, lugar[i].x, lugar[i].y, 160))), ocupados = [], exclui = [], cortes = [], somas = [];
    const lados = lugar.map((q, i) => {
      const L = p.lados[i], j = J[i];
      if (garra) return { ...q };
      // pino central ou pinos nos pés (o esquerdo é o do amigurumi, que olha para a frente: fica em +x)
      const pts = p.segura === 'central' ? [[q.x, q.y]] : [noLugar(q, L.vao / 2, -(L.passo || 0) / 2), noLugar(q, -L.vao / 2, (L.passo || 0) / 2)];
      const alts = p.segura === 'central' ? [L.central] : [L.pesE, L.pesD];
      const fioD = j.fio, furo = fioD + 0.25, W = Math.min(FURO_MAX, Math.max(t - CHAO_T, t - CHAO_FIO));
      return { ...q, pts, alts, fioD, furo, prof: W, zt: t, cortes: alts.map(a => Math.round(a + W)) };
    });
    lados.forEach((l, i) => { for (const [x, y] of l.pts || []) {
      exclui.push(g(circ(l.furo / 2 + 2.5, x, y, 32)));
      req.push(g(circ(l.furo / 2 + 2.5, x, y, 32)));
      ocupados.push({ i, nome: `o pino da ${LADO[i]}`, cs: g(circ(l.furo / 2 + PAREDE / 2, x, y, 32)) });
    } });
    // haste em T atrás de cada pescoço, com o pé das bases finas (o mesmo do gerador: Mt no app.js)
    const hastes = garra && !estacas ? lados.map((l, i) => {
      const j = J[i], rod = j.rod, re = rod === 5 ? 14 : 12, W = Math.min(re, t - CHAO_T), torre = W < 10;
      const zt = torre ? re + CHAO_T : t, prof = torre ? re : W, off = p.lados[i].off;
      const [hx, hy] = noLugar(l, 0, off, l.angG), h = { i, x: hx, y: hy, zt, prof, torre, rod, off, L: p.lados[i].hasteH + prof - (zt - t) };
      h.pegada = torre ? g(g(pegadaPronta(rod, zt - t, tipoPe).rotate(180 + l.angG)).translate([hx, hy])) : g(g(retR(2 * P().meiaFuro(rod) + 3.2, 2 * P().meiaFuro(rod) + 3.2, 1)).rotate(l.angG).translate([hx, hy]));
      ocupados.push({ i, nome: `a haste da ${LADO[i]}`, cs: g(h.pegada.offset(0.6, 'Round', 2, 32)) });
      req.push(g(h.pegada.offset(1.5, 'Round', 2, 32)));
      exclui.push(g(h.pegada.offset(2, 'Round', 2, 32)));
      return l.haste = h;
    }) : [];

    // ----- nomes e data, na frente dos amigurumis -----
    const span = 2 * Math.max(...lugar.map((q, i) => Math.abs(q.x) + J[i].R));
    const bloco = blocoTexto(p.nomes, p.data, Math.max(40, span - 16), p.texto, g);
    if (bloco) avisos.push(...bloco.avisos);
    // na frente dos dois, dos pinos e dos pés das hastes (que mudam de lugar com o giro)
    let textoY = Math.min(...lugar.map((q, i) => q.y - 0.7 * J[i].R), ...ocupados.map(o => o.cs.bounds().min[1] - 1)) - 1, topo = t;
    const reqTexto = () => bloco && req.push(g(ret(bloco.x0 - 3, textoY - bloco.h - 3, bloco.x0 + bloco.w + 3, textoY + 3)));

    let contorno = null, solido = null;
    const extras = [];
    if (modelo === 'c_cerca') {
      // cerca atrás dos dois, encaixada num rasgo do ressalto; com p.estacas, as duas estacas altas fazem as vezes da haste
      const T = P().medidasT(Math.max(J[0].rod || 4, J[1].rod || 4)), F = estacas ? offs(modelo, J, true)[0].off0 : espaco;
      const yf = estacas ? F - T.tot / 2 : F;                           // face da frente da cerca
      const len = Math.min(170, Math.round(span));
      const largRes = Math.max(9, CERCA + 2 * FOLGA + 6), compRes = len + 8, yRes = yf + CERCA / 2;
      ocupados.push({ i: -1, nome: 'a cerca', cs: g(retR(compRes, largRes, 3, 0, yRes)), dica: 'Aumentar a distância até a cerca.' });
      if (!estacas) lugar.forEach((q, i) => { if (q.y + 0.6 * J[i].R > yf) avisos.push(`O amigurumi da ${LADO[i]} pode encostar na cerca.`); });
      req.push(g(retR(compRes + 6, largRes + 6, 3, 0, yRes)));
      reqTexto();
      const u = g(M.CrossSection.union(req)), bb = u.bounds();
      const Wc = 2 * Math.max(-bb.min[0], bb.max[0]), Dc = bb.max[1] - bb.min[1];
      contorno = g(retR(Wc, Dc, Math.min(14, Wc / 4, Dc / 4), 0, (bb.min[1] + bb.max[1]) / 2));
      solido = laje(contorno, t, 2, g);
      somas.push(g(g(laje(g(retR(compRes, largRes, 3, 0, yRes)), RESSALTO + 0.01, 1.5, g)).translate([0, 0, t - 0.01])));
      const zRes = t + RESSALTO, fundo = zRes - RASGO;
      cortes.push(g(g(g(ret(-len / 2 - FOLGA, yf - FOLGA, len / 2 + FOLGA, yf + CERCA + FOLGA)).extrude(RASGO + 1)).translate([0, 0, fundo])));
      exclui.push(g(ret(-len / 2 - 3, yf - 3, len / 2 + 3, yf + CERCA + 3)));
      info.rasgo = { largura: CERCA + 2 * FOLGA, comprimento: len + 2 * FOLGA, fundo, prof: RASGO, y: yf - FOLGA };
      // a cerca no plano (u ao longo da cerca, v para cima a partir do topo do ressalto)
      const T0 = lados.map((l, i) => p.lados[i].garraH - 3.6 - CURSO - RESSALTO);   // onde começa o T de cada estaca
      let hf = 0.42 * hMax;
      if (estacas) hf = Math.min(hf, Math.min(...T0) - 8);
      hf = Math.max(12, hf);
      if (estacas && Math.min(...T0) < hf + 6) erros.push('As garras ficam baixas demais para a cerca. Aumentar a altura das garras.');
      const partes = [g(ret(-len / 2, -RASGO, len / 2, 5))];
      for (const fr of [0.3, 0.68]) partes.push(g(ret(-len / 2, fr * hf - 2.5, len / 2, fr * hf + 2.5)));
      const nP = 1 + Math.floor((len - 8) / 11);
      for (let k = 0; k < nP; k++) {
        const u0 = -len / 2 + 3.5 + (nP > 1 ? (k * (len - 7)) / (nP - 1) : (len - 7) / 2);
        partes.push(g(poligono([[u0 - 3.5, 0], [u0 + 3.5, 0], [u0 + 3.5, hf - 4], [u0, hf], [u0 - 3.5, hf - 4]])));
      }
      const hg = 0.82 * hf;                                           // portão no meio, com um coração vazado
      partes.push(g(M.CrossSection.union([g(ret(-9, 0, 9, hg - 9)), g(circ(9, 0, hg - 9, 64))])));
      const altas = [];
      if (estacas) lados.forEach((l, i) => {
        const v0 = Math.max(hf + 6, T0[i]), vTop = p.lados[i].hasteH - RESSALTO;
        altas.push({ i, u: l.x, v0, vTop, rod: J[i].rod });
        partes.push(g(M.CrossSection.union([g(ret(l.x - 6, 0, l.x + 6, v0 - 6)), g(circ(6, l.x, v0 - 6, 64))])));
        l.estaca = { x: l.x, y: F, inicioT: v0 + zRes, topo: vTop + zRes, off: F };
      });
      let face = g(M.CrossSection.union(partes));
      const sC = Math.min(1.2, (hg - 9) / 8.3), yC = Math.min(0.55 * hf, hg - 2 - 3.8 * sC);
      if (sC > 0.5) face = g(face.subtract(g(g(g(poligono(PORTAO)).scale([sC, sC])).translate([0, Math.max(yC, 7 + 4.5 * sC)]))));
      let cerca = g(face.extrude(CERCA));
      for (const e of altas) cerca = g(cerca.add(prismaT(e.rod, e.u, 0.3, e.vTop, g)));
      const bbC = cerca.boundingBox();
      info.cerca = { yf, len, hf, altura: bbC.max[1] - bbC.min[1] };
      extras.push({ id: 'cerca', nome: 'cerca', montada: emPe(cerca, 0, yf, zRes, g), impressa: g(cerca.translate([-bbC.min[0], -bbC.min[1], 0])) });
    } else if (modelo === 'c_deque') {
      // 9 tábuas no sentido da profundidade, com as pontas de trás desencontradas; tábua dos nomes na frente;
      // dois postinhos de amarração nos cantos de trás, longe dos amigurumis e dos pés das hastes
      const posteR = 5, faixaR = 5.8;
      const W = Math.round(Math.max(span + 4, bloco ? bloco.w + 16 : 0, 2 * (9 + faixaR) + 8));
      // + 5 mm: as pontas de trás são desencontradas, e a mais curta ainda respeita o espaço pedido
      let atras = Math.max(espaco + 5, ...lugar.map((q, i) => q.y + J[i].R + 2), ...hastes.map(h => { const b = h.pegada.bounds(); return b.max[1] + 4; }));
      if (p.postes) {
        const xP = W / 2 - 9, obst = [
          ...lados.map((l, i) => [l.x, l.y, 0.75 * J[i].R]),
          ...hastes.map(h => { const b = h.pegada.bounds(); return [h.x, h.y, Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]) / 2 + 1.5]; }),
          ...lados.flatMap(l => (l.pts || []).map(([x, y]) => [x, y, l.furo / 2 + 1.5])),
        ];
        let yP = atras - 9;
        for (const [ox, oy, R] of obst) for (const s of [-1, 1]) {
          const dx = Math.abs(s * xP - ox), RR = R + faixaR;
          if (dx < RR) yP = Math.max(yP, oy + Math.sqrt(RR * RR - dx * dx));
        }
        atras = Math.max(atras, yP + 9);
      }
      const tabua = bloco ? bloco.h + 8 : 0;
      const frente = bloco ? textoY - bloco.h - 7 : Math.min(...lugar.map((q, i) => q.y - J[i].R)) - 2, D = atras - frente, yB = atras;
      const pw = W / 9, k = D / 110, ofs = [0, 5, -3, 7, 2, -4, 6, -2, 0].map(o => o * k);
      contorno = g(M.CrossSection.union(ofs.map((o, i) => g(retR(pw + 0.4, D + o, 1.5, (i - 4) * pw, frente + (D + o) / 2)))));
      solido = laje(contorno, t, 1, g);
      // juntas de 0,8 mm entre as tábuas, atrás da tábua dos nomes, longe dos postes e dos furos
      const yJ = bloco ? frente + 3 + tabua : frente - 1, juntas = [];
      for (let i = 1; i < 9; i++) { const x = (i - 4.5) * pw; juntas.push(g(ret(x - 0.4, yJ, x + 0.4, yB + 10))); }
      let jCS = g(M.CrossSection.union(juntas));
      if (p.postes) for (const s of [-1, 1]) jCS = g(jCS.subtract(g(circ(7.5, s * (W / 2 - 9), yB - 9))));
      const longe = [...lados.flatMap(l => (l.pts || []).map(([x, y]) => g(circ(l.furo / 2 + 1.6, x, y, 32)))), ...hastes.map(h => g(h.pegada.offset(1.6, 'Round', 2, 32)))];
      if (longe.length) jCS = g(jCS.subtract(g(M.CrossSection.union(longe))));
      cortes.push(g(g(jCS.extrude(1)).translate([0, 0, t - 0.8])));
      if (bloco) {
        const yc = frente + 3 + tabua / 2;
        somas.push(g(g(laje(g(retR(W - 12, tabua, 2, 0, yc)), 1.6 + 0.01, 0.6, g)).translate([0, 0, t - 0.01])));
        textoY = yc + bloco.h / 2;
        topo = t + 1.6;
      }
      if (p.postes) {
        const hp = Math.max(15, Math.round(0.3 * hMax)), zb = hp - 9, arco = [];
        for (let k2 = 0; k2 <= 12; k2++) { const a = (k2 / 12) * Math.PI / 2; arco.push([posteR - 3.5 + 3.5 * Math.cos(a), hp - 3.5 + 3.5 * Math.sin(a)]); }
        const poste = g(poligono([[0, 0], [posteR, 0], [posteR, zb - 0.8], [faixaR, zb], [faixaR, zb + 3], [posteR, zb + 3], ...arco, [0, hp]]).revolve(64));
        for (const s of [-1, 1]) somas.push(g(poste.translate([s * (W / 2 - 9), yB - 9, t - 0.01])));
        info.postes = { altura: hp };
      }
    } else {
      // oval, arco e coração: o menor contorno que contém o que a base precisa conter
      let px = 0, py = 0;
      const tp = COLUNA.esp;
      if (modelo === 'c_arco') {
        px = Math.max(...lugar.map((q, i) => Math.abs(q.x) + 0.8 * J[i].R)) + 2 + COLUNA.larg / 2;
        py = espaco;
        for (const s of [-1, 1]) req.push(g(ret(s * px - COLUNA.larg / 2 - FOLGA - 2, py - tp / 2 - FOLGA - 2, s * px + COLUNA.larg / 2 + FOLGA + 2, py + tp / 2 + FOLGA + 2)));
        [-1, 1].forEach((s, i) => ocupados.push({ i: -1, nome: `a coluna da ${LADO[i]}`, cs: g(retR(COLUNA.larg + 2 * (FOLGA + PAREDE), tp + 2 * (FOLGA + PAREDE), 0, s * px, py)), dica: 'Mudar a distância até o arco ou a posição do amigurumi.' }));
      } else for (const q of lugar) req.push(g(ret(q.x - 1, 0, q.x + 1, Math.max(1, espaco - 2.5))));   // espaço atrás de cada um
      reqTexto();
      const u = g(M.CrossSection.union(req)), bb = u.bounds();
      const cy0 = (bb.min[1] + bb.max[1]) / 2, H = bb.max[1] - bb.min[1];
      const borda = modelo === 'c_oval' ? 2 : 2.5;
      const req2 = g(u.offset(borda, 'Round', 2, 32)), pts = req2.toPolygons().flat();
      const cys = Array.from({ length: 41 }, (_, k) => cy0 + ((k - 20) / 20) * 0.4 * H);
      let forma, melhor = null;
      if (modelo === 'c_coracao') {
        forma = (s, cy) => g(g(g(poligono(coracao())).scale([s, s])).translate([0, cy]));
        raiosCoracao = raiosCoracao || raios(coracao());
        for (const cy of cys) { const s = escalaMin(raiosCoracao, pts, cy); if (!melhor || s < melhor.s) melhor = { s, cy }; }
      } else {
        const ks = modelo === 'c_arco' ? [0.5, 0.75] : [0.64, 0.78];   // profundidade ÷ largura
        for (let k = ks[0]; k <= ks[1] + 1e-9; k += 0.01) for (const cy of cys) {
          let a = 0;
          for (const [x, y] of pts) a = Math.max(a, Math.hypot(x, (y - cy) / k));
          if (!melhor || a * a * k < melhor.area) melhor = { s: a, k, cy, area: a * a * k };
        }
        forma = (s, cy) => g(elipse(2 * s, 2 * s * melhor.k, 0, cy));
      }
      // confere com o contorno de verdade e cresce um pouco se faltar
      let s = melhor.s * 1.001;
      for (let k = 0; k < 40; k++) { const d = g(req2.subtract(forma(s, melhor.cy))); if (d.area() < 0.02) break; s *= 1.003; }
      contorno = forma(s, melhor.cy);
      solido = laje(contorno, t, borda, g);
      if (modelo === 'c_arco') {
        // rasgos das colunas, as duas colunas com folhas e o meio arco com um coração no alto
        const rasgo = Math.min(6, t - 2), fundo = t - rasgo, alt = p.arcoAlt, Lb = rasgo + alt;
        if (fundo < 0.96 + PAREDE) for (const sx of [-1, 1]) exclui.push(g(ret(sx * px - 9, py - tp / 2 - 3, sx * px + 9, py + tp / 2 + 3)));
        for (const sx of [-1, 1]) cortes.push(g(g(g(ret(sx * px - COLUNA.larg / 2 - FOLGA, py - tp / 2 - FOLGA, sx * px + COLUNA.larg / 2 + FOLGA, py + tp / 2 + FOLGA)).extrude(rasgo + 1)).translate([0, 0, fundo])));
        info.rasgoColuna = { largura: COLUNA.larg + 2 * FOLGA, espessura: tp + 2 * FOLGA, prof: rasgo, fundo };
        const partes = [g(ret(-COLUNA.larg / 2, 0, COLUNA.larg / 2, Lb)), g(ret(-2.5, Lb - 0.5, 2.5, Lb + ESPIGA))];
        const nF = Math.max(2, Math.round(alt / 32)), v0 = rasgo + 8.5, v1 = Lb - 8;
        if (v1 - v0 >= 2) for (let k = 0; k < nF; k++) {
          const v = v0 + ((v1 - v0) * k) / (nF - 1), sx = k % 2 ? -1 : 1;
          partes.push(g(g(g(elipse(16, 7)).rotate(sx * 30)).translate([sx * 7, v])));
        }
        const coluna = g(g(M.CrossSection.union(partes)).extrude(tp));
        const r = px, ta = tp + 2 * (FOLGA + PAREDE);
        let anel = g(g(circ(r + FAIXA_ARCO / 2, 0, 0, 256)).subtract(g(circ(r - FAIXA_ARCO / 2, 0, 0, 256))));
        anel = g(anel.intersect(g(ret(-r - FAIXA_ARCO, 0, r + FAIXA_ARCO, r + FAIXA_ARCO))));
        const cor = g(M.CrossSection.union([g(circ(8, -6, r + 10, 64)), g(circ(8, 6, r + 10, 64)), g(poligono([[-13.4, r + 6.4], [13.4, r + 6.4], [0, r - 8]]))]));
        let arco = g(g(M.CrossSection.union([anel, cor])).extrude(ta));
        for (const sx of [-1, 1]) arco = g(arco.subtract(g(g(g(ret(sx * r - 2.5 - FOLGA, -1, sx * r + 2.5 + FOLGA, ESPIGA + 0.5)).extrude(tp + 2 * FOLGA)).translate([0, 0, PAREDE]))));
        info.arco = { r, ta, tp, Lb, alt, encaixe: [5 + 2 * FOLGA, tp + 2 * FOLGA, ESPIGA + 0.5], altura: t + alt + r + 18 };
        const bbCol = coluna.boundingBox(), bbA = arco.boundingBox();
        [-1, 1].forEach((sx, i) => extras.push({ id: `coluna-${LADO[i]}`, nome: `coluna da ${LADO[i]}`, grupo: 'coluna', montada: emPe(coluna, sx * px, py - tp / 2, fundo, g), impressa: g(coluna.translate([-bbCol.min[0], -bbCol.min[1], 0])) }));
        extras.push({ id: 'arco', nome: 'arco', montada: emPe(arco, 0, py - tp / 2 - FOLGA - PAREDE, t + alt, g), impressa: g(arco.translate([-bbA.min[0], -bbA.min[1], 0])) });
      }
    }
    const bC = contorno.bounds();
    info.base = { W: bC.max[0] - bC.min[0], D: bC.max[1] - bC.min[1] };

    // ----- fixação: pé da haste e furo em T (como Mt no app.js, girado para trás), ou os furos do arame (como M) -----
    for (const h of hastes) {
      const gira = (m, z = 0) => g(g(m.rotate([0, 0, 180 + lados[h.i].angG])).translate([h.x, h.y, z]));
      if (h.torre) somas.push(gira(torrePronta(h.rod, h.zt - t + 0.01, tipoPe), t - 0.01));
      cortes.push(gira(furoPronto(h.rod, h.zt, h.prof, !!p.tampa)));
    }
    for (const l of lados) for (const [x, y] of l.pts || []) {
      const h = p.tampa ? l.prof - TAMPA : l.prof + 1;
      cortes.push(g(M.Manifold.cylinder(h, l.furo / 2, l.furo / 2, 24).translate([x, y, t - l.prof])));
    }

    // ----- nomes e data gravados 0,6 mm na frente do tampo -----
    if (bloco) {
      const cs = g(bloco.cs.translate([0, textoY]));
      if (modelo !== 'c_deque' && g(cs.subtract(g(contorno.offset(-1.5, 'Round', 2, 32)))).area() > 0.01) erros.push('Os nomes passam da borda da base. Diminuir os nomes ou aumentar a distância entre os amigurumis.');
      cortes.push(g(g(cs.extrude(1.6)).translate([0, 0, topo - 0.6])));
      info.texto = { linhas: bloco.linhas, hN: bloco.hN, hD: bloco.hD, w: bloco.w, h: bloco.h, y: textoY };
    }

    if (somas.length) solido = g(M.Manifold.union([solido, ...somas]));
    if (cortes.length) solido = g(solido.subtract(g(M.Manifold.union(cortes))));

    // ----- onde o selo pode ficar: a base sem os furos e sem os rasgos de chão fino -----
    let areaSelo = contorno;
    if (exclui.length) areaSelo = g(contorno.subtract(g(M.CrossSection.union(exclui))));
    const centroSelo = [0, (bC.min[1] + bC.max[1]) / 2];

    // ----- conferências -----
    for (let a = 0; a < ocupados.length; a++) for (let b = a + 1; b < ocupados.length; b++) {
      const A = ocupados[a], B = ocupados[b];
      if (A.i === B.i || g(A.cs.intersect(B.cs)).area() < 0.01) continue;
      erros.push(`${A.nome.replace(/^./, c => c.toUpperCase())} encosta n${B.nome}. ${B.dica || 'Afastar os amigurumis ou diminuir o giro.'}`);
    }
    const caber = (m, nome, dica) => {
      const bb = m.boundingBox(), l = bb.max[0] - bb.min[0], a = bb.max[1] - bb.min[1];
      if (l <= MESA && a <= MESA) return;
      if (cabeNaDiagonal(m)) return;
      erros.push(`${nome} fica com ${fmt(l)} × ${fmt(a)} mm e não cabe na mesa da A1 mini. ${dica}`.trim());
    };
    caber(solido, 'A base', `Diminuir a distância entre os amigurumis${dist > sugestao(J) ? ` (até ${sugestao(J)} mm)` : ''} ou usar tamanhos menores.`);
    for (const e of extras) caber(e.impressa, e.nome === 'cerca' ? 'A cerca' : e.nome === 'arco' ? 'O arco' : `A ${e.nome}`, e.nome === 'cerca' ? 'Diminuir a altura das hastes ou a distância entre os amigurumis.' : e.nome === 'arco' ? 'Diminuir a distância entre os amigurumis.' : 'Diminuir a altura das colunas.');
    const encosta = 0.75 * (J[0].R + J[1].R);
    const entre = Math.hypot(dist, lugar[1].y - lugar[0].y);
    if (entre < encosta) avisos.push(`Com ${fmt(entre)} mm entre os centros, os amigurumis podem se encostar.`);

    const manter = [solido, contorno, areaSelo, ...extras.flatMap(e => [e.montada, e.impressa])];
    g.limpar(...manter);
    lados.forEach(l => { if (l.haste) delete l.haste.pegada; });
    return { m: solido, t, topo, contorno, areaSelo, centroSelo, lados, extras, info, avisos: [...new Set(avisos)], erros: [...new Set(erros)] };
  }
  // solta da memória o que montar() devolveu
  const soltar = r => { for (const x of [r.m, r.contorno, r.areaSelo, ...r.extras.flatMap(e => [e.montada, e.impressa])]) try { x.delete(); } catch { } };
  const fmt = x => String(Math.round(x * 10) / 10).replace('.', ',');
  const sugestao = J => Math.max(Math.round(Math.max(J[0].R, J[1].R)), Math.floor(150 - J[0].R - J[1].R));

  function cabeNaDiagonal(m) {
    const r = m.rotate([0, 0, 45]), bb = r.boundingBox();
    r.delete();
    return bb.max[0] - bb.min[0] <= MESA && bb.max[1] - bb.min[1] <= MESA;
  }

  // ---------- mesa ----------
  // Uma ou mais mesas de 176 × 176 mm, em prateleiras, das peças maiores para as menores; a peça que só cabe na
  // diagonal vai numa mesa própria, girada 45°. itens: [{ nome, m }] na posição de impressão.
  // Devolve [{ diagonal, pecas: [{ nome, m }] }], com cada peça já no lugar (mesa de 0 a 180 mm).
  function arrumar(itens) {
    const cx = itens.map(it => { const bb = it.m.boundingBox(); return { l: bb.max[0] - bb.min[0], a: bb.max[1] - bb.min[1] }; });
    const mesas = [], sozinhas = [];
    const ordem = itens.map((_, i) => i).sort((a, b) => cx[b].l * cx[b].a - cx[a].l * cx[a].a || a - b);
    function colocar(ms, i) {
      const c = cx[i];
      for (const pr of ms.prateleiras) for (const giro of [false, true]) {
        const l = giro ? c.a : c.l, a = giro ? c.l : c.a;
        if (a <= pr.altura + 1e-9 && pr.x + l <= MESA + 1e-9) { ms.pecas.push({ i, giro, x: pr.x, y: pr.y, l, a }); pr.x += l + VAO; return true; }
      }
      const yTopo = ms.prateleiras.reduce((s, pr) => Math.max(s, pr.y + pr.altura + VAO), 0);
      for (const giro of c.l >= c.a ? [false, true] : [true, false]) {
        const l = giro ? c.a : c.l, a = giro ? c.l : c.a;
        if (l <= MESA + 1e-9 && yTopo + a <= MESA + 1e-9) { ms.prateleiras.push({ y: yTopo, altura: a, x: l + VAO }); ms.pecas.push({ i, giro, x: 0, y: yTopo, l, a }); return true; }
      }
      return false;
    }
    for (const i of ordem) {
      const c = cx[i];
      if (!((c.l <= MESA && c.a <= MESA))) { sozinhas.push(i); continue; }
      if (!mesas.some(ms => colocar(ms, i))) { const ms = { prateleiras: [], pecas: [] }; mesas.push(ms); colocar(ms, i); }
    }
    const saida = mesas.map(ms => {
      const larg = Math.max(...ms.pecas.map(q => q.x + q.l)), alt = Math.max(...ms.pecas.map(q => q.y + q.a));
      const dx = 2 + (MESA - larg) / 2, dy = 2 + (MESA - alt) / 2;
      return {
        diagonal: false, pecas: ms.pecas.map(q => {
          const s = q.giro ? itens[q.i].m.rotate([0, 0, 90]) : itens[q.i].m, bb = s.boundingBox();
          return { nome: itens[q.i].nome, m: s.translate([dx + q.x - bb.min[0], dy + q.y - bb.min[1], -bb.min[2]]) };
        }),
      };
    });
    for (const i of sozinhas) {
      const s = itens[i].m.rotate([0, 0, 45]), bb = s.boundingBox();
      saida.push({ diagonal: true, pecas: [{ nome: itens[i].nome, m: s.translate([90 - (bb.min[0] + bb.max[0]) / 2, 90 - (bb.min[1] + bb.max[1]) / 2, -bb.min[2]]) }] });
    }
    return saida;
  }

  // ---------- paredes finas (para os testes) ----------
  // Partes de cs mais finas que w: abre cs (tira e devolve w/2) e procura o que sumiu além dos cantos.
  function partesFinas(cs, w = PAREDE) {
    const r = w / 2 - 0.005;
    const a = cs.offset(-r, 'Round', 2, 64), b = a.offset(r, 'Round', 2, 64), d = cs.subtract(b), pedacos = d.decompose();
    const finas = [];
    for (const q of pedacos) {
      const bb = q.bounds(), diag = Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1]);
      if (diag > 1.6 && q.area() > 0.15) finas.push({ diag, area: q.area(), centro: [(bb.min[0] + bb.max[0]) / 2, (bb.min[1] + bb.max[1]) / 2] });
      q.delete();
    }
    a.delete(); b.delete(); d.delete();
    return finas;
  }

  function erro(p) {
    const ok = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
    for (const [i, L] of p.lados.entries()) {
      if (!ok(L.cx, -60, 150)) return `distância ao centro da base (${LADO[i]}): informar de -60 a 150 mm`;
      if (!ok(L.frente, -60, 100)) return `avanço para a frente (${LADO[i]}): informar de -60 a 100 mm`;
      if (!ok(L.giro, -90, 90)) return `giro (${LADO[i]}): informar de -90 a 90 graus`;
      if (!ok(L.giroGarra || 0, -120, 120)) return `giro da garra (${LADO[i]}): informar de -120 a 120 graus`;
      if (!ok(L.passo || 0, -40, 40)) return `pé esquerdo à frente (${LADO[i]}): informar de -40 a 40 mm`;
    }
    if (!ok(p.lados[0].cx + p.lados[1].cx, 20, 200)) return 'distância entre os amigurumis: a soma das distâncias ao centro deve ficar entre 20 e 200 mm';
    if (!ok(p.fundo, 0, 120)) return 'espaço atrás dos amigurumis: informar de 0 a 120 mm';
    if (p.modelo === 'c_arco' && !ok(p.arcoAlt, 40, 300)) return 'altura das colunas: informar de 4 a 30 cm';
    return '';
  }

  // ---------- amigurumi de exemplo, só para a prévia ----------
  // olha para -y, com os pés em z = 0 e o pescoço em zPesc; dá para ver o lado para onde cada um está virado
  function boneco(tam, j, zPesc, vao) {
    const H = ALTURA[tam], n = Math.max(0.4 * H, Math.min(0.8 * H, zPesc || 0.67 * H)), rc = (H - n) / 2 + 1, R = j.R, S = M.Manifold.sphere, C = M.Manifold.cylinder;
    const quadril = 0.3 * n, rp = 0.17 * R, dp = Math.max(rp + 0.3, Math.min((vao || 0) / 2, 0.36 * R)), partes = [
      S(rc, 40).translate([0, 0, n + rc - 1]),
      C(n - quadril, 0.52 * R, 0.24 * R, 40).translate([0, 0, quadril]),
      ...[-1, 1].flatMap(l => [
        C(quadril + 1, rp, rp, 24).translate([l * dp, 0, 0]),
        S(rp * 1.15, 24).scale([1, 1.5, 0.8]).translate([l * dp, -0.5 * rp, 0.92 * rp]),
        C(0.42 * n, 0.12 * R, 0.1 * R, 20).rotate([0, -l * 14, 0]).translate([l * 0.64 * R, 0, 0.5 * n]),
      ]),
    ];
    const rosto = [-1, 1].map(l => S(0.12 * rc, 20).translate([l * 0.36 * rc, -0.92 * rc, n + 0.95 * rc]));
    const corpo = M.Manifold.union(partes), olhos = M.Manifold.union(rosto);
    partes.forEach(x => x.delete()); rosto.forEach(x => x.delete());
    return { corpo, olhos };
  }

  root.SinintCasal = { init, MODELOS, eh, ALTURA, LADO, MESA, FOLGA, RASGO, CERCA, espessura, posicoes, distanciaPadrao, lugaresPadrao, fundoPadrao, boneco, arcoPadrao, offPadrao, offs, montar, soltar, arrumar, cabeNaDiagonal, partesFinas, erro };
})(globalThis);
