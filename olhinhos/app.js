/* Interface do gerador de olhinhos – Sinint amigurumis */
(function () {
  "use strict";
  const O = window.Olhos, A = window.SININT_ASSETS;
  const $ = (s, el = document) => el.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    kids.forEach(k => k != null && e.append(k)); return e;
  };
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- caixa do app no lugar de alert() e confirm() ----------
  // caixa({ titulo, texto, ok, cancelar }) → Promise<boolean>; sem "cancelar" vira um aviso de um botão só.
  function caixa({ titulo, texto, ok = "ok", cancelar = null }) {
    const d = $("#caixa");
    $("#caixa-titulo").textContent = titulo; $("#caixa-texto").textContent = texto;
    $("#caixa-sim").textContent = ok;
    $("#caixa-nao").hidden = !cancelar; if (cancelar) $("#caixa-nao").textContent = cancelar;
    d.returnValue = "";
    return new Promise(res => {
      d.addEventListener("close", () => res(d.returnValue === "sim"), { once: true });
      d.showModal(); (cancelar ? $("#caixa-nao") : $("#caixa-sim")).focus();
    });
  }
  const avisar = (titulo, texto) => caixa({ titulo, texto });
  const norm = s => (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

  // ---------- estado ----------
  const STORE = "sinint_olhinhos_v1";
  const VERSOES = [["normal", "normal"], ["pastel", "pastel"], ["metade", "metade normal, metade pastel"]];
  // direções do olhar no chip. "esquerda" e "direita" são as de quem olha a folha.
  const DIRECOES = {
    frente: { nome: "para a frente", curto: "• frente", x: 0, y: 0 }, esq: { nome: "para a esquerda", curto: "← esquerda", x: -.85, y: 0 }, dir: { nome: "para a direita", curto: "→ direita", x: .85, y: 0 },
    cima: { nome: "para cima", curto: "↑ cima", x: 0, y: .8 }, baixo: { nome: "para baixo", curto: "↓ baixo", x: 0, y: -.8 },
    "cima-esq": { nome: "para cima e esquerda", curto: "↖ cima", x: -.62, y: .62 }, "cima-dir": { nome: "para cima e direita", curto: "↗ cima", x: .62, y: .62 },
    "baixo-esq": { nome: "para baixo e esquerda", curto: "↙ baixo", x: -.62, y: -.62 }, "baixo-dir": { nome: "para baixo e direita", curto: "↘ baixo", x: .62, y: -.62 },
    nariz: { nome: "para o nariz", curto: "→← nariz", x: .8, y: 0, modo: "espelho" }, fora: { nome: "para fora", curto: "←→ fora", x: -.8, y: 0, modo: "espelho" },
  };
  const LEQUE = ["esq", "dir", "cima", "baixo", "nariz", "frente"];
  // casal: o boneco da esquerda olha para a direita e o da direita, para a esquerda.
  // sel[].dir: "casal" = os dois bonecos na linha (3 pares cada); "casal-e" / "casal-d" = a linha inteira é de um boneco só,
  // para formar o par com outro personagem da folha.
  // sel[].alto: quem é mais alto ("igual", "e" = o da esquerda, "d" = o da direita); sel[].dif: diferença de 0,1 a 1.
  // Linhas salvas antes da altura por linha usam settings.casal. O mais alto olha para baixo e o mais baixo, para cima.
  // "casal-linhas": o mesmo casal, com uma linha inteira para cada boneco (vira dois blocos na folha).
  const CASAIS = { casal: 1, "casal-linhas": 1, "casal-e": 1, "casal-d": 1 };
  const MODOS_CASAL = [["casal", "os dois na mesma linha"], ["casal-linhas", "uma linha para cada"], ["casal-e", "só o da esquerda"], ["casal-d", "só o da direita"]];
  const doisBonecos = s => s.dir === "casal" || s.dir === "casal-linhas";
  // lado em que o boneco aparece: no casal com os dois, o pedido; nos outros, o da própria linha
  const ladoNoCasal = (s, lado) => doisBonecos(s) ? lado : s.dir.slice(-1);
  const alturaDe = s => s && s.alto ? { alto: s.alto, dif: s.dif ?? .5 } : state.settings.casal;
  function ladoCasal(ch, lado, cfg = state.settings.casal) {
    const { alto, dif } = cfg, y = alto === "igual" ? 0 : (alto === lado ? -1 : 1) * Math.round(dif * 65) / 100;
    const vira = c => c._metades ? { ...c, _metades: c._metades.map(vira) } : { ...c, olhar: { ...O.lerOlhar(c.olhar), x: lado === "e" ? .75 : -.75, y, modo: "juntos" }, _v: (c._v || 0) + "@c" + lado + y };
    return vira(ch);
  }
  // ---------- cores prontas ----------
  // sel[].cor: cor escolhida; sel[].cor2: cor do boneco da direita no casal (sem cor2 = igual à do outro; "orig" = a do modelo)
  const CORES = window.SININT_CORES || [], corPronta = id => CORES.find(c => c.nome === id);
  const corOk = id => id === "orig" || !!corPronta(id);
  function pintar(ch, id) {
    const c = corPronta(id); if (!c || !ch.olhar) return ch;
    const { colors2, stops2, ...r } = ch, fx = clone(ch.fx || {}), ult = c.colors[c.colors.length - 1];
    if (fx.cres) fx.cres.color = ult; if (fx.top) fx.top.color = c.colors[0]; if (fx.rim) fx.rim.color = c.colors[0];
    if (Array.isArray(fx.glow)) fx.glow.forEach(g => g.color = c.luz);
    return { ...r, fx, colors: c.colors, stops: c.stops, band: c.band, olhar: { ...ch.olhar, corPupila: c.pupila },
      camadas: (ch.camadas || []).map(l => l.t === "brilho" ? { ...l, cor: c.luz } : l), _v: (ch._v || 0) + "#" + id };
  }
  // cores de um item da folha: [boneco da esquerda, boneco da direita]
  const coresDe = s => { const a = s.cor || "orig"; return [a, doisBonecos(s) ? s.cor2 || a : a]; };
  // personagem pronto para a folha: cor, direção, nome e faixa
  function montar(ch, s) {
    const [c1, c2] = ch.olhar ? coresDe(s) : ["orig", "orig"], A = pintar(ch, c1), B = pintar(ch, c2), pronto = virar(A, s.dir === "casal-linhas" ? "casal" : s.dir, B, alturaDe(s));
    const nome = c => c === "orig" ? ch.cor || "ORIGINAL" : c;
    // estilos de olho de boneca (com "modelo") levam sempre o estilo e a cor no nome; os outros personagens, só com cor trocada
    const r = c1 === "orig" && c2 === "orig" && !(ch.modelo && ch.cor) ? pronto
      : { ...pronto, name: (ch.modelo || ch.name) + " · " + nome(c1) + (c2 !== c1 ? " + " + nome(c2) : ""), band: c2 !== c1 ? A.band.split("|")[0] + "|" + B.band.split("|")[0] : A.band };
    return s.titulo ? { ...r, name: s.titulo } : r;   // sel[].titulo: nome da faixa escrito pela pessoa
  }
  const rotuloCasal = (lado, cfg) => (lado === "e" ? "olha à direita" : "olha à esquerda") + (cfg.alto === "igual" ? "" : cfg.alto === lado ? " · mais alto" : " · mais baixo");
  const dirOk = d => d === "leque" || d in CASAIS || Object.prototype.hasOwnProperty.call(DIRECOES, d);
  // personagem olhando para um lado; quem não tem "olhar" ganha o fundo branco padrão
  function virar(ch, d, outro = ch, cfg = state.settings.casal) {
    if (!d) return ch;
    if (d === "leque") return { ...ch, _leque: LEQUE.map(k => virar(ch, k)) };
    if (d === "casal") {   // 3 pares para cada boneco
      const [e, r] = ch._metades || [ch, outro], A = ladoCasal(e, "e", cfg), B = ladoCasal(r, "d", cfg);
      return { ...ch, _casal: [rotuloCasal("e", cfg), rotuloCasal("d", cfg)], _leque: [A, A, A, B, B, B] };
    }
    if (d in CASAIS) return { ...ladoCasal(ch, d.slice(-1), cfg), _casal: [rotuloCasal(d.slice(-1), cfg)] };
    if (ch._metades) return { ...ch, _metades: ch._metades.map(m => virar(m, d)) };
    const { x, y, modo = "juntos" } = DIRECOES[d];
    return { ...ch, olhar: { ...O.lerOlhar(ch.olhar), x, y, modo }, _v: (ch._v || 0) + "@" + d };
  }
  const LIB = (window.SININT_LIB || []).map(c => ({ ...c, _id: "lib:" + c.theme + "|" + c.name, _v: 0 }));
  // linha dividida: liga as duas metades aos personagens da biblioteca
  LIB.forEach(c => { if (Array.isArray(c.split)) c._metades = c.split.map(id => LIB.find(x => x._id === "lib:" + id)).filter(Boolean); if (c._metades && c._metades.length !== 2) delete c._metades; });
  const bandCss = b => b.includes("|") ? `linear-gradient(90deg, ${b.split("|")[0]} 44%, ${b.split("|")[1]} 56%)` : b;
  // editados: personagens da biblioteca alterados pela própria pessoa ({ id: dados }); "restaurar padrão" apaga a entrada
  // settings.pastel: versão pastel para todos; sel[].versao: escolha feita no chip ("normal" | "pastel" | "metade"), vale mais que a global
  let state = { custom: [], sel: [], editados: {}, settings: { title: "", sizes: [12, 10], byTheme: true, alphabetical: true, ocultos: [], pastel: false, casal: { alto: "igual", dif: .5 } } };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || "null");
    if (saved && typeof saved === "object") {
      if (Array.isArray(saved.custom)) state.custom = saved.custom.filter(validChar);
      if (Array.isArray(saved.sel)) state.sel = saved.sel.filter(s => s && typeof s.id === "string").map(s => ({ id: s.id, qty: s.qty, ...(VERSOES.some(([v]) => v === s.versao) ? { versao: s.versao } : {}), ...(dirOk(s.dir) ? { dir: s.dir } : {}), ...(corOk(s.cor) ? { cor: s.cor } : {}), ...(corOk(s.cor2) ? { cor2: s.cor2 } : {}),
        ...(typeof s.titulo === "string" && s.titulo.trim() ? { titulo: s.titulo.trim().slice(0, 40).toUpperCase() } : {}),
        ...(typeof s.titulo2 === "string" && s.titulo2.trim() ? { titulo2: s.titulo2.trim().slice(0, 40).toUpperCase() } : {}),
        ...(["igual", "e", "d"].includes(s.alto) ? { alto: s.alto, dif: Number.isFinite(s.dif) ? Math.max(.1, Math.min(1, s.dif)) : .5 } : {}) }));
      if (saved.settings) state.settings = { ...state.settings, ...saved.settings };
      if (saved.editados && typeof saved.editados === "object")
        Object.entries(saved.editados).forEach(([id, c]) => { if (validChar(c) && LIB.some(x => x._id === id)) state.editados[id] = c; });
    }
  } catch (e) { /* sem armazenamento: segue sem lembrar */ }
  if (!Array.isArray(state.settings.ocultos)) state.settings.ocultos = [];
  state.settings.pastel = state.settings.pastel === true;
  {
    const c = state.settings.casal || {};
    state.settings.casal = { alto: ["e", "d"].includes(c.alto) ? c.alto : "igual", dif: Number.isFinite(c.dif) ? Math.max(.1, Math.min(1, c.dif)) : .5 };
  }
  // versão original de cada personagem da biblioteca, para restaurar
  const ORIGINAL = new Map(LIB.map(c => [c._id, c]));
  let versao = 0;   // muda a chave do cache das miniaturas a cada edição/restauração
  function aplicarEdicao(id) {
    const i = LIB.findIndex(c => c._id === id), orig = ORIGINAL.get(id), ed = state.editados[id];
    LIB[i] = ed ? { ...clone(ed), theme: orig.theme, _id: id, _v: ++versao, _editado: true } : { ...orig, _v: ++versao };
  }
  Object.keys(state.editados).forEach(aplicarEdicao);
  // Tamanhos disponíveis. Configurações antigas (com 9 mm, que saiu) caem para o que ainda existe.
  const TAMANHOS = [14, 12, 10, 8, 6];
  state.settings.sizes = (Array.isArray(state.settings.sizes) ? state.settings.sizes : []).map(Number).filter(s => TAMANHOS.includes(s));
  if (!state.settings.sizes.length) state.settings.sizes = [12, 10];
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { } };

  const allChars = () => [...state.custom, ...LIB];
  const byId = id => allChars().find(c => c._id === id);
  state.sel = state.sel.filter(s => byId(s.id));

  // declarações de função (içadas): são usadas ao ler o que ficou salvo, antes deste ponto do arquivo
  function degradeOk(cols, st) {
    return Array.isArray(cols) && cols.length >= 2 && Array.isArray(st) && st.length === cols.length &&
      cols.every(x => /^#[0-9a-f]{6}$/i.test(x)) && st.every(x => typeof x === "number" && x >= 0 && x <= 100);
  }
  function validChar(c) {
    return !!c && typeof c.name === "string" && degradeOk(c.colors, c.stops) &&
      (c.colors2 == null || degradeOk(c.colors2, c.stops2)) &&
      (c.camadas == null || (Array.isArray(c.camadas) && c.camadas.every(l => l && typeof l.t === "string")));
  }

  // ---------- fontes da interface e da prévia ----------
  async function loadFonts() {
    const faces = [
      new FontFace("SinintFredoka", `url(data:font/ttf;base64,${A.fredoka})`, { weight: "600" }),
      new FontFace("SinintQuicksand", `url(data:font/ttf;base64,${A.quicksand})`, { weight: "500" }),
      new FontFace("SinintQuicksand", `url(data:font/ttf;base64,${A.quicksandBold})`, { weight: "700" }),
    ];
    await Promise.all(faces.map(f => f.load().then(ff => document.fonts.add(ff)).catch(() => { })).concat(O.carregarKanji()));
  }

  // ---------- lista de personagens ----------
  // os olhinhos da lista só são desenhados quando a linha aparece na tela; depois ficam guardados
  const miniCache = new Map(), MINI = 52;
  const pintarMini = box => {
    const { ch } = box._mini, key = ch._id + "_" + (ch._v || 0);
    if (!miniCache.has(key)) miniCache.set(key, [0, 1].map(s => O.renderEye(ch, s, MINI)));
    box.querySelectorAll("canvas").forEach((cv, s) => cv.getContext("2d").drawImage(miniCache.get(key)[s], 0, 0));
    box._mini = null;
  };
  let miniVisor = null;
  function miniEyes(ch) {
    const box = el("span", { class: "mini", "aria-hidden": "true" }, el("canvas", { width: MINI, height: MINI }), el("canvas", { width: MINI, height: MINI }));
    box._mini = { ch };
    if (miniCache.has(ch._id + "_" + (ch._v || 0)) || !("IntersectionObserver" in window)) { pintarMini(box); return box; }
    miniVisor = miniVisor || new IntersectionObserver(vistos => vistos.forEach(v => {
      if (!v.isIntersecting) return;
      miniVisor.unobserve(v.target); if (v.target._mini) pintarMini(v.target);
    }), { root: $("#lista"), rootMargin: "300px 0px" });
    miniVisor.observe(box);
    return box;
  }
  // grupos recolhíveis: todos começam abertos; os que a pessoa fecha ficam lembrados no navegador
  const GRUPOS = "sinint_olhinhos_fechados";
  let fechados = {};
  try { fechados = JSON.parse(localStorage.getItem(GRUPOS) || "{}") || {}; } catch (e) { fechados = {}; }
  const salvarGrupos = () => { try { localStorage.setItem(GRUPOS, JSON.stringify(fechados)); } catch (e) { } };

  // Um anime = uma aba. Temas "Prefixo · Categoria" entram como subaba do anime cujo nome contém o prefixo
  // ("Apotecária · Cortesãs" → Diários de uma Apotecária › Cortesãs); o tema do próprio anime vira a 1ª subaba.
  // Em Kimetsu as categorias são versões estilizadas: Simples | Estilizados › Protagonistas, Hashiras, Onis.
  const ESTILIZADOS = new Set(["Kimetsu no Yaiba"]);
  const TEMAS = [...new Set(LIB.map(c => c.theme))];
  const prefixo = t => t.includes(" · ") ? t.slice(0, t.indexOf(" · ")) : null;
  function caminho(t) {
    const pre = prefixo(t);
    if (pre) {
      const anime = TEMAS.find(x => !prefixo(x) && x.includes(pre)) || pre, cat = t.slice(pre.length + 3);
      return ESTILIZADOS.has(anime) ? [anime, "Estilizados", cat] : [anime, cat];
    }
    if (TEMAS.some(x => prefixo(x) && t.includes(prefixo(x)))) return [t, ESTILIZADOS.has(t) ? "Simples" : t];
    return [t];
  }
  function arvore() {
    const raiz = { filhos: [] };
    LIB.forEach(c => {
      let no = raiz;
      caminho(c.theme).forEach((titulo, i, cam) => {
        let f = no.filhos.find(x => x.titulo === titulo);
        if (!f) no.filhos.push(f = { titulo, chave: cam.slice(0, i + 1).join(" › "), filhos: [], itens: [] });
        no = f;
      });
      no.itens.push(c);
    });
    return raiz.filhos;
  }
  // personagem de um tema oculto (ele mesmo ou algum nível acima): some da lista, dos chips e da folha
  function oculto(ch) {
    if (!ch._id.startsWith("lib:") || !state.settings.ocultos.length) return false;
    const cam = caminho(ch.theme);
    return cam.some((_, i) => state.settings.ocultos.includes(cam.slice(0, i + 1).join(" › ")));
  }
  // opções › "Temas na lista": uma caixinha por aba e subaba (desmarcar a aba de cima oculta tudo dentro dela)
  function renderVisiveis() {
    const box = $("#temas-visiveis"); box.textContent = "";
    const ramo = (nos, nivel, paiOculto) => nos.forEach(no => {
      const oc = state.settings.ocultos.includes(no.chave);
      const cb = el("input", { type: "checkbox" }); cb.checked = !oc && !paiOculto; cb.disabled = paiOculto;
      cb.addEventListener("change", () => {
        const o = state.settings.ocultos.filter(k => k !== no.chave);
        if (!cb.checked) o.push(no.chave);
        state.settings.ocultos = o; save(); renderVisiveis(); renderList(); renderSelected(); pageIdx = 0; schedulePreview();
      });
      const n = no.filhos.length ? no.filhos.reduce(function conta(a, f) { return a + f.itens.length + f.filhos.reduce(conta, 0); }, no.itens.length) : no.itens.length;
      box.append(el("label", { class: "mg-check" + (nivel ? " sub" : ""), style: `--nivel:${nivel}` }, cb, el("span", { text: `${no.titulo} · ${n}` })));
      ramo(no.filhos, nivel + 1, paiOculto || oc);
    });
    ramo(arvore(), 0, false);
  }
  function isSel(id) { return state.sel.some(s => s.id === id); }
  function toggle(id) {
    if (isSel(id)) state.sel = state.sel.filter(s => s.id !== id);
    else { const ch = byId(id); state.sel.push({ id, qty: ch.qty || 1 }); }
    save(); renderList(); renderSelected(); schedulePreview();
  }
  function renderList() {
    const q = norm($("#busca").value), lista = $("#lista");
    lista.textContent = "";
    const casa = (c, cam) => !q || norm(c.name).includes(q) || cam.some(t => norm(t).includes(q));
    // filtra a árvore pela busca; grupos sem nenhum personagem somem
    const filtrar = (no, cam) => {
      if (state.settings.ocultos.includes(no.chave)) return null;   // tema oculto nas opções
      const c2 = [...cam, no.titulo];
      const filhos = no.filhos.map(f => filtrar(f, c2)).filter(Boolean), itens = no.itens.filter(c => casa(c, [...c2, c.theme]));
      const todos = [...filhos.flatMap(f => f.todos), ...itens];
      return todos.length ? { ...no, filhos, itens, todos } : null;
    };
    const grupos = [];
    if (state.custom.length) { const g = filtrar({ titulo: "personagens criados", chave: "Meus personagens", filhos: [], itens: state.custom }, []); if (g) grupos.push([g, true]); }
    arvore().forEach(no => { const g = filtrar(no, []); if (g) grupos.push([g, false]); });
    grupos.forEach(([g, mine]) => lista.append(grupo(g, mine, 0, q)));
    if (!grupos.length) lista.append(el("p", { class: "vazio", text: "nenhum personagem encontrado" }));
  }
  function grupo(no, mine, nivel, q) {
    const items = no.todos, title = no.titulo;
    // todos começam abertos; "Meus personagens" fica sempre aberto; com busca, abrem os grupos que têm resultado
    const aberto = mine || !!q || !fechados[no.chave];
    const sec = el("details", { class: "tema" + (mine ? " meus" : "") + (nivel ? " sub" : "") });
    sec.open = aberto;
    const allOn = items.every(c => isSel(c._id)), nSel = items.filter(c => isSel(c._id)).length;
    const sum = el("summary", { class: "tema-cab" },
      el(nivel ? "h4" : "h3", {}, el("span", { text: title }), el("span", { class: "conta", text: ` · ${items.length}` }),
        nSel ? el("span", { class: "nsel", text: nSel === items.length ? "todos" : `${nSel} na folha` }) : null),
      el("button", {
        type: "button", class: "todos", text: allOn ? "remover todos" : "selecionar todos", onclick: (e) => {
          e.preventDefault(); e.stopPropagation();
          if (allOn) state.sel = state.sel.filter(s => !items.some(c => c._id === s.id));
          else items.forEach(c => { if (!isSel(c._id)) state.sel.push({ id: c._id, qty: c.qty || 1 }); });
          save(); renderList(); renderSelected(); schedulePreview();
        }
      }));
    if (mine) sum.addEventListener("click", e => { if (!e.target.closest("button")) e.preventDefault(); });
    sec.append(sum);
    const corpo = el("div", { class: "tema-corpo" });
    sec.append(corpo);
    const preencher = () => {
      if (corpo.childElementCount) return;
      no.filhos.forEach(f => corpo.append(grupo(f, mine, nivel + 1, q)));
      no.itens.forEach(ch => corpo.append(linhaItem(ch, mine)));
    };
    if (aberto) preencher();
    sec.addEventListener("toggle", e => {
      if (e.target !== sec) return;
      if (sec.open) preencher();
      if (!mine && !q) { if (sec.open) delete fechados[no.chave]; else fechados[no.chave] = true; salvarGrupos(); }
    });
    return sec;
  }
  function linhaItem(ch, mine) {
    const sel = isSel(ch._id);
    const row = el("div", { class: "item" + (sel ? " sel" : ""), role: "checkbox", "aria-checked": String(sel), tabindex: "0", title: ch.theme || "" },
      el("span", { class: "check", "aria-hidden": "true", text: sel ? "✓" : "" }), miniEyes(ch),
      el("span", { class: "nome" }, ch.name, ch._editado ? el("span", { class: "editado", title: "personagem alterado", text: "editado" }) : null),
      ch._metades ? null : el("button", { class: "acao", type: "button", text: "editar", "aria-label": "editar " + ch.name, onclick: (e) => { e.stopPropagation(); openEditor(ch); } }),
      mine || ch._metades ? null : el("button", { class: "acao", type: "button", text: "duplicar", "aria-label": "duplicar " + ch.name, onclick: (e) => { e.stopPropagation(); openEditor(ch, true); } }),
      ch._editado ? el("button", { class: "acao", type: "button", text: "↺", title: "restaurar o original", "aria-label": "restaurar o original de " + ch.name, onclick: (e) => { e.stopPropagation(); restaurar(ch._id); } }) : null,
      mine ? el("button", {
        class: "acao", type: "button", text: "excluir", "aria-label": "excluir " + ch.name, onclick: async (e) => {
          e.stopPropagation();
          if (!await caixa({ titulo: `excluir ${ch.name}?`, texto: "o personagem será excluído deste navegador", ok: "excluir", cancelar: "cancelar" })) return;
          state.custom = state.custom.filter(c => c._id !== ch._id); state.sel = state.sel.filter(s => s.id !== ch._id);
          save(); renderList(); renderSelected(); schedulePreview(); fillThemes();
        }
      }) : null);
    row.addEventListener("click", () => toggle(ch._id));
    row.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(ch._id); } });
    return row;
  }

  // ---------- selecionados ----------
  const versaoDe = s => s.versao || (state.settings.pastel ? "pastel" : "normal");
  let linhaN = 0;   // nomes únicos para os grupos de opções de cada linha
  function renderSelected() {
    const box = $("#selecionados"); box.textContent = "";
    const mudou = () => { save(); renderSelected(); schedulePreview(); };
    const linhas = [];
    state.sel.forEach(s => {
      const ch = byId(s.id); if (!ch || oculto(ch)) return;
      // em "uma linha para cada", o nome do topo é o da 1ª linha (o boneco da esquerda)
      const base = s.dir === "casal-linhas" ? (({ cor2, titulo2, ...r }) => ({ ...r, dir: "casal-e" }))(s) : s;
      const v = versaoDe(s), visto = montar(ch, base), padrao = s.titulo ? montar(ch, { ...base, titulo: "" }).name : visto.name;
      const lista = (classe, rotulo, opcoes, valor, mudar) => {
        const x = el("select", { class: "sel-campo " + classe, title: rotulo, "aria-label": rotulo + " de " + visto.name }, ...opcoes.map(([k, t]) => el("option", { value: k, text: t })));
        x.value = valor; x.addEventListener("change", () => { mudar(x.value); mudou(); }); return x;
      };
      const [titulo, volta] = campoTitulo(s, "titulo", padrao, visto.name, "nome na faixa do pdf", mudou);
      const casal = s.dir in CASAIS;
      linhas.push(el("div", { class: "sel-linha" + (casal ? " com-casal" : "") },
        el("span", { class: "sel-nome" },
          el("i", { class: "sel-faixa", "aria-hidden": "true", style: `background:${bandCss(v === "pastel" ? O.faixaPastel(visto.band) : visto.band)}` }), titulo, volta),
        ch.olhar ? botaoCor(s, ch, "e", "sel-cor") : el("span", { class: "sel-sem-cor", "aria-hidden": "true", text: "—" }),
        lista("sel-versao", "versão dos olhos", VERSOES, v, x => { s.versao = x; }),
        lista("sel-dir", "direção do olhar", [["", ch.olhar ? "original" : "sem direção"], ...Object.entries(DIRECOES).map(([k, d]) => [k, d.curto]), ["leque", "sortido (6 direções)"], ["casal", "casal (frente a frente)"]],
          casal ? "casal" : s.dir || "", x => { if (x === "casal") { if (!casal) s.dir = "casal"; } else if (x) s.dir = x; else delete s.dir; }),
        el("button", { type: "button", class: "sel-mini sel-qtd", title: "quantidade: 12 ou 24 olhos por tamanho", "aria-label": "quantidade de " + visto.name + ": " + (s.qty === 2 ? "24" : "12") + " olhos por tamanho", text: s.qty === 2 ? "24" : "12", onclick: () => { s.qty = s.qty === 2 ? 1 : 2; mudou(); } }),
        el("button", { type: "button", class: "sel-mini sel-dup", "aria-label": "duplicar " + visto.name, title: "duplicar, para usar outra cor ou direção", text: "+1", onclick: () => { state.sel.splice(state.sel.indexOf(s) + 1, 0, { ...s }); mudou(); } }),
        el("button", { type: "button", class: "sel-mini sel-rm", "aria-label": "remover " + visto.name, title: "remover da folha", text: "✕", onclick: () => { state.sel = state.sel.filter(x => x !== s); save(); renderList(); renderSelected(); schedulePreview(); } }),
        casal ? painelCasal(s, ch, mudou) : null));
    });
    if (linhas.length) box.append(el("div", { class: "sel-cab", "aria-hidden": "true" },
      ...["cor", "versão", "olhar", "olhos"].map(t => el("span", { text: t }))), ...linhas);
    const vazio = !selectedChars().length; $("#motivo").hidden = !vazio;
    ["#btn-pdf", "#btn-png", "#btn-lab"].forEach(id => { $(id).disabled = vazio; });
  }
  // nome da faixa no PDF: editável; apagar volta ao nome original
  function campoTitulo(s, chave, padrao, atual, rotulo, mudou) {
    const campo = el("input", { type: "text", class: "sel-titulo", maxlength: "40", spellcheck: "false", autocomplete: "off", "aria-label": rotulo, title: rotulo });
    campo.value = atual;
    const volta = el("button", { type: "button", class: "sel-volta", text: "↺", title: "voltar ao nome original: " + padrao, "aria-label": "voltar ao nome original" });
    volta.hidden = !s[chave];
    campo.addEventListener("input", () => { const t = campo.value.trim().toUpperCase(); if (t && t !== padrao) s[chave] = t; else delete s[chave]; volta.hidden = !s[chave]; save(); schedulePreview(); });
    campo.addEventListener("change", () => { campo.value = s[chave] || padrao; });
    volta.addEventListener("click", () => { delete s[chave]; mudou(); });
    return [campo, volta];
  }
  // botão de cor de um boneco (lado "e" = o da esquerda ou o único; "d" = o da direita no casal)
  function botaoCor(s, ch, lado, classe) {
    const c = coresDe(s)[lado === "d" ? 1 : 0], cores = lado === "e" && classe === "sel-cor" ? [...new Set(coresDe(s))] : [c];
    return el("button", { type: "button", class: classe, title: "escolher a cor", "aria-label": "escolher a cor de " + ch.name + (doisBonecos(s) ? lado === "d" ? ", boneco da direita" : ", boneco da esquerda" : ""), onclick: () => abrirCores(s, lado) },
      ...cores.map(k => el("i", { style: `background:${corCss(pintar(ch, k))}` })), "cor");
  }

  // ---------- casal: opções dentro da própria linha ----------
  function painelCasal(s, ch, mudou) {
    const n = ++linhaN, cfg = alturaDe(s), dois = doisBonecos(s), so = dois ? null : s.dir.slice(-1);
    const grupo = (rotulo, opcoes, atual, mudar) => el("div", { class: "casal-campo" }, el("span", { class: "casal-rot", id: `casal-${rotulo}-${n}`, text: rotulo }),
      el("div", { class: "mg-segmento", role: "radiogroup", "aria-labelledby": `casal-${rotulo}-${n}` }, ...opcoes.map(([v, t]) => {
        const i = el("input", { type: "radio", name: `casal-${rotulo}-${n}`, value: v }); i.checked = v === atual;
        i.addEventListener("change", () => mudar(v)); return el("label", {}, i, el("span", { text: t }));
      })));
    // cena: os dois bonecos frente a frente, com a diferença de altura; o lado sem boneco fica tracejado
    const lados = [["e", 0], ["d", 1]].map(([l, m]) => {
      const fig = el("figure", { class: "casal-boneco" }), olhos = el("span", { class: "casal-olhos" });
      if (dois || so === l) {
        const linhas = s.dir === "casal-linhas";
        fig.append(olhos, el("figcaption", { text: (l === "e" ? "esquerda · olha →" : "direita · olha ←") + (linhas ? l === "e" ? " · 1ª linha" : " · 2ª linha" : "") }),
          ch.olhar ? botaoCor(s, ch, dois ? l : "e", "sel-cor casal-cor") : null);
        if (linhas && l === "d") {   // a 1ª linha usa o nome do topo; a 2ª tem o próprio
          const { cor2, titulo2, ...r } = s, padrao2 = montar(ch, { ...r, dir: "casal-d", cor: coresDe(s)[1], titulo: "" }).name;
          const [campo, volta] = campoTitulo(s, "titulo2", padrao2, s.titulo2 || padrao2, "nome da 2ª linha na faixa do pdf", mudou);
          fig.append(el("span", { class: "casal-nome2" }, campo, volta));
        }
      } else fig.append(el("span", { class: "casal-olhos vazio" }, el("i"), el("i")), el("figcaption", { text: "outro personagem da folha, em “só o da " + (l === "e" ? "esquerda" : "direita") + "”" }));
      fig.classList.toggle("ausente", !(dois || so === l));
      return { l, m, fig, olhos };
    });
    const cena = el("div", { class: "casal-cena", "aria-hidden": "true" }, ...lados.map(x => x.fig));
    const desenhar = () => {
      const c = alturaDe(s), [c1, c2] = coresDe(s);
      lados.forEach(({ l, m, fig, olhos }) => {
        fig.style.transform = `translateY(${c.alto === "igual" ? 0 : (c.alto === l ? -1 : 1) * c.dif * 16}px)`;
        if (fig.classList.contains("ausente")) return;
        let x = pintar(ch, dois ? (m ? c2 : c1) : c1); if (x._metades) x = x._metades[dois ? m : 0];
        olhos.textContent = ""; [0, 1].forEach(lado => olhos.append(O.renderEye(ladoCasal(x, l, c), lado, 96)));
      });
    };
    const dif = el("input", { type: "range", min: "0.1", max: "1", step: "0.05", value: String(cfg.dif), "aria-label": "diferença de altura" });
    dif.addEventListener("input", () => { s.alto = alturaDe(s).alto; s.dif = parseFloat(dif.value); save(); desenhar(); schedulePreview(); });
    const p = el("div", { class: "sel-casal" },
      grupo("na linha", MODOS_CASAL, s.dir, v => { s.dir = v; mudou(); }),
      cena,
      grupo("mais alto", [["igual", "mesma altura"], ["e", "o da esquerda"], ["d", "o da direita"]], cfg.alto, v => { s.alto = v; s.dif = alturaDe(s).dif; mudou(); }),
      cfg.alto === "igual" ? null : el("label", { class: "param casal-dif" }, "diferença de altura", dif),
      so ? el("p", { class: "casal-dica", text: `o par se forma com outro personagem da folha em “só o da ${so === "e" ? "direita" : "esquerda"}”, com a mesma altura` }) : null);
    desenhar();
    return p;
  }

  // ---------- janela de cores ----------
  const corCss = c => `linear-gradient(180deg, ${c.colors.map((x, i) => `${O.viv(x)} ${c.stops[i]}%`).join(", ")})`;
  // lado "e": a cor da linha (ou do boneco da esquerda no casal); lado "d": a do boneco da direita no casal
  function abrirCores(s, lado = "e") {
    const d = $("#cores"), ch = byId(s.id); if (!ch) return;
    const direita = lado === "d" && doisBonecos(s);
    // uma prévia do próprio modelo em cada cor
    const amostras = ["orig", ...CORES.map(c => c.nome)].map(id => [id, O.renderEye({ ...pintar(ch, id) }, 0, 104).toDataURL()]);
    const mudou = () => { save(); renderSelected(); schedulePreview(); desenhar(); };
    function desenhar() {
      const corpo = $("#cores-corpo"), rolagem = corpo.scrollTop, atual = coresDe(s)[direita ? 1 : 0];
      $("#cores-titulo").textContent = (doisBonecos(s) ? direita ? "cor do boneco da direita · " : "cor do boneco da esquerda · " : "cor · ") + (ch.modelo || ch.name);
      corpo.textContent = "";
      let x = pintar(ch, atual); if (x._metades) x = x._metades[direita ? 1 : 0];
      x = s.dir in CASAIS ? ladoCasal(x, ladoNoCasal(s, lado), alturaDe(s)) : virar(x, s.dir === "leque" ? "" : s.dir);
      corpo.append(el("div", { class: "cores-par", "aria-hidden": "true" }, el("span", {}, O.renderEye(x, 0, 112), O.renderEye(x, 1, 112))));
      if (direita && s.cor2 != null) corpo.append(el("button", { type: "button", class: "mg-botao-sec mg-mini-botao", text: "usar a mesma cor do boneco da esquerda", onclick: () => { delete s.cor2; mudou(); } }));
      corpo.append(el("div", { class: "cores-grade", role: "group", "aria-label": "cor" }, ...amostras.map(([id, src]) => el("button", { type: "button", class: "cor-op" + (id === atual ? " ativo" : ""), "aria-pressed": String(id === atual), onclick: () => { if (direita) s.cor2 = id; else s.cor = id; mudou(); } },
        el("img", { src, alt: "", width: "52", height: "52" }), el("span", { text: id === "orig" ? "original" : id.toLowerCase() })))));
      corpo.scrollTop = rolagem;
    }
    $("#cores-todas").hidden = direita;
    $("#cores-todas").onclick = () => {   // uma linha para cada cor pronta, no lugar deste item
      const { cor, cor2, ...r } = s; state.sel.splice(state.sel.indexOf(s), 1, ...CORES.map(c => ({ ...r, cor: c.nome })));
      d.close(); save(); renderSelected(); schedulePreview();
    };
    desenhar(); d.showModal();
  }

  // ---------- prévia da folha ----------
  let pages = [], pageIdx = 0, prevTimer = 0;
  const opts = () => ({ ...state.settings });
  // cada item da folha vira um bloco; "uma linha para cada" vira dois (o boneco da esquerda e o da direita)
  const selectedChars = () => state.sel.flatMap(s => {
    const ch = byId(s.id); if (!ch || oculto(ch)) return [];
    const extra = { qty: s.qty, versao: versaoDe(s) };
    if (s.dir !== "casal-linhas") return [{ ...montar(ch, s), ...extra }];
    const [c1, c2] = coresDe(s), { cor2, titulo2, ...r } = s;
    return [{ ...montar(ch, { ...r, dir: "casal-e" }), ...extra }, { ...montar(ch, { ...r, dir: "casal-d", cor: c2, titulo: titulo2 }), ...extra }];
  });
  function schedulePreview() { cancelAnimationFrame(prevTimer); prevTimer = requestAnimationFrame(renderPreview); }
  function renderPreview() {
    const chars = selectedChars(), cv = $("#previa");
    pages = chars.length ? O.paginate(chars, opts()) : [];
    $("#vazio").hidden = !!pages.length; cv.hidden = !pages.length;
    if (!pages.length) { $("#pag-info").textContent = "—"; return; }
    pageIdx = Math.max(0, Math.min(pageIdx, pages.length - 1));
    $("#pag-info").textContent = `folha ${pageIdx + 1} de ${pages.length}`;
    $("#prev").disabled = pageIdx === 0; $("#next").disabled = pageIdx === pages.length - 1;
    const w = cv.parentElement.clientWidth - 24, scale = Math.max(1.5, (w * (window.devicePixelRatio || 1)) / O.W);
    O.drawPreview(cv, pages[pageIdx], Math.min(scale, 8));
  }

  // ---------- downloads: PDF, PNG a 600 DPI e JPEG para laboratório de foto ----------
  function nomeBase(chars) {
    const themes = [...new Set(chars.map(c => c.theme))];
    const base = state.settings.title || (state.settings.byTheme && themes.length === 1 ? themes[0] : "olhinhos");
    const slug = norm(base).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "olhinhos";
    return `olhinhos_${slug}`.replace("olhinhos_olhinhos", "olhinhos");
  }
  function baixarArquivo(blob, nome) {
    const a = el("a", { href: URL.createObjectURL(blob), download: nome });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  // JSZip só é carregado quando há mais de uma folha para juntar
  const JSZIP = { src: "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js", sri: "sha512-XMVd28F1oH/O71fzwBnV7HucLxVwtxf26XV8P4wPk26EDxuGZ91N8bsOttmnomcCD3CS5ZMRL50H0GgOHvegtg==" };
  let jszipPronto = null;
  function carregarJSZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    if (!jszipPronto) jszipPronto = new Promise((res, rej) => {
      const s = el("script", { src: JSZIP.src, integrity: JSZIP.sri, crossorigin: "anonymous", referrerpolicy: "no-referrer" });
      s.addEventListener("load", () => window.JSZip ? res(window.JSZip) : rej(new Error("JSZip ausente")));
      s.addEventListener("error", () => { jszipPronto = null; s.remove(); rej(new Error("JSZip não carregou")); });
      document.head.append(s);
    });
    return jszipPronto;
  }
  let gerando = false;
  async function gerar(btn, tarefa, erro) {
    const chars = selectedChars(); if (!chars.length || gerando) return;
    gerando = true; const old = btn.textContent;
    ["#btn-pdf", "#btn-png", "#btn-lab"].forEach(id => { $(id).disabled = true; });
    btn.textContent = "gerando…";
    try { await tarefa(chars, (i, n) => { btn.textContent = `gerando folha ${i} de ${n}…`; }); }
    catch (e) { console.error(e); avisar(...erro(e)); }
    finally { btn.textContent = old; gerando = false; renderSelected(); }
  }
  const makePDF = () => gerar($("#btn-pdf"), async (chars, prog) => {
    const doc = await O.buildPDF(chars, opts(), prog);
    doc.save(nomeBase(chars) + ".pdf");
  }, () => ["não foi possível gerar o PDF", "Tentar novamente. Se o erro continuar, recarregar a página."]);
  // formato "png": A4 a 600 DPI; "lab": 21 × 30 cm a 600 DPI em JPEG
  const makeImagens = formato => gerar($(formato === "lab" ? "#btn-lab" : "#btn-png"), async (chars, prog) => {
    const folhas = await O.buildImagens(chars, opts(), formato, prog);
    const lab = formato === "lab", ext = lab ? "jpg" : "png", tipo = lab ? "image/jpeg" : "image/png";
    const base = nomeBase(chars) + (lab ? "_21x30cm" : "_600dpi");
    if (folhas.length === 1) { baixarArquivo(new Blob([folhas[0]], { type: tipo }), `${base}.${ext}`); return; }
    const JSZip = await carregarJSZip(), zip = new JSZip();
    folhas.forEach((dados, i) => zip.file(`${base}_folha_${String(i + 1).padStart(2, "0")}.${ext}`, dados));
    baixarArquivo(await zip.generateAsync({ type: "blob", compression: "STORE" }), `${base}.zip`);
  }, e => /JSZip/.test(e.message)
    ? ["não foi possível gerar o arquivo .zip", "O primeiro uso do .zip requer conexão com a internet. Verificar a conexão e tentar novamente."]
    : ["não foi possível gerar as imagens", "As folhas a 600 DPI exigem mais memória do que alguns celulares têm. Tentar novamente ou usar um computador."]);

  // ---------- editor ----------
  const EFFECTS = [
    { key: "cres", label: "meia-lua clara na base", def: d => ({ color: d.colors[d.colors.length - 1], a: .55, h: .34 }),
      params: [["color", "cor"], ["a", "intensidade", 0, 1, .05], ["h", "altura", .1, .5, .01]] },
    { key: "top", label: "sombra no topo", def: d => ({ color: d.colors[0], a: .2, f: .2 }),
      params: [["color", "cor"], ["a", "intensidade", 0, .6, .02], ["f", "tamanho", .08, .4, .01]] },
    { key: "glow", label: "brilho no centro", def: d => ({ color: d.colors[Math.floor(d.colors.length / 2)], peak: .45, size: .62, oy: 0 }), list: true,
      params: [["color", "cor"], ["peak", "intensidade", 0, .8, .02], ["size", "tamanho", .3, 1, .02], ["oy", "altura (− desce, + sobe)", -.5, .5, .02]] },
    { key: "mist", label: "névoa nas bordas", def: () => ({ color: "#1A1030", peak: .6, from: 30, to: 150 }),
      params: [["color", "cor"], ["peak", "intensidade", 0, 1, .02], ["from", "de (graus)", 0, 360, 5], ["to", "até (graus)", 0, 360, 5]] },
    { key: "rim", label: "borda escura", def: d => ({ color: d.colors[0], peak: .35, w: .12 }),
      params: [["color", "cor"], ["peak", "intensidade", 0, .9, .02], ["w", "largura", .05, .3, .01]] },
    { key: "octo", label: "anéis octogonais", def: d => ({ color: d.colors[0], peak: .22, rings: [.48, .72] }),
      params: [["color", "cor"], ["peak", "intensidade", 0, .6, .02]] },
    { key: "gwen", label: "estrelas (escura em um olho, rosa no outro)", def: () => true, params: [] },
    { key: "arc", label: "arco no topo", def: d => ({ color: d.colors[0], base: d.colors[Math.min(2, d.colors.length - 1)], off: .3, soft: .35 }),
      params: [["color", "cor do arco"], ["base", "cor de base"], ["off", "posição", -.3, 1, .02], ["soft", "suavidade", .1, 1, .02]] },
  ];

  // Motivos (camadas em olhos.js › FORMAS). Cada um com cor, intensidade, tamanho e desfoque.
  // tam: [chave, mín, máx, passo] do controle "tamanho"; os valores padrão vêm dos olhos da biblioteca.
  const ESC = ["esc", .3, 1.8, .02];
  const MOTIVOS = {
    estrela: { nome: "estrela", tam: ESC, def: { cor: "#0A1E5A", pico: .7, desf: .04, R: .38, y: -.02 } },
    coracao: { nome: "coração", tam: ESC, def: { cor: "#FFE2F0", pico: .75, desf: .05, R: .4 } },
    chamas: { nome: "chamas", tam: ESC, def: { cor: "#FF8A3A", pico: .45, desf: .07, base: 1.95, itens: [[-.5, .5, .2, -.2], [-.05, .8, .26, .06], [.48, .52, .2, .2]] } },
    raios: { nome: "raios (linhas)", tam: ESC, def: { cor: "#FFB0CC", pico: .35, desf: .05, n: 12, r0: .12, r1: .5, w: .035, rot: 15 } },
    sol: { nome: "sol (raios pontudos)", tam: ESC, def: { cor: "#FFD23A", pico: .85, desf: .02, n: 12, longo: .78, curto: .5, base: .1 } },
    aneis: { nome: "anéis octogonais", tam: ESC, def: { cor: "#14280A", pico: .3, desf: .03, k: 8, fr: [.4, .68, .92], w: .03, rot: 22.5 } },
    ondas: { nome: "ondas", tam: ESC, def: { cor: "#CCEEFF", pico: .55, desf: .025, ys: [.55, .85, 1.15, 1.45], amp: .07, freq: 3.4, fase2: 1.1, passo: 1, w: .035 } },
    faixas: { nome: "névoa em faixas", tam: ESC, def: { cor: "#B080FF", pico: .45, desf: .07, y0: .62, amp: .08, freq: 3, fase2: .8, alt: .14 } },
    redemoinho: { nome: "redemoinho", tam: ESC, def: { cor: "#1A1426", pico: .3, desf: .02, n: 8, passo: .1, dx: .03, sx: 1.05, sy: .92, w: .02, esp: true } },
    escamas: { nome: "escamas", tam: ESC, def: { cor: "#FFF0B0", pico: .28, desf: .012, s: .22, w: .016 } },
    hachuras: { nome: "hachuras", tam: ESC, def: { cor: "#0A3A40", pico: .32, desf: .02, n: 7, passo: .075, larg: .55, div: 8.2, w: .022 } },
    rachaduras: { nome: "rachaduras", tam: ESC, def: { cor: "#6E6478", pico: .3, desf: .02, w: .018, esp: true, linhas: [[[0, 0], [-.35, .3], [-.5, .7]], [[0, 0], [.4, .25], [.75, .2]], [[0, 0], [.15, -.45], [.05, -.85]], [[-.35, .3], [-.75, .15]], [[.15, -.45], [.55, -.6]]] } },
    nuvens: { nome: "nuvens", tam: ESC, def: { cor: "#FFFFFF", pico: .7, desf: .045, esp: true } },
    lua: { nome: "lua", tam: ESC, def: { cor: "#F2F0FF", pico: .85, desf: .02, esp: true } },
    petalas: { nome: "pétalas", tam: ESC, def: { cor: "#FFF0F6", pico: .7, desf: .025, L: .2, W: .12, esp: true, itens: [[-.35, .35, 30, 1], [.4, .2, -40, .85], [-.05, -.15, 75, .95], [.45, -.45, 10, .7], [-.5, -.4, -60, .75], [.1, .6, 120, .6]] } },
    kanji: { nome: "kanji", tam: ESC, def: { cor: "#2A1004", pico: .85, desf: .006, textos: ["上弦", "壱"], tams: [.5, .62] } },
    brilhinhos: { nome: "brilhos", tam: ["tam", .02, .2, .005], def: { cor: "#FFFFFF", pico: .7, desf: .012, tam: .07, pts: O.SPARK.slice(0, 3), esp: true } },
    pontinhos: { nome: "pontos", tam: ["tam", .01, .08, .002], def: { cor: "#FFFFFF", pico: .6, desf: .015, tam: .03, pts: O.GALAXY_DOTS, esp: true } },
    brilho: { nome: "brilho gaussiano", tam: ["tam", .1, 1.5, .02], semDesf: true, def: { cor: "#FFFFFF", pico: .4, tam: .6, x: 0, y: 0 } },
    fenda: { nome: "fenda (olho de gato)", tam: ESC, def: { cor: "#03302A", pico: .6, desf: .06, larg: .1, y0: .18, y1: 1.82 } },
    liquido: { nome: "líquido", tam: ESC, def: { cor: "#FFD878", pico: .5, desf: .05, y0: 1.05, amp: .06, freq: 4.2, fase2: 1.2 } },
    gotas: { nome: "gotas", tam: ESC, def: { cor: "#3A1202", pico: .32, desf: .05, esp: true, itens: [[-.45, .5, .13], [-.05, .72, .16], [.38, .42, .12]] } },
    setores: { nome: "setores arco-íris", semCor: true, semDesf: true, def: { pico: .85, esp: true } },
    meialua: { nome: "meia-lua (camada)", tam: ["h", .1, .6, .01], def: { cor: "#FFFFFF", pico: .4, h: .34 } },
    sombra: { nome: "sombra no topo (camada)", tam: ["f", .05, .5, .01], def: { cor: "#1A1A2A", pico: .35, f: .22 } },
    borda: { nome: "borda escura (camada)", tam: ["w", .03, .3, .01], semDesf: true, def: { cor: "#1A0204", pico: .3, w: .1 } },
    forma: { nome: "forma", tam: ESC, interno: true, def: {} },
  };
  const DESF_PADRAO = { meialua: .12, sombra: .12, brilhinhos: .012, pontinhos: .015, kanji: .006 };

  let draft = null, editing = null, link = {};
  const dlg = $("#editor");

  function defaultDraft() {
    const colors = ["#1E3A6E", "#2E5EA8", "#4A86D4", "#74AEEA", "#A8D2F6", "#D6ECFC"];
    return { name: "", theme: "", colors, stops: [0, 18, 40, 62, 82, 100], band: colors[3], qty: 1,
      fx: { cres: { color: colors[5], a: .55, h: .34 }, top: { color: colors[0], a: .2, f: .2 } }, camadas: [] };
  }
  const temFaixaTopo = () => draft.colors.length >= 3 && draft.colors[0].toUpperCase() === draft.colors[1].toUpperCase() && draft.stops[0] === 0 && draft.stops[1] <= 15;
  const diferentes = () => Array.isArray(draft.colors2) || draft.camadas.some(l => l.lado);
  // openEditor(ch): edita o próprio personagem (meu ou da biblioteca); openEditor(ch, true): cria uma cópia em "Meus personagens"
  function openEditor(ch, copia = false) {
    editing = ch && !copia ? ch._id : null;
    const daLib = !!editing && editing.startsWith("lib:");
    draft = ch ? clone({ ...ch, _id: undefined, _v: undefined, _metades: undefined, _editado: undefined, proc: undefined }) : defaultDraft();
    // na biblioteca o tema fica fixo (é ele que diz em que aba o personagem mora)
    $("#ed-tema").disabled = daLib;
    $("#ed-restaurar").hidden = !(daLib && state.editados[editing]);
    draft.fx = draft.fx || {}; draft.camadas = Array.isArray(draft.camadas) ? draft.camadas : [];
    // cores "ligadas": seguem o degradê até a pessoa mudar manualmente
    const last = draft.colors.length - 1, mid = Math.floor(draft.colors.length / 2);
    link = { top: !!draft.fx.top && draft.fx.top.color === draft.colors[0],
      cres: !!draft.fx.cres && draft.fx.cres.color === draft.colors[last],
      band: !ch || draft.band === draft.colors[mid] };
    $("#ed-titulo").textContent = editing ? `editar ${ch.name}` : ch ? `cópia de ${ch.name}` : "novo personagem";
    $("#ed-salvar").textContent = editing ? "salvar alterações" : "salvar personagem";
    $("#ed-nome").value = draft.name; $("#ed-tema").value = draft.theme || ""; fillThemes();
    $("#ed-faixa-cor").value = draft.band.split("|")[0].toLowerCase();
    document.querySelectorAll('input[name="ed-qty"]').forEach(r => r.checked = Number(r.value) === (draft.qty || 1));
    document.querySelectorAll('input[name="ed-tom"]').forEach(r => r.checked = Number(r.value) === ((draft.tom ?? 1) < 1 ? .5 : 1));
    $("#ed-espelhar").checked = draft.espelhar !== false;
    $("#ed-erro").textContent = "";
    buildAll(); updateEditorPreview(); abrirAba($("#aba-cores")); $(".ed-corpo").scrollTop = 0;
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    $("#ed-nome").focus();
  }
  // abas do editor: cores, efeitos e desenhos, olho de boneca
  const abasEd = () => [...document.querySelectorAll(".ed-abas [role=tab]")];
  function abrirAba(aba) {
    abasEd().forEach(b => { const on = b === aba; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; $("#" + b.getAttribute("aria-controls")).hidden = !on; });
  }
  // cores prontas no editor: trocam o degradê, a faixa e, se houver, a pupila e o brilho interno
  function buildProntas() {
    const box = $("#ed-prontas"); box.textContent = "";
    CORES.forEach(c => box.append(el("button", { type: "button", class: "cor-pronta", title: c.nome.toLowerCase(), "aria-label": "usar a cor " + c.nome.toLowerCase(), style: `background:${corCss(c)}`, onclick: () => {
      draft.colors = c.colors.slice(); draft.stops = c.stops.slice(); draft.band = c.band; link.band = false; $("#ed-faixa-cor").value = c.band.toLowerCase();
      if (draft.olhar) { draft.olhar.corPupila = c.pupila; draft.camadas.forEach(l => { if (l.t === "brilho") l.cor = c.luz; }); }
      syncLinked(true); buildStops(""); buildFaixaTopo(); buildOlhar(); buildCamadas(); updateEditorPreview();
    } })));
  }
  function buildAll() { buildProntas(); buildOlhar(); buildStops(""); buildStops("2"); buildFaixaTopo(); buildDiferentes(); buildEffects(); buildCamadas(); buildEstrias(); galeriaChave = ""; buildGaleria(); }
  function syncLinked(rebuild) {
    const last = draft.colors.length - 1, mid = Math.floor(draft.colors.length / 2);
    if (link.top && draft.fx.top) draft.fx.top.color = draft.colors[0];
    if (link.cres && draft.fx.cres) draft.fx.cres.color = draft.colors[last];
    if (link.band) { draft.band = draft.colors[mid]; $("#ed-faixa-cor").value = draft.band.toLowerCase(); }
    if (rebuild) buildEffects();
  }
  // editor de degradê: suf "" = principal, "2" = olho direito
  function buildStops(suf) {
    const box = $("#ed-cores" + suf); box.textContent = "";
    const C = "colors" + suf, S = "stops" + suf;
    if (!Array.isArray(draft[C])) return;
    draft[C].forEach((c, i) => {
      const color = el("input", { type: "color", value: c.toLowerCase(), "aria-label": `cor ${i + 1}` });
      const hex = el("input", { type: "text", value: c.toUpperCase(), maxlength: "7", "aria-label": `código da cor ${i + 1}` });
      const pos = el("input", { type: "number", min: "0", max: "100", step: "0.5", value: String(draft[S][i]), "aria-label": `posição da cor ${i + 1} em %` });
      color.addEventListener("input", () => { draft[C][i] = color.value.toUpperCase(); hex.value = draft[C][i]; if (!suf) syncLinked(false); updateEditorPreview(); });
      color.addEventListener("change", () => { if (!suf) { syncLinked(true); buildFaixaTopo(); } });
      hex.addEventListener("input", () => { const v = hex.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) { draft[C][i] = ("#" + v.replace("#", "")).toUpperCase(); color.value = draft[C][i].toLowerCase(); if (!suf) syncLinked(true); updateEditorPreview(); } });
      pos.addEventListener("input", () => { const v = parseFloat(pos.value); if (!isNaN(v)) { draft[S][i] = Math.max(0, Math.min(100, v)); if (!suf) buildFaixaTopo(); updateEditorPreview(); } });
      const rm = el("button", { class: "rm", type: "button", "aria-label": `remover a cor ${i + 1}`, text: "✕", onclick: () => { if (draft[C].length <= 2) return; draft[C].splice(i, 1); draft[S].splice(i, 1); if (!suf) syncLinked(true); buildStops(suf); buildFaixaTopo(); updateEditorPreview(); } });
      box.append(el("div", { class: "cor-linha" }, color, hex, el("label", { class: "param" }, pos), rm));
    });
  }
  // faixa sólida no topo: 1ª cor repetida nas duas primeiras paradas
  function buildFaixaTopo() {
    const on = temFaixaTopo();
    $("#ed-faixa-topo").checked = on; $("#ed-faixa-topo-alt").hidden = !on;
    if (on) $("#ed-faixa-topo-v").value = String(draft.stops[1]);
  }
  function setFaixaTopo(on) {
    if (on && !temFaixaTopo()) {
      const alt = 3, k = (100 - alt) / 100;
      draft.colors = [draft.colors[0], draft.colors[0], ...draft.colors.slice(1)];
      draft.stops = [0, alt, ...draft.stops.slice(1).map(s => Math.round((alt + s * k) * 10) / 10)];
    } else if (!on && temFaixaTopo()) {
      const alt = draft.stops[1];
      draft.colors = draft.colors.slice(1); draft.stops = [0, ...draft.stops.slice(2).map(s => Math.round(Math.max(0, (s - alt) * 100 / (100 - alt)) * 10) / 10)];
    }
    buildStops(""); buildFaixaTopo(); updateEditorPreview();
  }
  function buildDiferentes() {
    $("#ed-diferentes").checked = diferentes(); $("#ed-direito").hidden = !Array.isArray(draft.colors2);
  }
  function setDiferentes(on) {
    if (on) { if (!Array.isArray(draft.colors2)) { draft.colors2 = draft.colors.slice(); draft.stops2 = draft.stops.slice(); } }
    else { delete draft.colors2; delete draft.stops2; draft.camadas.forEach(l => delete l.lado); }
    buildStops("2"); buildDiferentes(); buildCamadas(); updateEditorPreview();
  }
  function buildEffects() {
    const fs = $("#ed-efeitos"); fs.querySelectorAll(".efeito").forEach(n => n.remove());
    EFFECTS.forEach(E => {
      const on = !!draft.fx[E.key];
      const wrap = el("div", { class: "efeito" });
      const cb = el("input", { type: "checkbox" }); cb.checked = on;
      const params = el("div", { class: "params" + (on ? "" : " off") });
      const get = () => E.list ? (draft.fx[E.key] || [])[0] : draft.fx[E.key];
      const fill = () => {
        params.textContent = ""; const obj = get(); if (!obj || obj === true) return;
        E.params.forEach(([k, label, mn, mx, st]) => {
          let input;
          if (k === "color" || k === "base") {
            input = el("input", { type: "color", value: (obj[k] || "#000000").toLowerCase() });
            input.addEventListener("input", () => { obj[k] = input.value.toUpperCase(); if (k === "color" && E.key in link) link[E.key] = false; updateEditorPreview(); });
          } else {
            input = el("input", { type: "range", min: String(mn), max: String(mx), step: String(st), value: String(obj[k]) });
            input.addEventListener("input", () => { obj[k] = parseFloat(input.value); updateEditorPreview(); });
          }
          params.append(el("label", { class: "param" }, label, input));
        });
      };
      cb.addEventListener("change", () => {
        if (cb.checked) { const v = E.def(draft); draft.fx[E.key] = E.list ? [v] : v; if (E.key === "top" || E.key === "cres") link[E.key] = true; } else delete draft.fx[E.key];
        params.classList.toggle("off", !cb.checked); fill(); updateEditorPreview();
      });
      fill();
      wrap.append(el("label", { class: "mg-check" }, cb, el("span", { text: E.label })), params);
      fs.append(wrap);
    });
  }
  // ---------- olhar: fundo claro, direção e pálpebra ----------
  const SETAS = [["cima-esq", "↖"], ["cima", "↑"], ["cima-dir", "↗"], ["esq", "←"], ["frente", "•"], ["dir", "→"], ["baixo-esq", "↙"], ["baixo", "↓"], ["baixo-dir", "↘"]];
  let marcarOlhar = () => { };
  function mirar(x, y) {
    const d = Math.max(1, Math.hypot(x, y)), a = v => Math.round(v / d * 100) / 100;
    draft.olhar.x = a(x); draft.olhar.y = a(y); marcarOlhar(); updateEditorPreview();
  }
  function buildOlhar() {
    const box = $("#ed-olhar-corpo"), on = !!draft.olhar; box.textContent = "";
    $("#ed-olhar").checked = on; box.hidden = !on; dlg.classList.toggle("com-olhar", on); $("#aba-olhar").classList.toggle("ligada", on); marcarOlhar = () => { };
    if (!on) return;
    const o = draft.olhar = O.lerOlhar(draft.olhar);
    const bola = el("i", { "aria-hidden": "true" });
    const pad = el("div", { class: "olhar-pad", tabindex: "0", role: "group", "aria-label": "direção do olhar: arrastar ou usar as setas do teclado" }, bola);
    const doPonteiro = e => { const b = pad.getBoundingClientRect(); mirar((e.clientX - b.left - b.width / 2) / (b.width * .36), -(e.clientY - b.top - b.height / 2) / (b.height * .36)); };
    pad.addEventListener("pointerdown", e => { pad.setPointerCapture(e.pointerId); doPonteiro(e); });
    pad.addEventListener("pointermove", e => { if (pad.hasPointerCapture(e.pointerId)) doPonteiro(e); });
    pad.addEventListener("keydown", e => { const p = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (p) { e.preventDefault(); mirar(o.x + p[0], o.y + p[1]); } });
    const setas = el("div", { class: "olhar-setas" }, ...SETAS.map(([k, t]) => el("button", { type: "button", class: "mini-acao", text: t, title: DIRECOES[k].nome, "aria-label": "olhar " + DIRECOES[k].nome, onclick: () => mirar(DIRECOES[k].x, DIRECOES[k].y) })));
    marcarOlhar = () => { bola.style.left = 50 + o.x * 36 + "%"; bola.style.top = 50 - o.y * 36 + "%"; };
    marcarOlhar();
    const escolha = (rotulo, k, itens) => {
      const s = el("select", { class: "mg-select ol-lado" }, ...itens.map(([v, t]) => el("option", { value: v, text: t }))); s.value = o[k];
      s.addEventListener("change", () => { o[k] = s.value; updateEditorPreview(); }); return el("label", { class: "param" }, rotulo, s);
    };
    const cor = (rotulo, ler, gravar) => { const c = el("input", { type: "color", value: ler().toLowerCase() }); c.addEventListener("input", () => { gravar(c.value.toUpperCase()); updateEditorPreview(); }); return el("label", { class: "param" }, rotulo, c); };
    const corDe = (rotulo, k) => cor(rotulo, () => o[k], v => o[k] = v);
    const s = (rotulo, k, mn, mx, st) => slider(rotulo, o[k], mn, mx, st, v => o[k] = v);
    const grupo = (titulo, ...itens) => [el("p", { class: "ol-rotulo", text: titulo }), el("div", { class: "params" }, ...itens)];
    box.append(
      el("p", { class: "ol-dica", text: "arrastar o círculo, usar as setas ou arrastar direto nos olhos da prévia" }),
      el("div", { class: "olhar-mira" }, pad, setas),
      escolha("os dois olhos", "modo", [["juntos", "para o mesmo lado"], ["espelho", "espelhados (→ nariz, ← para fora)"]]),
      ...grupo("íris e pupila", s("tamanho da íris", "tam", .4, .92, .01), s("largura (menos = mais oval)", "oval", .7, 1, .01), s("tamanho da pupila (0 = sem pupila)", "pupila", 0, .85, .01), corDe("cor da pupila", "corPupila"), s("contorno da íris", "contorno", 0, 1, .02)),
      ...grupo("brilho", escolha("formato", "brilho", [["redondo", "redondo"], ["ponto", "ponto"], ["estrela", "estrela"], ["coracao", "coração"], ["flor", "flor"], ["nenhum", "sem brilho"]]),
        escolha("posição", "posBrilho", [["esq", "em cima, à esquerda"], ["dir", "em cima, à direita"], ["baixo", "embaixo"]]), s("tamanho do brilho", "tamBrilho", .4, 1.8, .02), corDe("cor do brilho", "corBrilho")),
      ...grupo("fundo do olho", cor("em cima", () => o.fundo[0], v => o.fundo[0] = v), cor("embaixo", () => o.fundo[1], v => o.fundo[1] = v)),
      ...grupo("pálpebra e cílio", s("pálpebra (0 = aberta)", "palpebra", 0, .6, .01), corDe("cor da pálpebra", "corPalpebra"), s("inclinação (− canto de fora erguido, + caído)", "incl", -1, 1, .02), s("cílio", "cilio", 0, 1, .02), corDe("cor do cílio", "corCilio")));
  }

  // ---------- motifs (camadas) ----------
  // prévia de um motif isolado: o degradê do personagem + só aquela camada
  function previaMotif(L, px) {
    const lado = L.lado === "d" && Array.isArray(draft.colors2) ? 1 : 0;
    return O.renderEye({ colors: draft.colors, stops: draft.stops, colors2: draft.colors2, stops2: draft.stops2, tom: draft.tom, espelhar: draft.espelhar, camadas: [L] }, lado, px);
  }
  // galeria para adicionar: uma prévia de cada motif com os valores padrão, no degradê atual
  let galeriaChave = "";
  function buildGaleria() {
    const chave = JSON.stringify([draft.colors, draft.stops, draft.tom]); if (chave === galeriaChave) return;
    galeriaChave = chave;
    const box = $("#ed-galeria"); box.textContent = "";
    Object.entries(MOTIVOS).filter(([, M]) => !M.interno).forEach(([t, M]) => {
      const img = el("img", { src: previaMotif({ t, ...clone(M.def) }, 112).toDataURL(), alt: "", width: "56", height: "56" });
      box.append(el("button", { type: "button", class: "ol-motif", "aria-label": "adicionar desenho: " + M.nome, title: M.nome, onclick: () => addMotivo(t) }, img, el("span", { text: M.nome })));
    });
  }
  let miniCamadas = [];
  function redesenharMinis() {
    miniCamadas.forEach(([cv, L]) => { const x = cv.getContext("2d"); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(previaMotif(L, cv.width), 0, 0); });
  }
  function slider(label, valor, mn, mx, st, aoMudar) {
    const input = el("input", { type: "range", min: String(mn), max: String(mx), step: String(st), value: String(valor) });
    input.addEventListener("input", () => { aoMudar(parseFloat(input.value)); updateEditorPreview(); });
    return el("label", { class: "param" }, label, input);
  }
  function botao(texto, rotulo, desligado, acao) {
    const b = el("button", { type: "button", class: "mini-acao", text: texto, "aria-label": rotulo, onclick: acao });
    b.disabled = !!desligado; return b;
  }
  function buildCamadas() {
    const box = $("#ed-camadas"); box.textContent = ""; miniCamadas = [];
    const visiveis = draft.camadas.map((L, i) => [L, i]).filter(([L]) => L.t !== "estrias");
    if (!visiveis.length) box.append(el("p", { class: "ol-dica", text: "nenhum desenho adicionado" }));
    visiveis.forEach(([L, i], pos) => {
      const M = MOTIVOS[L.t] || { nome: L.t, tam: ESC };
      const mini = el("canvas", { class: "camada-mini", width: "112", height: "112", "aria-hidden": "true" });
      miniCamadas.push([mini, L]);
      const cab = el("div", { class: "camada-cab" }, el("span", { class: "camada-nome" }, mini, el("b", { text: M.nome })),
        el("span", { class: "camada-acoes" },
          botao("↑", "mover para cima: " + M.nome, pos === 0, () => mover(i, -1)),
          botao("↓", "mover para baixo: " + M.nome, pos === visiveis.length - 1, () => mover(i, 1)),
          botao("✕", "remover: " + M.nome, false, () => { draft.camadas.splice(i, 1); buildCamadas(); updateEditorPreview(); })));
      const params = el("div", { class: "params" });
      if (!M.semCor) {
        const cor = el("input", { type: "color", value: (L.cor || "#FFFFFF").toLowerCase() });
        cor.addEventListener("input", () => { L.cor = cor.value.toUpperCase(); updateEditorPreview(); });
        params.append(el("label", { class: "param" }, "cor", cor));
      }
      params.append(slider("intensidade", L.pico ?? .5, 0, 1, .01, v => L.pico = v));
      if (M.tam) { const [k, mn, mx, st] = M.tam; params.append(slider("tamanho", L[k] ?? (k === "esc" ? 1 : mn), mn, mx, st, v => L[k] = v)); }
      if (!M.semDesf) params.append(slider("desfoque", L.desf ?? DESF_PADRAO[L.t] ?? .03, 0, .15, .002, v => L.desf = v));
      if (L.t === "brilho") params.append(slider("altura (− desce, + sobe)", L.y || 0, -.6, .6, .02, v => L.y = v));
      if (L.t === "kanji") {
        ["olho esquerdo", "olho direito"].forEach((rot, s) => {
          const t = el("input", { type: "text", value: (L.textos || [])[s] || "", maxlength: "4", "aria-label": "kanji do " + rot });
          t.addEventListener("input", () => { L.textos = L.textos || ["", ""]; L.textos[s] = t.value.trim(); updateEditorPreview(); });
          params.append(el("label", { class: "param" }, "kanji: " + rot, t));
        });
      }
      if (diferentes()) {
        const sel = el("select", { class: "mg-select ol-lado", "aria-label": "olho que recebe o desenho" },
          el("option", { value: "", text: "os dois olhos" }), el("option", { value: "e", text: "somente o esquerdo" }), el("option", { value: "d", text: "somente o direito" }));
        sel.value = L.lado || "";
        sel.addEventListener("change", () => { if (sel.value) L.lado = sel.value; else delete L.lado; updateEditorPreview(); });
        params.append(el("label", { class: "param" }, "olho que recebe o desenho", sel));
      }
      box.append(el("div", { class: "camada" }, cab, params));
    });
    redesenharMinis();
  }
  function mover(i, d) {
    const vis = draft.camadas.map((L, k) => k).filter(k => draft.camadas[k].t !== "estrias"), p = vis.indexOf(i), j = vis[p + d];
    if (j == null) return; [draft.camadas[i], draft.camadas[j]] = [draft.camadas[j], draft.camadas[i]];
    buildCamadas(); updateEditorPreview();
  }
  function addMotivo(t) {
    const M = MOTIVOS[t]; if (!M) return;
    draft.camadas.push({ t, ...clone(M.def) });
    buildCamadas(); updateEditorPreview();
  }
  // estrias da íris: camada "estrias" (no fim, como no wrapper "realista" do Python)
  function buildEstrias() {
    const est = draft.camadas.find(l => l.t === "estrias");
    $("#ed-estrias").checked = !!est; $("#ed-estrias-params").hidden = !est;
    if (est) { $("#ed-estrias-cor").value = (est.cor || "#000000").toLowerCase(); $("#ed-estrias-pico").value = String(est.pico ?? .16); }
  }
  function setEstrias(on) {
    if (on && !draft.camadas.some(l => l.t === "estrias")) draft.camadas.push({ t: "estrias", cor: draft.colors[0], pico: .16 });
    if (!on) draft.camadas = draft.camadas.filter(l => l.t !== "estrias");
    buildEstrias(); updateEditorPreview();
  }
  let edTimer = 0;
  function updateEditorPreview() {
    cancelAnimationFrame(edTimer);
    edTimer = requestAnimationFrame(() => {
      const ch = { ...draft, name: $("#ed-nome").value || "NOME" };
      const barra = (cols, st) => `linear-gradient(90deg, ${cols.map((c, i) => `${O.viv(c)} ${st[i]}%`).join(", ")})`;
      $("#ed-barra").style.background = barra(ch.colors, ch.stops);
      if (Array.isArray(ch.colors2)) $("#ed-barra2").style.background = barra(ch.colors2, ch.stops2);
      // prévia ao vivo em Normal e em Pastel, lado a lado
      [["#ed-o0", 0, false], ["#ed-o1", 1, false], ["#ed-p0", 0, true], ["#ed-p1", 1, true], ["#ed-r0", 0, false], ["#ed-r1", 1, false], ["#ed-rp0", 0, true], ["#ed-rp1", 1, true]]
        .forEach(([id, s, p]) => { const cv = $(id), x = cv.getContext("2d"); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(O.renderEye(ch, s, cv.width, { pastel: p }), 0, 0); });
      [["#ed-faixa", draft.band], ["#ed-faixa-p", O.faixaPastel(draft.band)]].forEach(([id, b]) => { const f = $(id); f.style.background = bandCss(b); f.textContent = (ch.name || "NOME").toUpperCase(); });
      redesenharMinis();
      clearTimeout(galeriaTimer); galeriaTimer = setTimeout(buildGaleria, 400);   // a galeria acompanha o degradê sem travar os controles
    });
  }
  let galeriaTimer = 0;
  function saveEditor() {
    const name = $("#ed-nome").value.trim().toUpperCase();
    if (!name) { $("#ed-erro").textContent = "informar o nome do personagem"; $("#ed-nome").focus(); return; }
    draft.name = name;
    if (!(editing && editing.startsWith("lib:"))) draft.theme = $("#ed-tema").value.trim() || "Meus personagens";
    draft.qty = Number((document.querySelector('input[name="ed-qty"]:checked') || {}).value || 1);
    const tom = Number((document.querySelector('input[name="ed-tom"]:checked') || {}).value || 1);
    if (tom < 1) draft.tom = .5; else delete draft.tom;
    if ($("#ed-espelhar").checked) delete draft.espelhar; else draft.espelhar = false;
    if (!validChar(draft)) { $("#ed-erro").textContent = "há uma cor inválida: usar códigos no formato #A1B2C3 e posições entre 0 e 100"; return; }
    const final = clone(draft); if (!final.camadas.length) delete final.camadas;
    if (editing && editing.startsWith("lib:")) {
      final.theme = ORIGINAL.get(editing).theme;
      state.editados[editing] = final; aplicarEdicao(editing);
    } else if (editing) {
      const i = state.custom.findIndex(c => c._id === editing);
      const prevV = state.custom[i]._v || 0;
      state.custom[i] = { ...final, _id: editing, _v: prevV + 1 };
    } else {
      const id = "meu:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      state.custom.unshift({ ...final, _id: id, _v: 0 });
      state.sel.push({ id, qty: final.qty });
    }
    save(); dlg.close(); renderList(); renderSelected(); schedulePreview(); fillThemes();
  }
  // volta um personagem da biblioteca ao original
  async function restaurar(id) {
    const ch = byId(id);
    if (!await caixa({ titulo: `restaurar ${ORIGINAL.get(id).name}?`, texto: "as alterações feitas neste personagem serão excluídas", ok: "restaurar", cancelar: "cancelar" })) return false;
    delete state.editados[id]; aplicarEdicao(id);
    save(); renderList(); renderSelected(); schedulePreview();
    return !!ch;
  }
  // sugestões de tema: os temas que já existem
  function fillThemes() {
    const dl = $("#temas-lista"); dl.textContent = "";
    [...new Set(allChars().map(c => c.theme).filter(Boolean))].forEach(t => dl.append(el("option", { value: t })));
  }

  // ---------- exportar / importar ----------
  function exportCustom() {
    if (!state.custom.length) { avisar("não há personagens para exportar", "a exportação inclui somente os personagens criados nesta página"); return; }
    const data = state.custom.map(c => { const { _id, _v, ...rest } = c; return rest; });
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: "personagens_criados.json" });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function importCustom(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const arr = JSON.parse(r.result); if (!Array.isArray(arr)) throw 0;
        let n = 0;
        arr.forEach(c => {
          if (!validChar(c)) return;
          const clean = { name: String(c.name).slice(0, 24).toUpperCase(), theme: String(c.theme || "Meus personagens").slice(0, 40), colors: c.colors, stops: c.stops,
            band: /^#[0-9a-f]{6}$/i.test(c.band) ? c.band : c.colors[Math.floor(c.colors.length / 2)], qty: c.qty === 2 ? 2 : 1, fx: typeof c.fx === "object" && c.fx ? c.fx : {} };
          if (Array.isArray(c.camadas) && c.camadas.length) clean.camadas = c.camadas;
          if (c.colors2) { clean.colors2 = c.colors2; clean.stops2 = c.stops2; }
          if (c.olhar && typeof c.olhar === "object") clean.olhar = O.lerOlhar(c.olhar);
          if (c.tom === .5) clean.tom = .5;
          if (c.espelhar === false) clean.espelhar = false;
          state.custom.push({ ...clean, _id: "meu:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), _v: 0 }); n++;
        });
        save(); renderList(); fillThemes();
        if (n) avisar("importação concluída", n === 1 ? "1 personagem importado" : `${n} personagens importados`);
        else avisar("nenhum personagem importado", "o arquivo não contém personagens válidos");
      } catch (e) { avisar("arquivo inválido", "selecionar um arquivo .json exportado por esta página"); }
    };
    r.readAsText(file);
  }

  // ---------- ligações ----------
  function bind() {
    $("#busca").addEventListener("input", renderList);
    $("#btn-novo").addEventListener("click", () => openEditor(null));
    abasEd().forEach((a, i, todas) => {
      a.addEventListener("click", () => abrirAba(a));
      a.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = todas[(i + d + todas.length) % todas.length]; abrirAba(n); n.focus(); });
    });
    $("#btn-limpar").addEventListener("click", () => { state.sel = []; save(); renderList(); renderSelected(); schedulePreview(); });
    $("#btn-pdf").addEventListener("click", makePDF);
    $("#btn-png").addEventListener("click", () => makeImagens("png"));
    $("#btn-lab").addEventListener("click", () => makeImagens("lab"));
    $("#pastel-todos").checked = state.settings.pastel;
    $("#pastel-todos").addEventListener("change", e => { state.settings.pastel = e.target.checked; save(); renderSelected(); schedulePreview(); });
    $("#prev").addEventListener("click", () => { pageIdx--; renderPreview(); });
    $("#next").addEventListener("click", () => { pageIdx++; renderPreview(); });
    $("#titulo").value = state.settings.title;
    $("#titulo").addEventListener("input", e => { state.settings.title = e.target.value; save(); schedulePreview(); });
    document.querySelectorAll(".tamanhos input").forEach(cb => {
      cb.checked = state.settings.sizes.includes(Number(cb.value));
      cb.addEventListener("change", () => {
        const s = [...document.querySelectorAll(".tamanhos input:checked")].map(x => Number(x.value));
        if (!s.length) { cb.checked = true; return; }
        state.settings.sizes = s; save(); schedulePreview();
      });
    });
    $("#por-tema").checked = state.settings.byTheme;
    $("#por-tema").addEventListener("change", e => { state.settings.byTheme = e.target.checked; save(); pageIdx = 0; schedulePreview(); });
    $("#alfabetica").checked = state.settings.alphabetical;
    $("#alfabetica").addEventListener("change", e => { state.settings.alphabetical = e.target.checked; save(); schedulePreview(); });
    $("#btn-exportar").addEventListener("click", exportCustom);
    $("#importar").addEventListener("change", e => { if (e.target.files[0]) importCustom(e.target.files[0]); e.target.value = ""; });
    $("#ed-salvar").addEventListener("click", saveEditor);
    $("#ed-restaurar").addEventListener("click", async () => { if (editing && await restaurar(editing)) dlg.close(); });
    $("#ed-nome").addEventListener("input", updateEditorPreview);
    $("#ed-add").addEventListener("click", () => {
      const i = draft.colors.length - 1; draft.colors.splice(i, 0, draft.colors[i]); draft.stops.splice(i, 0, Math.max(0, draft.stops[i] - 5));
      syncLinked(true); buildStops(""); updateEditorPreview();
    });
    $("#ed-distribuir").addEventListener("click", () => { const n = draft.colors.length; draft.stops = draft.colors.map((_, i) => Math.round(i / (n - 1) * 1000) / 10); buildStops(""); updateEditorPreview(); });
    $("#ed-olhar").addEventListener("change", e => { if (e.target.checked) draft.olhar = O.lerOlhar(null); else delete draft.olhar; buildOlhar(); updateEditorPreview(); });
    // arrastar direto nos olhos da prévia
    [["#ed-o0", 0], ["#ed-o1", 1], ["#ed-p0", 0], ["#ed-p1", 1]].forEach(([id, lado]) => {
      const cv = $(id), ir = e => {
        const b = cv.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / (b.width * .32), y = -(e.clientY - b.top - b.height / 2) / (b.height * .32);
        mirar(lado && draft.olhar.modo === "espelho" ? -x : x, y);
      };
      cv.addEventListener("pointerdown", e => { if (draft && draft.olhar) { cv.setPointerCapture(e.pointerId); ir(e); } });
      cv.addEventListener("pointermove", e => { if (draft && draft.olhar && cv.hasPointerCapture(e.pointerId)) ir(e); });
    });
    $("#ed-faixa-cor").addEventListener("input", e => { draft.band = e.target.value.toUpperCase(); link.band = false; updateEditorPreview(); });
    $("#ed-add2").addEventListener("click", () => { const i = draft.colors2.length - 1; draft.colors2.splice(i, 0, draft.colors2[i]); draft.stops2.splice(i, 0, Math.max(0, draft.stops2[i] - 5)); buildStops("2"); updateEditorPreview(); });
    $("#ed-faixa-topo").addEventListener("change", e => setFaixaTopo(e.target.checked));
    $("#ed-faixa-topo-v").addEventListener("input", e => { const v = parseFloat(e.target.value); draft.stops[1] = Math.min(v, (draft.stops[2] ?? 100) - 0.5); buildStops(""); updateEditorPreview(); });
    $("#ed-diferentes").addEventListener("change", e => setDiferentes(e.target.checked));
    $("#ed-espelhar").addEventListener("change", e => { if (e.target.checked) delete draft.espelhar; else draft.espelhar = false; updateEditorPreview(); });
    document.querySelectorAll('input[name="ed-tom"]').forEach(r => r.addEventListener("change", () => { if (Number(r.value) < 1) draft.tom = .5; else delete draft.tom; updateEditorPreview(); }));
    $("#ed-estrias").addEventListener("change", e => setEstrias(e.target.checked));
    $("#ed-estrias-cor").addEventListener("input", e => { draft.camadas.filter(l => l.t === "estrias").forEach(l => l.cor = e.target.value.toUpperCase()); updateEditorPreview(); });
    $("#ed-estrias-pico").addEventListener("input", e => { draft.camadas.filter(l => l.t === "estrias").forEach(l => l.pico = parseFloat(e.target.value)); updateEditorPreview(); });
    $("#ed-faixa-auto").addEventListener("click", () => { link.band = true; draft.band = draft.colors[Math.floor(draft.colors.length / 2)]; $("#ed-faixa-cor").value = draft.band.toLowerCase(); updateEditorPreview(); });
    window.addEventListener("resize", schedulePreview);
  }

  (async function init() {
    await loadFonts();
    try { O.drawPreview._logo = await O.logoCanvas(); O.drawPreview._selo = await O.seloCanvas(); } catch (e) { }
    bind(); fillThemes(); renderVisiveis(); renderList(); renderSelected(); renderPreview();
  })();
})();
