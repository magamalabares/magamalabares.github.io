// Testes do Nº 7 · Gatinhos com manchas. Rodam no Node, sem instalar nada:
//   node gatinhos/testes/testar.js
// A bolinha de exemplo é testada sempre. A receita particular só entra se a pasta gatinhos-privado/ existir,
// e os valores esperados vêm de lá: aqui não fica nenhuma contagem dela.
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const R = require("../js/receita.js");
const F = require("../js/forma.js");
const { receita, modelos } = require("../js/exemplo.js");

let falhas = 0, total = 0;
function caso(nome, fn) {
  total++;
  try { const info = fn(); console.log("ok    " + nome + (info ? "  " + info : "")); }
  catch (e) { falhas++; console.log("FALHA " + nome + "\n      " + e.message); }
}
const copia = x => JSON.parse(JSON.stringify(x));
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const textos = (rec, modelo) => R.linhas(rec, modelo).map(R.texto);
const liso = (rec, letra = "A") => Object.fromEntries(rec.corpo.carreiras.map(c => [c.carreira, letra.repeat(R.total(c))]));
// bolinha lisa com algumas carreiras trocadas
const com = carreiras => ({ corpo: { ...liso(receita), ...carreiras } });
const linha = (modelo, r) => textos(receita, modelo).find(t => t.startsWith(`R${r} `));
const bolinha = modelos[0];

// Confere pontos, pais e a volta pela mão contrária de qualquer receita.
function confereEstrutura(rec) {
  const pts = R.expandir(rec), por = r => pts.filter(p => p.r === r);
  pts.forEach((p, k) => assert.strictEqual(p.id, k, "ids fora da ordem do trabalho"));
  for (const c of rec.corpo.carreiras) {
    const desta = por(c.carreira), antes = por(c.carreira - 1), filhos = new Map();
    desta.forEach((p, i) => { assert.strictEqual(p.i, i); assert.strictEqual(p.n, desta.length); });
    if (c.carreira === 1) { assert.ok(desta.every(p => !p.pais.length), "a 1ª carreira nasce do anel"); continue; }
    for (const p of desta) {
      assert.strictEqual(p.pais.length, p.op === "dim" ? 2 : 1, `R${p.r}, ponto ${p.i + 1}: pais`);
      p.pais.forEach(q => { assert.strictEqual(pts[q].r, p.r - 1); filhos.set(q, (filhos.get(q) || []).concat(p)); });
      if (p.op === "aum" && p.parte) assert.deepStrictEqual(p.pais, desta[p.i - 1].pais, "os dois pontos do aumento têm o mesmo pai");
      if (p.op === "dim") assert.strictEqual(p.pais[1], p.pais[0] + 1, "a diminuição junta dois pontos vizinhos");
    }
    assert.deepStrictEqual([...filhos.keys()].sort((a, b) => a - b), antes.map(p => p.id), `a R${c.carreira} não usa todos os pontos da anterior`);
    for (const f of filhos.values()) assert.strictEqual(f.length, f[0].op === "aum" ? 2 : 1);
  }
  return pts;
}

// ---------- A receita e os pontos ----------
caso("a bolinha fecha e cada ponto tem os pais certos", () => {
  R.validar(receita); modelos.forEach(m => R.linhas(receita, m));
  return confereEstrutura(receita).length + " pontos";
});

caso("receita quebrada é recusada com a carreira e os números", () => {
  const r = copia(receita); r.corpo.carreiras[4].pontos = [["pb", 23]];
  assert.throws(() => R.validar(r), e => e.carreira === 5 && e.message === "A carreira 5 usa 23 pontos, mas a carreira 4 tem 24.");
  const d = copia(receita); d.corpo.carreiras[7].pontos.push(["dim", 1]);
  assert.throws(() => R.validar(d), e => e.carreira === 8 && /usa 26 pontos, mas a carreira 7 tem 24/.test(e.message));
});

caso("arquivo estranho, carreira fora de ordem e ponto sem quantidade também são recusados", () => {
  for (const x of [null, 3, [], {}, { formato: "outra/1" }, { formato: "gatinhos-receita/9", id: "x" }]) assert.throws(() => R.validar(x), /receita/);
  const pula = copia(receita); pula.corpo.carreiras.splice(3, 1);
  assert.throws(() => R.validar(pula), e => e.carreira === 4);
  for (const ruim of [["pb", 0], ["pb", 1.5], ["pb"], ["", 6], "pb"]) {
    const r = copia(receita); r.corpo.carreiras[1].pontos = [ruim];
    assert.throws(() => R.validar(r), e => e.carreira === 2, JSON.stringify(ruim));
  }
  const m = copia(receita); m.mapa.corpo = [4, 8]; m.mapa.bumbum = [9, 10];
  assert.throws(() => R.validar(m), e => e.carreira === 8);
  const buraco = copia(receita); buraco.mapa.bumbum = [9, 10];
  assert.throws(() => R.validar(buraco), /partes do mapa/);
});

