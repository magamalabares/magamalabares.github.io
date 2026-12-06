// Testa o desenho e o ajuste da garra no Node, com o mesmo manifold do navegador.
// Uso: node testes/testar-pinca.mjs [pescoço] [off]   (precisa de: npm i manifold-3d)
import { createRequire } from 'node:module';
import Module from 'manifold-3d';
import { analisar } from '../js/garra/fea-core.js';
const require = createRequire(import.meta.url);
const wasm = await Module(); wasm.setup();
require('../js/garra/pinca.js');
const P = globalThis.SinintPinca;
P.init(wasm);
P.usarSimulador(async (aneis, op) => analisar(aneis, op));
const pesc = +(process.argv[2] || 12), off = +(process.argv[3] || 19), estilos = (process.argv[4] || 'coracao,lisa').split(',');
for (const estilo of estilos) {
  const t0 = Date.now();
  const r = await P.afinar({ estilo, pesc, rod: +(process.argv[5] || 4), off0: off, offMax: off + 6 });
  const g = P.garra3D({ estilo, pesc, rod: +(process.argv[5] || 4) }, r);
  const bb = g.boundingBox();
  console.log(`${estilo}: pescoço ${pesc}, haste a ${r.off} mm -> moldura ${r.faixa.toFixed(2)} mm, chapa ${r.esp.toFixed(2)} mm, aperto ${r.aperto}, ` +
    `força ${r.F.toFixed(2)} N (${r.Fmin.toFixed(2)}–${r.Fmax.toFixed(2)}), tensão ${r.sigma.toFixed(1)} MPa (pior ${r.sigmaPior.toFixed(1)}), ` +
    `3D ${g.volume().toFixed(1)} mm³, gênero ${g.genus()}, ${bb.max.map((v, i) => (v - bb.min[i]).toFixed(1)).join('×')} mm, ${((Date.now() - t0) / 1000).toFixed(1)} s` +
    (r.avisos.length ? ' | ' + r.avisos.join(' ') : ''));
}
