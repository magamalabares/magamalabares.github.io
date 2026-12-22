// Editor de cores: gato · página: estado, pintura, controles, receita inteira, PDF e arquivos.
(function () {
  "use strict";
  const R = globalThis.GatinhosReceita, F = globalThis.GatinhosForma, EXEMPLO = globalThis.GATINHOS_EXEMPLO;
  const $ = id => document.getElementById(id), todos = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const lum = R.lum;
  const escura = h => lum(h) <= 140 ? " ga-escura" : "";
  const NOME_ORELHA = { direita_do_gato: "orelha direita", esquerda_do_gato: "orelha esquerda" };
  const DICA = "tocar em um ponto para pintar; arrastar o modelo para girar";
  const MAX_PASSOS = 200, LIMITE_PADRAO = 40;
  const GUARDA = { ajustes: "mg-gatinhos-ajustes", receita: "mg-gatinhos-receita", meus: "mg-gatinhos-meus", aberto: "mg-gatinhos-aberto" };

  // ---------- armazenamento do navegador: se não houver, a página segue sem lembrar ----------
  const ler = (k, padrao) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch { return padrao; } };
  const gravar = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

  // ---------- caixa do app no lugar de alert(), confirm() e prompt() ----------
  function caixa({ titulo, texto = "", ok = "fechar", cancelar = null, campo = null, pergunta = "" }) {
    const d = $("caixa"), c = $("caixa-campo");
    $("caixa-titulo").textContent = titulo; $("caixa-texto").textContent = texto; $("caixa-texto").hidden = !texto; $("caixa-sim").textContent = ok;
    $("caixa-nao").hidden = !cancelar; if (cancelar) $("caixa-nao").textContent = cancelar;
    $("caixa-rotulo").hidden = campo == null; $("caixa-pergunta").textContent = pergunta; c.value = campo == null ? "" : campo;
    d.returnValue = "";
    return new Promise(res => {
      d.addEventListener("close", () => res(campo == null ? d.returnValue === "sim" : d.returnValue === "sim" ? c.value.trim() : null), { once: true });
      d.showModal(); if (campo != null) { c.focus(); c.select(); } else (cancelar ? $("caixa-nao") : $("caixa-sim")).focus();
    });
  }
  $("caixa-campo").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("caixa").close("sim"); } });
  const avisar = (titulo, texto) => caixa({ titulo, texto });
  async function perguntarNome(titulo, atual, ok) {
    const n = await caixa({ titulo, campo: atual, pergunta: "nome", ok, cancelar: "cancelar" });
    return n == null ? null : n.slice(0, 60) || atual;
  }

  // ---------- estado ----------
  let receita = null, modelos = [], pts = [], viz = [], meus = [];
  let m = null;                                 // gatinho aberto; as cores do corpo ficam em `cores`, uma letra por ponto
  let cores = [], sel = "A", ferramenta = "ponto", raio = 1.75, espelho = false;
  const ajustes = { inclinacao: null, mao: "destra", limite: LIMITE_PADRAO };    // deste navegador
  {
    const s = ler(GUARDA.ajustes, null);
    if (s && s.inclinacao >= 0 && s.inclinacao <= 2) ajustes.inclinacao = s.inclinacao;
    if (s && s.mao === "canhota") ajustes.mao = "canhota";
    if (s && Number.isInteger(s.limite) && s.limite >= 1 && s.limite <= 999) ajustes.limite = s.limite;
  }
  const guardarAjustes = () => gravar(GUARDA.ajustes, ajustes);
  const canhota = () => ajustes.mao === "canhota";
  const inclinacao = () => ajustes.inclinacao ?? (receita.forma.inclinacao_padrao ?? 1);
  const ehExemplo = () => receita === EXEMPLO.receita;

  const hex = l => m.paleta.find(c => c.letra === l).cor;
  const corpoAtual = () => Object.fromEntries(receita.corpo.carreiras.map(c => [c.carreira, pts.filter(p => p.r === c.carreira).map(p => cores[p.id]).join("")]));
  const modeloAtual = () => ({ ...m, corpo: corpoAtual() });
  // O gatinho como vai para arquivo e PDF: sem a marca de onde ele foi aberto.
  const limpo = x => { const { _de, ...resto } = x; return resto; };
  const letraDe = alvo => typeof alvo === "number" ? cores[alvo] : alvo.startsWith("rabo") ? m.rabo[+alvo.slice(4)] : m.orelhas[alvo.slice(7)];
  const corDe = alvo => hex(letraDe(alvo));

  // Põe um gatinho na tela. As cores chegam na mão em que foram salvas e vão para a mão escolhida agora.
  function aplicar(novo) {
    m = { ...novo, mao: ajustes.mao };
    const corpo = novo.mao === ajustes.mao ? novo.corpo : R.espelhar(receita, novo.corpo);
    cores = receita.corpo.carreiras.flatMap(c => [...corpo[c.carreira]]);
    if (!m.paleta.some(c => c.letra === sel)) sel = m.paleta[0].letra;
    tudo();
  }

  // ---------- desfazer e refazer, um passo por gesto ----------
  let feitos = [], desfeitos = [], antes = null;
  const comeco = () => { antes ??= JSON.stringify(modeloAtual()); };
  function fim() {
    if (antes !== null && antes !== JSON.stringify(modeloAtual())) { feitos.push(antes); if (feitos.length > MAX_PASSOS) feitos.shift(); desfeitos = []; }
    antes = null; botoesDePasso(); agendarGuarda();
  }
  const gesto = fn => { comeco(); fn(); fim(); };
  function passo(de, para) {
    if (antes !== null || !de.length) return;
    para.push(JSON.stringify(modeloAtual())); aplicar(JSON.parse(de.pop())); botoesDePasso();
  }
  const desfazer = () => passo(feitos, desfeitos), refazer = () => passo(desfeitos, feitos);
  function botoesDePasso() { $("desfazer").disabled = !feitos.length; $("refazer").disabled = !desfeitos.length; }

  // ---------- pintar ----------
  // O mesmo alvo do outro lado do gatinho. Patinha vai para a outra patinha, com qualquer inclinação.
  function doOutroLado(alvo) {
    if (typeof alvo !== "number") return alvo.startsWith("orelha_") ? "orelha_" + R.LADOS.find(l => l !== alvo.slice(7)) : alvo;
    const p = pts[alvo], j = R.outroLado(receita, p.r, p.i, inclinacao()), base = alvo - p.i;
    if (p.op !== "pipoca") return base + j;
    return pts.filter(q => q.r === p.r && q.op === "pipoca").reduce((a, q) => Math.abs(q.i - j) < Math.abs(a.i - j) ? q : a, p).id;
  }
  function pintarAlvo(alvo) {
    if (typeof alvo === "number") cores[alvo] = sel;
    else if (alvo.startsWith("rabo")) { const k = +alvo.slice(4); m.rabo = m.rabo.slice(0, k) + sel + m.rabo.slice(k + 1); }
    else m.orelhas = { ...m.orelhas, [alvo.slice(7)]: sel };
  }
  function alcance(alvo) {
    if (ferramenta === "balde") {
      if (typeof alvo === "number") return R.area(viz, cores, alvo);
      if (!alvo.startsWith("rabo")) return [alvo];
      let a = +alvo.slice(4), b = a; const l = m.rabo[a];
      while (m.rabo[a - 1] === l) a--; while (m.rabo[b + 1] === l) b++;
      return Array.from({ length: b - a + 1 }, (_, k) => "rabo" + (a + k));
    }
    if (ferramenta === "mancha" && typeof alvo === "number") {
      const c = pts[alvo].pos; return pts.filter(p => Math.hypot(p.pos[0] - c[0], p.pos[1] - c[1], p.pos[2] - c[2]) < raio).map(p => p.id);
    }
    return [alvo];
  }
  let anterior = "ponto";
  function usar(alvo) {
    if (ferramenta === "conta-gotas") { sel = letraDe(alvo); escolherFerramenta(anterior); tudo(); return; }
    const quais = new Set(alcance(alvo)); if (espelho) [...quais].forEach(a => quais.add(doOutroLado(a)));
    quais.forEach(pintarAlvo); tudo();
  }
  function escolherFerramenta(f) {
    if (f === "conta-gotas" && ferramenta !== f) anterior = ferramenta;
    ferramenta = f; todos("[name=ferramenta]").forEach(e => { e.checked = e.value === f; }); $("tamanhoCaixa").hidden = f !== "mancha";
  }

  // ---------- onde está o dedo ou o mouse, nos dois desenhos ----------
  function nomeDe(alvo) {
    if (typeof alvo === "number") { const p = pts[alvo]; return `carreira ${p.r}, ponto ${p.i + 1} de ${p.n} (${p.op})`; }
    return alvo.startsWith("rabo") ? `rabo, carreira ${+alvo.slice(4) + 1} de ${m.rabo.length}` : `${NOME_ORELHA[alvo.slice(7)]} do gato`;
  }
  function apontar(alvo) {
    $("onde").textContent = alvo == null ? DICA : nomeDe(alvo);
    mapa.destacar(typeof alvo === "number" ? alvo : null); if (gato) gato.destacar(alvo);
  }

  // ---------- desenhos ----------
  let gato = null;
  const mapa = globalThis.GatinhosMapa.criar($("mapa"), {
    comeca(id) { comeco(); usar(id); apontar(id); },
    passa(id) { if (ferramenta === "balde") return; usar(id); apontar(id); },
    termina: fim,
    cancela() { if (antes !== null) { const a = JSON.parse(antes); antes = null; aplicar(a); } },
    aproximou(sim) { $("mapaInteiro").hidden = !sim; },
    aponta: apontar
  });
  try {
    gato = globalThis.GatinhosGato3D.criar($("tres"), {
      aoTocar(alvo) { gesto(() => usar(alvo)); apontar(alvo); },
      aoPassar: apontar,
      aoGirar(nome) { todos("[data-vista]").forEach(b => b.setAttribute("aria-pressed", b.dataset.vista === nome)); }
    });
  } catch (e) { console.warn("3D indisponível:", e); $("sem3d").hidden = false; $("tres").parentElement.hidden = $("vistas").hidden = true; }

  function remontar() {
    const op = { inclinacao: inclinacao(), canhota: canhota() };
    pts = F.pontos(receita, op); mapa.montar(F.mapa(receita, pts, op), receita, op.canhota);
    if (gato) gato.montar(receita, op);
  }

  // Redesenha cores e controles a partir do estado.
  function tudo() {
    mapa.pintar(corDe);
    if (gato) { gato.pintar(corDe); gato.carinha({ tipo: m.carinha, olho: m.olho, nariz: m.nariz, escuro: lum(corDe(0)) < 90 }); }
    $("cores").innerHTML = m.paleta.map(c => `<button class="ga-cor${escura(c.cor)}" type="button" data-cor="${c.letra}" style="background:${c.cor}" aria-pressed="${c.letra === sel}" aria-label="${c.letra}, ${esc(c.nome)}" title="${esc(c.nome)}">${c.letra}</button>`).join("");
    paleta(); pecas(); campos();
    const n = R.arredondar(pts, viz, cores).length;
    $("cortados").hidden = !n; $("cortadosTexto").textContent = n === 1 ? "1 aumento tem duas cores" : `${n} aumentos têm duas cores`;
    todos("[name=carinha]").forEach(e => { e.checked = e.value === m.carinha; }); todos("[name=nariz]").forEach(e => { e.checked = e.value === m.nariz; });
    $("olhoLinha").hidden = m.carinha !== "olhinho"; $("olho").value = m.olho;
    todos("[data-modelo]").forEach(b => b.setAttribute("aria-pressed", m._de === "p" + b.dataset.modelo));
    listarMeus(); botoesDePasso(); pedirReceita(); agendarGuarda();
  }

  // ---------- cores do gatinho ----------
  const usada = l => cores.includes(l) || m.rabo.includes(l) || Object.values(m.orelhas).includes(l);
  function paleta() {
    const caixa = $("paleta"), letras = m.paleta.map(c => c.letra).join("");
    // só recria as linhas quando muda a lista: assim o campo em edição não perde o foco
    if (caixa.dataset.letras !== letras) {
      caixa.dataset.letras = letras;
      caixa.innerHTML = m.paleta.map(c => `<div class="ga-tinta" data-letra="${c.letra}"><b>${c.letra}</b><input type="color" aria-label="cor ${c.letra}"><input type="text" maxlength="40" aria-label="nome da cor ${c.letra}"><button class="mg-x" type="button" aria-label="excluir a cor ${c.letra}">✕</button></div>`).join("");
    }
    for (const c of m.paleta) {
      const [tinta, nome, tirar] = caixa.querySelector(`[data-letra="${c.letra}"]`).querySelectorAll("input, button");
      tinta.value = c.cor; if (document.activeElement !== nome) nome.value = c.nome;
      tirar.disabled = m.paleta.length < 2 || usada(c.letra); tirar.title = tirar.disabled ? "cor em uso: não pode ser excluída" : "excluir esta cor";
    }
    $("maisCor").hidden = m.paleta.length >= R.LETRAS.length;
  }
  const mudaCor = (letra, dados) => { m.paleta = m.paleta.map(c => c.letra === letra ? { ...c, ...dados } : c); tudo(); };
  $("paleta").addEventListener("input", e => { const l = e.target.closest("[data-letra]").dataset.letra; comeco(); mudaCor(l, e.target.type === "color" ? { cor: e.target.value } : { nome: e.target.value }); });
  $("paleta").addEventListener("change", e => {
    const l = e.target.closest("[data-letra]").dataset.letra;
    if (e.target.type === "text" && !e.target.value.trim()) { mudaCor(l, { nome: "cor " + l }); e.target.value = "cor " + l; }
    fim();
  });
  $("paleta").addEventListener("click", e => {
    const b = e.target.closest(".mg-x"); if (!b) return; const l = b.closest("[data-letra]").dataset.letra;
    gesto(() => { m.paleta = m.paleta.filter(c => c.letra !== l); if (sel === l) sel = m.paleta[0].letra; tudo(); });
  });
  $("maisCor").addEventListener("click", () => gesto(() => {
    const NOVAS = { A: "#f6f0e6", B: "#3a3230", C: "#e08a2e", D: "#d9607a", E: "#8c8f96", F: "#8a5a3c" };
    const l = [...R.LETRAS].find(x => !m.paleta.some(c => c.letra === x));
    m.paleta = [...m.paleta, { letra: l, nome: "cor " + l, cor: NOVAS[l] }].sort((a, b) => a.letra < b.letra ? -1 : 1); sel = l; tudo();
  }));

  // ---------- orelhas e rabo ----------
  function pecas() {
    const lados = Object.keys(m.orelhas); $("pecasCaixa").hidden = !lados.length && !m.rabo;
    $("orelhas").innerHTML = lados.map(l => `<button class="ga-botao ga-peca" type="button" data-alvo="orelha_${l}"><span class="ga-bola${escura(hex(m.orelhas[l]))}" style="background:${hex(m.orelhas[l])}">${m.orelhas[l]}</span>${NOME_ORELHA[l]}</button>`).join("");
    $("rabo").innerHTML = [...m.rabo].map((l, k) => `<button class="ga-volta${escura(hex(l))}" type="button" data-alvo="rabo${k}" style="background:${hex(l)}" aria-label="rabo, carreira ${k + 1}">${k + 1}</button>`).join("");
  }
  const alvoDoBotao = e => { const b = e.target.closest("[data-alvo]"); return b && b.dataset.alvo; };
  for (const id of ["orelhas", "rabo"]) {
    $(id).addEventListener("click", e => {
      const a = alvoDoBotao(e); if (!a) return; gesto(() => usar(a)); apontar(a);
      const b = document.querySelector(`[data-alvo="${a}"]`); if (b) b.focus({ preventScroll: true });
    });
    $(id).addEventListener("pointerover", e => { if (e.pointerType === "mouse") apontar(alvoDoBotao(e)); });
    $(id).addEventListener("pointerleave", e => { if (e.pointerType === "mouse") apontar(null); });
  }

  // ---------- campos do gatinho que vão para a receita e o PDF ----------
  const emLinhas = v => v.split("\n").map(s => s.trim()).filter(Boolean);
  const materiaisDe = x => x.materiais && x.materiais.length ? x.materiais : receita.materiais || [];
  function campos() {
    const poe = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
    poe("nome", m.nome); poe("olhoNome", m.olho_nome); poe("materiais", materiaisDe(m).join("\n")); poe("bordados", (m.bordados || []).join("\n"));
  }
  const editar = (id, fn) => {
    $(id).addEventListener("input", e => { comeco(); fn(e.target.value); listarMeus(); pedirReceita(); });
    $(id).addEventListener("change", () => { campos(); fim(); });
  };
  editar("nome", v => { m.nome = v.trim().slice(0, 60) || "modelo sem nome"; });
  editar("olhoNome", v => { m.olho_nome = v.trim(); });
  editar("materiais", v => { const l = emLinhas(v); m.materiais = l.join("\n") === (receita.materiais || []).join("\n") ? null : l; });
  editar("bordados", v => { m.bordados = emLinhas(v); });

  // ---------- controles ----------
  $("cores").addEventListener("click", e => {
    const b = e.target.closest("[data-cor]"); if (!b) return; sel = b.dataset.cor; todos("[data-cor]").forEach(x => { if (x.matches(".ga-cor")) x.setAttribute("aria-pressed", x === b); });
    if (ferramenta === "conta-gotas") escolherFerramenta(anterior);
  });
  todos("[name=ferramenta]").forEach(e => e.addEventListener("change", () => escolherFerramenta(e.value)));
  $("tamanho").addEventListener("input", e => { raio = +e.target.value; });
  $("espelhar").addEventListener("click", e => { espelho = !espelho; e.currentTarget.setAttribute("aria-pressed", espelho); });
  $("desfazer").addEventListener("click", desfazer); $("refazer").addEventListener("click", refazer);
  addEventListener("keydown", e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || $("caixa").open || e.target.matches("input[type=text], input[type=number], textarea")) return;
    const t = e.key.toLowerCase(); if (t !== "z" && t !== "y") return;
    e.preventDefault(); if (t === "y" || e.shiftKey) refazer(); else desfazer();
  });
  $("arredondar").addEventListener("click", () => gesto(() => { R.arredondar(pts, viz, cores).forEach(([id, l]) => { cores[id] = l; }); tudo(); }));
  $("mapaInteiro").addEventListener("click", () => mapa.inteiro());
  $("vistas").addEventListener("click", e => { const b = e.target.closest("[data-vista]"); if (b && gato) gato.vista(b.dataset.vista); });
  todos("[name=carinha]").forEach(e => e.addEventListener("change", () => gesto(() => { m.carinha = e.value; tudo(); })));
  todos("[name=nariz]").forEach(e => e.addEventListener("change", () => gesto(() => { m.nariz = e.value; tudo(); })));
  $("olho").addEventListener("input", e => { comeco(); m.olho = e.target.value; tudo(); });
  $("olho").addEventListener("change", fim);

  function mostrarInclinacao() {
    const v = inclinacao(); $("inclinacao").value = v;
    $("inclinacaoTexto").textContent = `${String(v).replace(".", ",")} ${v >= 2 ? "pontos" : "ponto"} a cada 10 carreiras`;
  }
  let esperando = 0;
  $("inclinacao").addEventListener("input", e => {
    ajustes.inclinacao = +e.target.value; mostrarInclinacao(); guardarAjustes();
    if (!esperando) esperando = requestAnimationFrame(() => { esperando = 0; remontar(); tudo(); });
  });
  todos("[name=mao]").forEach(e => {
    e.checked = e.value === ajustes.mao;
    e.addEventListener("change", () => { const atual = modeloAtual(); ajustes.mao = e.value; guardarAjustes(); remontar(); aplicar(atual); });
  });
  $("limite").value = ajustes.limite;
  $("limite").addEventListener("input", e => {
    const v = Math.round(+e.target.value); if (!(v >= 1 && v <= 999)) return;
    ajustes.limite = v; guardarAjustes(); pedirReceita();
  });
  $("limite").addEventListener("change", e => { e.target.value = ajustes.limite; });

  // ---------- receita inteira, na mesma ordem e com o mesmo texto do PDF ----------
  const nomeCor = l => m.paleta.find(p => p.letra === l).nome;
  const chip = l => { const c = hex(l); return `<span class="ga-k${escura(c)}" style="background:${c}" title="${esc(nomeCor(l))}">${l}</span>`; };
  // "1 aum com o 2º pb em B": a letra vira bolinha também
  const comChips = t => esc(t).replace(/ em ([A-F])(?=,|$| \()/g, (s, l) => m.paleta.some(p => p.letra === l) ? " em " + chip(l) : s);
  // Cada pedaço entre vírgulas ("2 aum", "(2 dim, 6 pb) × 3") fica inteiro na mesma linha, e a bolinha vai com o primeiro.
  const trecho = (cor, t) => t.split(/, (?![^(]*\))/).map((q, i, l) => `<span class="ga-b">${i ? "" : chip(cor)}${comChips(q)}${i < l.length - 1 ? "," : ""}</span>`).join(" ");
  const linhaHtml = (rot, partes, total, recado = "") => `<div class="ga-r"><b>${esc(rot)}</b><span>${partes}${recado ? `<small>${esc(recado)}</small>` : ""}</span><i>${total === "" ? "" : `(${total})`}</i></div>`;
  const notaHtml = t => `<p class="ga-n">${esc(t)}</p>`;
  const tituloHtml = (t, etiqueta) => `<h3>${esc(t)}${etiqueta ? ` <span class="ga-etiqueta">${esc(etiqueta)}</span>` : ""}</h3>`;
  const vezes = n => n === 1 ? "1 vez" : `${n} vezes`;

  function mostrarReceita() {
    const modelo = modeloAtual(), rc = R.comCarinha(R.comMateriais(receita, modelo), modelo), f = R.fio(modelo, ajustes.limite);
    $("resumo").innerHTML = `<p class="ga-trocas"><b>${f.trocas}</b> ${f.trocas === 1 ? "troca" : "trocas"} de cor</p><table class="ga-tabela"><thead><tr><th scope="col">cor</th><th scope="col">pontos no corpo</th><th scope="col">recomeços do fio</th></tr></thead><tbody>${
      Object.keys(f.resumo).sort().map(l => `<tr><td>${chip(l)} ${esc(nomeCor(l))}</td><td>${f.resumo[l].pontos}</td><td>${f.resumo[l].recomecos ? vezes(f.resumo[l].recomecos) : "nenhum"}</td></tr>`).join("")}</tbody></table>`;
    const av = R.alertas(receita, modelo, ajustes.limite);
    $("alertas").innerHTML = av.length ? `<div class="mg-aviso"><b>pontos a conferir</b><ul>${av.map(a => `<li>${esc(a.texto)}</li>`).join("")}</ul></div>` : "";
    let h = tituloHtml("materiais") + `<ul class="ga-lista">${(rc.materiais || []).map(t => `<li>${esc(t)}</li>`).join("")}</ul>`;
    if (rc.rabo) {
      h += tituloHtml("rabo", "faça 1") + R.raboLinhas(rc, modelo).map(l => linhaHtml(l.rotulo, trecho(l.cor, l.texto), l.total)).join("");
      if (rc.rabo.notas && rc.rabo.notas.length) h += notaHtml(rc.rabo.notas.join(" "));
    }
    h += tituloHtml("corpo e cabeça", "começa pelo rosto");
    const leva = R.levadas(f, nomeCor); if (leva) h += notaHtml(leva);
    for (const l of R.linhas(rc, modelo)) {
      const grupo = l.ate > l.de ? ` (${l.ate - l.de + 1} carreiras)` : "";
      h += linhaHtml(R.rotulo(l), l.partes.map(p => trecho(p.cor, p.texto + grupo)).join(" "), l.total, R.recado(l, f.avisos, nomeCor));
      (rc.montagem || []).filter(x => x.depois_da_carreira >= l.de && x.depois_da_carreira <= l.ate).forEach(x => { h += notaHtml(x.texto); });
    }
    if (rc.orelhas) {
      h += tituloHtml("orelhas", "faça 2") + (rc.orelhas.intro ? `<p class="ga-intro">${esc(rc.orelhas.intro)}</p>` : "") + (rc.orelhas.passos || []).map((p, i) => linhaHtml(String(i + 1), esc(p), "")).join("");
      h += `<p class="ga-orelhas">${[["direita_do_gato", "orelha direita do gato"], ["esquerda_do_gato", "orelha esquerda"]].map(([k, n]) => `<span>${chip(modelo.orelhas[k])} ${n}: ${esc(nomeCor(modelo.orelhas[k]))}</span>`).join("")}</p>`;
    }
    h += tituloHtml("acabamento") + `<ul class="ga-lista">${[...(rc.rosto || []), ...(modelo.bordados || [])].map(t => `<li>${esc(t)}</li>`).join("")}</ul>`;
    $("rec").innerHTML = h;
  }
  let receitaPedida = 0;
  const pedirReceita = () => { if (!receitaPedida) receitaPedida = requestAnimationFrame(() => { receitaPedida = 0; if (m) mostrarReceita(); }); };

  // ---------- PDF: as bibliotecas só vêm quando ele é pedido ----------
  const scripts = {};
  const script = src => scripts[src] ||= new Promise((ok, erro) => {
    const s = document.createElement("script"); s.src = src; s.onload = ok;
    s.onerror = () => { delete scripts[src]; s.remove(); erro(new Error("não carregou " + src)); };
    document.head.appendChild(s);
  });
  async function baixarPdf() {
    const b = $("pdf"); if (b.disabled) return;
    const op = await globalThis.PdfFormato.perguntar(); if (!op) return;
    const rotulo = b.textContent; b.disabled = true; b.textContent = "gerando o pdf…";
    try {
      await globalThis.PdfFormato.carregar("../", op.formato); await script("js/receita-pdf.js");
      await new Promise(r => setTimeout(r, 30));                           // deixa o botão mudar antes das imagens
      const G = globalThis.GatinhosVistas.foto, q = 1000;
      const vistas = gato && {
        capa: G(.2, -.5, 1400, 1400, 42, 2.9),
        frente: G(.05, 0, q, q, 41, 2.8),
        costas: G(.22, Math.PI + .35, q, q, 41, 2.8),
        direita: G(.15, 1.3, q, q, 41, 2.8),
        esquerda: G(.15, -1.3, q, q, 41, 2.8),
        cima: G(1.25, 0, q, q, 38, 1.2)
      };
      const modelo = limpo(modeloAtual());
      const doc = await globalThis.GatinhosPDF.gerar({ receita: R.comMateriais(receita, modelo), modelo, vistas, mapa: globalThis.GatinhosVistas.mapa(), limiteFio: ajustes.limite, ...op });
      doc.save(globalThis.PdfFormato.arquivo(`${modelo.nome} - receita`, op.formato));
    } catch (e) {
      console.error(e); await avisar("não foi possível gerar o pdf", "Tentar novamente. Se o erro continuar, recarregar a página.");
    } finally { b.disabled = false; b.textContent = rotulo; }
  }
  $("pdf").addEventListener("click", baixarPdf);

  // ---------- receitas e modelos ----------
  function carregar(nova, prontos) {
    R.validar(nova); receita = nova; modelos = prontos.length ? prontos : [R.modeloLiso(nova)];
    viz = R.vizinhos(R.expandir(receita)); feitos = []; desfeitos = []; antes = null;
    $("receitaNome").textContent = receita.nome || receita.id; $("esquecer").hidden = ehExemplo(); $("receitaDica").hidden = !ehExemplo();
    $("modelos").innerHTML = modelos.map((x, k) => `<button class="ga-botao" type="button" data-modelo="${k}">${esc(x.nome)}</button>`).join("");
    mostrarInclinacao(); remontar(); abrirModelo(0); apontar(null);
  }
  // a cor escolhida começa na 2ª, que costuma ser a da mancha
  function abrirModelo(k) { sel = (modelos[k].paleta[1] || modelos[k].paleta[0]).letra; aplicar({ ...modelos[k], _de: "p" + k }); }
  $("modelos").addEventListener("click", e => { const b = e.target.closest("[data-modelo]"); if (b) { guardarAgora(); gesto(() => abrirModelo(+b.dataset.modelo)); } });
  const conferirTodos = (rec, lista) => lista.flatMap(x => { try { return [R.conferirModelo(rec, x)]; } catch { return []; } });

  async function lerArquivos(arquivos) {
    const lidos = [], erros = [];
    for (const a of arquivos) { try { lidos.push(JSON.parse(await a.text())); } catch { erros.push(`O arquivo “${a.name}” não é um JSON válido.`); } }
    return { lidos, erros };
  }
  const ehReceita = j => j && /^gatinhos-receita\//.test(j.formato || ""), ehModelos = j => j && j.formato === "gatinhos-modelos/1" && Array.isArray(j.modelos);
  const deOutra = l => l.length === 1 ? `“${l[0].nome}” é de outra receita (${l[0].receita || "sem nome"}) e não foi aberto.` : `${l.length} modelos são de outra receita (${l[0].receita || "sem nome"}) e não foram abertos.`;
  // Aceita a receita e os modelos, juntos ou separados e em qualquer ordem. A receita aberta fica neste navegador.
  async function abrir(arquivos) {
    const { lidos, erros } = await lerArquivos(arquivos);
    const novas = lidos.filter(ehReceita), listas = lidos.filter(ehModelos);
    if (lidos.length > novas.length + listas.length) erros.push("Um dos arquivos não contém receita nem modelos do editor de gato.");
    let nova = null;
    if (novas.length) { try { nova = R.validar(novas[0]); } catch (e) { erros.push(e.message); } }
    const alvo = nova || receita, prontos = [];
    const todosModelos = listas.flatMap(j => j.modelos).filter(x => x && typeof x === "object"), deFora = todosModelos.filter(x => x.receita !== alvo.id);
    if (deFora.length && (nova || !novas.length)) erros.push(deOutra(deFora));
    if (nova || !novas.length) for (const x of todosModelos.filter(x => !deFora.includes(x))) { try { prontos.push(R.conferirModelo(alvo, x)); } catch (e) { erros.push(e.message); } }
    if (nova || prontos.length) {
      guardarAgora(); carregar(alvo, prontos);
      if (!ehExemplo() && !gravar(GUARDA.receita, { receita, modelos: prontos })) erros.push("A receita foi aberta, mas o navegador não permitiu salvá-la. Na próxima visita, será necessário abrir o arquivo novamente.");
    }
    if (erros.length) await avisar(nova || prontos.length ? "parte do conteúdo não foi aberta" : "não foi possível abrir o arquivo", erros.slice(0, 4).join(" "));
  }
  $("abrir").addEventListener("click", () => $("arquivo").click());
  $("arquivo").addEventListener("change", async e => { const l = [...e.target.files]; e.target.value = ""; if (l.length) await abrir(l); });
  const temArquivo = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files"), solta = v => document.body.classList.toggle("ga-soltar", v);
  addEventListener("dragover", e => { if (temArquivo(e)) { e.preventDefault(); solta(true); } });
  addEventListener("dragleave", e => { if (!e.relatedTarget) solta(false); });
  addEventListener("drop", e => { if (!temArquivo(e)) return; e.preventDefault(); solta(false); abrir([...e.dataTransfer.files]); });

  $("esquecer").addEventListener("click", async () => {
    const sim = await caixa({ titulo: "remover a receita deste navegador?", texto: `A receita “${receita.nome || receita.id}” e os modelos dela serão removidos. Os modelos salvos não serão alterados.`, ok: "remover", cancelar: "cancelar" });
    if (!sim) return;
    guardarAgora(); gravar(GUARDA.receita, null); gravar(GUARDA.aberto, null);
    carregar(EXEMPLO.receita, conferirTodos(EXEMPLO.receita, EXEMPLO.modelos));
  });

  // ---------- meus gatinhos ----------
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const daReceita = () => meus.filter(x => x.modelo.receita === receita.id);
  const meuAberto = () => m && meus.find(x => "m" + x.id === m._de);
  function listarMeus() {
    const l = daReceita(), aberto = meuAberto();
    $("meus").innerHTML = l.length ? l.map(x => `<button class="ga-botao" type="button" data-meu="${esc(x.id)}" aria-pressed="${x === aberto}">${esc(x === aberto ? m.nome : x.modelo.nome)}</button>`).join("") : `<p class="ga-vazio">nenhum modelo salvo</p>`;
    $("salvar").hidden = !!aberto; $("duplicar").hidden = $("renomear").hidden = $("apagar").hidden = !aberto; $("exportar").disabled = !l.length;
  }
  const guardarMeus = () => { if (!gravar(GUARDA.meus, meus)) avisar("não foi possível salvar", "O navegador não permitiu salvar os modelos. Exportar o arquivo para não perder as alterações."); };
  function guardarComo(nome) {
    const id = novoId(); m = { ...m, nome, _de: "m" + id };
    meus.push({ id, salvo: Date.now(), modelo: limpo(modeloAtual()) }); guardarMeus(); tudo();
  }
  $("salvar").addEventListener("click", async () => { const n = await perguntarNome("salvar modelo", m.nome, "salvar"); if (n != null) guardarComo(n); });
  $("duplicar").addEventListener("click", async () => { const n = await perguntarNome("duplicar modelo", `${m.nome} (cópia)`, "duplicar"); if (n != null) { guardarAgora(); guardarComo(n); } });
  $("renomear").addEventListener("click", async () => { const n = await perguntarNome("renomear modelo", m.nome, "renomear"); if (n != null) gesto(() => { m.nome = n; tudo(); }); });
  $("apagar").addEventListener("click", async () => {
    const x = meuAberto(); if (!x) return;
    if (!await caixa({ titulo: `excluir “${m.nome}”?`, texto: "O modelo será excluído dos modelos salvos. As cores continuam na tela até a abertura de outro modelo.", ok: "excluir", cancelar: "cancelar" })) return;
    meus = meus.filter(y => y !== x); guardarMeus(); m = { ...m, _de: undefined }; tudo();
  });
  $("meus").addEventListener("click", e => {
    const b = e.target.closest("[data-meu]"), x = b && meus.find(y => y.id === b.dataset.meu); if (!x || x === meuAberto()) return;
    try { const novo = R.conferirModelo(receita, x.modelo); guardarAgora(); gesto(() => { sel = (novo.paleta[1] || novo.paleta[0]).letra; aplicar({ ...novo, _de: "m" + x.id }); }); }
    catch (err) { avisar("não foi possível abrir o modelo", err.message); }
  });
  function entregar(dados, nome) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([dados], { type: "application/json" })); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  $("exportar").addEventListener("click", () => {
    guardarAgora();
    entregar(JSON.stringify({ formato: "gatinhos-modelos/1", modelos: daReceita().map(x => x.modelo) }, null, 1), `modelos-gato-${receita.id}.json`);
  });
  $("importar").addEventListener("click", () => $("arquivoMeus").click());
  $("arquivoMeus").addEventListener("change", async e => {
    const l = [...e.target.files]; e.target.value = ""; if (!l.length) return;
    const { lidos, erros } = await lerArquivos(l), listas = lidos.filter(ehModelos);
    if (lidos.length > listas.length) erros.push("Um dos arquivos não contém modelos do editor de gato.");
    const todosModelos = listas.flatMap(j => j.modelos).filter(x => x && typeof x === "object"), deFora = todosModelos.filter(x => x.receita !== receita.id);
    if (deFora.length) erros.push(deOutra(deFora));
    let entraram = 0;
    for (const x of todosModelos.filter(x => !deFora.includes(x))) { try { meus.push({ id: novoId(), salvo: Date.now(), modelo: limpo(R.conferirModelo(receita, x)) }); entraram++; } catch (err) { erros.push(err.message); } }
    if (entraram) { guardarMeus(); listarMeus(); }
    if (erros.length) await avisar(entraram ? "Parte não foi importada" : "Nada foi importado", erros.slice(0, 4).join(" "));
  });

  // ---------- salvamento automático do gatinho aberto ----------
  let guardaPedida = 0;
  function guardarAgora() {
    clearTimeout(guardaPedida); guardaPedida = 0; if (!m || antes !== null) return;
    const atual = modeloAtual(); gravar(GUARDA.aberto, { receita: receita.id, modelo: atual });
    const x = meuAberto(), puro = limpo(atual);
    if (x && JSON.stringify(x.modelo) !== JSON.stringify(puro)) { x.modelo = puro; x.salvo = Date.now(); guardarMeus(); }
  }
  const agendarGuarda = () => { clearTimeout(guardaPedida); guardaPedida = setTimeout(guardarAgora, 400); };
  addEventListener("pagehide", guardarAgora);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") guardarAgora(); });

  // ---------- começo: a receita guardada, ou a bolinha de exemplo, e o último gatinho aberto ----------
  meus = (ler(GUARDA.meus, []) || []).filter(x => x && typeof x.id === "string" && x.modelo && typeof x.modelo === "object");
  {
    const g = ler(GUARDA.receita, null); let ok = false;
    if (g && g.receita) { try { carregar(g.receita, conferirTodos(g.receita, Array.isArray(g.modelos) ? g.modelos : [])); ok = true; } catch { gravar(GUARDA.receita, null); } }
    if (!ok) carregar(EXEMPLO.receita, conferirTodos(EXEMPLO.receita, EXEMPLO.modelos));
    const a = ler(GUARDA.aberto, null);
    if (a && a.modelo && a.receita === receita.id) {
      try { const x = R.conferirModelo(receita, a.modelo); sel = (x.paleta[1] || x.paleta[0]).letra; aplicar(x); } catch { /* fica o primeiro modelo */ }
    }
  }

  // Fotos do 3D e o mapa, para o PDF.
  globalThis.GatinhosVistas = {
    foto: (...a) => gato ? gato.foto(...a) : null,
    mapa: () => F.mapa(receita, pts, { canhota: canhota() })
  };
})();
