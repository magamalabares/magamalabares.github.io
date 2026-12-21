// Gera escudos/js/perfis.js com os perfis da A1 mini que vêm no Bambu Studio instalado.
// uso: node escudos/ferramentas/gerar-perfis.js [pasta system/BBL]
// Só o bico padrão de 0,4 mm. Cada perfil é o preset do sistema com a herança resolvida: impressora + processo + PLA Basic.
// O 3MF leva esse perfil inteiro, e o Bambu Studio abre o projeto já com a A1 mini, a altura de camada e o filamento.
"use strict";
const fs = require("fs"), path = require("path");

const BBL = process.argv[2] || path.join(process.env.APPDATA || "", "BambuStudio", "system", "BBL");
const conf = fs.readFileSync(path.join(BBL, "..", "..", "BambuStudio.conf"), "utf8");
const VERSAO = (conf.match(/"version"\s*:\s*"([\d.]+)"/) || [])[1] || "";

const PERFIS = {
  "0.4": {
    impressora: "Bambu Lab A1 mini 0.4 nozzle",
    filamento: "Bambu PLA Basic @BBL A1M",
    camadas: [
      ["0.08mm Extra Fine @BBL A1M", "0,08 mm extra fine"],
      ["0.12mm Fine @BBL A1M", "0,12 mm fine"],
      ["0.16mm Optimal @BBL A1M", "0,16 mm optimal"],
      ["0.20mm Standard @BBL A1M", "0,20 mm standard"]
    ]
  }
};

const cache = {};
function porNome(tipo, nome) {
  const pasta = path.join(BBL, tipo);
  if (!cache[tipo]) {
    cache[tipo] = {};
    for (const f of fs.readdirSync(pasta)) if (f.endsWith(".json")) {
      const j = JSON.parse(fs.readFileSync(path.join(pasta, f), "utf8"));
      if (j.name) cache[tipo][j.name] = j;
    }
  }
  const j = cache[tipo][nome];
  if (!j) throw Error(`preset não encontrado: ${tipo}/${nome}`);
  return j;
}
function resolvido(tipo, nome) {
  const j = porNome(tipo, nome);
  return Object.assign(j.inherits ? resolvido(tipo, j.inherits) : {}, j);
}
// Campos do arquivo de preset que não são configuração.
const FORA = ["type", "name", "from", "inherits", "instantiation", "setting_id", "include", "description", "renamed_from",
  "compatible_printers", "compatible_printers_condition", "compatible_prints", "compatible_prints_condition", "filament_id", "version"];

function perfil(bico, processo) {
  const P = PERFIS[bico];
  const m = resolvido("machine", P.impressora), p = resolvido("process", processo), f = resolvido("filament", P.filamento);
  const c = Object.assign({}, m, p, f);
  for (const k of FORA) delete c[k];
  Object.assign(c, {
    name: "project_settings",
    from: "project",
    version: VERSAO,
    printer_settings_id: P.impressora,
    print_settings_id: processo,
    filament_settings_id: [P.filamento],
    inherits_group: ["", "", ""],
    print_compatible_printers: [P.impressora],
    filament_ids: [f.filament_id || ""],
    filament_colour: ["#FFFFFF"],
    default_filament_colour: [""]
  });
  return c;
}

const base = perfil("0.4", "0.20mm Standard @BBL A1M");
const saida = { versao: VERSAO, bicos: {}, base, dif: {} };
for (const [bico, P] of Object.entries(PERFIS)) {
  const pc = resolvido("process", P.camadas[0][0]);
  saida.bicos[bico] = {
    impressora: P.impressora, filamento: P.filamento,
    camadas: P.camadas.map(([nome, rotulo]) => {
      const pr = resolvido("process", nome);
      return { h: +pr.layer_height, primeira: +pr.initial_layer_print_height, processo: nome, rotulo };
    })
  };
  for (const [nome] of P.camadas) {
    const c = perfil(bico, nome), d = {};
    for (const k of Object.keys(c)) if (JSON.stringify(c[k]) !== JSON.stringify(base[k])) d[k] = c[k];
    for (const k of Object.keys(base)) if (!(k in c)) d[k] = null;
    saida.dif[`${bico}|${nome}`] = d;
  }
}
const destino = path.join(__dirname, "..", "js", "perfis.js");
fs.writeFileSync(destino,
  `// Nº 11 · gerador de escudos · perfis da A1 mini do Bambu Studio ${VERSAO}, com a herança resolvida.\n` +
  `// Gerado por ferramentas/gerar-perfis.js; não editar à mão.\n` +
  `(function (r) { const P = ${JSON.stringify(saida)};\n` +
  `  if (typeof module === "object" && module.exports) module.exports = P; else r.ESCUDOS_PERFIS = P; })(typeof self !== "undefined" ? self : this);\n`);
console.log(destino, fs.statSync(destino).size, "bytes, Bambu Studio", VERSAO);
for (const [k, d] of Object.entries(saida.dif)) console.log(k, Object.keys(d).length, "campos diferentes");
