// Nº 5 · Gerador de carinhas · página: escolhas, miniaturas, prévia das mesas e download.
(function () {
  "use strict";
  const DADOS = globalThis.CARINHAS_DADOS;
  const G = globalThis.CarinhasGeo;
  const CORES = DADOS.regras.cores;
  const NOME_COR = { preto: "preto", rosa: "rosa", branco: "branco" };
  // Cores que somem no fundo claro ganham contorno na prévia.
  const CLARAS = new Set(["branco"]);
  // Partes que só algumas carinhas têm: o botão some quando nenhuma escolhida tem.
  const PARTES_OPCIONAIS = new Set(["lingua", "brilhos"]);
  const COPIAS_MAX = 200;
  const MODOS = {
    rosto: { arquivo: "rostos", vao: "os rostos", largura: "largura do rosto", dica: "(entre as bordas externas dos olhos)", padrao: 25 },
    olhos: { arquivo: "olhos", vao: "os olhos", largura: "largura do olho", dica: "(de cada olho)", padrao: 8 },
    focinhos: { arquivo: "focinhos", vao: "os focinhos", largura: "largura do focinho", dica: "(ou da boca, nos rostos sem focinho)", padrao: 20 },
  };
  const $ = id => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";

  const fmt = (x, casas = 1) => x.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });
  const fmtFixo = (x, casas = 1) => x.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const minusc = s => s[0].toLowerCase() + s.slice(1);
  const porId = id => DADOS.carinhas.find(c => c.id === id);

  // ---------- Estado ----------
  const tamanhoOk = t => typeof t === "number" && t > 0 && t <= 170;
  // tamanhos: larguras do rosto. medidas: larguras do olho e do focinho; null até o modo ser aberto.
  const estado = { ids: ["coelho"], tamanhos: [25], medidas: { olhos: null, focinhos: null }, camada: 0.2, modo: "rosto", copias: 1 };
  try {
    const salvo = JSON.parse(localStorage.getItem("mg-carinhas") || "null");
    if (salvo) {
      if (Array.isArray(salvo.ids)) estado.ids = salvo.ids.filter(porId);
      if (Array.isArray(salvo.tamanhos)) estado.tamanhos = salvo.tamanhos.filter(tamanhoOk);
      for (const m of ["olhos", "focinhos"]) if (Array.isArray(salvo.medidas?.[m])) estado.medidas[m] = salvo.medidas[m].filter(tamanhoOk);
      if (salvo.camada === 0.12 || salvo.camada === 0.2) estado.camada = salvo.camada;
      if (Object.hasOwn(MODOS, salvo.modo)) estado.modo = salvo.modo;
      if (Number.isInteger(salvo.copias) && salvo.copias >= 1 && salvo.copias <= COPIAS_MAX) estado.copias = salvo.copias;
    }
  } catch {}
  const guardar = () => { try { localStorage.setItem("mg-carinhas", JSON.stringify(estado)); } catch {} };
  const selecionadas = () => DADOS.carinhas.filter(c => estado.ids.includes(c.id));

  // Tamanhos do modo atual: largura do rosto, do olho ou do focinho.
  const minimoDe = c => G.minimoMedida(c, estado.modo);
  function tamanhos() {
    if (estado.modo === "rosto") return estado.tamanhos;
    // Na primeira vez, parte da medida que a peça já tem no rosto escolhido.
    return (estado.medidas[estado.modo] ||= [medidaInicial()]);
  }
  function medidaInicial() {
    const cs = selecionadas();
    if (!cs.length) return MODOS[estado.modo].padrao;
    const doRosto = G.referenciaBase(cs[0], estado.modo) * G.escalaDe(cs[0], estado.tamanhos[0] || cs[0].largura_base_mm);
    return Math.max(Math.round(doRosto * 10) / 10, ...cs.map(minimoDe));
  }
  function trocarTamanhos(lista) {
    if (estado.modo === "rosto") estado.tamanhos = lista;
    else estado.medidas[estado.modo] = lista;
  }

  // ---------- Desenho ----------
  // Caminho SVG dos anéis; f leva (x, y) do desenho para a tela.
  function caminho(aneis, f) {
    return aneis.map(anel => "M" + anel.map(([x, y]) => f(x, y).map(v => v.toFixed(3)).join(" ")).join("L") + "Z").join("");
  }

  // Peças de uma carinha: níveis mais baixos primeiro e mais claros, a cor de cima por último.
  function desenharCarinha(c, s, f, pecas = c.pecas) {
    let out = "";
    for (const corPeca of G.coresDe(c)) {
      for (const peca of pecas.filter(p => p.cor === corPeca)) {
        const topo = Math.max(...peca.niveis.map(n => n.camadas));
        const niveis = [...peca.niveis].sort((a, b) => a.camadas - b.camadas);
        for (const n of niveis) {
          const op = n.camadas < topo ? ' fill-opacity=".62"' : "";
          const contorno = CLARAS.has(corPeca) ? ' class="ca-claro"' : "";
          out += `<path d="${caminho(G.aneis(n.poligonos, s), f)}" fill="${CORES[corPeca]}"${op}${contorno}/>`;
        }
      }
    }
    return out;
  }

  function miniatura(c) {
    const m = 2.5;
    const cx = G.caixa(c, c.largura_base_mm, "preto");
    const w = cx.l + 2 * m, h = Math.max(cx.a + 2 * m, w * 0.62);
    const meioY = (cx.y0 + cx.y1) / 2;
    const f = (x, y) => [x - cx.x0 + m, h / 2 - (y - meioY)];
    return `<svg viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}" role="img" aria-label="${esc(minusc(c.nome))}">${desenharCarinha(c, 1, f)}</svg>`;
  }

  // ---------- Carinhas ----------
  function montarCarinhas() {
    $("carinhas").innerHTML = DADOS.carinhas.map(c => `
      <label class="ca-cartao">
        <input type="checkbox" name="carinha" value="${c.id}"${estado.ids.includes(c.id) ? " checked" : ""}>
        ${miniatura(c)}
        <span class="ca-nome">${esc(minusc(c.nome))}</span>
        <small>base ${fmtFixo(G.referenciaBase(c, estado.modo))} mm</small><small>mín. ${fmtFixo(minimoDe(c))} mm</small>
      </label>`).join("");
  }

  // ---------- Tamanhos ----------
  // Carinhas escolhidas que não aceitam este tamanho.
  const bloqueadas = t => selecionadas().filter(c => !G.tamanhoValido(c, G.larguraPara(c, t, estado.modo)));
  const motivo = (cs) => {
    const itens = cs.map(c => `${fmtFixo(minimoDe(c))} mm para ${minusc(c.nome)}`);
    const lista = itens.length > 1 ? itens.slice(0, -1).join(", ") + " e " + itens[itens.length - 1] : itens[0];
    return `${MODOS[estado.modo].largura}, mínimo: ${lista}. Abaixo desse valor, o traço fica com menos de ${fmt(DADOS.regras.traco_minimo_mm)} mm e a impressão falha.`;
  };

  function montarTamanhos() {
    $("tamanhos").innerHTML = tamanhos().map(t => {
      const ruim = bloqueadas(t).length > 0;
      return `<span class="ca-tam${ruim ? " ca-tam-ruim" : ""}">${fmt(t)} mm<button type="button" class="ca-tirar" data-tam="${t}" aria-label="remover ${fmt(t)} mm">×</button></span>`;
    }).join("") || '<span class="ca-linha">nenhum tamanho adicionado</span>';
    $("novoTam").min = String(Math.max(0.1, ...selecionadas().map(minimoDe)));
  }

  function avisarTamanhos(extra) {
    const ruins = tamanhos().flatMap(bloqueadas);
    const texto = extra || (ruins.length ? motivo([...new Set(ruins)]) : "");
    $("avisoTam").textContent = texto;
    $("avisoTam").hidden = !texto;
  }

  function adicionarTamanho() {
    const campo = $("novoTam");
    const t = Math.round(parseFloat(String(campo.value).replace(",", ".")) * 10) / 10;
    if (!(t > 0) || t > 170) {
      campo.setAttribute("aria-invalid", "true");
      avisarTamanhos("informar uma largura de até 170 mm");
      return;
    }
    const ruins = bloqueadas(t);
    if (ruins.length) {
      campo.setAttribute("aria-invalid", "true");
      avisarTamanhos(motivo(ruins));
      return;
    }
    campo.removeAttribute("aria-invalid");
    trocarTamanhos([...new Set([...tamanhos(), t])].sort((a, b) => a - b));
    atualizar();
  }

  // ---------- Mesas ----------
  // Um pedido por rosto e tamanho, sem as cópias.
  function pedidosUnicos() {
    const r = [];
    for (const c of selecionadas()) for (const t of tamanhos()) r.push({ carinha: c, largura: G.larguraPara(c, t, estado.modo) });
    return r;
  }
  const pedidos = () => G.repetir(pedidosUnicos(), estado.copias);

  function desenharMesa(cor, mesa) {
    const M = G.MESA_MM, mg = 14;
    const f = (b) => (x, y) => [x + b.desloc[0], M - (y + b.desloc[1])];
    let s = `<svg viewBox="${-mg} ${-mg} ${M + 2 * mg} ${M + 2 * mg + 4}" role="img" aria-label="mesa: ${NOME_COR[cor] || cor}">`;
    s += `<rect class="ca-mesa" x="0" y="0" width="${M}" height="${M}"/>`;
    for (let g = 30; g < M; g += 30) s += `<line class="ca-grade-l" x1="${g}" y1="0" x2="${g}" y2="${M}"/><line class="ca-grade-l" x1="0" y1="${g}" x2="${M}" y2="${g}"/>`;
    for (const b of mesa.blocos) {
      const sBloco = G.escalaDe(b.carinha, b.largura);
      s += `<g><title>${esc(minusc(b.carinha.nome))} · ${fmt(b.largura)} mm</title>${desenharCarinha(b.carinha, sBloco, f(b), b.lista)}</g>`;
    }
    if (mesa.blocos.length && mesa.cabe) {
      // Cota da área ocupada
      const x0 = mesa.x0, x1 = mesa.x0 + mesa.largura, yTopo = M - (mesa.y0 + mesa.altura), yBase = M - mesa.y0;
      s += `<rect class="ca-ocupa" x="${x0}" y="${yTopo}" width="${mesa.largura}" height="${mesa.altura}"/>`;
      const yc = Math.max(yTopo - 4, -8);
      s += `<line class="ca-cota" x1="${x0}" y1="${yc}" x2="${x1}" y2="${yc}"/><line class="ca-cota" x1="${x0}" y1="${yc - 2}" x2="${x0}" y2="${yc + 2}"/><line class="ca-cota" x1="${x1}" y1="${yc - 2}" x2="${x1}" y2="${yc + 2}"/>`;
      s += `<text class="ca-cota-txt" x="${(x0 + x1) / 2}" y="${yc - 1.6}" text-anchor="middle">${fmtFixo(mesa.largura)} mm</text>`;
      const xc = Math.min(x1 + 4, M + 8);
      s += `<line class="ca-cota" x1="${xc}" y1="${yTopo}" x2="${xc}" y2="${yBase}"/><line class="ca-cota" x1="${xc - 2}" y1="${yTopo}" x2="${xc + 2}" y2="${yTopo}"/><line class="ca-cota" x1="${xc - 2}" y1="${yBase}" x2="${xc + 2}" y2="${yBase}"/>`;
      s += `<text class="ca-cota-txt" transform="translate(${xc + 2.2} ${(yTopo + yBase) / 2}) rotate(90)" text-anchor="middle">${fmtFixo(mesa.altura)} mm</text>`;
    }
    s += `<text class="ca-mesa-txt" x="${M / 2}" y="${M + 9}" text-anchor="middle">mesa 180 × 180 mm · 6 mm entre ${MODOS[estado.modo].vao}</text>`;
    return s + "</svg>";
  }

  function textoMesa(cor, mesa) {
    const pecas = mesa.blocos.reduce((n, b) => n + b.pecas, 0);
    const carinhas = estado.modo === "rosto" ? mesa.blocos.length : 0;
    const alturas = [...new Set(mesa.blocos.map(b => b.altura))].sort((a, b) => a - b);
    const alt = alturas.length > 1 ? `${fmt(alturas[0], 2)} a ${fmt(alturas[alturas.length - 1], 2)} mm` : `${fmt(alturas[0], 2)} mm`;
    return `${carinhas ? `${carinhas} ${carinhas === 1 ? "rosto" : "rostos"}, ` : ""}${pecas} ${pecas === 1 ? "peça" : "peças"} · ${alt} de altura`;
  }

  const medida = m => `${fmtFixo(m.l)} × ${fmtFixo(m.a)} mm`;
  const nomeMedida = m => m.nome + (m.qtd > 1 ? " (cada)" : "");

  function montarMesas() {
    const ms = G.mesas(pedidos(), estado.camada, estado.modo);
    const cores = Object.keys(ms);
    $("semMesa").hidden = cores.length > 0;
    $("mesas").innerHTML = cores.map(cor => {
      const mesa = ms[cor];
      const lista = G.resumo(mesa).map(g => {
        const ms = G.medidas(g.carinha, g.largura, g.pecas);
        const conjunto = estado.modo === "rosto" && g.pecas.length > 1 ? [{ nome: "conjunto", qtd: 1, l: g.caixa.l, a: g.caixa.a }] : [];
        return `<li><b>${esc(minusc(g.carinha.nome))} · rosto de ${fmt(g.largura)} mm${g.copias > 1 ? ` · ${g.copias} cópias` : ""}</b>
          <ul>${[...ms, ...conjunto].map(m => `<li><span>${esc(nomeMedida(m))}</span><span>${medida(m)}</span></li>`).join("")}</ul></li>`;
      }).join("");
      return `<figure class="ca-fig">
        <figcaption><span class="ca-bola${CLARAS.has(cor) ? " ca-bola-clara" : ""}" style="--c:${CORES[cor]}"></span><b>${NOME_COR[cor] || cor}</b> <span>${MODOS[estado.modo].arquivo}-${cor}.stl · ${textoMesa(cor, mesa)}</span></figcaption>
        ${mesa.cabe ? "" : '<aside class="mg-alerta"><b>NÃO CABE</b><span>Estas peças passam da área útil de 180 × 180 mm. Remover rostos, tamanhos ou cópias.</span></aside>'}
        ${desenharMesa(cor, mesa)}
        <p class="ca-lista-titulo">medidas das peças <small>(largura × altura)</small></p>
        <ul class="ca-lista">${lista}</ul>
      </figure>`;
    }).join("");
    return ms;
  }

  // ---------- Atualização ----------
  let pronto = null; // módulo do manifold
  let mesasAtuais = {};

  function podeBaixar() {
    const ped = pedidos();
    if (!ped.length) return "selecionar ao menos um rosto e um tamanho";
    if (tamanhos().some(t => bloqueadas(t).length)) return "remover os tamanhos abaixo do mínimo";
    if (Object.values(mesasAtuais).some(m => !m.cabe)) return "as peças não cabem na mesa: remover rostos, tamanhos ou cópias";
    return "";
  }

  function atualizar(extraTam) {
    guardar();
    montarTamanhos();
    avisarTamanhos(extraTam);
    mesasAtuais = montarMesas();
    $("copias").value = estado.copias;
    $("encher").disabled = !pedidosUnicos().length;
    $("avisoModo").hidden = estado.modo === "rosto";
    const alturas = [...new Set(selecionadas().flatMap(c => G.pecasDoModo(c, estado.modo).flatMap(p => p.niveis.map(n => n.camadas))))].sort((a, b) => a - b);
    $("alturas").textContent = alturas.length
      ? "altura das peças: " + alturas.map(n => `${n} camadas = ${fmt(G.alturaNivel(n, estado.camada), 2)} mm`).join(" · ")
      : "";
    $("guiaCamada").textContent = `${fmt(estado.camada, 2)} mm`;
    const erro = podeBaixar();
    atualizarBotoes();
    if (pronto) $("status").textContent = erro;
  }

  function atualizarBotoes() {
    const bloqueado = !pronto || !!podeBaixar();
    $("baixar").disabled = bloqueado;
    const temParte = new Set(selecionadas().flatMap(c => G.pecasDoModo(c, estado.modo).map(G.parteDe)));
    document.querySelectorAll("[data-parte]").forEach(b => {
      b.hidden = !G.MODOS[estado.modo].includes(b.dataset.parte) ||
        (!temParte.has(b.dataset.parte) && PARTES_OPCIONAIS.has(b.dataset.parte));
      b.disabled = bloqueado || !temParte.has(b.dataset.parte);
    });
  }

  // ---------- Download ----------
  function leiaMe(ms) {
    const camada = fmt(estado.camada, 2);
    const hoje = new Date().toLocaleDateString("pt-BR");
    const L = [];
    L.push(MODOS[estado.modo].arquivo + " para amigurumi · magamalabares · Sinint amigurumis");
    L.push(`gerado em ${hoje}`, "");
    L.push("arquivos");
    for (const [cor, { mesa }] of Object.entries(ms)) {
      const pecas = mesa.blocos.reduce((n, b) => n + b.pecas, 0);
      L.push(`- ${MODOS[estado.modo].arquivo}-${cor}.stl: filamento ${(NOME_COR[cor] || cor).toLowerCase()}, ${pecas} ${pecas === 1 ? "peça" : "peças"}, ocupa ${fmtFixo(mesa.largura)} × ${fmtFixo(mesa.altura)} mm da mesa.`);
      for (const g of G.resumo(mesa)) {
        L.push(`    ${g.carinha.nome}, rosto de ${fmt(g.largura)} mm de largura, ${g.copias} ${g.copias === 1 ? "cópia" : "cópias"}, ${fmt(g.altura, 2)} mm de espessura`);
        for (const m of G.medidas(g.carinha, g.largura, g.pecas)) L.push(`      ${nomeMedida(m)}: ${medida(m)}`);
      }
    }
    L.push("Imprimir cada arquivo em uma mesa separada, com o filamento da cor indicada no nome.", "");
    L.push("configurações no Bambu Studio (A1 mini, PLA)");
    L.push(`- Altura de camada: ${camada} mm, inclusive a primeira.`);
    L.push("- Gerador de parede: Arachne. Loops de parede: 4.");
    L.push("- Preenchimento de lacunas: em todo lugar. Filtrar pequenas lacunas: 0.");
    L.push("- Camadas de topo: 4. Camadas de base: 4. Padrão do topo: linha monotônica.");
    L.push("- Ironing só na superfície superior mais alta, a 20 mm/s, com fluxo de 10 a 15% e espaçamento de 0,1 mm.");
    L.push("- Compensação de pé de elefante: 0,1 a 0,15 mm.");
    L.push("- Taxa de fluxo: se aparecerem furos no meio do traço, aumentar para 1,02 a 1,04.");
    L.push("- Sem suporte. As peças já estão deitadas na posição de impressão.", "");
    L.push("remoção da mesa");
    L.push("- Aguardar o resfriamento e flexionar a chapa.", "");
    L.push("colagem");
    L.push("- Antes de colar, curvar a peça em água quente (cerca de 70 °C), em volta de um copo.");
    if (ms.rosa) L.push("- Língua do coelho: aplicar uma gota de cola instantânea no fundo do encaixe da boca.");
    if (ms.branco) L.push("- Brilhos: aplicar uma gota de cola instantânea no fundo do encaixe.");
    L.push("- No amigurumi: aplicar uma camada fina de cola de silicone no verso da peça e prender com alfinetes por 24 horas.");
    return L.join("\r\n") + "\r\n";
  }

  function nomeBase() {
    const ids = selecionadas().map(c => c.id).join("-");
    const tams = tamanhos().map(t => String(t).replace(".", "_")).join("-");
    const copias = estado.copias > 1 ? `-${estado.copias}x` : "";
    return `${MODOS[estado.modo].arquivo}-${ids}-${tams}mm`.slice(0, 104) + copias;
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

  // parte: undefined para o .zip completo, ou "olhos", "boca", "lingua", "brilhos" para um .stl só daquela parte.
  async function gerarEBaixar(parte) {
    if (!pronto || podeBaixar()) return;
    const botoes = [$("baixar"), ...document.querySelectorAll("[data-parte]")];
    botoes.forEach(b => (b.disabled = true));
    $("status").textContent = "gerando as peças…";
    await new Promise(r => setTimeout(r, 30));
    try {
      const filtro = parte ? (p => G.parteDe(p) === parte) : undefined;
      const r = G.gerarMesas(pronto, pedidos(), estado.camada, filtro, estado.modo);
      const stls = Object.entries(r).map(([cor, { solido }]) => {
        const nome = parte ? `${nomeBase()}-${parte}.stl` : `${MODOS[estado.modo].arquivo}-${cor}.stl`;
        const dados = G.stl(solido, `magamalabares carinhas ${parte || cor}`);
        solido.delete();
        return { nome, dados };
      });
      if (parte && stls.length === 1) entregar(stls[0].dados, stls[0].nome, "model/stl");
      else entregar(G.zip([...stls, { nome: "LEIA-ME.txt", dados: leiaMe(r) }]), nomeBase() + ".zip", "application/zip");
    } catch (e) {
      console.error(e);
      $("status").textContent = "Não foi possível gerar as peças. Recarregar a página e tentar novamente.";
    } finally {
      atualizarBotoes();
    }
  }

  // ---------- Eventos ----------
  function mostrarModo() {
    const m = MODOS[estado.modo];
    $("rotuloTam").textContent = m.largura;
    $("dicaTam").textContent = m.dica;
    $("novoTam").setAttribute("aria-label", `${m.largura} em mm`);
    $("novoTam").removeAttribute("aria-invalid");
    $("novoTam").value = tamanhos()[0] ?? m.padrao;
    montarCarinhas();
  }
  mostrarModo();
  document.querySelector(`input[name=camada][value="${estado.camada}"]`).checked = true;

  document.querySelector(`input[name=modo][value="${estado.modo}"]`).checked = true;
  document.querySelectorAll("input[name=modo]").forEach(i => i.addEventListener("change", () => {
    estado.modo = i.value;
    mostrarModo();
    atualizar();
  }));
  $("copias").max = COPIAS_MAX;
  $("copias").addEventListener("change", () => {
    estado.copias = Math.min(COPIAS_MAX, Math.max(1, Math.round(Number($("copias").value)) || 1));
    atualizar();
  });
  $("copias").addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); $("copias").blur(); } });
  $("encher").addEventListener("click", () => {
    estado.copias = Math.max(1, G.copiasQueCabem(pedidosUnicos(), estado.camada, estado.modo, COPIAS_MAX));
    atualizar();
  });

  $("carinhas").addEventListener("change", () => {
    estado.ids = [...document.querySelectorAll("input[name=carinha]:checked")].map(i => i.value);
    atualizar();
  });
  $("tamanhos").addEventListener("click", ev => {
    const b = ev.target.closest(".ca-tirar");
    if (!b) return;
    trocarTamanhos(tamanhos().filter(t => t !== Number(b.dataset.tam)));
    atualizar();
  });
  $("addTam").addEventListener("click", adicionarTamanho);
  $("novoTam").addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); adicionarTamanho(); } });
  $("novoTam").addEventListener("input", () => $("novoTam").removeAttribute("aria-invalid"));
  document.querySelectorAll("input[name=camada]").forEach(i => i.addEventListener("change", () => {
    estado.camada = Number(i.value);
    atualizar();
  }));
  $("ficha").addEventListener("submit", ev => { ev.preventDefault(); gerarEBaixar(); });
  document.querySelectorAll("[data-parte]").forEach(b => b.addEventListener("click", () => gerarEBaixar(b.dataset.parte)));

  atualizar();

  (async () => {
    try {
      const bin = Uint8Array.from(atob(globalThis.MANIFOLD_WASM), ch => ch.charCodeAt(0));
      const M = await globalThis.ManifoldModule({ wasmBinary: bin, locateFile: f => f });
      M.setup();
      pronto = M;
      $("status").textContent = "";
      atualizar();
    } catch (e) {
      console.error(e);
      $("status").textContent = "Não foi possível carregar o gerador. Recarregar a página.";
    }
  })();
})();
