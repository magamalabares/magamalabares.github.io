// Testes das receitas em PDF, no Node, sem instalar nada: node assets/testes/pdf.js
// O desenho é substituído por um registro das chamadas: confere se toda carreira mostrada na página está no documento, com o mesmo total.
// Todos os casos rodam nos 4 formatos; para rodar só um: node assets/testes/pdf.js celular (retrato, paisagem, celular ou computador).
// Usa os exemplos das páginas; as receitas das pastas *-privado/ entram se existirem, sem nenhum valor delas aqui.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const RAIZ = path.join(__dirname, "..", ".."), aqui = (...p) => path.join(RAIZ, ...p);
globalThis.window = globalThis;
const FORMATOS = ["retrato", "paisagem", "celular", "computador"].filter(f => !process.argv[2] || f === process.argv[2]); let formato;
assert.ok(FORMATOS.length, "formato desconhecido");
const compacto = () => formato === "celular" || formato === "computador";
for (const f of ["assets/pdf-modelo.js", "gatinhos/js/exemplo.js", "gatinhos/js/receita.js", "gatinhos/js/receita-pdf.js", "cachorro/js/trama.js", "cachorro/js/bicho.js", "cachorro/js/exemplo.js", "cachorro/js/receita-pdf.js",
  "corpinhos/js/motor.js", "corpinhos/js/exemplo.js", "corpinhos/js/receita-pdf.js", "painel/js/receita-pdf.js"]) vm.runInThisContext(fs.readFileSync(aqui(f), "utf8"), f);

const nada = () => {}, contexto = new Proxy({}, { get: () => nada, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => contexto, toDataURL: () => "" }) };
const eLista = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1];
let R;                                                                     // registro do PDF em teste
const imagem = { src: "", w: 10, h: 10 };
/* nos formatos compactos, a receita entregue a pdf-modelo.js é lida como o mesmo registro */
PdfModelo.gerar = async (X, f) => {
  assert.strictEqual(f, formato); const sinais = new Set(X.cores.map(c => c.sinal)); assert.strictEqual(sinais.size, X.cores.length, "sinal repetido");
  R = { X, linhas: [], titulos: [], textos: [...X.materiais, ...X.montagem], doc: R && R.tela || [], materiais: X.cores.map(c => ({ chave: c.sinal, uso: c.uso })) };
  for (const p of X.pecas) {
    R.titulos.push(p.nome); R.linhas.push({ titulo: p.nome }); R.textos.push(...p.inicio, ...p.fim);
    for (const l of p.linhas) {
      l.partes.forEach(q => { assert.ok(q.cor == null || sinais.has(q.cor), "cor sem marcador: " + q.cor); assert.strictEqual(typeof q.texto, "string"); });
      R.textos.push(...(l.depois || []));
      R.linhas.push({ rot: l.rotulo.replace(/^R(\d+)-(\d+)$/, "R$1 a R$2"), partes: l.partes.map(q => ({ cor: q.cor, texto: q.texto.replace(/, por (\d+) carreiras$/, " ($1 carreiras)") })), total: String(l.total) });
    }
  }
  assert.ok(X.nome && X.credito && X.metodo); return { doc: {}, paginas: [] };
};
globalThis.PdfSinint = { K: .75, eLista, recorta: async () => imagem, tela: async () => { R = { tela: R && R.tela || [] }; const reg = R.tela, doc = new Proxy({}, { get: (o, k) => (...a) => { reg.push([k, ...a]); return k === "getTextWidth" ? 6 : undefined; } }); return { doc, K: 1, COR: {}, lum: () => 200, tintaSobre: () => "#000000", texto: nada, larg: s => String(s).length * 8, chip: nada, circulo: nada, fonte: nada, desenha: nada, pronta: () => imagem }; },
  criar: async op => {
  assert.strictEqual(!!op.deitado, formato === "paisagem");
  R = { op, linhas: [], titulos: [], textos: [], doc: [] };
  const doc = new Proxy({}, { get: (o, k) => k === "then" ? undefined : o[k] ?? ((...a) => { R.doc.push([k, ...a]); return k === "getTextWidth" ? 6 : undefined; }), set: (o, k, v) => { o[k] = v; return true; } });
  const base = { doc, y: 106, K: 1, COR: {}, ESQ: 64, DIR: 730, LARG: 666, FIM: 1036, lum: () => 200, tintaSobre: () => "#000000", eLista, larg: s => String(s).length * 8, cabeEm: (s, f, t) => t, quebra: s => [String(s)], paragrafo: s => { R.textos.push(String(s)); return 24; },
    texto: s => { R.textos.push(String(s)); }, nota: s => { R.textos.push(s); }, quadro: (t, s) => { R.textos.push(t, s); }, lista: l => { R.textos.push(...l); }, materiais: (c, m) => { R.materiais = (R.materiais || []).concat(c); R.textos.push(...m); }, cabe: () => false,
    mede: () => ({ h: 42 }), linha: (rot, partes, total) => { R.linhas.push({ rot: String(rot), partes, total: String(total) }); }, titulo: (s, e) => { R.titulos.push(s); R.linhas.push({ titulo: s }); }, capa: c => { R.capa = c; } };
  return new Proxy(base, { get: (o, k) => k in o ? o[k] : k === "then" ? undefined : nada });
} };

