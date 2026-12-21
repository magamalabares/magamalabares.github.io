// Testes do Nº 12 · Gerador de óculos. Rodam no Node 22+, sem instalar nada:
//   node oculos/testes/testar.js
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

let falhas = 0, total = 0;
function caso(nome, fn) {
  total++;
  try { const info = fn(); console.log("ok   " + nome + (info ? "  " + info : "")); }
  catch (e) { falhas++; console.log("FALHA " + nome + "\n      " + e.message); }
}
const OLHOS = [6, 8, 10, 12, 14, 16, 18];

// Lê um .zip sem compressão: { nome: Uint8Array }, conferindo o CRC de cada arquivo.
function lerZip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), out = {};
  let o = 0;
  while (dv.getUint32(o, true) === 0x04034b50) {
    const crc = dv.getUint32(o + 14, true), tam = dv.getUint32(o + 18, true), n = dv.getUint16(o + 26, true), x = dv.getUint16(o + 28, true);
    const nome = new TextDecoder().decode(buf.subarray(o + 30, o + 30 + n));
    const dados = buf.subarray(o + 30 + n + x, o + 30 + n + x + tam);
    assert.strictEqual(G.crc32(dados), crc, `CRC de ${nome}`);
    out[nome] = dados;
    o += 30 + n + x + tam;
  }
  return out;
}