// ---------- As linhas ----------
caso("trocas de cor dentro da carreira", () => {
  assert.strictEqual(linha(com({ 5: "AAAAABBBAAAAAAAAAAAAAAAA" }), 5), "R5 [A] 5 pb [B] 3 pb [A] 16 pb (24)");
  assert.strictEqual(linha(com({ 8: "AABAAAAAAAAAAAAAAA" }), 8), "R8 [A] 2 pb [B] 1 dim [A] 2 pb, 1 dim, 2 pb, 1 dim, 2 pb, 1 dim, 2 pb, 1 dim, 2 pb, 1 dim (18)");
});

caso("aumento de duas cores", () => {
  assert.strictEqual(linha(com({ 2: "AAABBBBBAAAA" }), 2), "R2 [A] 1 aum, 1 aum com o 2º pb em B [B] 2 aum [A] 2 aum (12)");
  assert.strictEqual(linha(com({ 2: "ABABAAAAAAAA" }), 2), "R2 [A] 1 aum com o 2º pb em B, 1 aum com o 2º pb em B, 4 aum (12)", "sem bolinha de cor vazia");
});

caso("só se juntam carreiras idênticas e de uma cor", () => {
  assert.deepStrictEqual(textos(receita, com({})), [
    "R1 [A] 6 pb no am (6)", "R2 [A] 6 aum (12)", "R3 [A] (1 pb, 1 aum) × 6 (18)", "R4 [A] (2 pb, 1 aum) × 6 (24)",
    "R5 a R7 [A] 24 pb (24)", "R8 [A] (2 pb, 1 dim) × 6 (18)", "R9 [A] (1 pb, 1 dim) × 6 (12)", "R10 [A] 6 dim (6)"]);
  const rot = m => R.linhas(receita, m).map(R.rotulo).join(" ");
  assert.strictEqual(rot(com({ 6: liso(receita, "B")[6] })), "R1 R2 R3 R4 R5 R6 R7 R8 R9 R10");
  const manchada = "AAAABBAAAAAAAAAAAAAAAAAA";
  assert.strictEqual(rot(com({ 5: manchada, 6: manchada })), "R1 R2 R3 R4 R5 R6 R7 R8 R9 R10");
});

caso("o anel mágico aparece também quando a 1ª carreira tem duas cores", () => {
  assert.strictEqual(linha(com({ 1: "AAAABB" }), 1), "R1 [A] 4 pb [B] 2 pb no am (6)");
});

caso("modelo com a carreira do tamanho errado não vira receita", () => {
  assert.throws(() => R.linhas(receita, com({ 5: "AAA" })), /produz 24 pontos, mas o modelo tem 3/);
});

// ---------- O fio ----------
caso("vãos do fio contados na espiral, dentro da carreira e de uma para a outra", () => {
  // B no último ponto da R5 e no 4º da R6: 3 pontos no meio, apesar de serem carreiras diferentes
  const m = com({ 5: "A".repeat(23) + "B", 6: "AAAB" + "A".repeat(20) });
  assert.strictEqual(R.fio(m, 3).resumo.B.recomecos, 0);
  assert.strictEqual(R.fio(m, 3).resumo.B.maiorVaoLevado, 3);
  const corta = R.fio(m, 2);
  assert.strictEqual(corta.resumo.B.recomecos, 1);
  assert.deepStrictEqual([corta.avisos[5], corta.avisos[6]], [
    [{ tipo: "entra", cor: "B" }, { tipo: "corte", cor: "B" }], [{ tipo: "recomece", cor: "B" }, { tipo: "corte", cor: "B" }]]);
  // último ponto da R5 e primeiro da R6 são vizinhos: nenhuma troca entre eles
  const viz = R.fio(com({ 5: "A".repeat(23) + "B", 6: "B" + "A".repeat(23) }));
  assert.strictEqual(viz.trocas, 2); assert.strictEqual(viz.resumo.B.maiorVaoLevado, 0);
});