const testes = [], caso = (nome, f) => FORMATOS.forEach(q => testes.push([nome + " · " + q, () => { formato = q; R = null; return f(); }]));
const so = () => R.linhas.filter(l => !l.titulo), n = s => +String(s).replace(/\./g, "");
const priv = (p, ler = f => JSON.parse(fs.readFileSync(f, "utf8"))) => fs.existsSync(aqui(p)) ? ler(aqui(p)) : null;

/* ---------- gato ---------- */
async function gato(receita, modelo) {
  const G = GatinhosReceita; modelo = G.conferirModelo(receita, modelo); await GatinhosPDF.gerar({ formato, receita: G.comMateriais(receita, modelo), modelo, vistas: null, mapa: { largura: 700, altura: 900, celulas: [], vs: [], olhos: [] } });
  const tela = G.linhas(G.comCarinha(receita, modelo), modelo), ini = R.linhas.findIndex(l => l.titulo === "corpo e cabeça") + 1, doc = R.linhas.slice(ini, ini + tela.length);
  assert.ok(tela.length); assert.deepStrictEqual(doc.map(l => [l.rot, l.total]), tela.map(l => [G.rotulo(l), String(l.total)]));
  const avisos = G.comCarinha(receita, modelo).montagem.filter(x => x.depois_da_carreira <= receita.corpo.carreiras.length).map(x => x.texto); avisos.forEach(x => assert.ok(R.textos.includes(x), "recado fora do documento: " + x));
  tela.forEach((l, i) => l.partes.forEach((p, k) => { assert.strictEqual(doc[i].partes[k].cor, p.cor); assert.ok(doc[i].partes[k].texto.startsWith(p.texto)); }));
  let r = 0; tela.forEach(l => { assert.strictEqual(l.de, r + 1, "carreira pulada"); r = l.ate; }); assert.strictEqual(r, receita.corpo.carreiras.length);
  const cores = new Set(Object.values(modelo.corpo).join("")); assert.ok([...cores].every(c => R.materiais.some(m => m.chave === c)), "cor fora dos materiais");
}
const eg = GATINHOS_EXEMPLO;
eg.modelos.forEach(m => caso("gato, " + m.nome, () => gato(eg.receita, m)));
{ const r = priv("gatinhos-privado/receita-loafcat.json"), m = priv("gatinhos-privado/modelos-loafcat.json"); if (r && m) (m.modelos || m).forEach((x, i) => caso("gato particular " + (i + 1), () => gato(r, x))); }