(async () => {
  const M = await globalThis.ManifoldModule({ wasmBinary: Buffer.from(globalThis.MANIFOLD_WASM, "base64"), locateFile: f => f });
  M.setup();

  caso("os 4 modelos", () => {
    assert.deepStrictEqual(G.MODELOS.map(m => m.id), ["redonda", "gatinho", "retangular", "panto"]);
  });

  // ---------- Padrões de cada modelo, para cada olho ----------
  for (const m of G.MODELOS) for (const hastes of [true, false]) {
    caso(`${m.id} ${hastes ? "com" : "sem"} hastes, olhos de ${OLHOS[0]} a ${OLHOS[OLHOS.length - 1]} mm`, () => {
      const notas = [];
      for (const olho of OLHOS) {
        const p = { ...G.padrao(m.id, olho), hastes };
        const r = G.oculos(M, p);
        try {
          const i = r.info;
          assert.ok(i.inteira, `olho ${olho}: a armação saiu em mais de uma peça`);
          assert.ok(i.folgaOlho >= 0.5, `olho ${olho}: o aro fica a ${i.folgaOlho.toFixed(2)} mm do olho`);
          assert.ok(i.vaoLentes >= 0.8, `olho ${olho}: as lentes ficam a ${i.vaoLentes.toFixed(2)} mm`);
          // parede mínima de cerca de 1 mm: comida 0,49 mm de cada lado, a armação continua inteira
          const fina = r.armacao.offset(-0.49, "Round"), partes = fina.decompose();
          assert.strictEqual(partes.length, 1, `olho ${olho}: há trecho com menos de 1 mm de largura`);
          partes.forEach(x => x.delete()); fina.delete();
          assert.strictEqual(!!r.haste, hastes, "haste");
          if (hastes) {
            const furos = r.armacao.toPolygons().filter(a => G.areaAnel(a) < 0);
            assert.strictEqual(furos.length, 4, `olho ${olho}: esperava 2 janelas e 2 furos, achou ${furos.length} buracos`);
            const ph = r.haste.decompose(); assert.strictEqual(ph.length, 1, "a haste saiu em mais de uma peça"); ph.forEach(x => x.delete());
          }
          if (olho === 12) notas.push(`${i.caixa.l.toFixed(1)} × ${i.caixa.a.toFixed(1)} mm, olho a ${i.folgaOlho.toFixed(2)} mm do aro`);
        } finally { r.armacao.delete(); if (r.haste) r.haste.delete(); }
      }
      return notas.join("");
    });
  }

  // ---------- Encaixe da haste ----------
  caso("a espiga cabe no furo com a folga pedida e não passa da frente", () => {
    for (const espessura of [1.2, 1.6, 2]) for (const folga of [0, 0.15, 0.3]) {
      const r = G.oculos(M, { ...G.padrao("redonda", 12), espessura, folga });
      const [fl, fa] = r.info.furo, ch = r.info.caixaHaste;
      assert.ok(Math.abs(fl - (espessura + 2 * folga)) < 1e-9, "largura do furo");
      assert.ok(Math.abs(fa - (G.ESPIGA_ALT + 2 * folga)) < 1e-9, "altura do furo");
      assert.ok(Math.abs(-ch.x0 - (espessura - 0.2)) < 1e-6, `espiga de ${(-ch.x0).toFixed(2)} mm na armação de ${espessura} mm`);
      assert.ok(Math.abs(ch.a - G.HASTE_ALT) < 1e-6, "a haste encosta atrás da armação com 2,4 mm de altura");
      r.armacao.delete(); r.haste.delete();
    }
  });

  caso("a haste acompanha o comprimento pedido", () => {
    for (const L of [6, 22, 40]) {
      const r = G.oculos(M, { ...G.padrao("panto", 12), haste_comp: L });
      const ch = r.info.caixaHaste;
      assert.ok(Math.abs(ch.x1 - (L + 0.6)) < 0.05, `ponta em ${ch.x1.toFixed(2)} para ${L} mm`);
      r.armacao.delete(); r.haste.delete();
    }
  });

  // ---------- Regras que a página confere ----------
  caso("lentes que se encostam e aro que encosta no olho são apontados", () => {
    const a = G.oculos(M, { ...G.padrao("redonda", 12), distancia: 20 });
    assert.ok(a.info.vaoLentes < 0.8, "lentes encostadas");
    a.armacao.delete(); a.haste.delete();
    const b = G.oculos(M, { ...G.padrao("redonda", 12), lente: 14 });
    assert.ok(b.info.folgaOlho < 0.5, "aro no olho");
    b.armacao.delete(); b.haste.delete();
  });

  // ---------- Mesa ----------
  caso("mesa da A1 mini: peças dentro de 180 × 180 mm, sem se tocar", () => {
    const r = G.oculos(M, G.padrao("gatinho", 12));
    let maxCabe = 0;
    for (let n = 1; n <= 30; n++) {
      const arr = G.mesa(r.info.caixa, r.info.caixaHaste, n);
      if (!arr.mesa.cabe) break;
      maxCabe = n;
      const cx = arr.pecas.map(q => [q.canto[0], q.canto[1], q.canto[0] + q.caixa.l, q.canto[1] + q.caixa.a]);
      for (const c of cx) assert.ok(c[0] >= -1e-9 && c[1] >= -1e-9 && c[2] <= 180 + 1e-9 && c[3] <= 180 + 1e-9, `n = ${n}: peça fora da mesa`);
      for (let i = 0; i < cx.length; i++) for (let j = i + 1; j < cx.length; j++) {
        const [a, b] = [cx[i], cx[j]];
        const separadas = a[2] + G.VAO_MM - 1e-6 <= b[0] || b[2] + G.VAO_MM - 1e-6 <= a[0] || a[3] + G.VAO_MM - 1e-6 <= b[1] || b[3] + G.VAO_MM - 1e-6 <= a[1];
        assert.ok(separadas, `n = ${n}: peças ${i} e ${j} a menos de ${G.VAO_MM} mm`);
      }
    }
    r.armacao.delete(); r.haste.delete();
    assert.ok(maxCabe >= 6, `só cabem ${maxCabe} óculos`);
    return `cabem até ${maxCabe} óculos gatinho de olho 12 mm`;
  });

  // ---------- Arquivos ----------
  caso("3MF e STL: uma peça por objeto, mesmo volume, dentro da mesa", () => {
    const esp = 1.6, n = 3;
    const r = G.oculos(M, G.padrao("panto", 12));
    const m = G.pecasNaMesa(M, r.armacao, r.haste, n, esp);
    assert.strictEqual(m.pecas.length, 3 * n);
    const vol = m.pecas.reduce((s, q) => s + q.solido.volume(), 0);
    const volEsperado = n * (r.armacao.area() + 2 * r.haste.area()) * esp;
    assert.ok(Math.abs(vol - volEsperado) / volEsperado < 1e-6, "volume");
    for (const q of m.pecas) {
      const { min, max } = q.solido.boundingBox();
      assert.ok(min[0] >= -1e-6 && min[1] >= -1e-6 && max[0] <= 180 + 1e-6 && max[1] <= 180 + 1e-6, `${q.nome} fora da mesa`);
      assert.ok(Math.abs(min[2]) < 1e-9 && Math.abs(max[2] - esp) < 1e-6, `${q.nome}: altura`);
      assert.strictEqual(q.solido.genus() >= 0, true);
    }
    const arq = lerZip(G.tresMF(m.pecas, "teste"));
    assert.deepStrictEqual(Object.keys(arq).sort(), ["3D/3dmodel.model", "[Content_Types].xml", "_rels/.rels"]);
    const xml = new TextDecoder().decode(arq["3D/3dmodel.model"]);
    assert.strictEqual((xml.match(/<object /g) || []).length, 3 * n, "objetos no 3MF");
    assert.strictEqual((xml.match(/<item /g) || []).length, 3 * n, "itens no 3MF");
    const tris = m.pecas.reduce((s, q) => s + q.solido.numTri(), 0);
    assert.strictEqual((xml.match(/<triangle /g) || []).length, tris, "triângulos no 3MF");
    const stl = G.stl(m.pecas.map(q => q.solido));
    assert.strictEqual(new DataView(stl.buffer).getUint32(80, true), tris, "triângulos no STL");
    assert.strictEqual(stl.length, 84 + 50 * tris);
    m.pecas.forEach(q => q.solido.delete()); r.armacao.delete(); r.haste.delete();
    return `${tris} triângulos`;
  });

  console.log(`\n${total - falhas} de ${total} casos ok`);
  process.exit(falhas ? 1 : 0);
})();
