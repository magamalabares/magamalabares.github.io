// Suportes para casal (js/casal.js): cada modelo, com cada fixação, em vários pares de tamanhos (as fichas de 8 a 30 cm).
// Confere: peças inteiras, que cabem na mesa da A1 mini (ou avisam que não cabem), paredes de 1,2 mm ou mais,
// folgas dos encaixes, arame e haste livres nos furos, garra na parte em T da estaca e a arrumação das mesas.
// A tabela de tamanhos (jt) é lida do próprio app.js; a fonte é a Fredoka do assets.js.
//   node testar-casal.mjs            todos os casos
//   node testar-casal.mjs rapido     só alguns pares
//   node testar-casal.mjs c_arco     só um modelo (dá para rodar os cinco ao mesmo tempo); também aceita "rapido c_arco"
//   node testar-casal.mjs posicoes   só as posições, o giro, a distância até o fundo, os nomes e os avisos
import { createRequire } from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
const require = createRequire(import.meta.url);
const wasm = await Module(); wasm.setup();
globalThis.window = globalThis;
require('../js/assets.js');
require('../js/garra/pinca.js');
require('../js/casal.js');
const P = globalThis.SinintPinca, C = globalThis.SinintCasal;
P.init(wasm); C.init(wasm);
const fonte = require('./fonte.cjs').ler(globalThis.__ASSETS.fredoka);
const texto = (s, h, e) => { const t = fonte.texto(s, h, e), ok = [...s].filter(c => !t.faltando.includes(c)).join(''), u = fonte.texto(ok, h, e); return { cs: new wasm.CrossSection(u.aneis, 'NonZero'), w: u.largura, faltando: t.faltando }; };
const src = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), a = src.indexOf('var jt = {'), b = src.indexOf('up = [', a);
const jt = Function('return ' + src.slice(a + 9, b).trim().replace(/,$/, ''))();
const hp = { 8: { central: 28, pes: 16, vao: 10 }, 10: { central: 35, pes: 20, vao: 13 }, 12: { central: 42, pes: 24, vao: 16 }, '17\u201320': { central: 60, pes: 34, vao: 22 }, 25: { central: 75, pes: 42, vao: 27 }, 30: { central: 90, pes: 50, vao: 32 } };

const args = process.argv.slice(2), rapido = args.includes('rapido'), soModelo = args.find(a => C.eh(a)), soPosicoes = args.includes('posicoes');
const PARES = rapido ? [['10', '12'], ['17\u201320', '12'], ['30', '30']] : [['8', '8'], ['10', '12'], ['12', '12'], ['17\u201320', '12'], ['17\u201320', '17\u201320'], ['25', '10'], ['25', '25'], ['30', '30'], ['8', '30']];
const vol = m => m.decompose().reduce((s, q) => { const v = q.volume(); q.delete(); return s + Math.max(0, v); }, 0);
const inteiras = m => { const ps = m.decompose(), n = ps.filter(q => q.volume() > 0).length; ps.forEach(q => q.delete()); return n; };
const cabe = m => { const bb = m.boundingBox(); return (bb.max[0] - bb.min[0] <= C.MESA + 1e-6 && bb.max[1] - bb.min[1] <= C.MESA + 1e-6) || C.cabeNaDiagonal(m); };
const livre = (x, m, nome) => { const i = x.intersect(m), v = i.volume(); i.delete(); assert.ok(v < 0.05, `${nome}: encosta ${v.toFixed(3)} mm³`); };
const finas = (m, zs, nome) => {
  for (const z of zs) {
    const cs = m.slice(z), f = C.partesFinas(cs);
    cs.delete();
    assert.equal(f.length, 0, `${nome}: parede fina em z = ${z.toFixed(2)}: ${JSON.stringify(f.slice(0, 3))}`);
  }
};

