// Compara o suporte 3 pinos com as peças originais (cachorro: 60 e 80 mm, pinos de 3 e 6 cm) e testa outras medidas.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
const require = createRequire(import.meta.url);
const wasm = await Module(); wasm.setup();
require('../js/suporte.js');
const S = globalThis.SinintSuporte; S.init(wasm);
const perto = (a, b, t, o) => assert.ok(Math.abs(a - b) <= t, `${o}: ${a} e devia ser ${b}`);
const tam = m => { const b = m.boundingBox(); return b.max.map((v, i) => v - b.min[i]); };

const cao = { vao: 60, dist: 80, pata: 30, corpo: 60 };
const base = S.base(cao), pinos = S.pinos(cao);
[120, 120, 7].forEach((v, i) => perto(tam(base)[i], v, 0.02, 'base, eixo ' + i));
[27, 74.6, 4.25].forEach((v, i) => perto(tam(pinos)[i], v, 0.02, 'pinos, eixo ' + i));
perto(pinos.volume(), 361.1 * 2 + 1076.9, 9, 'volume dos pinos');
perto(base.volume(), 45329, 200, 'volume da base');   // a original tem o selo gravado (~120 mm³)
assert.equal(pinos.decompose().length, 3);

for (const p of [cao, { vao: 15, dist: 15, pata: 12, corpo: 12 }, { vao: 30, dist: 40, pata: 20, corpo: 45 }, { vao: 90, dist: 30, pata: 25, corpo: 150 }, { vao: 20, dist: 130, pata: 30, corpo: 60 }]) {
  assert.equal(S.erro(p), '', JSON.stringify(p));
  const b = S.base(p), l = S.lugares(p.vao, p.dist), P = S.pinosEmPe(p);
  assert.equal(b.status(), 'NoError'); assert.equal(b.decompose().length, 1); assert.equal(b.genus(), 0);
  perto(l.patas[1][0] - l.patas[0][0], p.vao, 1e-9, 'vão'); perto(l.patas[0][1] - l.corpo[1], p.dist, 1e-9, 'distância');
  P.forEach((q, k) => { perto(q.intersect(b).volume(), 0, 1e-6, 'o pino entra livre'); perto(q.boundingBox().max[2], S.TOPO + (k < 2 ? p.pata : p.corpo), 0.01, 'altura do pino'); });
}
assert.match(S.erro({ ...cao, vao: 150, dist: 150 }), /não cabe/);
assert.match(S.erro({ ...cao, vao: NaN }), /patas/);
console.log('suporte 3 pinos: ok | base', base.volume().toFixed(0), 'mm³ | pinos', pinos.volume().toFixed(1), 'mm³');
