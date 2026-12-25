// Testes do Nº 5 · Gerador de carinhas. Rodam no Node 22+, sem instalar nada:
//   node carinhas/testes/testar.js
// Depois de mudar carinhas.json, atualize a cópia que a página carrega:
//   node carinhas/testes/testar.js --atualizar-dados
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const PASTA = path.join(__dirname, "..");
const ler = f => fs.readFileSync(path.join(PASTA, f), "utf8");
const json = JSON.parse(ler("carinhas.json"));

if (process.argv.includes("--atualizar-dados")) {
  fs.writeFileSync(path.join(PASTA, "js/dados.js"),
    "// Cópia de ../carinhas.json para a página abrir sem servidor. Gerado por testes/testar.js --atualizar-dados.\n" +
    "globalThis.CARINHAS_DADOS = " + JSON.stringify(json) + ";\n");
  console.log("js/dados.js atualizado.");
  process.exit(0);
}

for (const f of ["js/dados.js", "js/vendor/manifold-wasm.js", "js/vendor/manifold.js"]) {
  vm.runInThisContext(ler(f), { filename: f });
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

(async () => {
  const M = await globalThis.ManifoldModule({ wasmBinary: Buffer.from(globalThis.MANIFOLD_WASM, "base64"), locateFile: f => f });
  M.setup();

  caso("js/dados.js é igual a carinhas.json", () => {
    assert.ok(JSON.stringify(globalThis.CARINHAS_DADOS) === JSON.stringify(json), "rode: node carinhas/testes/testar.js --atualizar-dados");
  });

  // ---------- Conferência no tamanho base, camada de 0,2 mm ----------
  const vistos = new Set();
  for (const c of json.carinhas) {
    const solidos = G.gerarCarinha(M, c, c.largura_base_mm, 0.2);
    for (const [cor, s] of Object.entries(solidos)) {
      const chave = `${c.id}-${cor}`;
      vistos.add(chave);
      caso(chave, () => {
        const ref = conferencia[chave];
        assert.ok(ref, "sem referência em conferencia.json");
        const vol = s.volume();
        assert.ok(Math.abs(vol - ref.volume_mm3) <= ref.volume_mm3 * 0.01,
          `volume: ${vol.toFixed(2)} mm³ ≠ ${ref.volume_mm3} mm³ (tolerância 1%)`);
        const { min, max } = s.boundingBox();
        ["x", "y", "z"].forEach((eixo, i) => perto(max[i] - min[i], ref.dimensoes_mm[i], 0.05, `dimensão ${eixo}`));
        const partes = s.decompose();
        assert.strictEqual(partes.length, ref.pecas, "número de peças");
        partes.forEach(p => p.delete());
        const d = [0, 1, 2].map(i => (max[i] - min[i]).toFixed(2)).join(" × ");
        return `${vol.toFixed(2)} mm³ (ref. ${ref.volume_mm3}) · ${d} mm · ${partes.length} peça(s)`;
      });
      s.delete();
    }
  }
  caso("todas as referências foram geradas", () => {
    const faltam = Object.keys(conferencia).filter(k => !vistos.has(k));
    assert.deepStrictEqual(faltam, []);
  });

  // ---------- Regras ----------
  const coelho = json.carinhas.find(c => c.id === "coelho");
  const lingua = coelho.pecas.find(p => p.encaixe);

  caso("língua: folga de 0,15 mm em qualquer tamanho", () => {
    for (const largura of [coelho.largura_base_mm, 25, 45]) {
      const s = G.escalaDe(coelho, largura);
      const vao = new M.CrossSection(G.aneis(lingua.encaixe.poligonos, s), "Positive");
      const l = vao.offset(-0.15, "Round");
      const devolta = l.offset(0.15, "Round");
      perto(devolta.area() / vao.area(), 1, 0.005, `área do vão a ${largura} mm`);
      [vao, l, devolta].forEach(x => x.delete());
    }
  });

  // Vale para qualquer quantidade de peças com encaixe na mesma carinha (língua do coelho, 4 brilhos...).
  const comEncaixe = json.carinhas.flatMap(c => c.pecas.filter(p => p.encaixe).map(peca => ({ c, peca })));

  caso("encaixes: cada peça é o próprio vão recuado pela folga, em qualquer tamanho", () => {
    assert.ok(comEncaixe.length >= 5, "esperava a língua e os 4 brilhos");
    for (const { c, peca } of comEncaixe) for (const fator of [1, 1.5, 2]) {
      const largura = c.largura_base_mm * fator, s = G.escalaDe(c, largura);
      const folga = peca.encaixe.folga_mm ?? json.regras.folga_encaixe_mm;
      const r = G.gerarCarinha(M, c, largura, 0.2, p => p === peca);
      const solido = r[peca.cor];
      const corte = solido.slice(0.1);
      const vao = new M.CrossSection(G.aneis(peca.encaixe.poligonos, s), "Positive");
      const esperado = vao.offset(-folga, "Round");
      perto(corte.area(), esperado.area(), esperado.area() * 0.005, `${c.id} · ${peca.peca} a ${largura.toFixed(1)} mm: área`);
      // Folga igual em toda a volta: devolvida a folga, a peça volta a ser o vão.
      const devolta = corte.offset(folga, "Round"), sobra = vao.subtract(devolta), fora = devolta.subtract(vao);
      assert.ok(sobra.area() < vao.area() * 0.005 && fora.area() < vao.area() * 0.005, `${c.id} · ${peca.peca}: folga desigual`);
      const partes = solido.decompose();
      assert.strictEqual(partes.length, 1, `${c.id} · ${peca.peca}: uma peça só`);
      partes.forEach(p => p.delete());
      [corte, vao, esperado, devolta, sobra, fora].forEach(x => x.delete());
      Object.values(r).forEach(x => x.delete());
    }
  });

  caso("encaixes: a peça cabe no vão e fica rente ao topo da peça de fora", () => {
    for (const { c, peca } of comEncaixe) {
      const vao = new M.CrossSection(peca.encaixe.poligonos.flat(), "Positive");
      const anfitria = c.pecas.find(p => !p.encaixe && p.niveis.some(n => {
        const cs = new M.CrossSection(n.poligonos.flat(), "Positive"), x = cs.intersect(vao), a = x.area();
        cs.delete(); x.delete();
        return a > vao.area() * 0.99;
      }));
      assert.ok(anfitria, `${c.id} · ${peca.peca}: nenhuma peça tem fundo debaixo do vão`);
      const topo = Math.max(...anfitria.niveis.map(n => n.camadas));
      const fundo = Math.min(...anfitria.niveis.map(n => n.camadas));
      const nivelTopo = anfitria.niveis.find(n => n.camadas === topo);
      const csTopo = new M.CrossSection(nivelTopo.poligonos.flat(), "Positive"), dentro = csTopo.intersect(vao);
      assert.ok(dentro.area() < vao.area() * 0.001, `${c.id} · ${peca.peca}: o vão não está aberto no nível de cima de ${anfitria.peca}`);
      const camadas = Math.max(...peca.niveis.map(n => n.camadas));
      assert.strictEqual(fundo + camadas, topo, `${c.id} · ${peca.peca}: fundo ${fundo} + peça ${camadas} ≠ topo ${topo} camadas`);
      [vao, csTopo, dentro].forEach(x => x.delete());
    }
  });

  caso("língua gerada no tamanho base bate com a do desenho", () => {
    const s = G.gerarCarinha(M, coelho, coelho.largura_base_mm, 0.2);
    const desenho = new M.CrossSection(lingua.niveis[0].poligonos.flat(), "Positive");
    perto(s.rosa.volume() / 0.4, desenho.area(), desenho.area() * 0.01, "área da língua");
    desenho.delete(); s.preto.delete(); s.rosa.delete();
  });

  caso("medidas da prévia batem com o STL", () => {
    for (const c of json.carinhas) for (const largura of [c.largura_base_mm, 45]) {
      const s = G.gerarCarinha(M, c, largura, 0.2);
      for (const [cor, m] of Object.entries(s)) {
        const cx = G.caixa(c, largura, cor), { min, max } = m.boundingBox();
        perto(cx.x0, min[0], 0.05, `${c.id}-${cor} a ${largura} mm, x0`); perto(cx.x1, max[0], 0.05, `${c.id}-${cor}, x1`);
        perto(cx.y0, min[1], 0.05, `${c.id}-${cor} a ${largura} mm, y0`); perto(cx.y1, max[1], 0.05, `${c.id}-${cor}, y1`);
        m.delete();
      }
    }
  });

  caso("altura dos níveis é camadas × camada", () => {
    const s = G.gerarCarinha(M, coelho, 30, 0.12);
    const { min, max } = s.preto.boundingBox();
    perto(max[2] - min[2], 4 * 0.12, 1e-6, "boca do coelho com 4 camadas de 0,12");
    perto(s.rosa.boundingBox().max[2], 2 * 0.12, 1e-6, "língua com 2 camadas de 0,12");
    s.preto.delete(); s.rosa.delete();
  });

  caso("tamanho mínimo", () => {
    for (const c of json.carinhas) {
      assert.ok(G.tamanhoValido(c, G.minimoMostrado(c)), `${c.id}: o mínimo mostrado precisa ser aceito`);
      assert.ok(!G.tamanhoValido(c, G.minimo(c) - 0.01), `${c.id}: abaixo do mínimo precisa ser bloqueado`);
      const traco = c.menor_traco_base_mm * G.minimo(c) / c.largura_base_mm;
      assert.ok(traco >= json.regras.traco_minimo_mm - 0.01, `${c.id}: traço no mínimo ${traco.toFixed(3)} mm`);
    }
  });

  caso("mesa: 6 mm entre carinhas, dentro de 180 × 180", () => {
    const pedidos = json.carinhas.flatMap(c => [25, 30, 35].map(largura => ({ carinha: c, largura })));
    const ms = G.mesas(pedidos, 0.2);
    for (const mesa of Object.values(ms)) {
      assert.ok(mesa.cabe, "devia caber");
      const r = mesa.blocos.map(b => ({ x0: b.pos[0], y0: b.pos[1], x1: b.pos[0] + b.caixa.l, y1: b.pos[1] + b.caixa.a }));
      for (const a of r) assert.ok(a.x0 >= -1e-9 && a.y0 >= -1e-9 && a.x1 <= 180 + 1e-9 && a.y1 <= 180 + 1e-9, "fora da mesa");
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
        const a = r[i], b = r[j];
        const vaoX = Math.max(b.x0 - a.x1, a.x0 - b.x1), vaoY = Math.max(b.y0 - a.y1, a.y0 - b.y1);
        assert.ok(Math.max(vaoX, vaoY) >= 6 - 1e-6, `blocos ${i} e ${j} com menos de 6 mm`);
      }
    }
    const muitos = Array.from({ length: 40 }, () => ({ carinha: coelho, largura: 40 }));
    assert.ok(!G.mesas(muitos, 0.2).preto.cabe, "40 coelhos de 40 mm não cabem");
  });

  caso("mesa gerada: STL no lugar da prévia, volume somado", () => {
    const pedidos = [{ carinha: coelho, largura: 30 }, { carinha: coelho, largura: 25 }, { carinha: json.carinhas[2], largura: 28.6 }];
    const r = G.gerarMesas(M, pedidos, 0.2);
    for (const [cor, { solido, mesa }] of Object.entries(r)) {
      const bb = solido.boundingBox();
      assert.ok(bb.min[0] >= mesa.x0 - 0.01 && bb.max[0] <= mesa.x0 + mesa.largura + 0.01, `${cor}: x fora da área prevista`);
      assert.ok(bb.min[1] >= mesa.y0 - 0.01 && bb.max[1] <= mesa.y0 + mesa.altura + 0.01, `${cor}: y fora da área prevista`);
      let soma = 0;
      for (const b of mesa.blocos) { const s = G.gerarCarinha(M, b.carinha, b.largura, 0.2); soma += s[cor].volume(); Object.values(s).forEach(x => x.delete()); }
      perto(solido.volume(), soma, 1e-3, `${cor}: volume`);
      const bin = G.stl(solido);
      assert.strictEqual(bin.length, 84 + solido.numTri() * 50, "tamanho do STL");
      assert.strictEqual(new DataView(bin.buffer).getUint32(80, true), solido.numTri(), "triângulos no STL");
      solido.delete();
    }
  });

  caso("partes separadas: olhos + boca + língua + brilhos = mesa completa, no mesmo lugar", () => {
    const partes = {};
    for (const c of json.carinhas) for (const p of c.pecas) (partes[G.parteDe(p)] ||= new Set()).add(p.peca);
    assert.deepStrictEqual(Object.keys(partes).sort(), Object.keys(G.PARTES).sort());
    assert.deepStrictEqual([...partes.olhos].sort(), ["olho direito", "olho esquerdo", "sobrancelha direita", "sobrancelha esquerda"]);
    assert.deepStrictEqual([...partes.lingua], ["língua"]);
    assert.deepStrictEqual([...partes.brilhos].sort(),
      ["brilho 1 do olho direito", "brilho 1 do olho esquerdo", "brilho 2 do olho direito", "brilho 2 do olho esquerdo"]);
    const pedidos = json.carinhas.map((c, i) => ({ carinha: c, largura: 30 + i }));
    const tudo = G.gerarMesas(M, pedidos, 0.2);
    const soma = {};
    for (const parte of Object.keys(G.PARTES)) {
      const r = G.gerarMesas(M, pedidos, 0.2, p => G.parteDe(p) === parte);
      assert.strictEqual(Object.keys(r).length, 1, `${parte}: uma cor só`);
      for (const [cor, { solido }] of Object.entries(r)) {
        const juntos = M.Manifold.union(solido, tudo[cor].solido);
        perto(juntos.volume(), tudo[cor].solido.volume(), 1e-3, `${parte} fora do lugar da mesa completa`);
        soma[cor] = (soma[cor] || 0) + solido.volume();
        juntos.delete(); solido.delete();
      }
    }
    for (const [cor, { solido }] of Object.entries(tudo)) { perto(soma[cor], solido.volume(), 1e-3, `${cor}: soma das partes`); solido.delete(); }
  });

  caso("medidas separadas: olho, boca e focinho batem com o STL", () => {
    for (const c of json.carinhas) for (const peca of c.pecas) {
      const largura = c.largura_base_mm * 1.3;
      const [m] = G.medidas(c, largura, [peca]);
      const solido = G.gerarCarinha(M, c, largura, 0.2, p => p === peca)[peca.cor];
      const { min, max } = solido.boundingBox();
      perto(m.l, max[0] - min[0], 0.05, `${c.id} · ${peca.peca}: largura`); perto(m.a, max[1] - min[1], 0.05, `${c.id} · ${peca.peca}: altura`);
      solido.delete();
    }
    for (const c of json.carinhas) assert.strictEqual(G.medidas(c, 60).reduce((n, m) => n + m.qtd, 0), c.pecas.length, `${c.id}: todas as peças`);
    assert.deepStrictEqual(G.medidas(coelho, 30).map(m => [m.nome, m.qtd]), [["olho", 2], ["boca", 1], ["língua", 1]]);
  });

  caso("mesas só de olhos e só de focinhos: peças certas, sem sobreposição, com cópias", () => {
    const unicos = json.carinhas.map(c => ({ carinha: c, largura: Math.max(30, G.minimoMostrado(c)) }));
    for (const modo of ["olhos", "focinhos"]) {
      const r = G.gerarMesas(M, G.repetir(unicos, 2), 0.2, undefined, modo);
      let pecas = 0;
      for (const [cor, { solido, mesa }] of Object.entries(r)) {
        assert.ok(mesa.cabe, `${modo}-${cor} devia caber`);
        const n = mesa.blocos.reduce((k, b) => k + b.pecas, 0), partes = solido.decompose();
        assert.strictEqual(partes.length, n, `${modo}-${cor}: peças soltas`);
        partes.forEach(p => p.delete());
        const bb = solido.boundingBox();
        perto(bb.max[0] - bb.min[0], mesa.largura, 0.05, `${modo}-${cor}: largura ocupada`);
        perto(bb.max[1] - bb.min[1], mesa.altura, 0.05, `${modo}-${cor}: altura ocupada`);
        for (const b of mesa.blocos) for (const p of b.lista) assert.ok(G.MODOS[modo].includes(G.parteDe(p)), `${p.peca} na mesa de ${modo}`);
        for (const g of G.resumo(mesa)) assert.strictEqual(g.copias, 2, `${modo}-${cor} · ${g.carinha.id}: cópias`);
        pecas += n;
        solido.delete();
      }
      assert.strictEqual(pecas, 2 * json.carinhas.reduce((k, c) => k + G.pecasDoModo(c, modo).length, 0), `${modo}: total de peças`);
    }
  });

  caso("largura digitada do olho ou do focinho é a largura da peça no STL", () => {
    for (const c of json.carinhas) for (const [modo, re] of [["olhos", /^olho esquerdo$/], ["focinhos", /^(boca|focinho)/]]) {
      const min = G.minimoMedida(c, modo);
      assert.ok(G.tamanhoValido(c, G.larguraPara(c, min, modo)), `${c.id}-${modo}: o mínimo mostrado precisa ser aceito`);
      assert.ok(!G.tamanhoValido(c, G.larguraPara(c, min - 0.11, modo)), `${c.id}-${modo}: abaixo do mínimo precisa ser bloqueado`);
      for (const medida of [min, 30]) {
        const { preto } = G.gerarCarinha(M, c, G.larguraPara(c, medida, modo), 0.2, p => re.test(p.peca));
        const { min: a, max: b } = preto.boundingBox();
        perto(b[0] - a[0], medida, 0.01, `${c.id}-${modo}`);
        preto.delete();
      }
    }
    for (const c of json.carinhas) assert.strictEqual(G.minimoMedida(c, "rosto"), G.minimoMostrado(c));
  });

  caso("encher a mesa: cabe com n cópias e não com n + 1", () => {
    const p = [{ carinha: coelho, largura: 25 }];
    const cabe = (n, modo) => Object.values(G.mesas(G.repetir(p, n), 0.2, modo)).every(m => m.cabe);
    const ns = ["rosto", "olhos", "focinhos"].map(modo => {
      const n = G.copiasQueCabem(p, 0.2, modo, 1000);
      assert.ok(n > 0 && cabe(n, modo) && !cabe(n + 1, modo), `${modo}: ${n}`);
      return `${modo} ${n}`;
    });
    assert.strictEqual(G.copiasQueCabem([{ carinha: coelho, largura: 400 }], 0.2, "rosto", 100), 0);
    return ns.join(" · ");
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
