// Testes do Painel de tapeçaria. Rodam no Node, sem instalar nada:
//   node painel/testes/testar.js
// As funções de cálculo são testadas sempre, com desenhos feitos aqui mesmo. As imagens particulares só entram
// se a pasta painel-privado/ existir, e aí a página abre num Chrome ou Edge da máquina (ou no de CHROME=caminho).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const { spawn } = require("child_process");
const { pathToFileURL } = require("url");

const JS = ["imagem.js", "grade.js", "leitura.js"].map(f => path.join(__dirname, "..", "js", f));
// os scripts da página são comuns (sem módulos): rodam aqui mesmo, com global fazendo o papel de window
global.window = global;
for (const f of JS) vm.runInThisContext(fs.readFileSync(f, "utf8"), { filename: f });
const { Imagem, Grade, Leitura } = global;

let falhas = 0, total = 0;
async function caso(nome, fn) {
  total++;
  try { const info = await fn(); console.log("ok    " + nome + (info ? "  " + info : "")); }
  catch (e) { falhas++; console.log("FALHA " + nome + "\n      " + e.message); }
}
// sorteio com semente, para o teste dar sempre o mesmo resultado
const semente = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// desenho simples em pixels, com a cor dada por uma função e a borda suavizada (4 × 4 amostras por pixel)
function pinta(w, h, cor) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = [0, 0, 0]; for (let a = 0; a < 16; a++) { const c = cor(x + (a % 4 + .5) / 4, y + ((a >> 2) + .5) / 4); s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; }
    const k = (y * w + x) * 4; data[k] = s[0] / 16; data[k + 1] = s[1] / 16; data[k + 2] = s[2] / 16; data[k + 3] = 255;
  }
  return { w, h, data };
}
function abre(im, preset, op) { const E = Leitura.novo(); E.sorte = semente(7); Leitura.usaPreset(E, preset); Object.assign(E.op, op); Grade.poeImagem(E, im); return E; }
const desenho = g => { let t = ""; for (let y = 0; y < g.h; y++) t += "\n      " + [...g.c.slice(y * g.w, (y + 1) * g.w)].map(v => ".ABCDEFGHIJ"[v]).join(""); return t; };

