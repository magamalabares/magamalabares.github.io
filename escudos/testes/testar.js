// Nº 11 · gerador de escudos · testes no Node, sem instalar nada: node escudos/testes/testar.js
// Com a pasta escudos-privado/, fora do repositório, confere também os escudos prontos de lá.
"use strict";
const fs = require("fs"), path = require("path");
const G = require("../js/geometria.js");
const fflate = require("../js/vendor/fflate.js");
const prontos = require("../js/prontos.js");

let falhas = 0, total = 0;
const ok = (cond, msg) => { total++; if (!cond) { falhas++; console.log("  FALHOU:", msg); } };
const perto = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

// ---------- SVG mínimo: M, L, H, V, C e Z absolutos, o bastante para os testes ----------
function formasDe(svg) {
  const formas = [];
  for (const m of svg.matchAll(/<path([^>]*)\/?>/g)) {
    const at = n => ((m[1].match(new RegExp(`\\b${n}="([^"]*)"`)) || [])[1]);
    const d = at("d"), cor = at("fill");
    if (!d || !cor || cor === "none") continue;
    const aneis = []; let cur = null, ult = [0, 0];
    const toks = d.match(/[MLHVCZmlhvcz]|-?\d*\.?\d+(?:e-?\d+)?/g);
    let i = 0, cmd = "";
    const n = () => +toks[i++];
    while (i < toks.length) {
      if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++];
      if (cmd === "M") { if (cur && cur.length > 2) aneis.push(cur); ult = [n(), n()]; cur = [ult]; cmd = "L"; }
      else if (cmd === "L") { ult = [n(), n()]; cur.push(ult); }
      else if (cmd === "H") { ult = [n(), ult[1]]; cur.push(ult); }
      else if (cmd === "V") { ult = [ult[0], n()]; cur.push(ult); }
      else if (cmd === "C") {
        const p1 = [n(), n()], p2 = [n(), n()], p3 = [n(), n()], p0 = ult;
        for (let k = 1; k <= 14; k++) {
          const t = k / 14, u = 1 - t;
          cur.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
            u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
        }
        ult = p3;
      } else if (cmd === "Z" || cmd === "z") { if (cur && cur.length > 2) aneis.push(cur); cur = null; }
      else throw Error("comando de caminho não previsto no teste: " + cmd);
    }
    if (cur && cur.length > 2) aneis.push(cur);
    formas.push({ cor: cor.toLowerCase(), aneis, parImpar: at("fill-rule") === "evenodd" });
  }
  return formas;
}

const EXEMPLO = fs.readFileSync(path.join(__dirname, "..", "js", "exemplo.js"), "utf8").match(/`([\s\S]*)`/)[1];
const OP = { largura: 25, base: 1.6, relevo: 0.4, bico: 0.4, camada: 0.2, simplificar: true, borda: 0.3, estrelas: null };

// Toda aresta orientada tem a oposta: a malha é fechada e com as normais coerentes.
function fechada(m) {
  const chave = (a, b) => {
    const p = i => [m.V[3 * i], m.V[3 * i + 1], m.V[3 * i + 2]].map(v => v.toFixed(5)).join(",");
    return p(a) + ">" + p(b);
  };
  const conta = new Map();
  for (let i = 0; i < m.T.length; i += 3) for (let j = 0; j < 3; j++) {
    const k = chave(m.T[i + j], m.T[i + (j + 1) % 3]);
    conta.set(k, (conta.get(k) || 0) + 1);
  }
  for (const [k, n] of conta) {
    const [a, b] = k.split(">"), volta = conta.get(b + ">" + a) || 0;
    if (volta !== n) return false;
  }
  return true;
}

function noGridDe(z, cam) {
  const k = (z - cam.primeira) / cam.h;
  return perto(z, cam.primeira, 1e-6) || (k > 0 && perto(k, Math.round(k), 1e-6));
}

