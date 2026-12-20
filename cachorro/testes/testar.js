// Testes do Cachorro ponto por ponto. Rodam no Node, sem instalar nada:
//   node cachorro/testes/testar.js
// A bolinha de exemplo é testada sempre. Os dados particulares só entram se a pasta cachorro-privado/ existir,
// e os valores esperados vêm de lá: aqui não fica nenhuma contagem deles.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

// os scripts da página são comuns (sem módulos): rodam aqui mesmo, com global fazendo o papel de window
const ctx = global; ctx.window = global;
const roda = f => vm.runInThisContext(fs.readFileSync(f, "utf8"), { filename: f });
for (const f of ["trama.js", "bicho.js", "exemplo.js"]) roda(path.join(__dirname, "..", "js", f));
const { Trama, Bicho } = ctx;

let falhas = 0, total = 0;
function caso(nome, fn) {
  total++;
  try { const info = fn(); console.log("ok    " + nome + (info ? "  " + info : "")); }
  catch (e) { falhas++; console.log("FALHA " + nome + "\n      " + e.message); }
}
const pares = l => l.map(x => [x.c, x.t]);
const D = ctx.bolinhaExemplo(), b = Bicho.monta(D);
const lisa = (letra = "C") => b.N.map(() => letra);
// pinta os pontos da carreira r com uma lista como "M10 C20"
function carreira(cor, r, lista) {
  const l = b.por.bola[r]; let k = 0;
  lista.split(" ").forEach(x => { for (let i = 0; i < +x.slice(1); i++) cor[l[k++]] = x[0]; });
  assert.strictEqual(k, l.length, `a lista tem ${k} pontos e a carreira ${r}, ${l.length}`);
  return cor;
}

caso("bolinha: o arquivo de exemplo está no formato e as carreiras fecham", () => {
  Bicho.confere(D);
  const f = Bicho.fecha(b);
  assert.deepStrictEqual(f.falhas, []); assert.deepStrictEqual(f.juntas, []);
  const cont = b.por.bola.slice(1).map(l => l.length).join(" ");
  assert.strictEqual(cont, "6 12 18 24 30 30 30 30 30 24 18 12 6");
  return `${b.N.length} pontos: ${cont}`;
});

caso("Trama.grafo recusa receita quebrada dizendo a carreira", () => {
  const R = ["6pb", "6aum", "(1pb 1aum)x6", "(2pb 1aum)x6"];
  assert.throws(() => Trama.grafo(["6pb", "6aum", "(1pb 1aum)x5"], "C"), /carr\. 3: usa 10 de 12/);
  assert.throws(() => Trama.grafo(["6pb", "6aum", "(1pb 1aum)x7"], "C"), /carr\. 3: faltam pontos/);
  assert.throws(() => Trama.grafo(R.concat(["(2pb 1dim)x5"]), "C"), /carr\. 5: usa 20 de 24/);
  assert.throws(() => Trama.grafo(["6pb", "6xyz"], "C"), /nao entendi: 6xyz/);
  assert.strictEqual(Trama.grafo(R, "C").P.length, 60);
});

caso("Bicho.confere recusa dados quebrados dizendo o que está errado", () => {
  const quebra = (muda, re) => { const d = JSON.parse(JSON.stringify(D)); muda(d); assert.throws(() => Bicho.confere(d), re); };
  quebra(d => { d.formato = 2; }, /formato 2/);
  quebra(d => { d.modelos[0].cores = d.modelos[0].cores.slice(1); }, /modelo "Morango": precisa de 270 cores/);
  quebra(d => { d.modelos[1].cores = "X" + d.modelos[1].cores.slice(1); }, /fio "X" não existe/);
  quebra(d => { d.pontos[40][6] = [999]; }, /ponto 40: pais/);
  quebra(d => { d.vistas[0].pecas = ["nada"]; }, /vista "Bolinha"/);
  quebra(d => { delete d.fios; }, /falta "fios"/);
});