async function contas() {
  await caso("homografia: os 4 cantos vão para o retângulo e voltam", () => {
    const c = [[31, 42], [580, 12], [611, 733], [8, 690]], r = [[0, 0], [400, 0], [400, 500], [0, 500]], ida = Imagem.homografia(c, r), volta = Imagem.homografia(r, c);
    const perto = (a, b) => assert(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, `${a} devia ser ${b}`);
    c.forEach((p, i) => { perto(Imagem.aplica(ida, ...p), r[i]); perto(Imagem.aplica(volta, ...r[i]), p); });
    const m = [217, 333]; perto(Imagem.aplica(volta, ...Imagem.aplica(ida, ...m)), m);
  });

  await caso("girar 4 vezes e espelhar 2 vezes devolvem a mesma imagem", () => {
    const im = pinta(7, 5, (x, y) => [x * 30, y * 40, 90]); let g = im; for (let i = 0; i < 4; i++) { g = Imagem.gira(g); if (i == 0) assert.deepStrictEqual([g.w, g.h], [5, 7]); }
    assert.deepStrictEqual(g, im); assert.deepStrictEqual(Imagem.espelha(Imagem.espelha(im)), im);
    // o canto de cima à esquerda vai para cima à direita
    assert.deepStrictEqual([...Imagem.gira(im).data.slice(4 * 4, 4 * 4 + 3)], [...im.data.slice(0, 3)]);
  });

  await caso("grade de período 17,3 px: acha o período e deixa a faixa de números de fora", () => {
    const P = 17.3, nx = 30, ny = 24, A = [[255, 255, 255], [190, 40, 60], [60, 120, 80]], sorte = semente(3);
    const cel = Array.from({ length: nx * ny }, () => A[(sorte() * 3) | 0]), M = 9, W = Math.round(M + nx * P + P * 1.6), H = Math.round(M + ny * P + P * 1.6);
    // embaixo e à direita, tracinhos no lugar dos números, um por quadradinho
    const im = pinta(W, H, (x, y) => {
      x -= M; y -= M; if (x < 0 || y < 0) return [255, 255, 255];
      const i = Math.floor(x / P), j = Math.floor(y / P), u = x - i * P, v = y - j * P;
      if (x < nx * P + 1 && y < ny * P + 1 && (u < 1 || v < 1)) return [120, 120, 120];
      if (i < nx && j < ny) return cel[j * nx + i];
      if ((i < nx) != (j < ny) && u > 4 && u < 13 && v > 4 && v < 13 && (u < 6 || u > 11 || v < 6)) return [40, 40, 40];
      return [255, 255, 255];
    });
    const L = Grade.linhas(Grade.cinza(im), im.w, im.h);
    assert(Math.abs(L.px.per - P) < .05 && Math.abs(L.py.per - P) < .05, `achou ${L.px.per} e ${L.py.per}`);
    const E = abre(im, "grafico", { medida: "n" }); Grade.acharGrade(E);
    assert.strictEqual(E.preset, "grafico"); assert.deepStrictEqual([E.nx, E.ny], [nx, ny]);
    const g = Leitura.ler(E), cor = Leitura.podaPaleta(g.c, g.pal).pal.length; assert.strictEqual(cor, 3);
    for (let k = 0; k < g.c.length; k++) assert(Imagem.d2(Imagem.hex2rgb(g.pal[g.c[k]].hex), cel[k]) < 30, "ponto " + k + " com outra cor");
    return `${L.px.per.toFixed(2)} × ${L.py.per.toFixed(2)} px, ${E.nx} × ${E.ny}`;
  });

  await caso("aplicaTamanho: 40 × 40 vai para 20 × 20 e 60 × 60 sem perder cor com 4 pontos ou mais", () => {
    const w = 40, c = new Uint8Array(w * w), poe = (x, y, k, a = 2, b = 2) => { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) c[(y + j) * w + x + i] = k; };
    poe(4, 4, 1, 14, 12); poe(22, 6, 2, 12, 9); poe(9, 9, 3); poe(26, 9, 4); poe(12, 28, 5); poe(25, 25, 6, 3, 3); // 3 e 4 caem entre os pontos novos
    const pal = ["#fff6f8", "#8e1b3d", "#f5a3bd", "#f2c14e", "#3f7d4e", "#6fae6b", "#222244"].map((hex, k) => ({ hex, nome: "" + k })), g = { w, h: w, c, pal };
    for (const n of [20, 60]) {
      const r = Leitura.aplicaTamanho(g, n, n, true); assert.deepStrictEqual([r.w, r.h, r.c.length], [n, n, n * n]);
      assert.deepStrictEqual(r.pal.map(p => p.nome).sort(), pal.map(p => p.nome), `em ${n} × ${n} ficaram ${r.pal.map(p => p.nome)}`);
    }
  });

  await caso("peça pequena: círculo com contorno fino e dois olhos em 15 × 15", () => {
    const R = 230, im = pinta(600, 600, (x, y) => { const r = Math.hypot(x - 300, y - 300); if (Math.hypot(x - 210, y - 250) < 17 || Math.hypot(x - 390, y - 250) < 17) return [34, 34, 34]; return r > R ? [255, 255, 255] : r > R - 6 ? [34, 34, 34] : [232, 163, 61]; });
    // com a imagem toda, que deixa fundo em volta. Quando o corte encosta na figura, o contorno não tem onde ficar
    const E = abre(im, "auto", { medida: "a", cm: 15 }), g = Leitura.ler(E), n = g.w; assert.deepStrictEqual([g.w, g.h], [15, 15]);
    const cor = hex => g.pal.findIndex(p => Imagem.d2(Imagem.hex2rgb(p.hex), hex) < 3000), preto = cor([34, 34, 34]), laranja = cor([232, 163, 61]); assert(preto >= 0 && laranja >= 0, "cores " + g.pal.map(p => p.hex));
    // contorno fechado: do laranja não se chega na borda sem atravessar o preto
    const meio = 7 * n + 7, pilha = [meio], vis = new Set(pilha); assert.strictEqual(g.c[meio], laranja);
    while (pilha.length) { const q = pilha.pop(), x = q % n, y = (q / n) | 0; assert(x > 0 && y > 0 && x < n - 1 && y < n - 1, "o contorno está aberto" + desenho(g)); for (const z of [q - 1, q + 1, q - n, q + n]) if (g.c[z] != preto && !vis.has(z)) { vis.add(z); pilha.push(z); } }
    // os olhos: duas manchas pretas cercadas de laranja, uma de cada lado
    const olhos = []; for (let k = 0; k < g.c.length; k++) if (g.c[k] == preto && [k - 1, k + 1, k - n, k + n].filter(z => vis.has(z)).length >= 3) olhos.push(k % n);
    assert(olhos.some(x => x < 7) && olhos.some(x => x > 7), "faltou olho" + desenho(g));
    return desenho(g);
  });

  await caso("grade que começa na beirada da imagem: nenhuma fileira fica de fora", () => {
    for (const P of [15, 16, 17, 17.3, 20.4]) {
      const nx = 14, ny = 12, im = pinta(Math.round(nx * P), Math.round(ny * P), (x, y) => { const i = Math.floor(x / P), j = Math.floor(y / P); return x - i * P < 1 || y - j * P < 1 ? [120, 120, 120] : j == 0 ? [196, 22, 28] : ((i >> 1) + (j >> 1)) % 2 ? [255, 248, 236] : [23, 106, 78]; });
      const E = abre(im, "grafico", { medida: "n" }); Grade.acharGrade(E); assert.deepStrictEqual([E.nx, E.ny], [nx, ny], "período " + P);
      const g = Leitura.ler(E); assert(Imagem.d2(Imagem.hex2rgb(g.pal[g.c[0]].hex), [196, 22, 28]) < 30, "a primeira fileira sumiu, período " + P);
    }
  });

  await caso("contorno fino em 15 × 15 fecha onde o corte encosta na figura, e não risca figura cortada", () => {
    const bola = corte => pinta(600, 600, (x, y) => { const r = Math.hypot(x - 300, y - 300 - corte); return r > 270 ? [255, 255, 255] : r > 264 ? [34, 34, 34] : [232, 163, 61]; });
    const le = im => { const E = abre(im, "auto", { medida: "a", cm: 15 }); Grade.acharGrade(E); const g = Leitura.ler(E), l = g.pal.map(p => { const c = Imagem.hex2rgb(p.hex); return c[0] < 90 ? "p" : c[2] < 120 ? "l" : "b"; }); return { ...g, t: k => l[g.c[k]] }; };
    const g = le(bola(0)); for (let i = 0; i < g.w; i++) for (const k of [i, (g.h - 1) * g.w + i]) assert.notStrictEqual(g.t(k), "l", "abriu em cima ou embaixo" + desenho(g));
    for (let j = 0; j < g.h; j++) for (const k of [j * g.w, j * g.w + g.w - 1]) assert.notStrictEqual(g.t(k), "l", "abriu do lado" + desenho(g));
    const c = le(bola(200)), meio = (c.h - 1) * c.w + (c.w >> 1); assert.strictEqual(c.t(meio), "l", "riscou embaixo" + desenho(c));
  });

  await caso("aplicaTamanho: linha de 4 pontos e pontos soltos, em tom claro ou escuro, não somem em nenhuma posição", () => {
    const formas = [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [5, 0], [0, 5], [5, 5]], [[0, 0], [1, 0], [0, 1], [1, 1]]];
    for (const n of [15, 20, 33, 60]) for (const f of formas) for (const hex of ["#222222", "#f5a3bd"]) for (let d = 0; d < 16; d++) {
      const c = new Uint8Array(1600); f.forEach(([x, y]) => c[(y + 15 + (d >> 2)) * 40 + x + 15 + d % 4] = 1);
      const r = Leitura.aplicaTamanho({ w: 40, h: 40, c, pal: [{ hex: "#fff6f8", nome: "a" }, { hex, nome: "b" }] }, n, n, true); assert.strictEqual(r.pal.length, 2, `sumiu em ${n} × ${n}: ${JSON.stringify(f)} ${hex}`);
    }
  });

  await caso("a florzinha de exemplo lê 22 × 22 com 6 cores, ponto por ponto", () => {
    const E = abre(Imagem.florzinha(), "auto", { medida: "n" }), aviso = Grade.acharGrade(E), g = Leitura.ler(E);
    assert.strictEqual(E.preset, "grafico"); assert.strictEqual(aviso, "Gráfico com grade identificado: o tipo de imagem foi alterado. {tam}");
    assert.deepStrictEqual([g.w, g.h, g.pal.length], [22, 22, 6]);
    const par = {}; Imagem.FLOR.join("").split("").forEach((l, k) => { if (l in par) assert.strictEqual(g.c[k], par[l]); par[l] = g.c[k]; });
  });

  await caso("versões: um desenho dá mais de uma, do menor para o maior número de cores, e o gráfico pronto dá uma", () => {
    const T = [[232, 163, 61], [142, 27, 61], [63, 125, 78], [70, 90, 190], [242, 193, 78], [245, 163, 189], [120, 60, 150], [60, 170, 170]];
    const im = pinta(400, 400, (x, y) => { const r = Math.hypot(x - 200, y - 200); return r > 180 ? [255, 255, 255] : T[(((Math.atan2(y - 200, x - 200) + Math.PI) / (2 * Math.PI) * 8) | 0) % 8]; });
    const E = abre(im, "auto", { medida: "a", cm: 30 }); Grade.acharGrade(E); const v = Leitura.versoes(E), n = v.map(o => o.g.pal.length);
    assert(v.length > 1, "saiu uma só"); assert.deepStrictEqual(n, n.slice().sort((a, b) => a - b));
    const F = abre(Imagem.florzinha(), "auto", { medida: "n" }); Grade.acharGrade(F); assert.strictEqual(Leitura.versoes(F).length, 1);
    return v.map(o => o.nome + " " + o.g.pal.length).join(", ");
  });
}