function conferirEscudo(rotulo, formas, papeis, op, n) {
  const cores = G.regioes(formas);
  const res = G.calcular(cores, papeis || G.papeisPadrao(cores), op);
  ok(!res.erro, `${rotulo}: calcula sem erro (${res.erro || ""})`);
  if (res.erro) return null;
  const cam = G.camadaDe(op.bico, op.camada);
  ok(perto(res.W, op.largura), `${rotulo}: largura`);
  for (const [z0, z1] of res.faixas) ok(noGridDe(z1, cam), `${rotulo}: faixa termina em ${z1}, fora do grid de ${cam.h}`);
  res.pausas.forEach((p, i) => {
    ok(noGridDe(p.z, cam), `${rotulo}: pausa ${i + 1} em ${p.z}, fora do grid`);
    ok(perto(p.z, res.faixas[i + 1][0] + cam.h, 1e-3), `${rotulo}: pausa ${i + 1} na primeira camada da cor nova`);
  });
  ok(res.pausas.length === res.faixas.length - 1, `${rotulo}: uma pausa por relevo`);
  const malha = G.malhaEscudo(res);
  ok(fechada(malha), `${rotulo}: malha fechada`);
  ok(Math.abs(malha.caixa.l - res.W) < 0.05, `${rotulo}: malha com a largura pedida (${malha.caixa.l.toFixed(3)})`);
  const m = G.mesa(malha.caixa.l, malha.caixa.a, n, 4);
  conferirMesa(rotulo, m, malha.caixa.l, malha.caixa.a, n);
  const z = G.arquivo3mf(malha, m.pos, { nome: rotulo, pausas: res.pausas, cor: res.baseCor, bico: op.bico, processo: res.processo });
  conferir3mf(rotulo, z, res, m.pos.length, cam);
  const s = G.stl(malha, m.pos);
  ok(new DataView(s).getUint32(80, true) === malha.T.length / 3 * m.pos.length, `${rotulo}: STL com todos os triângulos`);
  return res;
}

function conferirMesa(rotulo, m, w, a, n) {
  const Z = G.MESA.zona;
  for (const [x, y] of m.pos) {
    ok(x >= G.MARGEM - 1e-6 && y >= G.MARGEM - 1e-6 && x + w <= G.MESA.l - G.MARGEM + 1e-6 && y + a <= G.MESA.a - G.MARGEM + 1e-6, `${rotulo}: peça dentro da mesa`);
    if (!m.naZona) ok(!(x + w > Z.x0 && y + a > Z.y0), `${rotulo}: peça fora da zona de enrosco`);
  }
  for (let i = 0; i < m.pos.length; i++) for (let j = i + 1; j < m.pos.length; j++) {
    const [p, q] = [m.pos[i], m.pos[j]];
    ok(p[0] + w <= q[0] + 1e-6 || q[0] + w <= p[0] + 1e-6 || p[1] + a <= q[1] + 1e-6 || q[1] + a <= p[1] + 1e-6, `${rotulo}: peças sem sobreposição`);
  }
  if (m.cabe) ok(m.pos.length === n, `${rotulo}: ${n} cópias na mesa`);
}

function conferir3mf(rotulo, z, res, n, cam) {
  const f = fflate.unzipSync(z), txt = k => new TextDecoder().decode(f[k]);
  for (const k of ["[Content_Types].xml", "_rels/.rels", "3D/3dmodel.model", "Metadata/project_settings.config"]) ok(f[k], `${rotulo}: 3MF tem ${k}`);
  const modelo = txt("3D/3dmodel.model");
  ok((modelo.match(/<item /g) || []).length === n, `${rotulo}: uma instância por cópia`);
  ok((modelo.match(/<object /g) || []).length === 1, `${rotulo}: uma peça só`);
  const c = JSON.parse(txt("Metadata/project_settings.config"));
  ok(c.printer_model === "Bambu Lab A1 mini", `${rotulo}: impressora A1 mini`);
  ok(perto(+c.layer_height, cam.h) && perto(+c.initial_layer_print_height, cam.primeira), `${rotulo}: camada ${c.layer_height}/${c.initial_layer_print_height}`);
  ok(c.nozzle_diameter[0] === String(res.bico), `${rotulo}: bico ${c.nozzle_diameter}`);
  ok(c.print_settings_id === cam.processo, `${rotulo}: processo ${c.print_settings_id}`);
  ok(c.filament_colour[0] === res.baseCor.toUpperCase(), `${rotulo}: cor do filamento inicial`);
  const g = f["Metadata/custom_gcode_per_layer.xml"] ? txt("Metadata/custom_gcode_per_layer.xml") : "";
  const zs = [...g.matchAll(/top_z="([\d.]+)"/g)].map(m => +m[1]);
  ok(zs.length === res.pausas.length && zs.every((z, i) => perto(z, res.pausas[i].z, 1e-9)), `${rotulo}: pausas no 3MF`);
  ok(!g || /gcode="M400 U1"/.test(g), `${rotulo}: pausa da A1 mini (M400 U1)`);
}

