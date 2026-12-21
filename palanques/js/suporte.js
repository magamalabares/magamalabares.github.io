// Suporte 3 pinos: base redonda com dois pinos para as patas e um maior para o corpo.
// Script comum (não é módulo): cria window.SinintSuporte. Usa o manifold que o gerador entrega em init().
//
// Tudo sai de duas distâncias: entre os centros das patas (vao) e do centro do bicho à linha das patas (dist).
// A base é centrada no menor círculo que passa pelos três furos e sobra FOLGA em volta dele.
// As medidas são as do suporte do cachorro (60 e 80 mm, base de 12 cm).
(function (root) {
  'use strict';

  const PATA = { d: 4 }, CORPO = { d: 5 };
  const RAIO_FOLGA = 14.375;           // do centro dos furos de fora até a borda
  const TOPO = 4, COLAR = 3;           // altura da base e do colarzinho de cada furo
  const FUNDO = 0.8;                   // chão que fica embaixo do furo
  const FOLGA = 0.15;                  // do pino no furo, de cada lado
  const CHATO = 0.7;                   // o lado chato do pino fica a 0,7 raio do centro: é ele que vai na mesa
  const ORELHA = { r: 3.5, h: 0.2, fora: 2.2 };
  const MESA = 176;                    // o que dá para usar da mesa de 180 mm

  let M = null;
  const init = m => { M = m; };

  // centro da base em (0, 0); patas em +y, corpo em -y
  function lugares(vao, dist) {
    const m = vao / 2, r = m >= dist ? m : (m * m + dist * dist) / (2 * dist), y = m >= dist ? 0 : dist - r;
    return { R: r + RAIO_FOLGA, patas: [[-m, y], [m, y]], corpo: [0, y - dist] };
  }
  const furos = p => { const l = lugares(p.vao, p.dist); return [...l.patas.map(xy => ({ xy, d: PATA.d })), { xy: l.corpo, d: CORPO.d }]; };
  const comprimento = altura => TOPO + altura - FUNDO;

  // perfil em D, de pé: lado chato para -y
  function perfilD(d, folga = 0) {
    const r = d / 2, q = M.CrossSection.circle(r + folga, 96), y = -CHATO * r - folga;
    return q.intersect(M.CrossSection.square([4 * r, 4 * r]).translate([-2 * r, y]));
  }
  // corpo reto e ponta em ogiva, com o lado chato inteiro no plano y = -0,7 r (deita na mesa sem suporte)
  function pinoEmPe(d, L) {
    const r = d / 2, ponta = 3 * r, R = (ponta * ponta + r * r) / (2 * r), n = 24, chao = -CHATO * r;
    const cs = perfilD(d).translate([0, -chao]), partes = [cs.extrude(L - ponta)];
    const esc = t => Math.max(0.07, (r - R + Math.sqrt(R * R - t * t)) / r);
    for (let k = 0; k < n; k++) {
      const t0 = (k * ponta) / n, a = esc(t0), b = esc(((k + 1) * ponta) / n);
      partes.push(cs.scale([a, a]).extrude(ponta / n, 0, 0, [b / a, b / a]).translate([0, 0, L - ponta + t0]));
    }
    return M.Manifold.union(partes).translate([0, chao, 0]);
  }
  // deitado ao longo de y, lado chato em z = 0, com as orelhas redondas nas pontas
  function pinoDeitado(d, L) {
    const o = M.Manifold.cylinder(ORELHA.h, ORELHA.r, ORELHA.r, 64);
    return pinoEmPe(d, L).rotate([-90, 0, 0]).scale([1, 1, -1]).translate([0, 0, CHATO * d / 2])
      .add(o.translate([0, -ORELHA.fora, 0])).add(o.translate([0, L + ORELHA.fora, 0]));
  }

  function base(p) {
    const { CrossSection: CS, Manifold } = M, { R } = lugares(p.vao, p.dist), arco = (n, f) => Array.from({ length: n + 1 }, (_, k) => f((k / n) * Math.PI / 2));
    let m = new CS([[[0, 0], [R - 0.3, 0], [R, 0.3], [R, TOPO - 1], ...arco(12, a => [R - 1 + Math.cos(a), TOPO - 1 + Math.sin(a)]).slice(1), [0, TOPO]]]).revolve(256);
    const corta = [];
    for (const { xy: [x, y], d } of furos(p)) {
      const r = d / 2 + FOLGA, fora = r + 2.05, zt = TOPO + COLAR;
      const colar = new CS([[[0, TOPO - 0.5], [fora + 2.75, TOPO - 0.5], ...arco(16, a => [fora + 2.75 * (1 - Math.sin(a)), TOPO + 2.24 * (1 - Math.cos(a))]),
        ...arco(8, a => [fora - 0.6 + 0.6 * Math.cos(a), zt - 0.6 + 0.6 * Math.sin(a)]), [0, zt]]]).revolve(96);
      m = m.add(colar.translate([x, y, 0]));
      corta.push(perfilD(d, FOLGA).extrude(zt).translate([x, y, FUNDO]), Manifold.cylinder(0.51, r, r + 0.51, 96).translate([x, y, zt - 0.5]));
    }
    return m.subtract(Manifold.union(corta));
  }

  // onde o selo pode ficar: a base sem os furos (o chão deles é mais fino que o selo)
  const areaSelo = p => furos(p).reduce((c, { xy, d }) => c.subtract(M.CrossSection.circle(d / 2 + FOLGA, 48).translate(xy)), M.CrossSection.circle(lugares(p.vao, p.dist).R, 160));

  // os três pinos lado a lado, prontos para a mesa
  function pinos(p) {
    const l = [[PATA.d, p.pata], [PATA.d, p.pata], [CORPO.d, p.corpo]];
    return M.Manifold.compose(l.map(([d, h], k) => pinoDeitado(d, comprimento(h)).translate([10 * k, 0, 0])));
  }
  const pinosEmPe = p => furos(p).map(({ xy, d }, k) => pinoEmPe(d, comprimento(k < 2 ? p.pata : p.corpo)).translate([...xy, FUNDO]));

  function erro(p) {
    const ok = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
    if (!ok(p.vao, 15, 150)) return 'distância entre as patas: informar de 15 a 150 mm';
    if (!ok(p.dist, 15, 150)) return 'distância do corpo às patas: informar de 15 a 150 mm';
    if (![p.pata, p.corpo].every(h => ok(h, 12, 150))) return 'altura dos pinos: informar de 1,2 a 15 cm';
    if (2 * lugares(p.vao, p.dist).R > MESA) return 'com essas distâncias, a base não cabe na mesa da A1 mini';
    return '';
  }

  root.SinintSuporte = { init, TOPO, COLAR, MESA, lugares, comprimento, base, areaSelo, pinos, pinosEmPe, erro };
})(globalThis);