// ---------- O que não pode mudar a receita ----------
caso("inclinação e cor do olho não mudam as carreiras", () => {
  const antes = JSON.stringify([R.linhas(receita, bolinha), R.fio(bolinha)]);
  const r = copia(receita); r.forma.inclinacao_padrao = 2;
  assert.strictEqual(JSON.stringify([R.linhas(r, { ...bolinha, olho: "#00ff00", olho_nome: "verdes" }), R.fio(bolinha)]), antes);
  const a = F.pontos(receita, { inclinacao: 0 }), b = F.pontos(receita, { inclinacao: 2 });
  assert.deepStrictEqual(a.map(p => [p.id, p.r, p.i, p.op, p.pais]), b.map(p => [p.id, p.r, p.i, p.op, p.pais]));
  assert.ok(a.some((p, k) => dist(p.pos, b[k].pos) > .3), "a inclinação devia mexer na posição dos pontos");
});

caso("a carinha só muda materiais, montagem e acabamento", () => {
  const [o, s] = ["olhinho", "soninho"].map(carinha => R.comCarinha(receita, { carinha, olho_nome: "verdes" }));
  const muda = Object.keys(receita).filter(k => JSON.stringify(o[k]) !== JSON.stringify(s[k]));
  assert.deepStrictEqual(muda.sort(), ["materiais", "montagem", "rosto"]);
  assert.ok(o.materiais.some(m => /Olhinhos Sinint verdes/.test(m)) && !s.materiais.some(m => /Olhinhos/.test(m)));
  assert.ok(s.rosto.some(t => /olhos fechados/.test(t)) && !o.rosto.some(t => /olhos fechados/.test(t)));
  assert.deepStrictEqual(R.linhas(o, bolinha), R.linhas(s, bolinha));
});

// ---------- Pintar ----------
const pontosB = R.expandir(receita), vizB = R.vizinhos(pontosB), letrasDe = corpo => receita.corpo.carreiras.flatMap(c => [...corpo[c.carreira]]);
const idDe = (r, i) => pontosB.find(p => p.r === r && p.i === i).id;
caso("vizinhos são mútuos e incluem lados, pais e a volta da carreira", () => {
  vizB.forEach((l, a) => { assert.ok(!l.includes(a)); l.forEach(b => assert.ok(vizB[b].includes(a))); });
  const p = pontosB[idDe(6, 0)];
  for (const q of [idDe(6, 1), idDe(6, 23), idDe(5, 23), p.pais[0]]) assert.ok(vizB[p.id].includes(q));
});

caso("balde preenche só a mancha tocada", () => {
  const cores = letrasDe(com({ 5: "AABBBAAAAAAABBBAAAAAAAAA", 6: "AAABAAAAAAAAAAAAAAAAAAAA" }).corpo);
  assert.deepStrictEqual(R.area(vizB, cores, idDe(5, 2)).sort((a, b) => a - b), [idDe(5, 2), idDe(5, 3), idDe(5, 4), idDe(6, 3)]);
  assert.strictEqual(R.area(vizB, cores, idDe(1, 0)).length, pontosB.length - 7);
});

// Depois de arredondar não sobra aumento de duas cores, só muda ponto de aumento e a 2ª vez não muda nada.
function confereArredondar(rec, corpo) {
  const p = R.expandir(rec), viz = R.vizinhos(p), cores = rec.corpo.carreiras.flatMap(c => [...corpo[c.carreira]]);
  const cortados = p.filter(q => q.op === "aum" && !q.parte && cores[q.id] !== cores[q.id + 1]).length, muda = R.arredondar(p, viz, cores);
  assert.strictEqual(muda.length, cortados); muda.forEach(([id, l]) => { assert.strictEqual(p[id].op, "aum"); cores[id] = l; });
  assert.strictEqual(R.arredondar(p, viz, cores).length, 0);
  return cortados;
}
caso("arredondar aumentos", () => {
  const corpo = com({ 2: "ABBBBBAAAAAA", 3: "AABBBBBBBAAAAAAAAA" }).corpo;
  assert.deepStrictEqual(R.arredondar(pontosB, vizB, letrasDe(corpo)), [[idDe(2, 1), "A"], [idDe(3, 2), "A"]]);
  const noB = com({ 2: "B".repeat(12), 3: "BA" + "B".repeat(16), 4: "B".repeat(24) }).corpo;
  assert.deepStrictEqual(R.arredondar(pontosB, vizB, letrasDe(noB)), [[idDe(3, 1), "B"]]);
  assert.strictEqual(confereArredondar(receita, liso(receita)), 0);
  return confereArredondar(receita, corpo) + " ajustados";
});