// ---------- 1. perfis ----------
console.log("perfis da A1 mini");
for (const bico of ["0.4"]) for (const cam of G.camadasDo(bico)) {
  const c = G.perfil(+bico, cam.processo, "#123456");
  ok(perto(+c.layer_height, cam.h), `${cam.processo}: layer_height`);
  ok(c.printer_settings_id === G.PERFIS.bicos[bico].impressora, `${cam.processo}: impressora`);
  ok(c.nozzle_diameter[0] === bico, `${cam.processo}: bico`);
  ok(c.wall_generator === "arachne" && c.different_settings_to_system[0] === "wall_generator", `${cam.processo}: ajustes marcados`);
  ok(perto(cam.primeira, 0.2), `${cam.processo}: primeira camada`);
}

// ---------- 2. grid ----------
console.log("alturas no grid");
ok(perto(G.noGrid(1.6, 0.2, 0.2), 1.6), "1,6 mm em 0,2");
ok(perto(G.noGrid(0.8, 0.12, 0.2), 0.8), "0,8 mm em 0,12");
ok(perto(G.noGrid(0.1, 0.2, 0.2), 0.2), "abaixo da primeira camada vira a primeira");
ok(perto(G.emCamadas(0.4, 0.12), 0.36), "relevo de 0,4 em 0,12");

// ---------- 3. exemplo em todos os bicos e camadas ----------
console.log("exemplo");
const formas = formasDe(EXEMPLO);
for (const bico of [0.4]) for (const cam of G.camadasDo(String(bico))) {
  conferirEscudo(`exemplo ${bico}/${cam.h}`, formas, null, { ...OP, bico, camada: cam.h }, 4);
}
const tresCores = conferirEscudo("exemplo com estrelas", formas, null, { ...OP, estrelas: { n: 2, tamanho: 11, minimo: 2.5, vao: 48.6, altura: 6.1 } }, 1);
ok(tresCores && tresCores.pausas.length === 2, "exemplo: duas pausas");
ok(tresCores && fechada(G.malhaEstrelas(tresCores)), "estrelas: malha fechada");
const so = G.calcular(G.regioes(formas), ["base", "fora", "fora"], OP);
ok(so.pausas.length === 0 && so.faixas.length === 1, "só a base: sem pausas");
ok(G.calcular(G.regioes(formas), ["fora", "fora", "fora"], OP).erro, "nenhuma cor: erro");

// ---------- 4. mesa ----------
console.log("mesa");
for (const [w, a, n] of [[25, 26, 1], [25, 26, 4], [8, 8, 60], [40, 42, 9], [15, 15, 40], [6, 6, 200]]) conferirMesa(`mesa ${w}×${a}×${n}`, G.mesa(w, a, n, 4), w, a, n);
ok(!G.mesa(170, 170, 1, 4).cabe, "170 mm não cabe com a margem");
ok(!G.mesa(40, 40, 30, 4).cabe, "30 de 40 mm não cabem");
const um = G.mesa(25, 25, 1, 4).pos[0];
ok(Math.abs(um[0] + 12.5 - G.MESA.alvo[0]) < 0.01 && Math.abs(um[1] + 12.5 - G.MESA.alvo[1]) < 0.01, "uma peça vai para o ponto preferido da A1 mini");

// ---------- 5. escudos prontos ----------
console.log("escudos prontos");
ok(prontos.conferir({ formato: "escudos-prontos-1", escudos: [] }).length === 0, "lista vazia");
let recusou = false; try { prontos.conferir({ formato: "outro" }); } catch { recusou = true; }
ok(recusou, "recusa outro formato");
const privado = path.join(__dirname, "..", "..", "escudos-privado", "escudos-dados.js");
if (fs.existsSync(privado)) {
  const t = fs.readFileSync(privado, "utf8"), dados = prontos.conferir(JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)));
  for (const e of dados) for (const tam of e.tamanhos) {
    const op = prontos.opcoes(e, tam);
    const res = conferirEscudo(`${e.id} ${tam.largura} mm`, formasDe(e.versoes[tam.versao]), null, op, 4);
    ok(res && res.avisos.every(a => !/sem área/.test(a[1])), `${e.id} ${tam.largura} mm: todos os relevos saem`);
  }
} else console.log("  (sem escudos-privado/: pulado)");

console.log(`\n${total - falhas} de ${total} conferências passaram`);
process.exit(falhas ? 1 : 0);
