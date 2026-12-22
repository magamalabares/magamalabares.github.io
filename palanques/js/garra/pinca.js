// Garra-pinça Sinint para a haste em T: desenho, ajuste da mola e peças em T.
// Script comum (não é módulo): cria window.SinintPinca. Precisa do manifold (o mesmo do gerador),
// que o gerador entrega em SinintPinca.init(manifold).
//
// Como a garra segura: a fenda da nervura é mais estreita que a nervura da haste (o "aperto").
// A cabeça é cortada ao meio e as duas metades só se ligam pela moldura da janela e pelo arco
// de trás da argola, que fazem a mola. A força e a tensão dessa mola são calculadas pelo
// simulador (fea-core.js) e o desenho é ajustado até chegar no alvo:
//   - força em cada lado da nervura: F_ALVO (a da garra de 4 pontinhos, aprovada em 06/12/2026);
//   - tensão parada na haste: no máximo SIGMA_LIM.
(function (root) {
  'use strict';

  const SCRIPT_URL = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : null;

  // ---------------- medidas (mm). Haste de 4 mm de classe; a de 5 mm (25 e 30 cm) é a mesma escalada.
  const BASE = {
    aba: 6.0, abaT: 1.4, nerv: 1.6, tot: 4.5, chNerv: 0.4, // haste em T
    folgaEncaixe: 0.125, chEncaixe: 0.4,                   // furo do palanque
    folgaAba: 0.15,                                         // fenda da aba na garra (não aperta)
    fendinha: 0.8,                                          // corte do meio até a janela
    paredeCabeca: 1.4, faixaArgola: 1.6, aberturaGraus: 50,
    pontaBolinha: 1.15, fechamento: 1.0, arredJanela: 0.8,
    chBaixo: 0.6, chCima: 0.3,                              // chanfros do furo da garra
  };
  const CAMADA = 0.12, ESP_MIN = 3.0;
  let ESP_MAX = 7.2;
  const APERTO = 1.05;          // mm, na haste de 4 mm (o da garra de 4 pontinhos)
  const APERTO_MIN = 0.9, APERTO_MAX = 1.2; // faixa permitida do aperto (haste de 4 mm)
  // força em cada lado da nervura, na haste de 4 mm (N). "normal" = garra de 4 pontinhos aprovada
  // em 06/12/2026; a coração impressa com 1,6 N ficou "um pouco molenga" e o PLA cede com o tempo.
  // Forças contadas com o contato real (a parede da fenda gira e encosta primeiro na frente).
  // A garra de 4 pontinhos aprovada dá ~1,8 N nessa conta; "firme" e "bem firme" são as garras
  // coração de 4,8 e 5,8 mm mandadas para teste em 06/12/2026.
  const FIRMEZAS = { normal: { nome: 'normal', F: 1.8 }, firme: { nome: 'firme', F: 2.3 }, bemfirme: { nome: 'muito firme', F: 2.8 } };
  const F_ALVO = FIRMEZAS.firme.F;
  const SIGMA_LIM_PADRAO = 25.5;  // MPa, parada na haste: a das garras coração aprovadas em 06/12/2026 (firme e bem firme)
  const FATOR_TENSAO = 1.07;    // o simulador do navegador dá 3–7% menos tensão de pico que o Python de referência
  const FAIXA_MIN = 1.0, FAIXA_MAX = 3.0;
  const ESTILOS = {
    coracao: { nome: 'coração', janela: 'coracao', cabeca: 'redonda', pontas: 'bolinha', faixa0: 1.2 },
    lisa: { nome: 'lisa (janela redonda)', janela: 'circulo', cabeca: 'lisa', pontas: 'simples', faixa0: 1.3 },
  };

  const escala = rod => (rod === 5 ? 1.25 : 1);
  function medidasT(rod) {
    const s = escala(rod);
    return { s, aba: BASE.aba * s, abaT: BASE.abaT * s, nerv: BASE.nerv * s, tot: BASE.tot * s, ch: BASE.chNerv * s };
  }

  let M = null; // manifold
  const init = m => { M = m; };

  // ---------------- curvas
  function coracao(largura, n = 200) {
    const p = [];
    for (let k = 0; k < n; k++) {
      const t = (2 * Math.PI * k) / n;
      p.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
    }
    const xs = p.map(q => q[0]);
    const k = largura / (Math.max(...xs) - Math.min(...xs));
    // lobos para trás (-y), ponta para a argola (+y)
    return p.map(([x, y]) => [x * k, -y * k]);
  }

  // ---------------- desenho 2D (origem: face da frente da aba em y = 0; argola em +y)
  function layout({ rod, pesc, off, aperto }) {
    const T = medidasT(rod);
    const yTip = -T.tot, yb = yTip - 0.5 * T.s;
    const ys0 = -T.abaT - BASE.folgaAba, ys1 = BASE.folgaAba;
    const W = T.aba / 2 + BASE.folgaAba + BASE.paredeCabeca;
    const yHb = ys1 + 1.2;
    const Ri = pesc / 2 + 0.25, faixa = BASE.faixaArgola * T.s, Ro = Ri + faixa;
    const Yc = off - T.tot / 2; // centro do pescoço a "off" do centro da haste
    const topo = yHb + 0.2, fundo = Yc - Ro;
    return { T, yTip, yb, ys0, ys1, W, yHb, Ri, Ro, faixa, Yc, topo, fundo, H: fundo - topo, s: T.nerv - aperto, aperto, rm: (Ri + Ro) / 2 };
  }

  function corte2D(p) {
    const { CrossSection: CS } = M;
    const L = layout(p), est = ESTILOS[p.estilo];
    const caixa = (x0, y0, x1, y1) => CS.square([x1 - x0, y1 - y0]).translate([x0, y0]);
    const circ = (r, x = 0, y = 0, n = 96) => CS.circle(r, n).translate([x, y]);
    const fecha = (c, r) => c.offset(r, 'Round', 2, 48).offset(-r, 'Round', 2, 48);
    const abre = (c, r) => c.offset(-r, 'Round', 2, 48).offset(r, 'Round', 2, 48);
    const g = (BASE.aberturaGraus * Math.PI) / 180;
    // cabeça
    let cabeca = est.cabeca === 'redonda'
      ? circ(5.3 * L.T.s, 0, -1.2 * L.T.s, 128)
      : abre(caixa(-L.W, L.yb, L.W, L.yHb), 1.2);
    cabeca = cabeca.intersect(caixa(-30, -30, 30, L.yHb)).add(caixa(-L.W, L.ys0, L.W, L.yHb));
    // argola aberta na frente
    let argola = circ(L.Ro, 0, L.Yc, 128).subtract(circ(L.Ri, 0, L.Yc, 128));
    const R = 60;
    const cunha = new CS([[[0, L.Yc], [R * Math.sin(g), L.Yc + R * Math.cos(g)], [0, L.Yc + R], [-R * Math.sin(g), L.Yc + R * Math.cos(g)]]]);
    argola = argola.subtract(cunha);
    const rp = est.pontas === 'bolinha' ? BASE.pontaBolinha : L.faixa / 2;
    const pontas = [-1, 1].map(sg => circ(rp, sg * L.rm * Math.sin(g), L.Yc + L.rm * Math.cos(g), 64));
    // janela + moldura (a mola)
    let janela;
    if (est.janela === 'coracao') {
      const c = coracao(1.19 * L.H);
      const ys = c.map(q => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const sy = L.H / (y1 - y0);
      janela = new CS([c.map(([x, y]) => [x, (y - y1) * sy + L.fundo])]);
    } else {
      const larg = Math.min(7.0 * L.T.s, 2 * (L.W + 1));
      janela = CS.circle(1, 128).scale([larg / 2, L.H / 2]).translate([0, (L.topo + L.fundo) / 2]);
    }
    janela = abre(janela, BASE.arredJanela);
    const moldura = janela.offset(p.faixa, 'Round', 2, 64).intersect(caixa(-30, L.ys0, 30, L.Yc));
    let corpo = fecha(cabeca.add(argola).add(moldura).add(pontas[0]).add(pontas[1]), BASE.fechamento);
    // onde a fendinha encontra a janela (fundo do "V" do coração ou topo do círculo)
    const fio = janela.intersect(caixa(-0.01, -50, 0.01, 50)).bounds();
    const fimFendinha = fio.min[1] + 0.3;
    corpo = corpo
      .subtract(janela)
      .subtract(caixa(-(L.T.aba / 2 + BASE.folgaAba), L.ys0, L.T.aba / 2 + BASE.folgaAba, L.ys1))
      .subtract(fendaNervura(L, p.conicidade || 0))
      .subtract(caixa(-BASE.fendinha / 2, L.ys1 - 0.01, BASE.fendinha / 2, fimFendinha));
    return { corpo, L, contato: [L.yTip + L.T.ch, L.ys0] };
  }

  // fenda da nervura: largura s na frente (junto da aba); com conicidade c (mm por mm, de cada lado)
  // ela vai estreitando para trás, para as paredes ficarem paralelas quando a mola abre.
  function fendaNervura(L, c) {
    const yF = L.ys0 + 0.01, yT = L.yb - 2;
    const w = y => Math.max(0.1, L.s / 2 - c * (L.ys0 - y));
    return new M.CrossSection([[[-w(yT), yT], [w(yT), yT], [w(yF), yF], [-w(yF), yF]]]);
  }

  function meiaPeca(corpo) {
    const meia = corpo.intersect(M.CrossSection.square([60, 120]).translate([0, -60]));
    return meia.toPolygons().map(r => r.map(([x, y]) => [x, y]));
  }

  // ---------------- simulação (worker no navegador; função direta nos testes)
  let worker = null, seq = 0;
  const pendentesW = new Map();
  function simularWorker(aneis, opcoes) {
    if (!worker) {
      worker = new Worker(new URL('fea-worker.js', SCRIPT_URL), { type: 'module' });
      worker.onmessage = ev => {
        const { id, ok, r, erro } = ev.data;
        const p = pendentesW.get(id); pendentesW.delete(id);
        ok ? p.res(r) : p.rej(new Error(erro));
      };
      worker.onerror = ev => { for (const p of pendentesW.values()) p.rej(new Error(ev.message || 'erro no simulador')); pendentesW.clear(); worker = null; };
    }
    const id = ++seq;
    return new Promise((res, rej) => { pendentesW.set(id, { res, rej }); worker.postMessage({ id, aneis, opcoes }); });
  }
  let simular = simularWorker;

  async function avaliar(p, faixa, comMapa = false) {
    const { corpo, L, contato } = corte2D({ ...p, faixa });
    const aneis = meiaPeca(corpo);
    corpo.delete?.();
    const r = await simular(aneis, { s: L.s, y0: contato[0], y1: contato[1], F: 1, esp: 3, h: 0.22, hb: 0.07, comMapa });
    // a parede gira: abre mais atrás que na frente. Ajuste de reta no trecho de contato.
    const pts = r.parede.filter(([y]) => y >= contato[0] - 1e-6 && y <= contato[1] + 1e-6);
    let sy = 0, su = 0, syy = 0, syu = 0;
    for (const [y, u] of pts) { sy += y; su += u; syy += y * y; syu += y * u; }
    const n = pts.length, b = (n * syu - sy * su) / (n * syy - sy * sy), a = (su - b * sy) / n;
    const c0 = a + b * contato[1];          // abertura de um lado, na frente, por N (chapa de 3 mm)
    const c1 = -b;                          // quanto abre a mais por mm para trás, por N
    const k3 = 1 / (2 * c0);                // N por mm de aperto medido na frente
    const v3 = (r.vmPorN * FATOR_TENSAO);
    return { k3, v3, sk: k3 * v3, c0, c1, kMedia: r.k, mapa: r.mapa, L, faixa };
  }

  // Ajusta a moldura, o aperto, a chapa e (se faltar espaço) o afastamento da haste.
  // Com a tensão no limite, aperto = SIGMA_LIM / sk(moldura): moldura mais larga é mola mais
  // eficiente (menos tensão por newton), mas pede aperto menor. A moldura é a mais larga que ainda
  // deixa o aperto >= APERTO_MIN (para o erro da impressora pesar pouco). A chapa dá a força.
  async function afinar(cfg) {
    const { estilo, pesc, rod, off0, offMax } = cfg;
    const T = medidasT(rod);
    const Falvo = (cfg.F ?? F_ALVO) * T.s * T.s, SIGMA_LIM = cfg.sigma ?? SIGMA_LIM_PADRAO;
    const iMin = (cfg.apertoMin ?? APERTO_MIN) * T.s, iMax = (cfg.apertoMax ?? APERTO_MAX) * T.s;
    const avisos = [];
    let melhor = null;
    for (let off = off0; off <= Math.max(off0, offMax) + 1e-9; off += 1) {
      const p = { estilo, pesc, rod, off, aperto: iMin };
      if (layout(p).H < 3.2) continue; // nem cabe a janela
      const passa = a => a.sk * iMin <= SIGMA_LIM;
      let lo = FAIXA_MIN, hi = FAIXA_MAX, escolha;
      const aHi = await avaliar(p, hi);
      if (passa(aHi)) escolha = aHi;
      else {
        const aLo = await avaliar(p, lo);
        if (!passa(aLo)) { if (!melhor || aLo.sk < melhor.a.sk) melhor = { a: aLo, off, p }; continue; }
        escolha = aLo;
        for (let it = 0; it < 6; it++) {
          const mid = (lo + hi) / 2, aM = await avaliar(p, mid);
          if (passa(aM)) { lo = mid; escolha = aM; } else hi = mid;
        }
      }
      let aperto = Math.min(iMax, SIGMA_LIM / escolha.sk);
      let esp = (3 * Falvo) / (escolha.k3 * aperto);
      if (esp < ESP_MIN) {
        // mola sobrando: chapa mínima, aperto mínimo e moldura mais fina até a força bater
        esp = ESP_MIN; aperto = iMin;
        let a = FAIXA_MIN, b = escolha.faixa;
        const aA = await avaliar(p, a);
        if (aA.k3 * aperto >= Falvo) escolha = aA;
        else for (let it = 0; it < 6; it++) {
          const mid = (a + b) / 2, aM = await avaliar(p, mid);
          if (aM.k3 * aperto > Falvo) b = mid; else { a = mid; escolha = aM; }
        }
      }
      esp = Math.min(ESP_MAX, Math.ceil(esp / CAMADA - 1e-6) * CAMADA);
      aperto = Math.round(aperto * 100) / 100;
      if (off > off0) avisos.push(`A haste foi afastada ${(off - off0).toFixed(0)} mm para trás para a mola caber.`);
      return final({ ...p, aperto }, escolha, esp, aperto, Falvo, avisos);
    }
    if (melhor) {
      avisos.push('O pescoço é grosso para esta base, e a garra fica sob tensão acima da recomendada. Usar uma base maior ou imprimir um teste.');
      const aperto = iMin;
      const esp = Math.min(ESP_MAX, Math.max(ESP_MIN, Math.ceil(((3 * Falvo) / (melhor.a.k3 * aperto)) / CAMADA) * CAMADA));
      return final({ ...melhor.p, aperto }, melhor.a, esp, aperto, Falvo, avisos);
    }
    throw new Error('Não há espaço para a garra entre a haste e o pescoço.');
  }

  async function final(p, a, esp, aperto, Falvo, avisos) {
    const comMapa = await avaliar(p, a.faixa, true);
    const k = (comMapa.k3 * esp) / 3, F = k * aperto, sigma = comMapa.sk * aperto;
    if (F < 0.85 * Falvo) avisos.push('Mesmo com a chapa mais grossa, a garra fica menos firme que o modelo testado.');
    const conicidade = comMapa.c1 * F * 3 / esp; // mm por mm, de cada lado
    return {
      off: p.off, faixa: a.faixa, esp, aperto, k, F, sigma, conicidade,
      Fmin: k * (aperto - 0.1), Fmax: k * (aperto + 0.15), sigmaPior: comMapa.sk * (aperto + 0.15),
      mapa: comMapa.mapa, avisos,
    };
  }

  // ---------------- peça 3D da garra (para o gerador: argola no centro, haste em y = -off)
  function garra3D(p, r) {
    const { CrossSection: CS } = M;
    const { corpo, L } = corte2D({ ...p, off: r.off, aperto: r.aperto, faixa: r.faixa, conicidade: r.conicidade || 0 });
    const esp = r.esp;
    let solido = corpo.extrude(esp);
    const furo = fendaNervura(L, r.conicidade || 0)
      .add(CS.square([L.T.aba + 2 * BASE.folgaAba, L.ys1 - L.ys0]).translate([-(L.T.aba / 2 + BASE.folgaAba), L.ys0]))
      .intersect(CS.square([60, L.ys1 + 0.3 - (L.yb - 3)]).translate([-30, L.yb - 3]));
    const n = 8, cortes = [];
    for (const [ch, emBaixo] of [[BASE.chBaixo, true], [BASE.chCima, false]]) {
      for (let k = 0; k < n; k++) {
        const g = ch - (k * ch) / n, z0 = (k * ch) / n, h = ch / n;
        const fatia = furo.offset(g, 'Miter', 10);
        cortes.push(emBaixo ? fatia.extrude(h + 1).translate([0, 0, z0 - 1]) : fatia.extrude(h + 1).translate([0, 0, esp - z0 - h]));
      }
    }
    solido = solido.subtract(M.Manifold.union(cortes));
    corpo.delete?.();
    return solido.translate([0, -L.Yc, 0]);
  }

  // ---------------- haste em T e furo do palanque
  function perfilT(rod, folga = 0, junta = 'Miter') {
    // em XY: aba para +y (frente, lado da boneca), nervura para -y; centro da caixa em (0,0)
    const T = medidasT(rod), h2 = T.tot / 2;
    const aba = [[-T.aba / 2, h2 - T.abaT], [T.aba / 2, h2 - T.abaT], [T.aba / 2, h2], [-T.aba / 2, h2]];
    const n2 = T.nerv / 2;
    const nerv = [[-n2, -h2 + T.ch], [-n2 + T.ch, -h2], [n2 - T.ch, -h2], [n2, -h2 + T.ch], [n2, h2 - T.abaT + 0.01], [-n2, h2 - T.abaT + 0.01]];
    let cs = new M.CrossSection([aba]).add(new M.CrossSection([nerv]));
    if (folga) cs = cs.offset(folga, junta, 10, 32);
    return cs;
  }
  // haste deitada (aba na mesa), ao longo de x, com as orelhas redondas nas pontas
  function hasteDeitada(rod, L) {
    const T = medidasT(rod);
    // perfil em (y, z): gira o perfil XY para a aba ficar embaixo
    const pts = perfilT(rod).toPolygons().map(r => r.map(([x, y]) => [x, T.tot / 2 - y]));
    let m = new M.CrossSection(pts, 'NonZero').extrude(L).rotate([90, 0, 90]);
    m = m.add(M.Manifold.cylinder(0.32, 6, 6, 64)).add(M.Manifold.cylinder(0.32, 6, 6, 64).translate([L, 0, 0]));
    const bb = m.boundingBox();
    return m.translate([-bb.min[0], -bb.min[1], -bb.min[2]]);
  }
  function hasteEmPe(rod, z0, L, off) {
    return perfilT(rod).extrude(L).translate([0, -off, z0]);
  }
  // furo em T do palanque (para subtrair). ztopo: topo do palanque; fundo: profundidade
  function furoT(rod, ztopo, fundo, off, tampa) {
    const T = medidasT(rod);
    const base = perfilT(rod, BASE.folgaEncaixe);
    if (tampa) return base.extrude(fundo - 0.24).translate([0, -off, ztopo - fundo]);
    let m = base.extrude(fundo + 0.01).translate([0, -off, ztopo - fundo]);
    const ch = BASE.chEncaixe * T.s, n = 8, fatias = [];
    for (let k = 0; k < n; k++) {
      const g = ((k + 1) * ch) / n, z = ztopo - ch + (k * ch) / n;
      fatias.push(base.offset(g, 'Miter', 10).extrude(ch / n + (k === n - 1 ? 0.6 : 0.01)).translate([0, -off, z]));
    }
    fatias.push(base.offset(ch + 0.5, 'Miter', 10).extrude(1).translate([0, -off, ztopo]));
    return M.Manifold.union([m, ...fatias]);
  }
  // ---------------- pé da haste nas bases finas (no lugar da torrinha quadrada com 4 aletas)
  // Todos afinam para cima (imprimem sem suporte) e deixam o furo em T inteiro dentro do pé.
  // Medidas da haste de 4 mm; na de 5 mm tudo escala 1,25×.
  const PES = {
    discreto: { nome: 'discreto', parede: 1.6, chanfro: 0.4, saia: 1.8 },              // cantos redondos, saia côncava
    elegante: { nome: 'curvo', parede: 1.6, chanfro: 0.4, saia: 2.0, fSaia: 0.6 },  // cantos vivos, saia em parábola
    trompete: { nome: 'trompete', dTopo: 12, dBase: 20, borda: 0.8, fSaia: 0.7 },       // redondo, abre em curva côncava
  };
  const PASSO_PE = 0.12; // altura de cada fatia das curvas (a camada da impressão)
  // pilha de fatias: recuo(z) diz quanto o contorno entra (negativo) ou sai (positivo) em relação ao corpo
  function empilhar(corpo, h, folgaDe, juntaSaia) {
    const n = Math.max(1, Math.ceil(h / PASSO_PE)), partes = [];
    for (let k = 0; k < n; k++) {
      const z0 = (k * h) / n, z1 = ((k + 1) * h) / n, d = folgaDe(z1); // usa o topo da fatia: nada passa da curva para fora
      const cs = Math.abs(d) < 1e-4 ? corpo : corpo.offset(d, d > 0 ? juntaSaia : 'Miter', 10, 32);
      if (cs.area() > 0.01) partes.push(cs.extrude(z1 - z0 + (k < n - 1 ? 0.005 : 0)).translate([0, 0, z0]));
    }
    return M.Manifold.union(partes);
  }
  function torre(rod, altura, off, tipo = peAtual()) {
    const T = medidasT(rod), s = T.s, pe = PES[tipo] || PES.elegante, h = altura;
    let m;
    if (tipo === 'trompete') {
      // perfil (raio, z) girado em volta do eixo da haste
      const rT = (pe.dTopo / 2) * s, rB = (pe.dBase / 2) * s, b = Math.min(pe.borda * s, h * 0.3), hs = h * pe.fSaia, pts = [[0, 0]];
      const N = 48;
      for (let k = 0; k <= N; k++) { const z = (k / N) * hs, t = 1 - z / hs; pts.push([rT + (rB - rT) * t * t, z]); }
      for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI / 2; pts.push([rT - b + b * Math.cos(a), h - b + b * Math.sin(a)]); }
      pts.push([0, h]);
      m = new M.CrossSection([pts]).revolve(96);
    } else {
      const junta = tipo === 'discreto' ? 'Round' : 'Miter';
      const corpo = perfilT(rod, BASE.folgaEncaixe + pe.parede * s, junta);
      const ch = pe.chanfro * s, sa = pe.saia * s;
      const hs = tipo === 'discreto' ? Math.min(sa, h * 0.4) : h * pe.fSaia;
      const curva = tipo === 'discreto'
        ? z => { const r = hs, u = Math.min(z, r); return r - Math.sqrt(Math.max(0, r * r - (r - u) * (r - u))); } // quarto de círculo côncavo
        : z => { const t = Math.max(0, 1 - z / hs); return sa * t * t; };                                    // parábola tangente à parede
      const saia = empilhar(corpo, hs, curva, 'Round');
      const meio = corpo.extrude(Math.max(0.01, h - hs - ch) + 0.005).translate([0, 0, hs - 0.005]);
      const topo = empilhar(corpo, ch, z => -z, 'Miter').translate([0, 0, h - ch]);
      m = M.Manifold.union([saia, meio, topo]);
      corpo.delete?.();
    }
    return m.translate([0, -off, 0]);
  }
  // contorno da base do pé (z = 0), em volta do eixo da haste: o gerador usa para manter o pé dentro do palanque
  function pegada(rod, altura, tipo = peAtual()) {
    const m = torre(rod, altura, 0, tipo), cs = m.slice(0.03);
    m.delete?.();
    return cs;
  }
  // lado da torrinha quadrada das bases finas (cabe o furo em T com 1,9 mm de parede)
  const torreLado = rod => { const T = medidasT(rod); return Math.max(T.aba, T.tot) + 2 * BASE.folgaEncaixe + 2 * 1.9; };
  const meiaFuro = rod => { const T = medidasT(rod); return (Math.max(T.aba, T.tot) + 2 * BASE.folgaEncaixe) / 2; };

  // ---------------- estado para o gerador (cache, prévia e download)
  const CHAVE_LS = 'sinint-pinca-v2';
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(CHAVE_LS) || '{}'); } catch { cache = {}; }
  const salvar = () => { try { const ks = Object.keys(cache); if (ks.length > 60) delete cache[ks[0]]; localStorage.setItem(CHAVE_LS, JSON.stringify(cache)); } catch { } };
  const radio = (nome, valido, padrao) => {
    const el = typeof document !== 'undefined' && document.querySelector(`input[name=${nome}]:checked`);
    return el && valido[el.value] ? el.value : padrao;
  };
  const estiloAtual = () => radio('estiloGarra', ESTILOS, 'coracao');
  const firmezaAtual = () => radio('firmezaGarra', FIRMEZAS, 'firme');
  const peAtual = () => radio('peHaste', PES, 'elegante');
  // lembra a escolha de estilo, firmeza e pé da haste
  if (typeof document !== 'undefined') {
    const CH = 'sinint-pinca-escolha';
    const aplicar = () => {
      try {
        const e = JSON.parse(localStorage.getItem(CH) || '{}');
        for (const [nome, v] of Object.entries(e)) { const el = document.querySelector(`input[name=${nome}][value="${v}"]`); if (el) el.checked = true; }
      } catch { }
    };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', aplicar) : aplicar();
    document.addEventListener('change', ev => {
      const n = ev.target && ev.target.name;
      if (n !== 'estiloGarra' && n !== 'firmezaGarra' && n !== 'peHaste') return;
      try { localStorage.setItem(CH, JSON.stringify({ estiloGarra: estiloAtual(), firmezaGarra: firmezaAtual(), peHaste: peAtual() })); } catch { }
    });
  }
  // SinintCasal: uma garra por lado (0 = a única ou a da esquerda, 1 = a da direita). As contas rodam uma de
  // cada vez, na ordem pedida; a que deixou de ser pedida por algum lado sai da fila sem ser calculada.
  let atuais = [], quer = [], fila = [], emCurso = null, aguardando = [];
  const desejada = chave => quer.includes(chave);
  const avisar = () => { if (!emCurso && !fila.length) { const f = aguardando; aguardando = []; f.forEach(x => x()); } };
  function proxima() {
    if (emCurso) return;
    fila = fila.filter(t => desejada(t.chave) && !cache[t.chave]);
    const tarefa = fila.shift();
    if (!tarefa) { avisar(); return; }
    emCurso = tarefa;
    afinar(tarefa.cfg).then(r => {
      const { mapa, ...semMapa } = r;
      cache[tarefa.chave] = { ...semMapa, mapa: mapa && { pts: Array.from(mapa.pts, v => +v.toFixed(3)), tris: Array.from(mapa.tris), vm: mapa.vm.map(v => +v.toFixed(2)) } };
      salvar();
    }).catch(e => {
      console.error(e);
      cache[tarefa.chave] = { ...tarefa.provisorio, erro: String(e.message || e) };
    }).finally(() => {
      emCurso = null;
      // quem esperava por essa conta passa a usar o resultado
      atuais.forEach((a, i) => { if (a && a.chave === tarefa.chave) atuais[i] = { ...a, r: cache[tarefa.chave], provisorio: false }; });
      proxima();
      avisar();
      api.onUpdate && api.onUpdate();
    });
  }
  const api = {
    ESTILOS, FIRMEZAS, BASE, init, layout, corte2D, meiaPeca, afinar, garra3D, perfilT, hasteDeitada, hasteEmPe, furoT, torreLado, meiaFuro, medidasT, PES, torre, pegada, peAtual,
    usarSimulador(fn) { simular = fn; },
    onUpdate: null,
    get pendente() { return !!emCurso || fila.some(t => desejada(t.chave) && !cache[t.chave]); },
    // quantas garras o gerador está usando (1, ou 2 no suporte para casal)
    lados(n) { atuais.length = Math.min(atuais.length, n); quer.length = Math.min(quer.length, n); },
    // chamado pelo gerador ao montar: devolve o afastamento da haste (já ajustado, se houver conta pronta)
    off(tam, pesc, rod, off0, offMax, lado = 0) {
      const cfg = { estilo: estiloAtual(), firmeza: firmezaAtual(), F: FIRMEZAS[firmezaAtual()].F, pesc: +pesc, rod, off0: +off0.toFixed(2), offMax: +Math.max(off0, offMax).toFixed(2) };
      const chave = JSON.stringify(cfg);
      quer[lado] = chave;
      if (cache[chave]) { atuais[lado] = { cfg, chave, r: cache[chave], provisorio: false }; return atuais[lado].r.off; }
      const est = ESTILOS[cfg.estilo];
      const provisorio = { off: off0, faixa: est.faixa0, esp: 4.8, aperto: APERTO * escala(rod), avisos: [], k: 0, F: 0, sigma: 0 };
      atuais[lado] = { cfg, chave, provisorio: true, r: provisorio };
      if (!(emCurso && emCurso.chave === chave) && !fila.some(t => t.chave === chave)) fila.push({ chave, cfg, provisorio });
      proxima();
      return off0;
    },
    garra(tam, pesc, off, rod, lado = 0) {
      const a = atuais[lado], r = a ? a.r : null;
      const cfg = a ? a.cfg : { estilo: estiloAtual(), pesc, rod };
      return garra3D({ estilo: cfg.estilo, pesc: +pesc, rod }, { ...r, off });
    },
    pronto() { return api.pendente ? new Promise(res => aguardando.push(res)) : Promise.resolve(); },
    resumo(lado = 0) {
      const a = atuais[lado];
      if (!a) return null;
      return { provisorio: a.provisorio, estilo: ESTILOS[a.cfg.estilo].nome, firmeza: FIRMEZAS[a.cfg.firmeza].nome, ...a.r };
    },
    // linhas do LEIA-ME
    textoLeiaMe(lado = 0, nome = 'Garra') {
      const r = api.resumo(lado);
      const v = x => String(Math.round(x * 100) / 100).replace('.', ',');
      const out = [`${nome} ${r ? r.estilo + ', ' + r.firmeza.toLowerCase() : ''}: a haste entra pelo lado de baixo da garra (a face que ficou na mesa, com o chanfro maior). A altura é ajustada manualmente.`];
      if (r && !r.provisorio && r.k) out.push(`Mola calculada: chapa ${v(r.esp)} mm, aperto ${v(r.aperto)} mm na nervura, força ~${v(r.F)} N de cada lado (${v(r.Fmin)} a ${v(r.Fmax)} com o erro da impressora), tensão ~${Math.round(r.sigma)} MPa.`);
      if (r && r.avisos) r.avisos.forEach(a => out.push(a));
      return out;
    },
    // preenche o quadrinho da mola e desenha o mapa de tensão (no casal, o mapa é o da garra da esquerda)
    mostrar() {
      if (typeof document === 'undefined') return;
      const info = document.getElementById('molaInfo'), cv = document.getElementById('molaMapa');
      if (!info) return;
      const r = api.resumo();
      if (!r) return;
      const v = x => String(Math.round(x * 10) / 10).replace('.', ',');
      const r2 = atuais.length > 1 && atuais[1].chave !== atuais[0].chave ? api.resumo(1) : null;
      if (r.provisorio || !r.k || (r2 && (r2.provisorio || !r2.k))) {
        info.textContent = r2 ? 'calculando a mola das garras…' : 'calculando a mola da garra…';
      } else if (r.erro || (r2 && r2.erro)) {
        info.textContent = 'Não foi possível calcular a mola. Foram usadas as medidas padrão da garra. ' + (r.erro || r2.erro);
      } else if (r2) {
        info.innerHTML = '';
        const linha = (q, lado) => `${lado}: ~${v(q.F)} N de cada lado da nervura, chapa de ${v(q.esp)} mm, aperto de ${String(q.aperto).replace('.', ',')} mm, ~${Math.round(q.sigma)} MPa.`;
        const linhas = [linha(r, 'Esquerda'), linha(r2, 'Direita'), ...r.avisos.map(a => 'Esquerda: ' + a), ...r2.avisos.map(a => 'Direita: ' + a)];
        linhas.forEach((t, i) => { const d = document.createElement('span'); d.textContent = t; d.style.display = 'block'; if (i >= 2) d.className = 'warn'; info.append(d); });
      } else {
        info.innerHTML = '';
        const linhas = [
          `Força de ~${v(r.F)} N de cada lado da nervura (${v(r.Fmin)} a ${v(r.Fmax)} com o erro da impressora).`,
          `Chapa de ${v(r.esp)} mm · moldura de ${v(r.faixa)} mm · aperto de ${String(r.aperto).replace('.', ',')} mm.`,
          `Tensão parada na haste: ~${Math.round(r.sigma)} MPa (o PLA cede perto de 50).`,
          ...r.avisos,
        ];
        linhas.forEach((t, i) => { const d = document.createElement('span'); d.textContent = t; d.style.display = 'block'; if (i >= 3) d.className = 'warn'; info.append(d); });
      }
      if (!cv) return;
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (!r.mapa || r.provisorio) return;
      const { pts, tris, vm } = r.mapa;
      let x1 = 0, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < pts.length; i += 2) { x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
      const pad = 8, sc = Math.min((cv.width - 2 * pad) / (2 * x1), (cv.height - 2 * pad) / (y1 - y0));
      const cx = cv.width / 2, cy = pad + (cv.height - 2 * pad - (y1 - y0) * sc) / 2;
      const P = (x, y) => [cx + x * sc, cy + (y - y0) * sc];
      const cor = t => { // 0 frio -> 1 quente
        t = Math.max(0, Math.min(1, t));
        const a = [[110, 140, 200], [150, 200, 150], [245, 200, 90], [215, 60, 60]];
        const f = t * 3, i = Math.min(2, Math.floor(f)), u = f - i;
        return `rgb(${a[i].map((c, j) => Math.round(c + (a[i + 1][j] - c) * u)).join(',')})`;
      };
      const escalaMPa = 25;
      for (let e = 0; e < tris.length / 3; e++) {
        const t = (vm[e] * r.F) / escalaMPa;
        ctx.fillStyle = ctx.strokeStyle = cor(t);
        for (const sg of [1, -1]) {
          ctx.beginPath();
          for (let k = 0; k < 3; k++) { const n = tris[3 * e + k]; const [X, Y] = P(sg * pts[2 * n], pts[2 * n + 1]); k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
          ctx.closePath(); ctx.fill(); ctx.lineWidth = 0.4; ctx.stroke();
        }
      }
    },
  };
  root.SinintPinca = api;
})(globalThis);