/* ---------- cachorro ---------- */
async function cao(D, muda) {
  const B = Bicho.monta(D);
  for (const m of D.modelos) {
    const cor = m.cores ? [...m.cores] : B.N.map(() => D.fios[0].id); if (muda) muda(B, cor);
    const fios = Object.fromEntries(D.fios.map(f => [f.id, { n: f.nome, c: f.cor, m: f.mistura }]));
    await CachorroPDF.gerar({ formato, bicho: B, cor, fios, modelo: m.nome, rotulo: x => "R" + (x.de || x.r || ""), fotos: {} });
    const pecas = Bicho.pecasDaReceita(B, cor), tela = pecas.flatMap(p => p.linhas), doc = so();
    assert.ok(tela.length); assert.deepStrictEqual(doc.map(l => [l.partes.map(p => [p.cor, p.texto]), l.total]), tela.map(x => [x.trechos.map(t => [t.c, t.t]), String(x.total)]));
    B.ordem.forEach(pc => assert.ok(R.titulos.some(t => t.startsWith(B.nome[pc])), "peça fora do documento: " + pc));
    assert.strictEqual(R.materiais.reduce((s, c) => s + n(c.uso.split(" ")[0]), 0), B.N.length, "pontos por cor");
  }
}
caso("cachorro, exemplo", () => cao(bolinhaExemplo()));
caso("cachorro, cores diferentes entre carreiras", () => cao(bolinhaExemplo(), (B, cor) => { const f = [...new Set(cor)]; cor.forEach((c, i) => { cor[i] = f[(i >> 3) % f.length]; }); }));
{ const D = priv("cachorro-privado/cachorro-dados.js", f => { const antes = new Set(Object.keys(globalThis)); vm.runInThisContext(fs.readFileSync(f, "utf8"), f); return Object.keys(globalThis).filter(k => !antes.has(k)).map(k => globalThis[k]).find(v => v && v.pontos && v.modelos) || null; }); if (D) caso("cachorro particular", () => cao(D)); }

/* ---------- corpo ---------- */
async function corpo(rec) {
  const c = Motor.confere(rec); assert.ok(c.ok); const rot = x => x.de === x.ate ? "R" + x.de : `R${x.de} a R${x.ate}`;
  const linhas = c.L.map(x => ({ peca: x.peca, rotulo: rot(x), cor: x.row.cor || 0, texto: x.uniao ? "união" : x.row.t, rep: x.uniao ? 1 : x.row.rep, da: x.da, nota: x.row.nota || "" }));
  await CorpinhosPDF.gerar({ formato, rec, linhas, sub: "", medidas: [["altura", "10", "cm"]], posicoes: ["posição"], rosto: [], fotos: {} });
  if (compacto()) { const usados = rec.cores.map((c, i) => i).filter(i => linhas.some(l => l.cor === i)); R.linhas.forEach(l => (l.partes || []).forEach(p => { p.cor = usados["ABCDEFGHIJKLMNOPQRSTUVWXYZ".indexOf(p.cor)]; })); }
  assert.deepStrictEqual(so().map(l => [l.rot, l.partes[0].cor, l.partes[0].texto.replace(/ \(\d+ carreiras\)$/, ""), l.total]), linhas.map(l => [l.rotulo, l.cor, l.texto, String(l.da)]));
  linhas.forEach((l, i) => assert.strictEqual(l.rep > 1, / carreiras\)$/.test(so()[i].partes[0].texto)));
  rec.pecas.forEach(p => assert.ok(R.titulos.includes(p.nome.toLowerCase()), "peça fora do documento"));
}
caso("corpo, exemplo", () => corpo(EXEMPLO));
((priv("corpinhos-privado/receitas.json") || {}).receitas || []).forEach((r, i) => caso("corpo particular " + (i + 1), () => corpo(r)));