// ---------- Modelos ----------
caso("modelo de outra receita ou com defeito não abre", () => {
  const bom = R.conferirModelo(receita, bolinha); assert.deepStrictEqual(bom.corpo, bolinha.corpo); assert.strictEqual(bom.mao, "destra");
  assert.throws(() => R.conferirModelo(receita, { ...bolinha, receita: "outra" }), /é de outra receita/);
  assert.throws(() => R.conferirModelo(receita, { ...bolinha, corpo: { ...bolinha.corpo, 5: "AAA" } }), e => e.carreira === 5);
  assert.throws(() => R.conferirModelo(receita, { ...bolinha, corpo: { ...bolinha.corpo, 5: "Z".repeat(24) } }), e => e.carreira === 5);
  for (const paleta of [[], [{ letra: "A", cor: "vermelho" }], [{ letra: "AB", cor: "#ffffff" }], [...bolinha.paleta, bolinha.paleta[0]]])
    assert.throws(() => R.conferirModelo(receita, { ...bolinha, paleta }), /cores/);
  for (const x of [null, {}, { corpo: {} }, "texto"]) assert.throws(() => R.conferirModelo(receita, x), /gatinho/);
  R.linhas(receita, R.modeloLiso(receita));
});

// ---------- Canhota ----------
function confereCanhota(rec, corpo) {
  const outra = R.espelhar(rec, corpo);
  assert.deepStrictEqual(R.espelhar(rec, outra), { ...corpo }, "ir e voltar devia devolver as mesmas cores");
  assert.deepStrictEqual(R.fio({ corpo: outra }).resumo.A && Object.values(R.fio({ corpo: outra }).resumo).map(x => x.pontos), Object.values(R.fio({ corpo }).resumo).map(x => x.pontos), "pontos por cor");
  // cada mancha continua no mesmo lugar do corpo, a menos de um ponto
  const d = F.pontos(rec), c = F.pontos(rec, { canhota: true }); let pior = 0;
  const em = new Map(c.map(q => [q.r + "/" + q.i, q]));
  for (const p of d) {
    const q = em.get(p.r + "/" + R.outroLado(rec, p.r, p.i));
    assert.strictEqual(outra[q.r][q.i], corpo[p.r][p.i]); pior = Math.max(pior, dist(p.pos, q.pos) / p.largura);
  }
  assert.ok(pior < .6, `a mancha andou ${pior.toFixed(2)} ponto`);
  return `desvio máximo ${pior.toFixed(2)} ponto`;
}
caso("canhota espelha e continua do mesmo lado do corpo; duas vezes volta ao original", () => confereCanhota(receita, bolinha.corpo));

caso("canhota é o 3D e o mapa no espelho", () => {
  const d = F.pontos(receita), c = F.pontos(receita, { canhota: true }), md = F.mapa(receita, d), mc = F.mapa(receita, c, { canhota: true });
  d.forEach((p, k) => assert.ok(dist([-p.pos[0], p.pos[1], p.pos[2]], c[k].pos) < 1e-9));
  md.celulas.forEach((q, k) => assert.ok(dist([md.largura - q.c[0], q.c[1]], mc.celulas[k].c) < 1e-9));
});

