// Compara o simulador JS com as contas feitas em Python (scikit-fem, malha bem fina).
// Uso: node testes/validar-fea.mjs
import { readFileSync } from 'node:fs';
import { analisar } from '../js/garra/fea-core.js';
const ref = JSON.parse(readFileSync(new URL('./referencia-python.json', import.meta.url)));
let ok = true;
for (const [nome, c] of Object.entries(ref)) {
  for (const h of (process.argv[2] ? [+process.argv[2]] : [0.22])) {
    const r = analisar(c.half, { s: c.s, y0: c.contact[0], y1: c.contact[1], h, hb: process.argv[3] ? +process.argv[3] : 0.07 });
    const dk = 100 * (r.k / c.k - 1), dv = 100 * (r.vmPorN / c.vm_per_N - 1);
    const passa = Math.abs(dk) <= 5 && Math.abs(dv) <= 8;
    ok &&= passa;
    console.log(`${nome.padEnd(9)} h=${h}: k ${r.k.toFixed(3)} (Python ${c.k.toFixed(3)}, ${dk >= 0 ? '+' : ''}${dk.toFixed(1)}%)  tensão/N ${r.vmPorN.toFixed(2)} (Python ${c.vm_per_N.toFixed(2)}, ${dv >= 0 ? '+' : ''}${dv.toFixed(1)}%)  F ${r.Faplicada.toFixed(3)}  ${r.nos} nós, ${r.ms} ms ${passa ? 'OK' : 'FORA'}`);
  }
}
process.exit(ok ? 0 : 1);
