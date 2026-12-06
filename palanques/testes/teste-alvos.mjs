import { createRequire } from 'node:module';
import Module from 'manifold-3d';
import { writeFileSync } from 'node:fs';
import { analisar } from '../js/garra/fea-core.js';
const require = createRequire(import.meta.url);
const wasm = await Module(); wasm.setup();
require('../js/garra/pinca.js');
const P = globalThis.SinintPinca; P.init(wasm); P.usarSimulador(async (a, o) => analisar(a, o));
const casos = JSON.parse(process.argv[2]);
for (const c of casos) {
  const r = await P.afinar({ estilo: process.env.ESTILO || 'coracao', pesc: 12, rod: 4, off0: 19, offMax: 19, ...c });
  console.log(JSON.stringify(c), `moldura ${r.faixa.toFixed(2)} chapa ${r.esp.toFixed(2)} aperto ${r.aperto} F ${r.F.toFixed(2)} conic ${(r.conicidade||0).toFixed(4)} (${r.Fmin.toFixed(2)}-${r.Fmax.toFixed(2)}) sigma ${r.sigma.toFixed(1)} pior ${r.sigmaPior.toFixed(1)}`, r.avisos.join(' '));
}
