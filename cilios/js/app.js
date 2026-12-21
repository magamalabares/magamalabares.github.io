// Nº 6 · Gerador de cílios · página: olho, modelo, ajustes, prévia do par, mesa e download.
(function () {
  "use strict";
  const G = globalThis.CiliosGeo;
  const $ = id => document.getElementById(id);

  const ATALHOS = [8, 10, 12, 14, 16, 18];
  const ESPESSURAS = [0.6, 0.8, 1, 1.2];
  const CAMADA = 0.2;
  const BORDA_MIN = 0.8;   // base que sobra em volta do furo
  const MAX_PARES = 200;

  const fmt = (x, casas = 1) => x.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });
  const fmtFixo = (x, casas = 1) => x.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const num = v => parseFloat(String(v).replace(",", "."));
  const modeloDe = id => G.MODELOS.find(m => m.id === id) || G.MODELOS[0];

  // ---------- Estado ----------
  const ajustesPadrao = m => ({
    grossura: 100, comprimento: 100, curva: m.p.cil_curva,
    angulos: m.p.cilios.map(c => c[1]), asa: 100, asaDir: m.p.red_asa_dir,
  });
  const estado = { modelo: G.MODELOS[0].id, olho: 12, haste: G.PADRAO.haste_d, folga: G.PADRAO.folga_furo, pares: 1, espessura: 0.8, ajustes: null };
  try {
    const s = JSON.parse(localStorage.getItem("mg-cilios") || "null");
    if (s) {
      if (G.MODELOS.some(m => m.id === s.modelo)) estado.modelo = s.modelo;
      for (const k of ["olho", "haste", "folga", "pares"]) if (typeof s[k] === "number" && isFinite(s[k])) estado[k] = s[k];
      if (ESPESSURAS.includes(s.espessura)) estado.espessura = s.espessura;
      const pad = ajustesPadrao(modeloDe(estado.modelo));
      if (s.ajustes && Array.isArray(s.ajustes.angulos) && s.ajustes.angulos.length === pad.angulos.length) estado.ajustes = { ...pad, ...s.ajustes };
    }
  } catch {}
  estado.ajustes ||= ajustesPadrao(modeloDe(estado.modelo));
  const guardar = () => { try { localStorage.setItem("mg-cilios", JSON.stringify(estado)); } catch {} };

  // Parâmetros da referência com o olho e os ajustes escolhidos.
  function parametros() {
    const m = modeloDe(estado.modelo), a = estado.ajustes;
    const p = { ...m.p, olho_d: estado.olho, haste_d: estado.haste, folga_furo: estado.folga };
    p.arco_larg = m.p.arco_larg * a.grossura / 100;
    p.cilios = m.p.cilios.map(([f, , L], i) => [f, a.angulos[i], L * a.comprimento / 100]);
    p.cil_curva = a.curva;
    if (m.p.redondo) { p.red_ponta = m.p.red_ponta * a.asa / 100; p.red_asa_dir = a.asaDir; }
    return p;
  }

  function erroOlho() {
    const { olho, haste, folga } = estado;
    if (!(olho >= 6 && olho <= 30)) return "informar um olho entre 6 e 30 mm";
    if (!(haste >= 1 && haste <= 12)) return "informar uma haste entre 1 e 12 mm";
    if (!(folga >= 0 && folga <= 1)) return "informar uma folga entre 0 e 1 mm";
    const borda = olho / 2 - G.PADRAO.base_recuo - (haste / 2 + folga);
    if (borda < BORDA_MIN - 1e-9) {
      return `Com olho de ${fmt(olho)} mm, o furo deixa ${fmtFixo(Math.max(borda, 0), 2)} mm de base em volta. O mínimo é ${fmtFixo(BORDA_MIN)} mm: reduzir a haste ou a folga.`;
    }
    return "";
  }
  const erroPares = () => (Number.isInteger(estado.pares) && estado.pares >= 1 && estado.pares <= MAX_PARES ? "" : `informar de 1 a ${MAX_PARES} pares`);

  // ---------- Geometria atual ----------
  let M = null;      // módulo do manifold
  let atual = null;  // { d, e, p, conf, caixaD, caixaE }
  function liberar() {
    if (!atual) return;
    [atual.d.peca, atual.d.visivel, atual.e.peca, atual.e.visivel].forEach(x => x.delete());
    atual = null;
  }
  function gerar() {
    liberar();
    const [d, e] = G.par(M, parametros());
    atual = { d, e, p: d.p, conf: G.conferirPeca(M, d.peca, d.p), caixaD: G.caixaDe(d.peca), caixaE: G.caixaDe(e.peca) };
  }
  const mesaAtual = () => (atual ? G.mesa(atual.caixaD, atual.caixaE, erroPares() ? 1 : estado.pares) : null);

  // ---------- Desenho ----------
  // Caminho SVG dos anéis; f leva (x, y) do desenho para a tela.
  const caminho = (aneis, f) => aneis.map(a => "M" + a.map(q => f(q).map(v => v.toFixed(3)).join(" ")).join("L") + "Z").join("");

  function olhoSvg(cx, R) {
    return `<circle class="ci-olho" cx="${cx.toFixed(3)}" cy="0" r="${R}"/>` +
      `<circle class="ci-brilho" cx="${(cx + 0.3 * R).toFixed(3)}" cy="${(-0.35 * R).toFixed(3)}" r="${(0.22 * R).toFixed(3)}"/>`;
  }

  function miniatura(m) {
    const d = G.cilio(M, { ...m.p });
    const { min, max } = d.visivel.bounds(), R = d.R, mg = 0.8;
    const x0 = Math.min(min[0], -R) - mg, x1 = Math.max(max[0], R) + mg, yTopo = Math.max(max[1], R) + mg, yBase = -R - mg;
    const svg = `<svg viewBox="${x0.toFixed(2)} ${(-yTopo).toFixed(2)} ${(x1 - x0).toFixed(2)} ${(yTopo - yBase).toFixed(2)}" aria-hidden="true">` +
      olhoSvg(0, R) + `<path class="ci-cilio" fill-rule="evenodd" d="${caminho(d.visivel.toPolygons(), q => [q[0], -q[1]])}"/></svg>`;
    d.peca.delete(); d.visivel.delete();
    return svg;
  }

  function desenharPar() {
    const { d, e, caixaD, p } = atual;
    const R = p.olho_d / 2;
    const c = Math.max(1.85 * R, 3 - caixaD.x0);    // centros dos olhos em ±c
    const u = R * 0.16;                            // tamanho do texto e afastamento das cotas
    const yTopo = caixaD.y1 + 3.2 * u, yBase = Math.min(caixaD.y0, -R) - 1.2 * u;
    const x1 = c + caixaD.x1 + 3.2 * u, x0 = -x1;
    let s = `<svg viewBox="${x0.toFixed(2)} ${(-yTopo).toFixed(2)} ${(x1 - x0).toFixed(2)} ${(yTopo - yBase).toFixed(2)}" role="img" aria-label="par de cílios sobre olhos pretos">`;
    for (const [lado, cx] of [[e, -c], [d, c]]) {
      const f = q => [q[0] + cx, -q[1]];
      s += olhoSvg(cx, R);
      s += `<path class="ci-cilio" fill-rule="evenodd" d="${caminho(lado.visivel.toPolygons(), f)}"/>`;
      s += `<path class="ci-escondido" d="${caminho(lado.peca.toPolygons(), f)}"/>`;
    }
    // Cotas da peça da direita
    const ax = c + caixaD.x0, bx = c + caixaD.x1, ty = -caixaD.y1, by = -caixaD.y0;
    const yc = ty - 1.4 * u, xc = bx + 1.2 * u, t = 0.4 * u;
    const txt = `class="ci-cota-txt" style="font-size:${u.toFixed(3)}px"`;
    s += `<path class="ci-cota" d="M${ax} ${yc}H${bx}M${ax} ${yc - t}V${yc + t}M${bx} ${yc - t}V${yc + t}"/>`;
    s += `<text ${txt} x="${(ax + bx) / 2}" y="${yc - 0.45 * u}" text-anchor="middle">${fmtFixo(caixaD.l)} mm</text>`;
    s += `<path class="ci-cota" d="M${xc} ${ty}V${by}M${xc - t} ${ty}H${xc + t}M${xc - t} ${by}H${xc + t}"/>`;
    s += `<text ${txt} transform="translate(${xc + 0.5 * u} ${(ty + by) / 2}) rotate(90)" text-anchor="middle">${fmtFixo(caixaD.a)} mm</text>`;
    $("par").innerHTML = s + "</svg>";
    const furo = estado.haste + 2 * estado.folga;
    $("medidas").innerHTML =
      `<span>peça <b>${fmtFixo(caixaD.l)} × ${fmtFixo(caixaD.a)} mm</b></span>` +
      `<span>olho <b>Ø ${fmt(estado.olho)} mm</b></span>` +
      `<span>furo <b>Ø ${fmt(furo, 2)} mm</b></span>` +
      `<span>espessura <b>${fmtFixo(estado.espessura)} mm</b></span>` +
      `<span>tracejado: parte atrás do olho</span>`;
  }

  function desenharMesa() {
    const arr = mesaAtual();
    if (!arr) return;
    const { pecas, mesa } = arr, MM = G.MESA_MM, mg = 14;
    const f = q => [q[0], -q[1]];
    let s = `<svg viewBox="${-mg} ${-mg} ${MM + 2 * mg} ${MM + 2 * mg + 4}" role="img" aria-label="mesa de 180 por 180 mm">`;
    s += `<defs><path id="ci-d" class="ci-peca" fill-rule="evenodd" d="${caminho(atual.d.peca.toPolygons(), f)}"/>` +
      `<path id="ci-e" class="ci-peca" fill-rule="evenodd" d="${caminho(atual.e.peca.toPolygons(), f)}"/></defs>`;
    s += `<rect class="ci-mesa-fundo" x="0" y="0" width="${MM}" height="${MM}"/>`;
    for (let g = 30; g < MM; g += 30) s += `<line class="ci-grade-l" x1="${g}" y1="0" x2="${g}" y2="${MM}"/><line class="ci-grade-l" x1="0" y1="${g}" x2="${MM}" y2="${g}"/>`;
    for (const q of pecas) s += `<use href="#ci-${q.lado === "direito" ? "d" : "e"}" x="${q.desloc[0].toFixed(3)}" y="${(MM - q.desloc[1]).toFixed(3)}"/>`;
    if (mesa.cabe) s += `<rect class="ci-ocupa" x="${mesa.x0}" y="${MM - mesa.y0 - mesa.altura}" width="${mesa.largura}" height="${mesa.altura}"/>`;
    s += `<text class="ci-mesa-txt" x="${MM / 2}" y="${MM + 9}" text-anchor="middle">mesa 180 × 180 mm · 4 mm entre as peças</text>`;
    $("mesa").innerHTML = s + "</svg>";
    const pares = pecas.length / 2;
    $("mesaTexto").textContent = `${pares} ${pares === 1 ? "par" : "pares"}, ${pecas.length} peças · ocupa ${fmtFixo(mesa.largura)} × ${fmtFixo(mesa.altura)} mm`;
    $("naoCabe").hidden = mesa.cabe;
  }

  // ---------- Controles ----------
  function montarAtalhos() {
    $("atalhos").innerHTML = ATALHOS.map(o => `<button type="button" data-olho="${o}" aria-pressed="false">${o} mm</button>`).join("");
  }

  function montarModelos() {
    $("modelos").innerHTML = G.MODELOS.map(m => `
      <label class="ci-cartao">
        <input type="radio" name="modelo" value="${m.id}"${m.id === estado.modelo ? " checked" : ""}>
        <span class="ci-mini" data-mini="${m.id}"></span>
        <span class="ci-nome">${esc(m.nome)}</span>
      </label>`).join("");
  }

  function deslizante(chave, rotulo, min, max, passo, valor, unidade) {
    return `<label class="ci-ajuste">${esc(rotulo)}<output data-saida="${chave}">${fmt(valor)}${unidade}</output>
      <input type="range" data-ajuste="${chave}" data-unidade="${unidade}" min="${min}" max="${max}" step="${passo}" value="${valor}"></label>`;
  }

  function montarAjustes() {
    const m = modeloDe(estado.modelo), a = estado.ajustes, n = a.angulos.length;
    let h = deslizante("grossura", "espessura do traço", 60, 160, 5, a.grossura, "%");
    h += deslizante("comprimento", "comprimento dos cílios", 50, 150, 5, a.comprimento, "%");
    h += deslizante("curva", "curva dos cílios", -45, 15, 1, a.curva, "°");
    h += `<p class="mg-mini-titulo">ângulo de cada cílio</p>`;
    a.angulos.forEach((v, i) => {
      const nome = `cílio ${i + 1}` + (i === 0 ? " (interno)" : i === n - 1 ? " (externo)" : "");
      h += deslizante(`angulo-${i}`, nome, 0, 160, 1, v, "°");
    });
    if (m.p.redondo) {
      h += `<p class="mg-mini-titulo">ponta externa</p>`;
      h += deslizante("asa", "comprimento da ponta", 0, 200, 5, a.asa, "%");
      h += deslizante("asaDir", "direção da ponta", -30, 60, 1, a.asaDir, "°");
    }
    h += `<button type="button" class="mg-botao-sec mg-mini-botao" id="padrao">restaurar o padrão do modelo</button>`;
    $("ajustes").innerHTML = h;
  }

  function preencherCampos() {
    $("olho").value = estado.olho;
    $("haste").value = estado.haste;
    $("folga").value = estado.folga;
    $("pares").value = estado.pares;
    const r = document.querySelector(`input[name=espessura][value="${estado.espessura}"]`);
    if (r) r.checked = true;
  }

  // ---------- Atualização ----------
  function podeBaixar() {
    if (!M) return "carregando o gerador…";
    const eo = erroOlho();
    if (eo) return eo;
    if (erroPares()) return erroPares();
    if (!atual || !atual.conf.inteira || !atual.conf.temFuro) return "Com esses ajustes, a peça fica dividida ou sem o furo. Restaurar o padrão do modelo.";
    if (!mesaAtual().mesa.cabe) return "as peças não cabem na mesa: reduzir a quantidade de pares";
    return "";
  }

  let agendado = 0;
  function atualizar() {
    guardar();
    const eo = erroOlho();
    $("avisoOlho").textContent = eo;
    $("avisoOlho").hidden = !eo;
    for (const id of ["olho", "haste", "folga"]) $(id).toggleAttribute("aria-invalid", false);
    if (eo) $(/olho/.test(eo) && !/furo/.test(eo) ? "olho" : /haste/.test(eo) ? "haste" : "folga").setAttribute("aria-invalid", "true");
    if (erroPares()) $("pares").setAttribute("aria-invalid", "true"); else $("pares").removeAttribute("aria-invalid");
    document.querySelectorAll("[data-olho]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.olho) === estado.olho)));
    $("camadas").textContent = `${fmtFixo(estado.espessura)} mm = ${Math.round(estado.espessura / CAMADA)} camadas de 0,2 mm`;
    if (M && !eo) {
      try { gerar(); desenharPar(); }
      catch (e) { console.error(e); liberar(); }
    }
    if (M && atual) desenharMesa();
    const erro = podeBaixar();
    $("baixar").disabled = !!erro;
    if (M) $("status").textContent = erro;
  }
  // Os deslizantes mudam muitas vezes por segundo: uma conta por quadro basta.
  const agendar = () => { if (!agendado) agendado = requestAnimationFrame(() => { agendado = 0; atualizar(); }); };

  // ---------- Download ----------
  function leiaMe(mesa) {
    const m = modeloDe(estado.modelo), a = estado.ajustes, pad = ajustesPadrao(m), { caixaD } = atual;
    const pares = estado.pares, camadas = Math.round(estado.espessura / CAMADA);
    const L = [];
    L.push("cílios para olho de segurança · magamalabares · Sinint amigurumis");
    L.push(`gerado em ${new Date().toLocaleDateString("pt-BR")}`, "");
    L.push("peça");
    L.push(`- Modelo: ${m.nome}.`);
    L.push(`- Olho de ${fmt(estado.olho)} mm, haste de ${fmt(estado.haste, 2)} mm, furo de ${fmt(estado.haste + 2 * estado.folga, 2)} mm (folga de ${fmt(estado.folga, 2)} mm).`);
    L.push(`- Cada peça: ${fmtFixo(caixaD.l)} × ${fmtFixo(caixaD.a)} mm, ${fmtFixo(estado.espessura)} mm de espessura (${camadas} camadas de 0,2 mm).`);
    const mud = [];
    if (a.grossura !== pad.grossura) mud.push(`espessura do traço ${a.grossura}%`);
    if (a.comprimento !== pad.comprimento) mud.push(`comprimento dos cílios ${a.comprimento}%`);
    if (a.curva !== pad.curva) mud.push(`curva dos cílios ${a.curva}°`);
    a.angulos.forEach((v, i) => { if (v !== pad.angulos[i]) mud.push(`cílio ${i + 1} a ${v}°`); });
    if (m.p.redondo && a.asa !== pad.asa) mud.push(`comprimento da ponta externa ${a.asa}%`);
    if (m.p.redondo && a.asaDir !== pad.asaDir) mud.push(`direção da ponta externa ${a.asaDir}°`);
    if (mud.length) L.push(`- Ajustes: ${mud.join(", ")}.`);
    L.push("");
    L.push("arquivos");
    L.push(`- ${nomeMesa()}: ${pares} ${pares === 1 ? "par arrumado" : "pares arrumados"} na mesa, 4 mm entre as peças. Ocupa ${fmtFixo(mesa.largura)} × ${fmtFixo(mesa.altura)} mm.`);
    L.push("- cilio-direito.stl e cilio-esquerdo.stl: uma peça de cada, para montar outra mesa no Bambu Studio.");
    L.push("Os lados direito e esquerdo são os de quem vê o amigurumi de frente.", "");
    L.push("configurações no Bambu Studio (A1 mini, PLA)");
    L.push("- Altura de camada: 0,2 mm, inclusive a primeira.");
    L.push("- Gerador de parede: Arachne. Loops de parede: 4. Preenchimento de lacunas: em todo lugar. Filtrar pequenas lacunas: 0.");
    L.push("- Camadas de topo e de base: 4.");
    L.push("- Arachne, largura mínima da parede: 50%. Tamanho mínimo de recurso: 10%.");
    L.push("- Ironing só na superfície superior mais alta, a 20 mm/s, com fluxo de 10 a 15%.");
    L.push("- Compensação de pé de elefante: 0,1 mm.", "");
    L.push("montagem");
    L.push("- Curvar o cílio em água quente (cerca de 70 °C) para acompanhar a cabeça.");
    L.push("- Passar a haste do olho pelo furo do cílio e pelo crochê e prender a trava por trás.");
    return L.join("\r\n") + "\r\n";
  }

  const nomeMesa = () => `mesa-${estado.pares}-${estado.pares === 1 ? "par" : "pares"}.stl`;
  const nomeZip = () => `cilios-${estado.modelo}-olho${String(estado.olho).replace(".", "_")}mm-${estado.pares}${estado.pares === 1 ? "par" : "pares"}.zip`;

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
      const esp = estado.espessura, { d, e } = atual;
      const r = G.gerarMesa(M, d.peca, e.peca, estado.pares, esp);
      const pd = G.gerarPeca(M, d.peca, esp), pe = G.gerarPeca(M, e.peca, esp);
      const arquivos = [
        { nome: nomeMesa(), dados: G.stl(r.solido, `magamalabares cilios ${estado.modelo} mesa`) },
        { nome: "cilio-direito.stl", dados: G.stl(pd, `magamalabares cilios ${estado.modelo} direito`) },
        { nome: "cilio-esquerdo.stl", dados: G.stl(pe, `magamalabares cilios ${estado.modelo} esquerdo`) },
        { nome: "LEIA-ME.txt", dados: leiaMe(r.mesa) },
      ];
      r.solido.delete(); pd.delete(); pe.delete();
      entregar(G.zip(arquivos), nomeZip(), "application/zip");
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
  montarAjustes();
  preencherCampos();

  $("atalhos").addEventListener("click", ev => {
    const b = ev.target.closest("[data-olho]");
    if (!b) return;
    estado.olho = Number(b.dataset.olho);
    $("olho").value = estado.olho;
    atualizar();
  });
  for (const id of ["olho", "haste", "folga"]) {
    $(id).addEventListener("input", () => { estado[id] = num($(id).value); agendar(); });
  }
  $("pares").addEventListener("input", () => { estado.pares = Number($("pares").value); agendar(); });
  document.querySelectorAll("input[name=espessura]").forEach(i => i.addEventListener("change", () => { estado.espessura = Number(i.value); atualizar(); }));
  $("modelos").addEventListener("change", ev => {
    if (ev.target.name !== "modelo") return;
    estado.modelo = ev.target.value;
    estado.ajustes = ajustesPadrao(modeloDe(estado.modelo));
    montarAjustes();
    atualizar();
  });
  $("ajustes").addEventListener("input", ev => {
    const k = ev.target.dataset.ajuste;
    if (!k) return;
    const v = Number(ev.target.value);
    if (k.startsWith("angulo-")) estado.ajustes.angulos[Number(k.slice(7))] = v;
    else estado.ajustes[k] = v;
    document.querySelector(`[data-saida="${k}"]`).textContent = fmt(v) + ev.target.dataset.unidade;
    agendar();
  });
  $("ajustes").addEventListener("click", ev => {
    if (ev.target.id !== "padrao") return;
    estado.ajustes = ajustesPadrao(modeloDe(estado.modelo));
    montarAjustes();
    atualizar();
  });
  $("ficha").addEventListener("submit", ev => { ev.preventDefault(); baixar(); });

  atualizar();

  (async () => {
    try {
      const bin = Uint8Array.from(atob(globalThis.MANIFOLD_WASM), ch => ch.charCodeAt(0));
      const mod = await globalThis.ManifoldModule({ wasmBinary: bin, locateFile: f => f });
      mod.setup();
      M = mod;
      for (const m of G.MODELOS) document.querySelector(`[data-mini="${m.id}"]`).innerHTML = miniatura(m);
      atualizar();
    } catch (e) {
      console.error(e);
      $("status").textContent = "Não foi possível carregar o gerador. Recarregar a página.";
    }
  })();
})();