caso("receita com trocas de cor", () => {
  const t = (cor, r) => pares(Bicho.trechos(b, cor, "bola", r));
  assert.deepStrictEqual(t(lisa(), 6), [["C", "30 pb"]]);
  assert.deepStrictEqual(t(carreira(lisa(), 6, "M5 C5 M20"), 6), [["M", "5 pb"], ["C", "5 pb"], ["M", "20 pb"]]);
  assert.deepStrictEqual(t(carreira(lisa(), 5, "M10 C20"), 5), [["M", "(3 pb, 1 aum) × 2"], ["C", "(3 pb, 1 aum) × 4"]]);
  // aumento que troca de cor no meio
  assert.deepStrictEqual(t(carreira(lisa(), 5, "M4 C26"), 5), [["M", "3 pb"], ["M", "1 pb e, no mesmo ponto,"], ["C", "1 pb"], ["C", "(3 pb, 1 aum) × 5"]]);
  assert.deepStrictEqual(t(carreira(lisa(), 11, "C6 F12"), 11), [["C", "(2 pb, 1 dim) × 2"], ["F", "(2 pb, 1 dim) × 4"]]);
  // diminuição de duas cores conta como um ponto da carreira de cima, na cor dele
  assert.deepStrictEqual(t(carreira(lisa(), 13, "F1 C5"), 13), [["F", "1 dim"], ["C", "5 dim"]]);
  const L = Bicho.linhas(b, D.modelos[0].cores.split(""), "bola");
  assert.deepStrictEqual(L.map(x => x.total), [6, 12, 18, 24, 30, 30, 30, 30, 30, 24, 18, 12, 6]);
  assert.deepStrictEqual(L.filter(x => x.nota).map(x => x.rotulo + ": " + x.nota), ["12: Encha bem firme.", "13: Feche e arremate."]);
  assert.deepStrictEqual(pares(L[10].trechos), [["F", "(2 pb, 1 dim) × 6"]]);
});

caso("(…) × N só aparece quando encurta", () => {
  const e = s => Bicho.escreve(s.split(" "));
  const rep = (s, n) => Array(n).fill(s).join(" ");
  assert.strictEqual(e(rep("pb", 12)), "12 pb");
  assert.strictEqual(e(rep("aum", 6)), "6 aum");
  assert.strictEqual(e(rep("dim", 6)), "6 dim");
  assert.strictEqual(e(rep("pb aum", 6)), "(1 pb, 1 aum) × 6");
  assert.strictEqual(e(rep("pb", 6) + " " + rep("pb pb dim", 7) + " " + rep("pb", 6)), "6 pb, (2 pb, 1 dim) × 7, 6 pb");
  assert.strictEqual(e("pb pb aum pb pb"), "2 pb, 1 aum, 2 pb");
  assert.strictEqual(e("pb dim pb"), "1 pb, 1 dim, 1 pb");
  // sorteio: com × o texto fica sempre menor do que a lista corrida
  let s = 7, n = 0;
  const sorte = k => (s = (s * 16807) % 2147483647) % k;
  for (let i = 0; i < 3000; i++) {
    const base = Array.from({ length: 1 + sorte(5) }, () => ["pb", "aum", "dim"][sorte(3)]);
    const ops = [].concat(...Array(1 + sorte(5)).fill(base), Array.from({ length: sorte(4) }, () => "pb"));
    const curto = Bicho.escreve(ops), corrido = Bicho.corre(ops).join(", ");
    if (curto.includes("×")) { n++; assert.ok(curto.length < corrido.length, `${ops.join(" ")}: "${curto}" não é menor que "${corrido}"`); }
    else assert.strictEqual(curto, corrido);
  }
  return `${n} de 3000 sorteios usaram ×`;
});

