import { createRequire } from 'node:module';
import Module from 'manifold-3d';
const require = createRequire(import.meta.url);
const wasm = await Module(); wasm.setup();
require('../js/garra/pinca.js');
const P = globalThis.SinintPinca; P.init(wasm);
for (const rod of [4, 5]) {
  const h = P.hasteDeitada(rod, 129), bb = h.boundingBox();
  const e = P.hasteEmPe(rod, 0, 50, 19), f = P.furoT(rod, 16, 12, 19, false), ft = P.furoT(rod, 16, 12, 19, true);
  console.log(`haste ${rod}: deitada vol ${h.volume().toFixed(1)} ${bb.max.map((v, i) => (v - bb.min[i]).toFixed(2)).join('×')} gênero ${h.genus()} | em pé vol ${e.volume().toFixed(1)} | furo vol ${f.volume().toFixed(1)} tampado ${ft.volume().toFixed(1)}`);
  // a haste em pé (sem folga) tem que caber no furo
  const dentro = e.translate([0, 0, 4]).subtract(f).volume();
  console.log(`  sobra da haste fora do furo (deve ser só acima do topo): ${dentro.toFixed(2)} mm³`);
}
