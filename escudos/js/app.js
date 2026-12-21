// Nº 11 · gerador de escudos · página: SVG, cores, opções, prévia, mesa, trocas de filamento e downloads.
(function () {
  "use strict";
  const G = globalThis.EscudosGeo, P = globalThis.EscudosProntos;
  const $ = id => document.getElementById(id);
  const fmt = (x, casas = 2) => x.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });
  const fmtFixo = (x, casas = 2) => x.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const PAPEIS = [["base", "base"], ["r1", "relevo 1"], ["r2", "relevo 2"], ["r3", "relevo 3"], ["r4", "relevo 4"], ["fora", "não imprimir"]];
  const TAMANHOS = {   // largura, base, relevo, bico, camada (bico de 0,4 mm em todos)
    mini: [8, 0.8, 0.4, 0.4, 0.12], peq: [15, 1.0, 0.4, 0.4, 0.12], med: [25, 1.6, 0.4, 0.4, 0.2], gra: [40, 1.6, 0.4, 0.4, 0.2]
  };
  const CHAVE = "mg-escudos";

  // ---------- estado ----------
  let desenho = { nome: "exemplo", cores: [], papeis: [] };
  let res = null, mesaAtual = null, prontos = [];

  // ---------- SVG ----------
  // O arquivo é lido como dado: sem scripts, sem eventos e sem conteúdo externo.
  function limpo(texto) {
    const doc = new DOMParser().parseFromString(texto, "image/svg+xml");
    const svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) throw Error("o arquivo não é um SVG válido.");
    svg.querySelectorAll("script, foreignObject, image, iframe, animate, set").forEach(e => e.remove());
    for (const e of [svg, ...svg.querySelectorAll("*")]) for (const a of [...e.attributes]) {
      if (/^on/i.test(a.name) || (/href$/i.test(a.name) && !/^#/.test(a.value))) e.removeAttribute(a.name);
    }
    return document.importNode(svg, true);
  }
  function cor(c) {
    const m = (c || "").match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    if (p.length === 4 && p[3] === 0) return null;
    return "#" + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
  }
  function cubica(p0, p1, p2, p3, n) {
    const out = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
    }
    return out;
  }
  function formasDoSvg(texto) {
    const svg = limpo(texto);
    const caixa = document.createElement("div");
    caixa.style.cssText = "position:absolute;left:-100000px;top:0;width:1000px;height:1000px;overflow:hidden";
    if (!svg.getAttribute("width")) svg.setAttribute("width", "1000");
    if (!svg.getAttribute("height")) svg.setAttribute("height", "1000");
    caixa.append(svg);
    document.body.append(caixa);
    const formas = []; let fora = 0;
    try {
      for (const el of svg.querySelectorAll("path, rect, circle, ellipse, polygon, polyline, line")) {
        if (el.closest("defs, clipPath, mask, symbol, pattern, marker")) continue;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0 || parseFloat(cs.fillOpacity) === 0) { fora++; continue; }
        const hex = cor(cs.fill);
        if (!hex) { fora++; continue; }
        let dados, m;
        try { dados = el.getPathData({ normalize: true }); m = el.getCTM(); } catch { fora++; continue; }
        if (!m || !dados.length) { fora++; continue; }
        const tf = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
        const aneis = []; let cur = null, ult = [0, 0], ini = [0, 0];
        for (const s of dados) {
          const v = s.values;
          if (s.type === "M") { if (cur && cur.length > 2) aneis.push(cur); ult = [v[0], v[1]]; ini = ult; cur = [tf(...ult)]; }
          else if (s.type === "L") { ult = [v[0], v[1]]; cur.push(tf(...ult)); }
          else if (s.type === "C") { cubica(ult, [v[0], v[1]], [v[2], v[3]], [v[4], v[5]], 14).forEach(p => cur.push(tf(...p))); ult = [v[4], v[5]]; }
          else if (s.type === "Z") { if (cur && cur.length > 2) aneis.push(cur); cur = [tf(...ini)]; ult = ini; }
        }
        if (cur && cur.length > 2) aneis.push(cur);
        if (aneis.length) formas.push({ cor: hex, aneis, parImpar: cs.fillRule === "evenodd" });
        else fora++;
      }
    } finally { caixa.remove(); }
    if (!formas.length) throw Error("o SVG não tem formas preenchidas.");
    return { formas, fora };
  }

  function abrirDesenho(texto, nome, papeis) {
    const { formas, fora } = formasDoSvg(texto);
    const cores = G.regioes(formas);
    desenho = { nome, cores, papeis: papeis && papeis.length === cores.length ? papeis : G.papeisPadrao(cores) };
    const n = cores.length;
    $("arquivoInfo").textContent = `${nome} · ${n} ${n === 1 ? "cor" : "cores"}` + (fora ? ` · ${fora} ${fora === 1 ? "forma sem preenchimento ficou" : "formas sem preenchimento ficaram"} de fora` : "");
    montarCores();
  }

  function montarCores() {
    $("cores").innerHTML = desenho.cores.map((c, i) => `
      <div class="es-corlinha">
        <span class="es-amostra" style="--c:${c.cor}"></span>
        <span><span class="es-hex">${c.cor.toUpperCase()}</span><small>${fmt(c.fracao * 100, 1)}% da área</small></span>
        <select class="mg-select es-select" data-i="${i}" aria-label="uso da cor ${c.cor.toUpperCase()}">
          ${PAPEIS.map(([v, t]) => `<option value="${v}"${desenho.papeis[i] === v ? " selected" : ""}>${t}</option>`).join("")}
        </select>
      </div>`).join("");
  }

  // ---------- opções ----------
  const numero = id => parseFloat(String($(id).value).replace(",", "."));
  const bico = () => 0.4;   // bico padrão da A1 mini
  const camada = () => +(document.querySelector("input[name=camada]:checked") || {}).value;

  function montarCamadas(quer) {
    const lista = G.camadasDo(String(bico()));
    const alvo = lista.find(c => Math.abs(c.h - quer) < 1e-6) || lista.find(c => /standard/i.test(c.processo)) || lista[0];
    $("camadas").innerHTML = lista.map(c =>
      `<label><input type="radio" name="camada" value="${c.h}"${c === alvo ? " checked" : ""}><span>${fmtFixo(c.h)}</span></label>`).join("");
  }

  function opcoes() {
    const estrelas = $("estrelas").checked
      ? { n: Math.round(numero("estN")) || 1, tamanho: numero("estTam") || 0, minimo: numero("estMin") || 0, vao: numero("estVao") || 0, altura: numero("estAlt") || 0 }
      : null;
    return {
      largura: numero("largura"), base: numero("base"), relevo: numero("relevo"), bico: bico(), camada: camada(),
      simplificar: $("simplificar").checked, borda: Math.max(0, numero("borda") || 0), estrelas
    };
  }
  const copias = () => Math.max(1, Math.min(400, Math.round(numero("copias")) || 1));
  const vao = () => Math.max(1, Math.min(30, numero("vao") || 4));

  const CAMPOS = ["largura", "base", "relevo", "borda", "copias", "vao", "estN", "estTam", "estMin", "estVao", "estAlt"];
  function guardar() {
    const o = { camada: camada(), simplificar: $("simplificar").checked, estrelas: $("estrelas").checked };
    CAMPOS.forEach(id => (o[id] = $(id).value));
    try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch {}
  }
  function restaurar() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(CHAVE)); } catch {}
    if (!o) return montarCamadas(0.2);
    CAMPOS.forEach(id => { if (o[id] != null && o[id] !== "") $(id).value = o[id]; });
    $("simplificar").checked = o.simplificar !== false;
    $("estrelas").checked = !!o.estrelas;
    montarCamadas(o.camada);
  }

  function validar(op) {
    if (!(op.largura >= 4 && op.largura <= 168)) return "informar uma largura entre 4 e 168 mm.";
    if (!(op.base >= 0.1 && op.base <= 5)) return "informar uma base entre 0,1 e 5 mm.";
    if (!(op.relevo >= 0.05 && op.relevo <= 2)) return "informar um relevo entre 0,05 e 2 mm.";
    if (op.estrelas && !(op.estrelas.n >= 1 && op.estrelas.n <= 5)) return "informar de 1 a 5 estrelas.";
    return "";
  }

  // ---------- prévia ----------
  function caminho(paths, sx, sy, ox, oy) {
    const p = new Path2D();
    for (const r of paths) r.forEach((q, i) => {
      const x = ox + q.X / G.SC * sx, y = oy - q.Y / G.SC * sy;
      if (i) p.lineTo(x, y); else p.moveTo(x, y);
    });
    return p;
  }
  const clara = hex => { const v = parseInt(hex.slice(1), 16); return ((v >> 16) & 255) * .3 + ((v >> 8) & 255) * .59 + (v & 255) * .11 > 200; };
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  function desenharUm() {
    const cv = $("cvUm"), ctx = cv.getContext("2d");
    ctx.fillStyle = css("--mg-campo"); ctx.fillRect(0, 0, cv.width, cv.height);
    if (!res) return;
    const topo = res.estrela ? Math.max(res.Hs, res.estrela.topo) : res.Hs;
    const m = 30, s = Math.min((cv.width - 2 * m) / res.W, (cv.height - 2 * m) / topo);
    const ox = (cv.width - res.W * s) / 2, oy = cv.height - (cv.height - topo * s) / 2;
    for (const [, , paths, c] of res.faixas) {
      const p = caminho(paths, s, s, ox, oy);
      ctx.fillStyle = c; ctx.fill(p);
      ctx.strokeStyle = clara(c) ? "rgba(74,50,32,.35)" : "rgba(255,255,255,.25)"; ctx.lineWidth = 1; ctx.stroke(p);
    }
    if (res.estrela) {
      const p = caminho(res.estrela.paths, s, s, ox, oy);
      ctx.fillStyle = "#d9a520"; ctx.fill(p);
      ctx.strokeStyle = "rgba(74,50,32,.35)"; ctx.stroke(p);
    }
    $("legUm").textContent = `${fmt(res.W, 1)} × ${fmt(res.Hs, 1)} mm · ${fmt(res.H)} mm de altura`;
  }

  function desenharMesa() {
    const cv = $("cvMesa"), ctx = cv.getContext("2d"), M = G.MESA, s = cv.width / M.l;
    ctx.fillStyle = css("--mg-nota"); ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = css("--mg-borda"); ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    for (let g = 10; g < M.l; g += 10) {
      ctx.beginPath(); ctx.moveTo(g * s, 0); ctx.lineTo(g * s, cv.height); ctx.moveTo(0, g * s); ctx.lineTo(cv.width, g * s); ctx.stroke();
    }
    ctx.setLineDash([]);
    if (M.zona) {   // canto da conferência do bico, riscado
      const z = M.zona, x = z.x0 * s, y = cv.height - z.y1 * s, w = (z.x1 - z.x0) * s, h = (z.y1 - z.y0) * s;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.strokeStyle = css("--mg-suave"); ctx.globalAlpha = .35; ctx.lineWidth = 2;
      for (let d = -h; d < w; d += 10) { ctx.beginPath(); ctx.moveTo(x + d, y + h); ctx.lineTo(x + d + h, y); ctx.stroke(); }
      ctx.restore();
    }
    if (res && mesaAtual) {
      const camadasDesenho = res.faixas.map(([, , paths, c]) => ({ p: caminho(paths, s, s, 0, 0), c })), cx = res.malha.caixa;
      for (const [x, y] of mesaAtual.pos) {
        ctx.save(); ctx.translate((x - cx.x0) * s, cv.height - (y - cx.y0) * s);
        for (const { p, c } of camadasDesenho) {
          ctx.fillStyle = c; ctx.fill(p);
          if (clara(c)) { ctx.strokeStyle = "rgba(74,50,32,.35)"; ctx.lineWidth = 1; ctx.stroke(p); }
        }
        ctx.restore();
      }
    }
    ctx.strokeStyle = mesaAtual && !mesaAtual.cabe ? css("--mg-negativo") : css("--mg-linha");
    ctx.lineWidth = 4; ctx.strokeRect(2, 2, cv.width - 4, cv.height - 4);
    const n = mesaAtual ? mesaAtual.pos.length : 0;
    $("legMesa").textContent = `mesa da A1 mini, 180 × 180 mm · ${n} ${n === 1 ? "escudo" : "escudos"} · canto riscado: conferência do bico`;
  }

  function montarTrocas() {
    const t = $("trocas");
    if (!res) { t.innerHTML = ""; $("trocasNota").textContent = ""; return; }
    const bola = c => `<span class="es-cor" style="--c:${c}"></span><span class="es-hex">${c.toUpperCase()}</span>`;
    let h = `<tr><th>quando</th><th>altura</th><th>filamento</th></tr>`;
    h += `<tr><td>início</td><td>0 a ${fmtFixo(res.B)} mm</td><td>${bola(res.baseCor)}</td></tr>`;
    res.pausas.forEach((p, i) => {
      h += `<tr><td>pausa ${i + 1}</td><td>antes da camada de ${fmtFixo(p.z)} mm</td><td>${bola(p.para)}</td></tr>`;
    });
    t.innerHTML = h;
    $("trocasNota").textContent = res.pausas.length
      ? `altura total ${fmtFixo(res.H)} mm · camadas de ${fmtFixo(res.h)} mm, a primeira de ${fmtFixo(res.primeira)} mm · ${fmtFixo(res.t)} mm por relevo`
      : "uma cor só, sem pausas";
  }

  function avisar(lista) {
    $("avisos").innerHTML = lista.map(([tipo, texto]) =>
      `<aside class="${tipo === "erro" ? "mg-alerta" : "mg-aviso"}"><b>${tipo === "erro" ? "não é possível gerar" : "atenção"}</b><span>${esc(texto[0].toUpperCase() + texto.slice(1))}</span></aside>`).join("");
  }

  // ---------- atualização ----------
  let pedido = 0;
  function atualizar() {
    if (pedido) return;
    pedido = requestAnimationFrame(() => { pedido = 0; calcular(); });
  }
  function calcular() {
    guardar();
    $("estrelasOp").hidden = !$("estrelas").checked;
    const cam = G.camadaDe(bico(), camada());
    $("perfilInfo").textContent = `perfil ${cam.processo} · primeira camada de ${fmtFixo(cam.primeira)} mm`;
    const op = opcoes(), erro = validar(op);
    res = null; mesaAtual = null;
    if (!desenho.cores.length) { avisar([]); }
    else if (erro) avisar([["erro", erro]]);
    else {
      const r = G.calcular(desenho.cores, desenho.papeis, op);
      if (r.erro) avisar([["erro", r.erro]]);
      else {
        res = r;
        const malha = G.malhaEscudo(res);
        res.malha = malha;
        mesaAtual = G.mesa(malha.caixa.l, malha.caixa.a, copias(), vao());
        const avisos = [...res.avisos];
        if (!mesaAtual.cabe) avisos.unshift(["erro", mesaAtual.vagas
          ? `cabem ${mesaAtual.vagas} ${mesaAtual.vagas === 1 ? "escudo" : "escudos"} de ${fmt(res.W, 1)} mm na mesa de 180 × 180 mm. Diminuir a quantidade, o tamanho ou o espaço entre eles.`
          : `um escudo de ${fmt(res.W, 1)} × ${fmt(res.Hs, 1)} mm não cabe na mesa de 180 × 180 mm, com ${G.MARGEM} mm de margem.`]);
        else if (mesaAtual.naZona) avisos.push(["aviso", "parte dos escudos fica no canto de trás à direita. Nesta impressão, a A1 mini não confere o entupimento do bico."]);
        avisar(avisos);
      }
    }
    desenharUm(); desenharMesa(); montarTrocas();
    const pode = !!(res && mesaAtual && mesaAtual.cabe);
    $("baixar3mf").disabled = $("baixarStl").disabled = !pode;
    $("estrelas3mf").disabled = $("estrelasStl").disabled = !(pode && res.estrela);
    $("status").textContent = "";
  }

  // ---------- downloads ----------
  const nomeBase = () => `escudo-${desenho.nome.replace(/\.svg$/i, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "svg"}-${String(res.W).replace(".", "_")}mm`;
  function entregar(dados, nome, tipo) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([dados], { type: tipo }));
    a.download = nome;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    $("status").textContent = `arquivo baixado: ${nome}`;
  }
  function baixar(qual) {
    if (!res || !mesaAtual || !mesaAtual.cabe) return;
    try {
      const n = mesaAtual.pos.length, cam = { bico: res.bico, processo: res.processo };
      if (qual === "3mf") entregar(G.arquivo3mf(res.malha, mesaAtual.pos, { nome: `escudo ${fmt(res.W, 1)} mm`, pausas: res.pausas, cor: res.baseCor, ...cam }), `${nomeBase()}-${n}x-a1mini.3mf`, "model/3mf");
      if (qual === "stl") entregar(G.stl(res.malha, mesaAtual.pos), `${nomeBase()}-${n}x.stl`, "model/stl");
      if (qual === "est3mf" || qual === "estStl") {
        const m = G.malhaEstrelas(res), pos = G.mesa(m.caixa.l, m.caixa.a, n, vao()).pos;
        if (qual === "est3mf") entregar(G.arquivo3mf(m, pos, { nome: "estrelas", cor: "#d9a520", ...cam }), `${nomeBase()}-estrelas-${pos.length}x-a1mini.3mf`, "model/3mf");
        else entregar(G.stl(m, pos), `${nomeBase()}-estrelas-${pos.length}x.stl`, "model/stl");
      }
    } catch (e) {
      console.error(e);
      $("status").textContent = "Não foi possível gerar o arquivo. Recarregar a página e tentar novamente.";
    }
  }

  // ---------- escudos prontos ----------
  function montarProntos() {
    $("campoProntos").hidden = !prontos.length;
    $("removerProntos").hidden = !!globalThis.MG_ESCUDOS_DADOS;
    $("prontos").innerHTML = prontos.map((e, i) => `
      <div class="es-pronto"><b>${esc(e.nome)}</b>
        <div class="es-chips">${e.tamanhos.map((t, j) => `<button type="button" class="es-chip" data-e="${i}" data-t="${j}" aria-pressed="false">${fmt(t.largura, 1)} mm</button>`).join("")}</div>
      </div>`).join("");
  }
  function usarPronto(e, t) {
    try { abrirDesenho(e.versoes[t.versao], `${e.id}-${t.versao}.svg`); } catch (er) { avisar([["erro", er.message]]); return; }
    const op = P.opcoes(e, t);
    $("largura").value = op.largura; $("base").value = op.base; $("relevo").value = op.relevo;
    montarCamadas(op.camada);
    $("simplificar").checked = op.simplificar; $("borda").value = op.borda;
    $("estrelas").checked = !!op.estrelas;
    if (op.estrelas) { $("estN").value = op.estrelas.n; $("estTam").value = op.estrelas.tamanho; $("estMin").value = op.estrelas.minimo; $("estVao").value = op.estrelas.vao; $("estAlt").value = op.estrelas.altura; }
    marcarTamanho();
    atualizar();
  }
  function marcarTamanho(botao) {
    document.querySelectorAll(".es-chip").forEach(b => b.setAttribute("aria-pressed", String(b === botao)));
  }

  // ---------- eventos ----------
  $("cores").addEventListener("change", ev => {
    const s = ev.target.closest("select[data-i]");
    if (!s) return;
    desenho.papeis[+s.dataset.i] = s.value;
    atualizar();
  });
  function lerArquivo(f) {
    if (!f) return;
    if (!/\.svg$/i.test(f.name) && f.type !== "image/svg+xml") { avisar([["erro", "Não foi possível abrir o arquivo. Selecionar um arquivo .svg."]]); return; }
    f.text().then(t => { abrirDesenho(t, f.name); marcarTamanho(); atualizar(); })
      .catch(e => avisar([["erro", e.message || "Não foi possível abrir o arquivo."]]));
  }
  $("arquivo").addEventListener("change", ev => { lerArquivo(ev.target.files[0]); ev.target.value = ""; });
  const solta = $("solta");
  solta.addEventListener("dragover", ev => { ev.preventDefault(); solta.classList.add("es-sobre"); });
  solta.addEventListener("dragleave", () => solta.classList.remove("es-sobre"));
  solta.addEventListener("drop", ev => { ev.preventDefault(); solta.classList.remove("es-sobre"); lerArquivo(ev.dataTransfer.files[0]); });

  $("tamanhos").addEventListener("click", ev => {
    const b = ev.target.closest("[data-t]");
    if (!b) return;
    const [l, base, rel, , cam] = TAMANHOS[b.dataset.t];
    $("largura").value = l; $("base").value = base; $("relevo").value = rel;
    montarCamadas(cam);
    marcarTamanho(b);
    atualizar();
  });
  $("prontos").addEventListener("click", ev => {
    const b = ev.target.closest("[data-e]");
    if (!b) return;
    const e = prontos[+b.dataset.e];
    usarPronto(e, e.tamanhos[+b.dataset.t]);
    marcarTamanho(b);
  });
  $("removerProntos").addEventListener("click", () => {
    if (!confirm("Remover os escudos prontos deste navegador?")) return;
    P.remover(); prontos = []; montarProntos();
  });
  $("camadas").addEventListener("change", () => { marcarTamanho(); atualizar(); });
  ["simplificar", "estrelas"].forEach(id => $(id).addEventListener("change", atualizar));
  CAMPOS.forEach(id => $(id).addEventListener("input", () => {
    if (["largura", "base", "relevo"].includes(id)) marcarTamanho();
    atualizar();
  }));
  $("ficha").addEventListener("submit", ev => { ev.preventDefault(); baixar("3mf"); });
  $("baixarStl").addEventListener("click", () => baixar("stl"));
  $("estrelas3mf").addEventListener("click", () => baixar("est3mf"));
  $("estrelasStl").addEventListener("click", () => baixar("estStl"));

  // ---------- início ----------
  $("versaoBS").textContent = G.PERFIS.versao.replace(/\.0(\d)/g, ".$1").replace(/^0/, "");
  restaurar();
  abrirDesenho(globalThis.ESCUDOS_EXEMPLO, "exemplo.svg");
  atualizar();

  // No computador, os escudos prontos vêm da pasta escudos-privado/, fora do repositório; no site, do pacote de dados.
  const local = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const comPacote = () => { prontos = P.ler(); montarProntos(); };
  if (local) {
    const s = document.createElement("script");
    s.src = "../escudos-privado/escudos-dados.js";
    s.onload = () => {
      try { prontos = globalThis.MG_ESCUDOS_DADOS ? P.conferir(globalThis.MG_ESCUDOS_DADOS) : P.ler(); } catch { prontos = P.ler(); }
      montarProntos();
    };
    s.onerror = comPacote;
    document.body.append(s);
  } else comPacote();
})();
