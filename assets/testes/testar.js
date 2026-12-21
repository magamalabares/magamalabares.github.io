// Testes do pacote .zip, no Node, sem instalar nada: node assets/testes/testar.js
// Usa só os exemplos das páginas. Com um pacote de verdade: node assets/testes/testar.js caminho/do/pacote.zip
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), zlib = require("zlib"), assert = require("assert");
const RAIZ = path.join(__dirname, "..", "..");
const guarda = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: k => guarda.has(k) ? guarda.get(k) : null, setItem: (k, v) => { guarda.set(k, String(v)); }, removeItem: k => { guarda.delete(k); }
} });
globalThis.window = globalThis;
for (const f of ["gatinhos/js/exemplo.js", "gatinhos/js/receita.js", "cachorro/js/trama.js", "cachorro/js/bicho.js", "cachorro/js/exemplo.js",
  "corpinhos/js/motor.js", "corpinhos/js/exemplo.js", "corpinhos/js/arquivos.js", "escudos/js/exemplo.js", "escudos/js/prontos.js", "assets/pacote.js"]) vm.runInThisContext(fs.readFileSync(path.join(RAIZ, f), "utf8"), f);

const ler = k => JSON.parse(guarda.get(k) || "null"), copia = x => JSON.parse(JSON.stringify(x));
function zipar(arquivos, { senha = 0 } = {}) {
  const partes = [], indice = []; let onde = 0;
  Object.entries(arquivos).forEach(([nome, t], i) => {
    const n = Buffer.from(nome), cru = Buffer.from(t), metodo = i % 2 ? 0 : 8, d = metodo ? zlib.deflateRawSync(cru) : cru;
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(metodo, 8); l.writeUInt16LE(n.length, 26);   // tamanhos só no índice
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(senha, 8); c.writeUInt16LE(metodo, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(cru.length, 24);
    c.writeUInt16LE(n.length, 28); c.writeUInt32LE(onde, 42);
    partes.push(l, n, d); indice.push(c, n); onde += 30 + n.length + d.length;
  });
  const ind = Buffer.concat(indice), f = Buffer.alloc(22), n = Object.keys(arquivos).length;
  f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(n, 8); f.writeUInt16LE(n, 10); f.writeUInt32LE(ind.length, 12); f.writeUInt32LE(onde, 16);
  return new Blob([...partes, ind, f]);
}
const abrir = arquivos => MgPacote.abrir(zipar(arquivos), "");

const bicho = bolinhaExemplo(), corpo = Arquivos.confereReceita(EXEMPLO);
const versao = { id: "v1", receita: corpo.id, nome: "Minha", rec: corpo };
const escudo = (nome, largura) => ({ formato: "escudos-prontos-1", escudos: [{ id: "exemplo", nome, versoes: { unica: ESCUDOS_EXEMPLO }, tamanhos: [{ largura, base: 1.6, relevo: 0.4, versao: "unica" }] }] });
const tudo = {
  "LEIA.txt": "oi", "a/fotos/x.json": "[1,2]", "a/estragado.json": "{", "a/receita.json": JSON.stringify(GATINHOS_EXEMPLO.receita),
  "a/modelos.json": "\uFEFF" + JSON.stringify({ formato: "gatinhos-modelos/1", modelos: GATINHOS_EXEMPLO.modelos }),
  "b/c/bicho-dados.js": "/* nota */\nwindow.SININT_BICHO=" + JSON.stringify(bicho) + ";",
  "d/receitas.json": JSON.stringify({ formato: "corpinhos-receitas-1", receitas: [EXEMPLO] }),
  "d/versoes.json": JSON.stringify({ formato: "corpinhos-versoes-1", versoes: [versao] }),
  "e/escudos-dados.js": "window.MG_ESCUDOS_DADOS = " + JSON.stringify(escudo("Exemplo", 25)) + ";"
};
const testes = {
  "cada arquivo vai para o lugar da sua página": async () => {
    const { entrou, avisos } = await abrir(tudo);
    assert.deepEqual(entrou.map(u => u.pasta), ["gatinhos", "cachorro", "corpinhos", "escudos"]); assert.deepEqual(avisos, []);
    assert.equal(ler("mg-escudos-prontos").escudos[0].tamanhos[0].largura, 25);
    assert.deepEqual(ler("mg-gatinhos-receita").receita, copia(GATINHOS_EXEMPLO.receita));
    assert.equal(ler("mg-gatinhos-receita").modelos.length, GATINHOS_EXEMPLO.modelos.length);
    assert.deepEqual(ler("mg-cachorro-dados"), copia(bicho));   // sem IndexedDB no Node, vai para o localStorage
    assert.equal(ler("mg-corpinhos-receitas").length, 1); assert.equal(ler("mg-corpinhos-versoes").length, 1);
  },
  "escudo pronto com o mesmo id é trocado, e os outros continuam": async () => {
    guarda.set("mg-escudos-prontos", JSON.stringify({ formato: "escudos-prontos-1", escudos: [{ ...escudo("Outro", 10).escudos[0], id: "outro" }, escudo("Velho", 10).escudos[0]] }));
    await abrir({ "x.json": JSON.stringify(escudo("Novo", 30)) });
    const E = ler("mg-escudos-prontos").escudos; assert.deepEqual(E.map(e => e.nome), ["Outro", "Novo"]); assert.equal(E[1].tamanhos[0].largura, 30);
  },
  "abrir o mesmo pacote de novo não muda nada": async () => {
    await abrir(tudo); const antes = [...guarda]; await abrir(tudo); assert.deepEqual([...guarda], antes);
  },
  "versão mudada no navegador continua lá, e a do pacote entra uma vez como cópia": async () => {
    const minha = copia(versao); minha.rec.mm += 1; guarda.set("mg-corpinhos-versoes", JSON.stringify([Arquivos.confereVersao(minha)]));
    const { avisos } = await abrir(tudo); assert.equal(avisos.length, 1);
    await abrir(tudo); const V = ler("mg-corpinhos-versoes");
    assert.equal(V.length, 2); assert.equal(V[0].rec.mm, minha.rec.mm); assert.equal(V[1].rec.mm, corpo.mm); assert.notEqual(V[1].id, V[0].id);
  },
  "receita nova troca a original e guarda os rascunhos com mudanças": async () => {
    const velha = copia(corpo), mexida = copia(corpo); velha.mm += 1; mexida.mm += 2;
    guarda.set("mg-corpinhos-receitas", JSON.stringify([velha]));
    guarda.set("mg-corpinhos-rascunhos", JSON.stringify([[corpo.id, velha]])); await abrir(tudo);
    assert.equal(ler("mg-corpinhos-receitas")[0].mm, corpo.mm); assert.deepEqual(ler("mg-corpinhos-rascunhos"), []);
    guarda.set("mg-corpinhos-receitas", JSON.stringify([velha]));
    guarda.set("mg-corpinhos-rascunhos", JSON.stringify([[corpo.id, mexida]])); await abrir(tudo);
    assert.equal(ler("mg-corpinhos-rascunhos")[0][1].mm, mexida.mm);
  },
  "dado estragado vira aviso, não apaga o que já estava e não atrapalha os outros": async () => {
    await abrir(tudo); const antes = guarda.get("mg-cachorro-dados"), ruim = copia(bicho); ruim.pontos[0] = [];
    const { entrou, avisos } = await abrir({ ...tudo, "b/c/bicho-dados.js": "window.SININT_BICHO=" + JSON.stringify(ruim) });
    assert.deepEqual(entrou.map(u => u.pasta), ["gatinhos", "corpinhos", "escudos"]); assert.equal(avisos.length, 1); assert.equal(guarda.get("mg-cachorro-dados"), antes);
  },
  "os gatinhos salvos não são tocados": async () => {
    guarda.set("mg-gatinhos-meus", "[1]"); await abrir(tudo); assert.equal(guarda.get("mg-gatinhos-meus"), "[1]");
  },
  "arquivo que não é pacote é recusado": async () => {
    await assert.rejects(MgPacote.abrir(new Blob(["oi"]), ""), /não é um \.zip/);
    await assert.rejects(abrir({ "LEIA.txt": "oi" }), /não tem dados/);
    await assert.rejects(MgPacote.abrir(zipar(tudo, { senha: 1 }), ""), /tem senha/);
    assert.equal(guarda.size, 0);
  }
};
(async () => {
  let falhas = 0;
  for (const [nome, f] of Object.entries(testes)) { guarda.clear(); try { await f(); console.log("ok   " + nome); } catch (e) { falhas++; console.log("ERRO " + nome + "\n" + e.stack); } }
  if (process.argv[2]) { guarda.clear(); console.log(await MgPacote.abrir(await fs.openAsBlob(process.argv[2]), "")); }
  process.exitCode = falhas ? 1 : 0;
})();