/* ---------- tapeçaria ---------- */
function grafico(w, h, cores, f) { const pal = Array.from({ length: cores }, (_, k) => ({ hex: "#" + (0x112233 * (k + 1) % 0xffffff).toString(16).padStart(6, "0"), nome: k ? "cor " + (k <= 26 ? String.fromCharCode(64 + k) : k) : "fundo" })), c = new Uint8Array(w * h); for (let k = 0; k < c.length; k++) c[k] = f(k % w, (k / w) | 0) % cores; return { w, h, c, pal, pontoL: .5, pontoA: .55 }; }
async function tapecaria(G, circular) {
  const conta = G.pal.map((p, k) => G.c.filter(v => v === k).length); let paginas = 0;
  await PainelPDF.gerar({ formato, grafico: G, conta, tamanho: "", circular, confirma: x => { paginas = x; return true; } });
  /* as carreiras do documento, lidas no sentido indicado, refazem o gráfico */
  if (compacto()) { const { s } = PainelPDF.simbolos(G.pal, conta); R.linhas.forEach(l => (l.partes || []).forEach(p => { p.cor = +Object.keys(s).find(k => s[k] === p.cor); })); }
  const volta = new Uint8Array(G.w * G.h).fill(255); let ant = null, partes = [], feitas = 0;
  const fecha = () => { if (!ant) return; const [de, ate = de] = ant.match(/\d+/g).map(Number); for (let r = de; r <= ate; r++) { let i = 0; partes.forEach(p => { for (let q = 0; q < +p.texto; q++, i++) volta[(G.h - r) * G.w + (!circular && r % 2 === 0 ? i : G.w - 1 - i)] = p.cor; }); assert.strictEqual(i, G.w, ant); feitas++; } };
  so().forEach(l => { if (l.rot !== "continuação") { fecha(); ant = l.rot; partes = []; } partes.push(...l.partes); if (l.total) assert.strictEqual(n(l.total), G.w); }); fecha();
  assert.strictEqual(feitas, G.h); assert.deepStrictEqual(volta, G.c);
  /* as folhas cobrem cada ponto uma única vez, e cada ponto tem um símbolo */
  const area = compacto() ? PainelPDF.areaCompacta(formato) : formato === "paisagem" ? { ...PainelPDF.AREA_DEITADA } : { L: 606, A: 810 }, D = compacto() || formato === "paisagem" ? PainelPDF.folhas(G, compacto() ? area : PainelPDF.AREA_DEITADA) : PainelPDF.folhas(G), vez = new Uint8Array(G.w * G.h); D.F.forEach(f => { for (let y = f.y0; y <= f.y1; y++) for (let x = f.x0; x <= f.x1; x++) vez[(y - 1) * G.w + x - 1]++; }); assert.ok(vez.every(v => v === 1));
  D.F.forEach(f => { assert.ok((f.x1 - f.x0 + 1) * D.cw <= area.L + 1 && (f.y1 - f.y0 + 1) * D.ch <= area.A + 1, "folha maior que a área"); assert.ok(D.cw >= 9.9); if (compacto()) assert.ok(Math.min(D.cw, D.ch) * PdfSinint.K >= 11.99, "célula menor que 12 pt"); });
  assert.strictEqual(R.doc.filter(d => d[0] === "text").length, G.w * G.h);
  const { usadas, s } = PainelPDF.simbolos(G.pal, conta); assert.strictEqual(new Set(usadas.map(k => s[k])).size, usadas.length, "símbolo repetido");
  assert.strictEqual(R.materiais.length, usadas.length); assert.ok(paginas >= (formato === "computador" ? 3 + D.F.length / 2 : 3 + D.F.length));
}
for (const circular of [false, true]) {
  const nome = circular ? ", circular" : ", ida e volta";
  caso("tapeçaria, 22 × 22" + nome, () => tapecaria(grafico(22, 22, 6, (x, y) => (x * y) >> 4), circular));
  caso("tapeçaria, 123 × 77" + nome, () => tapecaria(grafico(123, 77, 5, (x, y) => (x >> 2) + (y >> 1)), circular));
  caso("tapeçaria, 260 × 9 com 1 ponto por troca" + nome, () => tapecaria(grafico(260, 9, 40, (x, y) => x + y), circular));
  caso("tapeçaria, 2 × 200" + nome, () => tapecaria(grafico(2, 200, 2, (x, y) => x + (y >> 3)), circular));
}
caso("tapeçaria: o pdf não é gerado quando a confirmação é recusada", async () => { const G = grafico(20, 20, 2, x => x); assert.strictEqual(await PainelPDF.gerar({ formato, grafico: G, conta: [200, 200], tamanho: "", confirma: () => false }), null); assert.strictEqual(R && (R.capa || R.X), compacto() ? null : undefined); });

(async () => {
  let falhas = 0; for (const [nome, f] of testes) try { await f(); console.log("ok    " + nome); } catch (e) { falhas++; console.log("FALHA " + nome + "\n      " + e.stack.split("\n").slice(0, 12).join("\n")); }
  console.log(falhas ? falhas + " falharam" : testes.length + " passaram"); process.exitCode = falhas ? 1 : 0;
})();
