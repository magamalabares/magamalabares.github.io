// Testes do Nº 6 · Gerador de cílios. Rodam no Node 22+, sem instalar nada:
//   node cilios/testes/testar.js
// conferencia.json veio da referência em Python (ferramentas/cilios_ref.py).
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const PASTA = path.join(__dirname, "..");
for (const f of ["js/vendor/manifold-wasm.js", "js/vendor/manifold.js"]) {
  vm.runInThisContext(fs.readFileSync(path.join(PASTA, f), "utf8"), { filename: f });
}
const G = require("../js/geometria.js");
const conferencia = JSON.parse(fs.readFileSync(path.join(__dirname, "conferencia.json"), "utf8"));

let falhas = 0, total = 0;
function caso(nome, fn) {
  total++;
  try { const info = fn(); console.log("ok   " + nome + (info ? "  " + info : "")); }
  catch (e) { falhas++; console.log("FALHA " + nome + "\n      " + e.message); }
}
const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a.toFixed(4)} ≠ ${b} (tolerância ${tol})`);
const pertoRel = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg}: ${a.toFixed(3)} ≠ ${b} (tolerância ${rel * 100}%)`);
const modelo = id => G.MODELOS.find(m => m.id === id);

(async () => {
  const M = await globalThis.ManifoldModule({ wasmBinary: Buffer.from(globalThis.MANIFOLD_WASM, "base64"), locateFile: f => f });
  M.setup();

  // ---------- Conferência com a referência: olho de 12 mm (haste 4,5) e de 10 mm (haste 4) ----------
  caso("os 6 modelos aprovados", () => {
    assert.deepStrictEqual(G.MODELOS.map(m => m.id),
      ["classico-arco", "classico-redondo", "dois-arco", "dois-redondo", "leque-arco", "leque-redondo"]);
  });

  for (const olho of [12, 10]) for (const m of G.MODELOS) {
    const chave = `${m.id}-olho${olho}`;
    caso(chave, () => {
      const ref = conferencia[chave];
      assert.ok(ref, "sem referência em conferencia.json");
      const [d, e] = G.par(M, { ...m.p, olho_d: ref.olho_d, haste_d: ref.haste_d });
      try {
        const area = d.peca.area();
        pertoRel(area, ref.area_peca_mm2, 0.015, "área da peça");
        pertoRel(d.visivel.area(), ref.area_visivel_mm2, 0.015, "área visível");
        const { min, max } = d.peca.bounds();
        [min[0], min[1], max[0], max[1]].forEach((v, i) => perto(v, ref.caixa_peca_mm[i], 0.1, `caixa[${i}]`));
        const sd = M.Manifold.extrude(d.peca, ref.espessura), se = M.Manifold.extrude(e.peca, ref.espessura);
        const vol = sd.volume() + se.volume();
        pertoRel(vol, ref.volume_par_mm3, 0.015, "volume do par");
        sd.delete(); se.delete();
        const conf = G.conferirPeca(M, d.peca, d.p);
        assert.ok(conf.inteira, "a peça saiu em mais de um polígono");
        assert.strictEqual(conf.inteira ? 1 : 0, ref.pecas, "número de peças");
        assert.ok(conf.temFuro, "sem o furo da haste");
        const confE = G.conferirPeca(M, e.peca, d.p);
        assert.ok(confE.inteira && confE.temFuro, "o esquerdo não saiu inteiro e com furo");
        return `${area.toFixed(3)} mm² (ref. ${ref.area_peca_mm2}) · par ${vol.toFixed(2)} mm³ (ref. ${ref.volume_par_mm3}) · ${conf.furos} furo`;
      } finally {
        [d.peca, d.visivel, e.peca, e.visivel].forEach(x => x.delete());
      }
    });
  }
  caso("todas as referências foram conferidas", () => {
    const vistos = new Set([12, 10].flatMap(o => G.MODELOS.map(m => `${m.id}-olho${o}`)));
    assert.deepStrictEqual(Object.keys(conferencia).filter(k => !vistos.has(k)), []);
  });

  // ---------- Regras ----------
  caso("nenhum cílio passa da ponta do traço menos a folga", () => {
    for (const olho of [8, 10, 12, 14, 16, 18]) for (const m of G.MODELOS) {
      const d = G.cilio(M, { ...m.p, olho_d: olho });
      for (const c of d.cilios) assert.ok(c.xMax <= d.xLim + 1e-9, `${m.id} olho ${olho}: cílio em x = ${c.xMax.toFixed(3)} > ${d.xLim.toFixed(3)}`);
      d.peca.delete(); d.visivel.delete();
    }
  });

  caso("cílio que passaria da ponta gira até 40° e depois encurta", () => {
    const d = G.cilio(M, { ...modelo("classico-arco").p, cilios: [[0.79, 0, 6]] });
    const [c] = d.cilios;
    assert.strictEqual(c.giro, 40, "giro");
    assert.ok(c.comprimento < 6 && c.comprimento >= 0.8 - 1e-9, `comprimento ${c.comprimento}`);
    d.peca.delete(); d.visivel.delete();
  });

  caso("escalar: desenho acompanha o olho; haste, folga e recuo não", () => {
    const p = modelo("classico-arco").p;
    const q = G.escalar({ ...p, olho_d: 18 });
    perto(q.cil_base, p.cil_base * 1.5, 1e-9, "cil_base");
    perto(q.cilios[1][2], p.cilios[1][2] * 1.5, 1e-9, "comprimento do cílio");
    assert.strictEqual(q.cilios[1][1], p.cilios[1][1], "direção do cílio não escala");
    for (const k of ["haste_d", "folga_furo", "base_recuo"]) assert.strictEqual(q[k], p[k], k);
    const pequeno = G.escalar({ ...p, olho_d: 6 });
    assert.strictEqual(pequeno.arco_larg, 1.0, "largura mínima da pálpebra");
    assert.strictEqual(pequeno.cil_base, 0.9, "largura mínima na raiz do cílio");
    assert.deepStrictEqual(G.escalar({ ...p, olho_d: 12 }), { ...p, olho_d: 12 }, "olho de 12 mm fica como está");
  });

  caso("furo: haste/2 + folga, em qualquer olho", () => {
    for (const [olho, haste, folga] of [[12, 4.5, 0.2], [10, 4, 0.3], [16, 6, 0.1]]) {
      const d = G.cilio(M, { ...modelo("dois-redondo").p, olho_d: olho, haste_d: haste, folga_furo: folga });
      const furo = d.peca.toPolygons().filter(a => G.areaAnel(a) < 0);
      assert.strictEqual(furo.length, 1, "um furo");
      const r = haste / 2 + folga;
      pertoRel(-G.areaAnel(furo[0]), Math.PI * r * r, 0.002, `área do furo (olho ${olho})`);
      d.peca.delete(); d.visivel.delete();
    }
  });

  caso("atalhos de olho (8 a 18 mm, haste 4,5): todos os modelos saem inteiros e com furo", () => {
    for (const olho of [8, 10, 12, 14, 16, 18]) for (const m of G.MODELOS) {
      const d = G.cilio(M, { ...m.p, olho_d: olho });
      const conf = G.conferirPeca(M, d.peca, d.p);
      assert.ok(conf.inteira && conf.temFuro, `${m.id} olho ${olho}`);
      d.peca.delete(); d.visivel.delete();
    }
  });

  caso("o esquerdo é o espelho do direito", () => {
    const [d, e] = G.par(M, modelo("leque-arco").p);
    const a = d.peca.bounds(), b = e.peca.bounds();
    perto(b.min[0], -a.max[0], 1e-9, "x mínimo"); perto(b.max[0], -a.min[0], 1e-9, "x máximo");
    perto(b.min[1], a.min[1], 1e-9, "y"); perto(e.peca.area(), d.peca.area(), 1e-9, "área");
    [d.peca, d.visivel, e.peca, e.visivel].forEach(x => x.delete());
  });

  // ---------- Mesa ----------
  caso("mesa: 4 mm entre as peças, dentro de 180 × 180", () => {
    const [d, e] = G.par(M, modelo("classico-arco").p);
    for (const pares of [1, 3, 12, 40]) {
      const { pecas, mesa } = G.mesa(G.caixaDe(d.peca), G.caixaDe(e.peca), pares);
      assert.ok(mesa.cabe, `${pares} pares deviam caber`);
      assert.strictEqual(pecas.length, 2 * pares);
      const r = pecas.map(q => ({ x0: q.pos[0], y0: q.pos[1], x1: q.pos[0] + q.caixa.l, y1: q.pos[1] + q.caixa.a }));
      for (const a of r) assert.ok(a.x0 >= -1e-9 && a.y0 >= -1e-9 && a.x1 <= 180 + 1e-9 && a.y1 <= 180 + 1e-9, "fora da mesa");
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
        const a = r[i], b = r[j];
        assert.ok(Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1) >= 4 - 1e-6, `peças ${i} e ${j} com menos de 4 mm`);
      }
    }
    assert.ok(!G.mesa(G.caixaDe(d.peca), G.caixaDe(e.peca), 200).mesa.cabe, "200 pares não cabem");
    [d.peca, d.visivel, e.peca, e.visivel].forEach(x => x.delete());
  });

  caso("mesa gerada: STL no lugar da prévia, volume dos pares somado", () => {
    const [d, e] = G.par(M, modelo("dois-arco").p);
    const r = G.gerarMesa(M, d.peca, e.peca, 5, 0.8);
    const bb = r.solido.boundingBox();
    perto(bb.min[0], r.mesa.x0, 0.01, "x0"); perto(bb.max[0], r.mesa.x0 + r.mesa.largura, 0.01, "x1");
    perto(bb.min[1], r.mesa.y0, 0.01, "y0"); perto(bb.max[1], r.mesa.y0 + r.mesa.altura, 0.01, "y1");
    perto(bb.min[2], 0, 1e-9, "z0"); perto(bb.max[2], 0.8, 1e-9, "espessura");
    pertoRel(r.solido.volume(), 5 * 0.8 * (d.peca.area() + e.peca.area()), 1e-6, "volume");
    const partes = r.solido.decompose();
    assert.strictEqual(partes.length, 10, "10 peças");
    partes.forEach(x => x.delete());
    const bin = G.stl(r.solido);
    assert.strictEqual(bin.length, 84 + r.solido.numTri() * 50, "tamanho do STL");
    assert.strictEqual(new DataView(bin.buffer).getUint32(80, true), r.solido.numTri(), "triângulos no STL");
    r.solido.delete();
    [d.peca, d.visivel, e.peca, e.visivel].forEach(x => x.delete());
  });

  caso(".zip com CRC certo", () => {
    assert.strictEqual(G.crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
    const z = G.zip([{ nome: "LEIA-ME.txt", dados: "olá" }]);
    assert.strictEqual(new DataView(z.buffer).getUint32(0, true), 0x04034b50);
    assert.strictEqual(new DataView(z.buffer).getUint32(z.length - 22, true), 0x06054b50);
  });

  console.log(`\n${total - falhas}/${total} ok`);
  process.exit(falhas ? 1 : 0);
})();