// ---------- Forma e mapa ----------
function confereForma(rec) {
  const p = F.pontos(rec);
  for (const q of p) {
    for (const k of ["t", "b", "nn"]) assert.ok(Math.abs(Math.hypot(...q[k]) - 1) < 1e-6, `R${q.r}: ${k} não é unitário`);
    assert.ok([...q.pos, q.largura].every(Number.isFinite) && q.largura > 0);
  }
  const de1 = p.filter(q => q.r === 1), fim = p.filter(q => q.r === rec.corpo.carreiras.length);
  assert.ok(Math.min(...de1.map(q => q.pos[2])) > Math.max(...fim.map(q => q.pos[2])), "o rosto fica na frente e o bumbum atrás");
  const meio = p.filter(q => q.r === rec.mapa.corpo[0]);
  assert.ok(meio[0].pos[1] < 0 && meio[meio.length - 1].pos[1] < 0, "a carreira começa na barriga");
  const m = F.mapa(rec, p); assert.strictEqual(m.celulas.length, p.length);
  for (const c of m.celulas) for (const [x, y] of c.p) assert.ok(x >= 0 && x <= m.largura && y >= 0 && y <= m.altura, `R${c.r}, ponto ${c.i + 1} sai do mapa`);
  const faixa = m.celulas.filter(c => c.r === rec.mapa.corpo[0]), acima = m.celulas.filter(c => c.r === rec.mapa.corpo[0] + 1);
  for (const c of m.celulas) {
    const k = m[c.arco ? (c.r <= rec.mapa.rosto[1] ? "rosto" : "bumbum") : "faixa"];
    for (const a of c.p) assert.ok(c.arco ? dist(a, [k.x, k.y]) < k.raio + 1e-6 : a[1] > k.y - 1e-6 && a[1] < k.y + k.altura + 1e-6, `R${c.r}, ponto ${c.i + 1} sai da parte dele no mapa`);
  }
  assert.ok(faixa[0].c[0] > faixa[1].c[0], "a faixa se lê da direita para a esquerda");
  assert.ok(faixa[0].c[1] > acima[0].c[1], "a faixa se lê de baixo para cima");
  const aum = rec.corpo.carreiras.flatMap(c => c.pontos).filter(([op]) => op === "aum" || op === "dim").reduce((s, [, n]) => s + n, 0);
  assert.strictEqual(m.vs.length, aum, "um V para cada aumento e cada diminuição");
}
caso("posições no 3D e no mapa", () => confereForma(receita));

// ---------- Receita inteira: rabo, fio levado, materiais e avisos ----------
caso("rabo: carreiras seguidas da mesma cor numa linha só", () => {
  const rec = { ...receita, rabo: { pontos_por_carreira: 6, carreiras: 5 } };
  assert.deepStrictEqual(R.raboLinhas(rec, { rabo: "AABBB" }).map(l => `${l.rotulo} [${l.cor}] ${l.texto} (${l.total})`),
    ["R1 [A] 6 pb no am (6)", "R2 [A] 6 pb (6)", "R3 a R5 [B] 6 pb (3 carreiras) (6)"]);
  assert.deepStrictEqual(R.raboLinhas(receita, bolinha), [], "sem rabo na receita, sem linhas");
});
caso("nota do fio levado por dentro", () => {
  const m = R.conferirModelo(receita, bolinha), nome = l => m.paleta.find(c => c.letra === l).nome;
  assert.strictEqual(R.levadas(R.fio(m), nome), "Leve o fio por dentro: caramelo da R3 à R7. A cor nova entra na última laçada do ponto anterior.");
  assert.strictEqual(R.levadas(R.fio(com({})), nome), "", "gatinho liso não leva fio");
});
caso("materiais do gatinho entram no lugar dos da receita, e a carinha continua somando", () => {
  const m = R.conferirModelo(receita, { ...bolinha, materiais: ["Fio de algodão", " "] });
  assert.deepStrictEqual(m.materiais, ["Fio de algodão"]);
  assert.strictEqual(R.conferirModelo(receita, bolinha).materiais, null);
  const rc = R.comCarinha(R.comMateriais(receita, m), m);
  assert.deepStrictEqual(rc.materiais, ["Fio de algodão", "Olhinhos Sinint castanhos de 8 mm"]);
  assert.strictEqual(R.comMateriais(receita, { materiais: null }), receita);
});
caso("avisos do fio", () => {
  const tintas = [["A", "branco", "#f6f0e6"], ["B", "preto", "#3a3230"], ["C", "laranja", "#e08a2e"], ["D", "rosa", "#d9607a"]].map(([letra, nome, cor]) => ({ letra, nome, cor }));
  const avisos = corpo => R.alertas(receita, R.conferirModelo(receita, { nome: "t", receita: "bolinha", paleta: tintas, corpo: { ...liso(receita), ...corpo } }), 40);
  const tipos = corpo => avisos(corpo).map(a => a.tipo).sort().join(" ");
  assert.deepStrictEqual(avisos({}), [], "liso não tem aviso");
  const sozinho = "A".repeat(10) + "B" + "A".repeat(13);
  assert.deepStrictEqual(avisos({ 6: sozinho }).map(a => a.texto), ["O ponto 11 da R6 ficou isolado, sem vizinho da mesma cor."]);
  const leva = "BBAAABB" + "A".repeat(17), linha5 = "BB" + "A".repeat(22);
  assert.deepStrictEqual(avisos({ 5: linha5, 6: leva }).map(a => a.texto), ["Nas R5 e R6, o fio preto passa por dentro do fio branco e pode aparecer."]);
  assert.deepStrictEqual(avisos({ 6: "ABABABAB" + "A".repeat(16) }).find(a => a.tipo === "trocas").texto, "A R6 tem 8 trocas de cor.");
  assert.strictEqual(tipos({ 5: "AB" + "A".repeat(22), 6: "ABAB" + "A".repeat(20), 7: "ABABABAB" + "A".repeat(16) }).includes("isolado"), true);
  const tres = "BCDAAAAAAABCD" + "A".repeat(11);
  assert.deepStrictEqual(avisos({ 5: tres }).find(a => a.tipo === "fios").texto, "Na R5, há 3 fios levados por dentro ao mesmo tempo.");
  assert.strictEqual(avisos({ 5: tres }).some(a => a.tipo === "fios") && !avisos({ 5: "BCAAAAAAAABC" + "A".repeat(12) }).some(a => a.tipo === "fios"), true, "2 fios juntos não avisam");
  assert.strictEqual(avisos({ 6: leva }).length, 1, "dentro do limite não muda");
  assert.strictEqual(R.alertas(receita, R.conferirModelo(receita, { nome: "t", receita: "bolinha", paleta: tintas, corpo: { ...liso(receita), 6: leva } }), 2).some(a => a.tipo === "aparece"), false, "acima do limite o fio é cortado e não passa por dentro");
});