function parametros(modelo, tams, segura, extra = {}) {
  const J = tams.map(t => jt[t]), o = C.offs(modelo, J, extra.estacas), lug = C.lugaresPadrao(...J);
  const lados = tams.map((t, i) => ({ ...lug[i], ...(extra.lugar ? extra.lugar[i] : {}), pesc: jt[t].pesc || 8, garraH: jt[t].hGarra || 80, hasteH: (jt[t].hGarra || 80) + 3, central: hp[t].central, vao: hp[t].vao, pesE: hp[t].pes, pesD: hp[t].pes + 4, off: o[i].off0 }));
  return { modelo, tams, J, fundo: C.fundoPadrao(modelo, J), estacas: false, segura, tampa: false, tipoPe: 'elegante', nomes: 'Ana & João', data: '21.12.2026', arcoAlt: C.arcoPadrao(...tams), postes: true, lados, texto, ...extra };
}

let casos = 0, naoCabem = 0;
const t0 = Date.now();
const DIAGONAL = [{ giro: 35, frente: 6, giroGarra: -15, passo: 6 }, { giro: 20, frente: 0 }];
for (const tams of soPosicoes ? [] : PARES) for (const modelo of C.MODELOS.map(m => m.id)) for (const fixa of ['pes', 'central', 'garra', 'garra na diagonal', 'pes na diagonal', 'garra nas estacas']) {
  const segura = fixa.split(' ')[0], estacas = fixa.endsWith('estacas');
  if (soModelo && modelo !== soModelo || estacas && modelo !== 'c_cerca') continue;
  if (segura === 'garra' && !tams.every(t => jt[t].garra)) continue;
  const nome = `${modelo} ${tams.join('+')} ${fixa}`, p = parametros(modelo, tams, segura, { estacas, ...(fixa.endsWith('diagonal') ? { lugar: DIAGONAL } : {}) }), r = C.montar(p);
  casos++;
  assert.equal(r.m.status(), 'NoError', nome);
  assert.equal(inteiras(r.m), 1, `${nome}: a base sai em mais de uma parte`);
  for (const e of r.extras) assert.equal(inteiras(e.impressa), 1, `${nome}: ${e.nome} sai em mais de uma parte`);
  // na mesa, ou o erro que diz que não cabe
  const naoCabe = !cabe(r.m) || r.extras.some(e => !cabe(e.impressa));
  if (naoCabe) { naoCabem++; assert.ok(r.erros.some(x => /não cabe na mesa/.test(x)), `${nome}: não cabe e não avisa`); }
  else assert.deepEqual(r.erros, [], nome);
  // paredes: fatias logo acima do selo (0,96 mm), no meio e logo abaixo da gravação dos nomes (0,6 mm)
  finas(r.m, [1.2, r.t / 2, r.t - 0.7], nome);
  for (const e of r.extras) { const bb = e.impressa.boundingBox(); finas(e.impressa, [bb.max[2] / 2], `${nome} ${e.nome}`); }
  // fixação
  r.lados.forEach((L, i) => {
    if (segura !== 'garra') {
      assert.ok(Math.abs(L.furo - L.fioD - 0.25) < 1e-9, `${nome}: folga do arame`);
      L.pts.forEach(([x, y], k) => {
        const fio = wasm.Manifold.cylinder(L.prof - 0.02 + L.alts[k], L.fioD / 2, L.fioD / 2, 24).translate([x, y, r.t - L.prof + 0.01]);
        livre(fio, r.m, `${nome}: arame ${k} da ${C.LADO[i]}`); fio.delete();
        assert.equal(L.cortes[k], Math.round(L.alts[k] + L.prof), `${nome}: corte do arame`);
      });
      return;
    }
    if (L.haste) {
      const h = L.haste, em = P.hasteEmPe(h.rod, h.zt - h.prof + 0.02, h.L - 0.02, h.off).rotate([0, 0, 180 + L.angG]).translate([L.x, L.y, 0]);
      livre(em, r.m, `${nome}: haste da ${C.LADO[i]} no furo em T`);
      assert.ok(h.L > 0 && h.L + 12 <= 250, `${nome}: haste de ${h.L} mm`);
      em.delete();
    } else {
      // cerquinha: a garra fica na parte em T da estaca, que vai até a altura da haste
      const ld = p.lados[i], rod = p.J[i].rod, g = P.garra3D({ estilo: 'coracao', pesc: ld.pesc, rod }, { off: L.estaca.off, faixa: 1.2, esp: 4.8, aperto: 1.05 * (rod === 5 ? 1.25 : 1) }), bb = g.boundingBox();
      const z0 = r.t + ld.garraH - bb.max[2] / 2;
      assert.ok(z0 >= L.estaca.inicioT - 1e-6, `${nome}: a garra da ${C.LADO[i]} fica abaixo do T da estaca`);
      assert.ok(Math.abs(L.estaca.topo - (r.t + ld.hasteH)) < 1e-6, `${nome}: topo da estaca`);
      g.delete();
    }
  });
  // encaixes novos: com a folga pedida e sem encostar
  for (const e of r.extras) livre(e.montada, r.m, `${nome}: ${e.nome} na base`);
  if (modelo === 'c_cerca') {
    assert.ok(Math.abs(r.info.rasgo.largura - (C.CERCA + 2 * C.FOLGA)) < 1e-9, `${nome}: folga do rasgo`);
    const cerca = r.extras[0].montada.boundingBox();
    assert.ok(Math.abs(cerca.min[2] - r.info.rasgo.fundo) < 1e-6, `${nome}: a cerca não chega ao fundo do rasgo`);
    assert.ok(Math.abs(cerca.min[1] - (r.info.rasgo.y + C.FOLGA)) < 1e-6, `${nome}: a cerca não fica no meio do rasgo`);
  }
  if (modelo === 'c_arco') {
    const [c0, c1, arco] = r.extras.map(e => e.montada);
    livre(c0, arco, `${nome}: coluna no arco`); livre(c1, arco, `${nome}: coluna no arco`);
    for (const c of [c0, c1]) assert.ok(Math.abs(c.boundingBox().min[2] - r.info.rasgoColuna.fundo) < 1e-6, `${nome}: a coluna não chega ao fundo do rasgo`);
    assert.ok(Math.abs(r.info.rasgoColuna.largura - 12 - 2 * C.FOLGA) < 1e-9 && Math.abs(r.info.rasgoColuna.espessura - 5 - 2 * C.FOLGA) < 1e-9, `${nome}: folga do rasgo da coluna`);
  }
  // as peças na mesa: dentro dos 180 mm e sem se encostarem
  if (!naoCabe) {
    const itens = [{ nome: 'base', m: r.m }, ...r.extras.map(e => ({ nome: e.nome, m: e.impressa }))];
    const mesas = C.arrumar(itens);
    assert.equal(mesas.reduce((s, ms) => s + ms.pecas.length, 0), itens.length, `${nome}: peça fora das mesas`);
    for (const ms of mesas) {
      const caixas = ms.pecas.map(q => q.m.boundingBox());
      for (const bb of caixas) assert.ok(bb.min[0] >= 1.9 && bb.min[1] >= 1.9 && bb.max[0] <= 178.1 && bb.max[1] <= 178.1 && Math.abs(bb.min[2]) < 1e-6, `${nome}: peça fora da mesa ${JSON.stringify(bb)}`);
      if (!ms.diagonal) for (let x = 0; x < caixas.length; x++) for (let y = x + 1; y < caixas.length; y++) {
        const A = caixas[x], B = caixas[y];
        assert.ok(A.max[0] <= B.min[0] + 1e-6 || B.max[0] <= A.min[0] + 1e-6 || A.max[1] <= B.min[1] + 1e-6 || B.max[1] <= A.min[1] + 1e-6, `${nome}: peças sobrepostas na mesa`);
      }
      ms.pecas.forEach(q => q.m.delete());
    }
  }
  console.log(`ok ${nome.padEnd(30)} base ${(r.info.base.W).toFixed(0)}×${(r.info.base.D).toFixed(0)}×${r.t} mm, ${vol(r.m).toFixed(0)} mm³${r.extras.length ? ' + ' + r.extras.map(e => e.nome).join(', ') : ''}${naoCabe ? ' · não cabe (avisado)' : ''}${r.avisos.length ? ' · ' + r.avisos.join(' ') : ''}`);
  r.m.delete(); r.contorno.delete(); r.extras.forEach(e => { e.montada.delete(); e.impressa.delete(); });
}

