// Nº 12 · Gerador de óculos · página: olhos, modelo, medidas, hastes, prévia, mesa e download.
(function () {
  "use strict";
  const G = globalThis.OculosGeo;
  const $ = id => document.getElementById(id);

  const ATALHOS = [6, 8, 10, 12, 14, 16, 18];
  const ESPESSURAS = [1.2, 1.6, 2];
  const CAMADA = 0.2;
  const MAX_QTD = 60;
  const FOLGA_OLHO_MIN = 0.5;   // vão mínimo entre o olho e o aro, visto de frente
  const VAO_LENTES_MIN = 0.8;   // vão mínimo entre as duas lentes, no nariz

  const fmt = (x, casas = 1) => x.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });
  const fmtFixo = (x, casas = 1) => x.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const num = v => parseFloat(String(v).replace(",", "."));

  // ---------- Estado ----------
  const MEDIDAS = ["lente", "altura", "aro", "ponte", "haste_comp"];
  const estado = { ...G.padrao("redonda", 12), quantidade: 1 };
  try {
    const s = JSON.parse(localStorage.getItem("mg-oculos") || "null");
    if (s) {
      if (G.MODELOS.some(m => m.id === s.modelo)) estado.modelo = s.modelo;
      for (const k of ["olho", "distancia", "lente", "altura", "aro", "ponte", "haste_comp", "folga", "quantidade"]) {
        if (typeof s[k] === "number" && isFinite(s[k])) estado[k] = s[k];
      }
      if (typeof s.hastes === "boolean") estado.hastes = s.hastes;
      if (ESPESSURAS.includes(s.espessura)) estado.espessura = s.espessura;
    }
  } catch {}
  const guardar = () => { try { localStorage.setItem("mg-oculos", JSON.stringify(estado)); } catch {} };

  // Volta a lente, a altura, o aro, a ponte e a haste ao padrão do modelo para o olho atual.
  function medidasPadrao() {
    const p = G.padrao(estado.modelo, estado.olho);
    for (const k of MEDIDAS) estado[k] = p[k];
  }

  // ---------- Conferência dos campos ----------
  function erroCampos() {
    const e = estado;
    if (!(e.olho >= 6 && e.olho <= 30)) return ["olho", "informar um olho entre 6 e 30 mm"];
    if (!(e.distancia >= 10 && e.distancia <= 120)) return ["distancia", "informar uma distância entre 10 e 120 mm"];
    if (!(e.lente >= 8 && e.lente <= 60)) return ["lente", "informar uma lente entre 8 e 60 mm"];
    if (!(e.aro >= G.MIN_LINHA && e.aro <= 4)) return ["aro", `informar um aro entre ${fmt(G.MIN_LINHA)} e 4 mm`];
    if (!(e.ponte >= -10 && e.ponte <= 30)) return ["ponte", "informar uma ponte entre −10 e 30 mm"];
    if (e.hastes && !(e.haste_comp >= 6 && e.haste_comp <= 60)) return ["hasteComp", "informar uma haste entre 6 e 60 mm"];
    if (e.hastes && !(e.folga >= 0 && e.folga <= 0.5)) return ["folga", "informar uma folga entre 0 e 0,5 mm"];
    if (!(Number.isInteger(e.quantidade) && e.quantidade >= 1 && e.quantidade <= MAX_QTD)) return ["quantidade", `informar de 1 a ${MAX_QTD} óculos`];
    return null;
  }
  function erroArmacao() {
    if (!atual) return "";
    const i = atual.info;
    if (!i.inteira) return "A armação ficou dividida em mais de uma peça. Aumentar o aro ou restaurar as medidas do modelo.";
    if (i.vaoLentes < VAO_LENTES_MIN) return `As lentes ficam a ${fmtFixo(Math.max(i.vaoLentes, 0), 1)} mm uma da outra. Aumentar a distância entre os olhos ou reduzir a lente.`;
    if (i.folgaOlho < FOLGA_OLHO_MIN) return `O aro fica a ${fmtFixo(Math.max(i.folgaOlho, 0), 1)} mm do olho. Aumentar a lente ou reduzir o aro (mínimo de ${fmtFixo(FOLGA_OLHO_MIN)} mm).`;
    return "";
  }

  // ---------- Geometria atual ----------
  let M = null;      // módulo do manifold
  let atual = null;  // { armacao, haste, info }
  function liberar() {
    if (!atual) return;
    atual.armacao.delete();
    if (atual.haste) atual.haste.delete();
    atual = null;
  }
  function gerar() {
    liberar();
    atual = G.oculos(M, estado);
  }
  const mesaAtual = () => (atual ? G.mesa(atual.info.caixa, atual.info.caixaHaste, erroCampos()?.[0] === "quantidade" ? 1 : estado.quantidade) : null);

  // ---------- Desenho ----------
  const caminho = (aneis, f) => aneis.map(a => "M" + a.map(q => f(q).map(v => v.toFixed(3)).join(" ")).join("L") + "Z").join("");
  const olhoSvg = (cx, R) => `<circle class="oc-olho" cx="${cx.toFixed(3)}" cy="0" r="${R}"/>` +
    `<circle class="oc-brilho" cx="${(cx + 0.3 * R).toFixed(3)}" cy="${(-0.35 * R).toFixed(3)}" r="${(0.22 * R).toFixed(3)}"/>`;

  function miniatura(m) {
    const r = G.oculos(M, { ...G.padrao(m.id, 12), hastes: false });
    const c = r.info.caixa, mg = 2;
    const svg = `<svg viewBox="${(c.x0 - mg).toFixed(2)} ${(-c.y1 - mg).toFixed(2)} ${(c.l + 2 * mg).toFixed(2)} ${(c.a + 2 * mg).toFixed(2)}" aria-hidden="true">` +
      olhoSvg(-r.info.s, 6) + olhoSvg(r.info.s, 6) +
      `<path class="oc-armacao" fill-rule="evenodd" d="${caminho(r.armacao.toPolygons(), q => [q[0], -q[1]])}"/></svg>`;
    r.armacao.delete();
    return svg;
  }

  function desenharFrente() {
    const { armacao, info } = atual, c = info.caixa, R = estado.olho / 2;
    const u = Math.max(c.l, 30) * 0.028;             // tamanho do texto e afastamento das cotas
    const x0 = c.x0 - 2 * u, x1 = c.x1 + 2 * u, yTopo = c.y1 + 3.4 * u, yBase = Math.min(c.y0, -R) - 3.2 * u;
    let s = `<svg viewBox="${x0.toFixed(2)} ${(-yTopo).toFixed(2)} ${(x1 - x0).toFixed(2)} ${(yTopo - yBase).toFixed(2)}" role="img" aria-label="óculos de frente, sobre os olhos">`;
    s += `<rect class="oc-pele" x="${x0}" y="${-yTopo}" width="${x1 - x0}" height="${yTopo - yBase}"/>`;
    s += olhoSvg(-info.s, R) + olhoSvg(info.s, R);
    s += `<path class="oc-armacao" fill-rule="evenodd" d="${caminho(armacao.toPolygons(), q => [q[0], -q[1]])}"/>`;
    // cotas: largura total em cima, distância entre os olhos embaixo
    const txt = `class="oc-cota-txt" style="font-size:${u.toFixed(3)}px"`, t = 0.4 * u;
    const yc = -c.y1 - 1.6 * u;
    s += `<path class="oc-cota" d="M${c.x0} ${yc}H${c.x1}M${c.x0} ${yc - t}V${yc + t}M${c.x1} ${yc - t}V${yc + t}"/>`;
    s += `<text ${txt} x="0" y="${yc - 0.45 * u}" text-anchor="middle">${fmtFixo(c.l)} mm</text>`;
    const yd = Math.max(-c.y0, R) + 1.6 * u;
    s += `<path class="oc-cota" d="M${-info.s} ${yd}H${info.s}M${-info.s} ${yd - t}V${yd + t}M${info.s} ${yd - t}V${yd + t}"/>`;
    s += `<text ${txt} x="0" y="${yd + 1.15 * u}" text-anchor="middle">${fmt(estado.distancia)} mm entre os olhos</text>`;
    $("frente").innerHTML = s + "</svg>";
    $("medidas").innerHTML =
      `<span>armação <b>${fmtFixo(c.l)} × ${fmtFixo(c.a)} mm</b></span>` +
      `<span>lente <b>${fmtFixo(info.W)} × ${fmtFixo(info.H)} mm</b></span>` +
      `<span>olho a <b>${fmtFixo(info.folgaOlho)} mm</b> do aro</span>` +
      (info.furo ? `<span>furo <b>${fmtFixo(info.furo[0], 2)} × ${fmtFixo(info.furo[1], 2)} mm</b></span>` : "") +
      `<span>espessura <b>${fmtFixo(estado.espessura)} mm</b></span>`;
  }

  function desenharHaste() {
    $("hasteFig").hidden = !atual.haste;
    if (!atual.haste) return;
    const c = atual.info.caixaHaste, mg = 1.5;
    let s = `<svg viewBox="${(c.x0 - mg).toFixed(2)} ${(-c.y1 - mg).toFixed(2)} ${(c.l + 2 * mg).toFixed(2)} ${(c.a + 2 * mg).toFixed(2)}" role="img" aria-label="haste vista de lado">`;
    s += `<path class="oc-peca-haste" d="${caminho(atual.haste.toPolygons(), q => [q[0], -q[1]])}"/>`;
    $("haste").innerHTML = s + "</svg>";
    $("hasteTexto").textContent = `${fmtFixo(c.l)} × ${fmtFixo(c.a)} mm, impressa deitada de lado · a espiga à esquerda entra no furo da ponteira`;
  }

  function desenharMesa() {
    const arr = mesaAtual();
    if (!arr) return;
    const { pecas, mesa } = arr, MM = G.MESA_MM, mg = 14;
    const f = q => [q[0], -q[1]];
    let s = `<svg viewBox="${-mg} ${-mg} ${MM + 2 * mg} ${MM + 2 * mg + 4}" role="img" aria-label="mesa de 180 por 180 mm">`;
    s += `<defs><path id="oc-a" class="oc-peca" fill-rule="evenodd" d="${caminho(atual.armacao.toPolygons(), f)}"/>`;
    if (atual.haste) s += `<path id="oc-h" class="oc-peca" d="${caminho(atual.haste.toPolygons(), f)}"/>`;
    s += `</defs><rect class="oc-mesa-fundo" x="0" y="0" width="${MM}" height="${MM}"/>`;
    for (let g = 30; g < MM; g += 30) s += `<line class="oc-grade-l" x1="${g}" y1="0" x2="${g}" y2="${MM}"/><line class="oc-grade-l" x1="0" y1="${g}" x2="${MM}" y2="${g}"/>`;
    for (const q of pecas) s += `<use href="#oc-${q.tipo === "armacao" ? "a" : "h"}" x="${q.desloc[0].toFixed(3)}" y="${(MM - q.desloc[1]).toFixed(3)}"/>`;
    if (mesa.cabe) s += `<rect class="oc-ocupa" x="${mesa.x0}" y="${MM - mesa.y0 - mesa.altura}" width="${mesa.largura}" height="${mesa.altura}"/>`;
    s += `<text class="oc-mesa-txt" x="${MM / 2}" y="${MM + 9}" text-anchor="middle">mesa 180 × 180 mm · 4 mm entre as peças</text>`;
    $("mesa").innerHTML = s + "</svg>";
    const n = estado.quantidade;
    $("mesaTexto").textContent = `${n} óculos, ${pecas.length} ${pecas.length === 1 ? "peça" : "peças"} · ocupa ${fmtFixo(mesa.largura)} × ${fmtFixo(mesa.altura)} mm`;
    $("naoCabe").hidden = mesa.cabe;
  }

  // ---------- Controles ----------
  function montarAtalhos() {
    $("atalhos").innerHTML = ATALHOS.map(o => `<button type="button" data-olho="${o}" aria-pressed="false">${o} mm</button>`).join("");
  }
  function montarModelos() {
    $("modelos").innerHTML = G.MODELOS.map(m => `
      <label class="oc-cartao">
        <input type="radio" name="modelo" value="${m.id}"${m.id === estado.modelo ? " checked" : ""}>
        <span class="oc-mini" data-mini="${m.id}"></span>
        <span class="oc-nome">${esc(m.nome)}</span>
      </label>`).join("");
  }
  const CAMPOS = { olho: "olho", distancia: "distancia", lente: "lente", aro: "aro", ponte: "ponte", hasteComp: "haste_comp", folga: "folga", quantidade: "quantidade" };
  function preencherCampos() {
    for (const [id, k] of Object.entries(CAMPOS)) $(id).value = estado[k];
    $("altura").value = estado.altura;
    document.querySelector(`input[name=hastes][value="${estado.hastes ? "sim" : "nao"}"]`).checked = true;
    const r = document.querySelector(`input[name=espessura][value="${estado.espessura}"]`);
    if (r) r.checked = true;
  }

  // ---------- Atualização ----------
  function podeBaixar() {
    if (!M) return "carregando o gerador…";
    const ec = erroCampos();
    if (ec) return ec[1];
    if (!atual) return "Não foi possível desenhar a armação com essas medidas. Restaurar as medidas do modelo.";
    const ea = erroArmacao();
    if (ea) return ea;
    if (!mesaAtual().mesa.cabe) return "as peças não cabem na mesa: reduzir a quantidade de óculos";
    return "";
  }

  let agendado = 0;
  function atualizar() {
    guardar();
    const ec = erroCampos();
    for (const id of Object.keys(CAMPOS)) $(id).removeAttribute("aria-invalid");
    if (ec) $(ec[0]).setAttribute("aria-invalid", "true");
    document.querySelectorAll("[data-olho]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.olho) === estado.olho)));
    $("alturaSaida").textContent = `${estado.altura}%`;
    $("comHastes").hidden = !estado.hastes;
    $("camadas").textContent = `${fmtFixo(estado.espessura)} mm = ${Math.round(estado.espessura / CAMADA)} camadas de 0,2 mm`;
    if (M && (!ec || ec[0] === "quantidade")) {
      try { gerar(); desenharFrente(); desenharHaste(); }
      catch (e) { console.error(e); liberar(); }
    } else liberar();
    if (M && atual) desenharMesa();
    const ea = erroArmacao();
    $("avisoArmacao").textContent = ec && ec[0] !== "quantidade" ? ec[1] : ea;
    $("avisoArmacao").hidden = !$("avisoArmacao").textContent;
    const erro = podeBaixar();
    $("baixar").disabled = !!erro;
    if (M) $("status").textContent = erro;
  }
  const agendar = () => { if (!agendado) agendado = requestAnimationFrame(() => { agendado = 0; atualizar(); }); };

  // ---------- Download ----------
  const m = () => G.modeloDe(estado.modelo);
  const base = () => `oculos-${estado.modelo}-olho${String(estado.olho).replace(".", "_")}mm`;

  function leiaMe(mesa, n) {
    const e = estado, i = atual.info, c = i.caixa, camadas = Math.round(e.espessura / CAMADA);
    const L = [];
    L.push("óculos para amigurumi · magamalabares · Sinint amigurumis");
    L.push(`gerado em ${new Date().toLocaleDateString("pt-BR")}`, "");
    L.push("peças");
    L.push(`- Modelo: ${m().nome}. Olho de ${fmt(e.olho)} mm, ${fmt(e.distancia)} mm entre os centros dos olhos.`);
    L.push(`- Armação: ${fmtFixo(c.l)} × ${fmtFixo(c.a)} mm. Lente de ${fmtFixo(i.W)} × ${fmtFixo(i.H)} mm, aro de ${fmt(e.aro)} mm, ponte a ${fmt(e.ponte)} mm acima do centro dos olhos.`);
    if (e.hastes) L.push(`- Hastes: ${fmt(e.haste_comp)} mm. Furo da ponteira de ${fmtFixo(i.furo[0], 2)} × ${fmtFixo(i.furo[1], 2)} mm (folga de ${fmt(e.folga, 2)} mm de cada lado da espiga).`);
    else L.push("- Sem hastes: a armação é colada no amigurumi.");
    L.push(`- Espessura de todas as peças: ${fmtFixo(e.espessura)} mm (${camadas} camadas de 0,2 mm).`, "");
    L.push("arquivos");
    L.push(`- ${base()}-mesa.3mf: ${n === 1 ? "1 óculos arrumado" : `${n} óculos arrumados`} na mesa da A1 mini, uma peça por objeto. Ocupa ${fmtFixo(mesa.largura)} × ${fmtFixo(mesa.altura)} mm.`);
    L.push(`- ${base()}-mesa.stl: a mesma mesa em um arquivo só.`);
    L.push(`- armacao.stl${e.hastes ? " e haste.stl" : ""}: uma peça de cada, para montar outra mesa no Bambu Studio${e.hastes ? " (são 2 hastes por óculos)" : ""}.`, "");
    L.push("configurações no Bambu Studio (A1 mini, PLA)");
    L.push("- Altura de camada: 0,2 mm, inclusive a primeira.");
    L.push("- Gerador de parede: Arachne. Loops de parede: 3. Preenchimento: 100%. Camadas de topo e de base: 3.");
    L.push("- Sem suportes e sem brim. Compensação de pé de elefante: 0,1 mm.", "");
    L.push("montagem");
    L.push("- A face que fica na mesa é a frente dos óculos.");
    if (e.hastes) {
      L.push("- Passar a espiga de cada haste pelo furo da ponteira, por trás, e prender com uma gota de cola instantânea em gel.");
      L.push("- Enfiar as hastes entre os pontos, dos lados da cabeça, e conferir se estão firmes.");
    } else {
      L.push("- Colar a ponte e as laterais da armação no crochê.");
    }
    L.push("", "segurança");
    L.push("- Os óculos podem soltar ou quebrar e virar uma peça pequena. Não usar em amigurumis para crianças menores de 3 anos.");
    return L.join("\r\n") + "\r\n";
  }

  function entregar(dados, nome, tipo) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([dados], { type: tipo }));
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    $("status").textContent = `arquivo baixado: ${nome}`;
  }

  async function baixar() {
    if (podeBaixar()) return;
    $("baixar").disabled = true;
    $("status").textContent = "gerando as peças…";
    await new Promise(r => setTimeout(r, 30));
    try {
      const esp = estado.espessura, n = estado.quantidade, titulo = `magamalabares oculos ${estado.modelo}`;
      const r = G.pecasNaMesa(M, atual.armacao, atual.haste, n, esp);
      const sa = G.pecaSozinha(M, atual.armacao, esp), sh = atual.haste ? G.pecaSozinha(M, atual.haste, esp) : null;
      const arquivos = [
        { nome: `${base()}-mesa.3mf`, dados: G.tresMF(r.pecas, titulo) },
        { nome: `${base()}-mesa.stl`, dados: G.stl(r.pecas.map(q => q.solido), `${titulo} mesa`) },
        { nome: "armacao.stl", dados: G.stl(sa, `${titulo} armacao`) },
      ];
      if (sh) arquivos.push({ nome: "haste.stl", dados: G.stl(sh, `${titulo} haste`) });
      arquivos.push({ nome: "LEIA-ME.txt", dados: leiaMe(r.mesa, n) });
      r.pecas.forEach(q => q.solido.delete()); sa.delete(); if (sh) sh.delete();
      entregar(G.zip(arquivos), `${base()}-${n}x.zip`, "application/zip");
    } catch (err) {
      console.error(err);
      $("status").textContent = "Não foi possível gerar as peças. Recarregar a página e tentar novamente.";
    } finally {
      $("baixar").disabled = !!podeBaixar();
    }
  }

  // ---------- Eventos ----------
  montarAtalhos();
  montarModelos();
  preencherCampos();

  $("atalhos").addEventListener("click", ev => {
    const b = ev.target.closest("[data-olho]");
    if (!b) return;
    estado.olho = Number(b.dataset.olho);
    medidasPadrao();
    preencherCampos();
    atualizar();
  });
  for (const [id, k] of Object.entries(CAMPOS)) {
    $(id).addEventListener("input", () => {
      estado[k] = k === "quantidade" ? Number($(id).value) : num($(id).value);
      agendar();
    });
  }
  // o olho digitado também puxa as medidas do modelo, quando o campo perde o foco
  $("olho").addEventListener("change", () => { if (!erroCampos() || erroCampos()[0] !== "olho") { medidasPadrao(); preencherCampos(); atualizar(); } });
  $("altura").addEventListener("input", () => { estado.altura = Number($("altura").value); agendar(); });
  document.querySelectorAll("input[name=hastes]").forEach(i => i.addEventListener("change", () => { estado.hastes = i.value === "sim"; atualizar(); }));
  document.querySelectorAll("input[name=espessura]").forEach(i => i.addEventListener("change", () => { estado.espessura = Number(i.value); atualizar(); }));
  $("modelos").addEventListener("change", ev => {
    if (ev.target.name !== "modelo") return;
    estado.modelo = ev.target.value;
    medidasPadrao();
    preencherCampos();
    atualizar();
  });
  $("padrao").addEventListener("click", () => { medidasPadrao(); preencherCampos(); atualizar(); });
  $("ficha").addEventListener("submit", ev => { ev.preventDefault(); baixar(); });

  atualizar();

  (async () => {
    try {
      const bin = Uint8Array.from(atob(globalThis.MANIFOLD_WASM), ch => ch.charCodeAt(0));
      const mod = await globalThis.ManifoldModule({ wasmBinary: bin, locateFile: f => f });
      mod.setup();
      M = mod;
      for (const mo of G.MODELOS) document.querySelector(`[data-mini="${mo.id}"]`).innerHTML = miniatura(mo);
      atualizar();
    } catch (e) {
      console.error(e);
      $("status").textContent = "Não foi possível carregar o gerador. Recarregar a página.";
    }
  })();
})();