// ---------- Receita particular ----------
const PRIVADA = path.join(__dirname, "../../gatinhos-privado");
const jsons = fs.existsSync(PRIVADA) ? fs.readdirSync(PRIVADA).filter(f => f.endsWith(".json")).map(f => JSON.parse(fs.readFileSync(path.join(PRIVADA, f), "utf8"))) : [];
const particular = jsons.find(j => j.formato === "gatinhos-receita/1"), prontos = (jsons.find(j => j.formato === "gatinhos-modelos/1") || {}).modelos;
const esperada = jsons.find(j => !j.formato);
if (!particular || !prontos || !esperada) console.log("pulado receita particular (sem gatinhos-privado/)");
else {
  caso("particular: fecha, com os pais certos e o total esperado", () => {
    R.validar(particular); const n = confereEstrutura(particular).length;
    for (const [nome, e] of Object.entries(esperada)) assert.strictEqual(n, Object.values(e.fio.resumo).reduce((s, c) => s + c.pontos, 0), nome);
    return n + " pontos";
  });
  caso("particular: todos os modelos têm resultado esperado", () => assert.deepStrictEqual(prontos.map(m => m.nome).sort(), Object.keys(esperada).sort()));
  for (const m of prontos) caso("particular: " + m.nome, () => {
    assert.strictEqual(m.receita, particular.id);
    const rec = R.comCarinha(particular, m), f = R.fio(m, 40);
    assert.deepStrictEqual(textos(rec, m), esperada[m.nome].linhas);
    assert.deepStrictEqual(copia(f), esperada[m.nome].fio);
    return `${f.trocas} trocas · ` + Object.entries(f.resumo).map(([l, s]) => `${l} ${s.pontos} pontos, ${s.recomecos} recomeço(s)`).join(" · ");
  });
  for (const m of prontos) caso("particular: canhota, " + m.nome, () => {
    R.conferirModelo(particular, m); const n = [m.corpo, R.espelhar(particular, m.corpo)].map(c => confereArredondar(particular, c));
    return `${confereCanhota(particular, m.corpo)}, aumentos de duas cores: ${n[0]} na destra e ${n[1]} na canhota`;
  });
  caso("particular: patinhas, orelhas e rabo caem no lugar certo nas duas mãos", () => {
    for (const canhota of [false, true]) {
      const p = F.pontos(particular, { canhota }), s = F.pecas(particular, p, canhota);
      assert.ok(p[s.orelhas.esquerda_do_gato].pos[0] > 1 && p[s.orelhas.direita_do_gato].pos[0] < -1, "lado das orelhas");
      assert.ok(Math.abs(p[s.rabo].pos[0]) < .5 && p[s.rabo].pos[1] > 1, "rabo no meio e em cima");
      assert.ok(s.patinhas.every(id => p[id].pos[1] < -1), "patinhas embaixo");
    }
  });
  caso("particular: posições no 3D e no mapa", () => confereForma(particular));
}

console.log(falhas ? `\n${falhas} de ${total} testes falharam` : `\n${total} testes ok`);
process.exit(falhas ? 1 : 0);