// posições: cada um no lugar pedido, virado, com a cerca e a borda na distância pedida
if (!soModelo) {
  const J = ['17\u201320', '12'].map(t => jt[t]), T = ['17\u201320', '12'], perto = (a, b, n) => assert.ok(Math.abs(a - b) < 1e-6, `${n}: ${a} ≠ ${b}`);
  const lugar = [{ cx: 40, frente: 10, giro: 30 }, { cx: 32, frente: -5, giro: 45 }];
  const a = C.montar(parametros('c_oval', T, 'garra', { lugar }));
  assert.deepEqual(a.erros, []);
  perto(a.lados[0].x, -40, 'x'); perto(a.lados[0].y, -10, 'y'); perto(a.lados[1].x, 32, 'x'); perto(a.lados[1].y, 5, 'y'); perto(a.info.dist, 72, 'distância');
  // a haste fica atrás do pescoço: quem vira para o centro tem a haste para o lado de fora
  perto(a.lados[0].haste.x, -40 - J[0].off * Math.sin(Math.PI / 6), 'haste'); perto(a.lados[0].haste.y, -10 + J[0].off * Math.cos(Math.PI / 6), 'haste');
  perto(a.lados[1].haste.x, 32 + J[1].off * Math.SQRT1_2, 'haste');
  // a garra gira em volta do pescoço sem virar o amigurumi
  const gg = C.montar(parametros('c_coracao', T, 'garra', { lugar: [{ giroGarra: 90 }, { giro: 20, giroGarra: -20 }] }));
  assert.deepEqual(gg.erros, []); perto(gg.lados[0].ang, 0, 'giro'); perto(gg.lados[0].haste.x, gg.lados[0].x - J[0].off, 'haste ao lado'); perto(gg.lados[0].haste.y, 0, 'haste ao lado'); perto(gg.lados[1].haste.x, gg.lados[1].x, 'haste atrás');
  // um pé à frente do outro
  const ps = C.montar(parametros('c_oval', T, 'pes', { lugar: [{ passo: 10 }, { passo: -8 }] }));
  perto(ps.lados[0].pts[0][1], -5, 'passo'); perto(ps.lados[0].pts[1][1], 5, 'passo'); perto(ps.lados[1].pts[0][1], 4, 'passo');
  const b = C.montar(parametros('c_oval', T, 'pes', { lugar: [{ giro: 90 }, { giro: -90 }] }));
  for (const L of b.lados) perto(L.pts[0][0], L.pts[1][0], 'pés em fila quando está de lado');
  assert.ok(b.lados[0].pts[0][1] > b.lados[0].pts[1][1] && b.lados[1].pts[0][1] > b.lados[1].pts[1][1], 'os dois olham para a direita: pé esquerdo atrás');
  for (const fundo of [30, 45, 60]) {
    const c = C.montar(parametros('c_cerca', T, 'garra', { fundo }));
    assert.deepEqual(c.erros, []); perto(c.extras[0].montada.boundingBox().min[1], fundo, 'frente da cerca');
    const d = C.montar(parametros('c_arco', T, 'pes', { fundo })), bb = d.extras[0].montada.boundingBox();
    perto((bb.min[1] + bb.max[1]) / 2, fundo, 'colunas do arco');
    for (const md of ['c_oval', 'c_coracao', 'c_deque']) {
      const m = C.montar(parametros(md, T, 'pes', { fundo }));
      for (const L of m.lados) { const f = m.contorno.intersect(new wasm.CrossSection([[[L.x - 0.5, 0], [L.x + 0.5, 0], [L.x + 0.5, 300], [L.x - 0.5, 300]]], 'NonZero')); assert.ok(f.bounds().max[1] >= fundo - 1e-3, `${md}: ${f.bounds().max[1]} mm atrás, pedidos ${fundo}`); }
    }
  }
  assert.ok(C.montar(parametros('c_cerca', T, 'garra', { fundo: 18 })).erros.some(x => /haste .* encosta na cerca/.test(x)), 'cerca em cima da haste avisa');
  assert.ok(C.montar(parametros('c_oval', T, 'garra', { lugar: [{ cx: 16, giro: -90 }, { cx: 14, giro: -90 }] })).erros.some(x => /encosta na haste/.test(x)), 'hastes que se cruzam avisam');
  const e = C.montar(parametros('c_cerca', T, 'garra', { estacas: true, lugar }));
  assert.ok(e.lados.every(L => L.estaca && L.y === 0 && L.ang === 0), 'nas estacas, sem avanço e sem giro');
  // o coração tem recorte em cima e ponta embaixo, e é simétrico
  const h = C.montar(parametros('c_coracao', T, 'pes')), bb = h.contorno.bounds(), larg = y => { const q = h.contorno.intersect(new wasm.CrossSection([[[-200, y - 0.1], [200, y - 0.1], [200, y + 0.1], [-200, y + 0.1]]], 'NonZero')); return q.area() / 0.2; };
  const H = bb.max[1] - bb.min[1], meio = h.contorno.intersect(new wasm.CrossSection([[[-0.5, -300], [0.5, -300], [0.5, 300], [-0.5, 300]]], 'NonZero')).bounds();
  assert.ok(bb.max[1] - meio.max[1] > 0.15 * H, 'recorte do coração'); assert.ok(larg(bb.min[1] + 0.1 * H) < 0.32 * (bb.max[0] - bb.min[0]), 'ponta do coração'); assert.ok(Math.abs(bb.max[0] + bb.min[0]) < 0.05, 'coração simétrico');
  console.log('ok posições, giro, distância até o fundo e coração');
}