caso("pintar igual do outro lado duas vezes volta ao original", () => {
  b.outro.forEach((k, i) => assert.strictEqual(b.outro[k], i, `o outro lado do outro lado do ponto ${i}`));
  let s = 3; const sorte = () => (s = (s * 48271) % 2147483647) % 5;
  const orig = b.N.map(() => "CMFDK"[sorte()]);
  const espelha = c => c.map((x, i) => c[b.outro[i]]);
  assert.deepStrictEqual(espelha(espelha(orig)), orig);
  // e pelo pincel: pintar um ponto com o espelho pega ele e o do outro lado; pintar o outro devolve os mesmos dois
  for (let k = 0; k < b.N.length; k++) {
    const a = Bicho.alvos(b, k, "ponto", true).sort((x, y) => x - y), c = Bicho.alvos(b, b.outro[k], "ponto", true).sort((x, y) => x - y);
    assert.deepStrictEqual(a, c);
  }
  // o outro lado é o reflexo no eixo x = 0, a menos de um ponto (nas carreiras pequenas do fecho o ponto pode cair nele mesmo)
  let pior = 0, soma = 0;
  b.N.forEach((q, i) => { const o = b.N[b.outro[i]], d = Math.hypot(q.p[0] + o.p[0], q.p[1] - o.p[1], q.p[2] - o.p[2]); pior = Math.max(pior, d); soma += d; });
  const media = soma / b.N.length;
  assert.ok(media < Trama.W && pior < 2 * Trama.W, `reflexo fora do lugar: média ${media.toFixed(2)}, pior ${pior.toFixed(2)}`);
  return `distância do reflexo: média ${media.toFixed(2)}, pior ${pior.toFixed(2)}`;
});

// ---------- dados particulares ----------
const PRIV = path.join(__dirname, "..", "..", "cachorro-privado");
const dados = path.join(PRIV, "cachorro-dados.js"), esperadoArq = path.join(PRIV, "esperado.json");
if (!fs.existsSync(dados) || !fs.existsSync(esperadoArq)) {
  console.log("pulado: dados particulares (a pasta cachorro-privado/ não está aqui)");
} else {
  roda(dados);
  const P = ctx.SININT_BICHO, esp = JSON.parse(fs.readFileSync(esperadoArq, "utf8"));
  let c;
  caso("particular: pontos e peças fecham", () => {
    c = Bicho.monta(P);
    assert.strictEqual(c.N.length, esp.pontos);
    const f = Bicho.fecha(c);
    assert.deepStrictEqual(f.falhas, []);
    return `${c.N.length} pontos em ${c.ordem.length} peças; junção: ${f.juntas.join("; ") || "nenhuma"}`;
  });
  caso("particular: cada modelo dá exatamente as cores esperadas", () => {
    assert.deepStrictEqual(P.modelos.map(m => m.nome), Object.keys(esp.modelos));
    P.modelos.forEach(m => {
      const e = esp.modelos[m.nome];
      const dif = [...m.cores].filter((x, i) => x !== e[i]).length;
      assert.strictEqual(dif, 0, `${m.nome}: ${dif} pontos diferentes`);
    });
    return `${P.modelos.length} modelos`;
  });
  caso("particular: no primeiro modelo, a receita de cada peça dá exatamente as linhas esperadas", () => {
    const cor = P.modelos[0].cores.split("");
    let n = 0;
    for (const pc in esp.primeiro_modelo.trechos) for (const x of esp.primeiro_modelo.trechos[pc]) {
      assert.deepStrictEqual(pares(Bicho.trechos(c, cor, pc, x.r)), x.linha, `${pc}, carreira ${x.r}`); n++;
    }
    // e a tabela de cada vista: rótulo, nota, total e "faça 2"
    for (const v of P.vistas) {
      const t = esp.primeiro_modelo.tabelas[v.nome], pc = v.pecas[0];
      assert.ok(t, `vista ${v.nome} sem tabela esperada`);
      const L = Bicho.linhas(c, cor, pc);
      assert.strictEqual(L.length, t.linhas.length, v.nome);
      L.forEach((x, i) => {
        const [rot, texto, tot] = t.linhas[i], junta = s => s.replace(/\s+/g, " ").trim();
        const nosso = x.trechos.map(y => y.t).join(" ") + (x.nota ? " " + x.nota : "");
        assert.deepStrictEqual([x.rotulo, junta(nosso), `(${x.total})`], [rot, junta(texto), tot], `${v.nome}, linha ${i + 1}`);
      });
      const faca = c.PC[pc].faca ? c.PC[pc].faca[0].toUpperCase() + c.PC[pc].faca.slice(1) + "." : "";
      assert.strictEqual(faca, t.faca, `${v.nome}: faça 2`);
    }
    return `${n} carreiras`;
  });
}

console.log(falhas ? `\n${falhas} de ${total} testes falharam` : `\n${total} testes ok`);
process.exit(falhas ? 1 : 0);