// ---------- navegador da máquina, comandado pelo protocolo de depuração do Chrome ----------
function achaNavegador() {
  const e = process.env, l = [e.CHROME];
  for (const r of [e.ProgramFiles, e["ProgramFiles(x86)"], e.LOCALAPPDATA]) if (r) l.push(path.join(r, "Google/Chrome/Application/chrome.exe"), path.join(r, "Microsoft/Edge/Application/msedge.exe"));
  l.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser");
  return l.find(f => f && fs.existsSync(f));
}
async function navegador(exe) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "painel-")), proc = spawn(exe, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + pasta, "--no-first-run", "--disable-gpu", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((ok, ruim) => { let t = ""; proc.stderr.on("data", d => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); proc.on("error", ruim); proc.on("exit", () => ruim(new Error("o navegador fechou antes da hora"))); setTimeout(() => ruim(new Error("o navegador não respondeu")), 20000).unref(); });
  const ws = new WebSocket(url), espera = new Map(); let id = 0, sessao; await new Promise((ok, ruim) => { ws.onopen = ok; ws.onerror = ruim; });
  ws.onmessage = m => { const r = JSON.parse(m.data), p = espera.get(r.id); if (p) { espera.delete(r.id); r.error ? p[1](new Error(r.error.message)) : p[0](r.result); } };
  const manda = (method, params = {}) => new Promise((ok, ruim) => { espera.set(++id, [ok, ruim]); ws.send(JSON.stringify({ id, method, params, sessionId: sessao })); });
  const { targetId } = await manda("Target.createTarget", { url: "about:blank" }); sessao = (await manda("Target.attachToTarget", { targetId, flatten: true })).sessionId;
  const roda = async expression => { const r = await manda("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return r.result.value; };
  const fecha = async () => { const fim = new Promise(ok => proc.on("exit", ok)); const s = sessao; sessao = undefined; manda("Browser.close").catch(() => {}); await Promise.race([fim, new Promise(ok => setTimeout(ok, 5000))]); proc.kill(); try { fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) {} };
  const abre = async f => { await manda("Page.navigate", { url: pathToFileURL(f).href }); for (let i = 0; i < 400; i++) { if (await roda("!!window.Painel").catch(() => false)) return; await new Promise(r => setTimeout(r, 50)); } throw new Error("a página não abriu"); };
  return { manda, roda, abre, fecha };
}

async function amostras() {
  const A = path.join(__dirname, "..", "..", "painel-privado", "amostras");
  if (!fs.existsSync(path.join(A, "amostras.json"))) return console.log("pulado imagens particulares (sem painel-privado/)");
  const exe = achaNavegador(); if (!exe || typeof WebSocket == "undefined") return console.log("pulado imagens particulares (" + (exe ? "precisa do Node 22 ou mais novo" : "não achei Chrome nem Edge") + ")");
  const casos = JSON.parse(fs.readFileSync(path.join(A, "amostras.json"))), esperado = JSON.parse(fs.readFileSync(path.join(A, "esperado.json"))), N = await navegador(exe), saida = [];
  try {
    await N.abre(path.join(__dirname, "..", "index.html"));
    await N.roda(`Painel.E.sorte = (${semente})(1); window.ate = async f => { for (let i = 0; i < 400; i++) { if (f()) return; await new Promise(r => setTimeout(r, 25)); } throw Error("a página não respondeu"); }`);
    await N.roda(`window.confere = ${(c, s) => {
      const { E, vaiPara } = Painel; E.sorte = (SEMENTE)(s); vaiPara("prep"); Leitura.escolhePreset(E, c.tipo); E.op.medida = c.medida; if (c.cm) E.op.cm = c.cm; E.op.simbolos = !!c.simbolos;
      Grade.poeCantos(E, c.cantos || E.cantos); Grade.acharGrade(E); Painel.mostra(); const g = Leitura.ler(E);
      return { tipo: E.preset, w: g.w, h: g.h, cores: g.pal.length, cantos: E.cantos, c: g.c.join(), pal: g.pal.map(p => p.hex + p.nome).join() };
    }}`.replace("(SEMENTE)", `(${semente})`));
    const { root } = await N.manda("DOM.getDocument"), campo = (await N.manda("DOM.querySelector", { nodeId: root.nodeId, selector: "#arquivo" })).nodeId;
    for (let n = 0; n < casos.length; n++) {
      const c = casos[n], e = esperado[n].resultado;
      await caso(`imagem particular ${n + 1} de ${casos.length} (${c.tipo}${c.cm ? `, ${c.cm} cm` : ""})`, async () => {
        const v = await N.roda("Painel.versao"); await N.manda("DOM.setFileInputFiles", { nodeId: campo, files: [path.join(A, c.arquivo)] }); await N.roda(`ate(() => Painel.versao > ${v})`);
        const g = await N.roda(`confere(${JSON.stringify(c)}, ${+process.env.SEMENTE || 7})`); saida.push(g);
        const t = `${g.w} × ${g.h}, ${g.cores} cores`, m = `esperado ${e.tipo} ${e.w} × ${e.h}, ${e.cores} cores; saiu ${g.tipo} ${t}`;
        assert.strictEqual(g.tipo, e.tipo, m); assert(Math.abs(g.w - e.w) <= 1 && Math.abs(g.h - e.h) <= 1 && Math.abs(g.cores - e.cores) <= 1, m); return t;
      });
    }
  } finally { await N.fecha(); }
  if (process.env.SAIDA) fs.writeFileSync(process.env.SAIDA, JSON.stringify(saida));
}

(async () => {
  await contas();
  await amostras();
  console.log(falhas ? `\n${falhas} de ${total} falharam` : `\n${total} testes passaram`);
  process.exit(falhas ? 1 : 0);
})();