// nomes: longos em duas linhas, caracteres que a fonte não tem, sem nomes
if (!soModelo) {
  const r1 = C.montar(parametros('c_oval', ['10', '10'], 'pes', { nomes: 'Maria Eduarda & João Guilherme' }));
  assert.equal(r1.info.texto.linhas, 2, 'nomes longos em duas linhas'); assert.deepEqual(r1.erros, []);
  const r2 = C.montar(parametros('c_coracao', ['12', '12'], 'pes', { nomes: 'Ana ♥ Bia', data: '' }));
  assert.ok(r2.avisos.some(x => /não tem “♥”/.test(x)), 'avisa o caractere que falta');
  const r3 = C.montar(parametros('c_deque', ['12', '12'], 'pes', { nomes: '', data: '' }));
  assert.equal(r3.info.texto, undefined); assert.equal(r3.topo, r3.t, 'sem nomes, sem tábua');
  const r4 = C.montar(parametros('c_oval', ['12', '12'], 'pes', { tampa: true }));
  assert.equal(r4.m.status(), 'NoError');
  assert.ok(r4.m.decompose().length > 1, 'furos cobertos (vazios fechados)');
  const r5 = C.montar(parametros('c_oval', ['17\u201320', '17\u201320'], 'garra', { tampa: true }));
  assert.equal(r5.m.status(), 'NoError');
  const r6 = C.montar(parametros('c_arco', ['30', '30'], 'pes', { lugar: [{ cx: 100 }, { cx: 100 }] }));
  assert.ok(r6.erros.some(x => /A base .* não cabe/.test(x) && /Diminuir a distância/.test(x)), 'base grande demais avisa e sugere');
  const v = (cx, x = {}) => ({ fundo: 30, lados: [{ cx, frente: 0, giro: 0 }, { cx, frente: 0, giro: 0 }], ...x });
  assert.equal(C.erro(v(30)), ''); assert.match(C.erro(v(5)), /distância/); assert.match(C.erro(v(30, { fundo: NaN })), /atrás/); assert.match(C.erro(v(30, { modelo: 'c_arco', arcoAlt: 10 })), /colunas/);
  assert.match(C.erro(v(30, { lados: [{ cx: 30, frente: 0, giro: 120 }, { cx: 30, frente: 0, giro: 0 }] })), /giro \(esquerda\)/);
  console.log('ok nomes, furos cobertos e avisos');
}
console.log(`\nsuportes para casal: ${casos} casos ok (${naoCabem} grandes demais para a mesa, com aviso) em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
