// Lógica da receita, sem DOM. Genérica: tudo vem do JSON da receita e do modelo.
(function (raiz) {
  "use strict";
  // Quantos pontos cada tipo produz e quantos consome da carreira anterior. O que não está aqui é 1 para 1.
  const produz = { aum: 2 }, consome = { dim: 2 };
  const soma = (pontos, tabela) => pontos.reduce((s, [op, n]) => s + n * (tabela[op] || 1), 0);
  const total = c => soma(c.pontos, produz);
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  function falha(mensagem, carreira) { const e = new Error(mensagem); if (carreira != null) e.carreira = carreira; throw e; }

  // Confere a receita antes de usar. Se algo não fecha, o erro diz a carreira e os números.
  function validar(receita) {
    if (!receita || typeof receita !== "object" || !/^gatinhos-receita\//.test(receita.formato || "")) falha("O arquivo não é uma receita do editor de gato.");
    if (receita.formato !== "gatinhos-receita/1") falha(`A receita está no formato ${receita.formato}. O formato aceito é gatinhos-receita/1.`);
    if (typeof receita.id !== "string" || !receita.id) falha("A receita está sem o campo id.");
    const cs = receita.corpo && receita.corpo.carreiras;
    if (!Array.isArray(cs) || !cs.length) falha("A receita está sem as carreiras do corpo.");
    cs.forEach((c, k) => {
      if (!c || c.carreira !== k + 1) falha(`Depois da carreira ${k} deve vir a ${k + 1}, mas a receita traz ${c && c.carreira != null ? "a " + c.carreira : "uma carreira sem número"}.`, k + 1);
      if (!Array.isArray(c.pontos) || !c.pontos.length || c.pontos.some(p => !Array.isArray(p) || typeof p[0] !== "string" || !p[0] || !Number.isInteger(p[1]) || p[1] < 1))
        falha(`A carreira ${c.carreira} tem um ponto sem nome ou sem quantidade.`, c.carreira);
      if (!k) return;
      const usa = soma(c.pontos, consome), tem = total(cs[k - 1]);
      if (usa !== tem) falha(`A carreira ${c.carreira} usa ${plural(usa, "ponto", "pontos")}, mas a carreira ${k} tem ${tem}.`, c.carreira);
    });
    // As três partes do mapa cobrem a receita inteira, e a faixa do corpo é reta.
    const m = receita.mapa || {}, partes = [m.rosto, m.corpo, m.bumbum];
    if (partes.some(p => !Array.isArray(p) || p.length !== 2) || m.rosto[0] !== 1 || m.corpo[0] !== m.rosto[1] + 1 || m.bumbum[0] !== m.corpo[1] + 1 || m.bumbum[1] !== cs.length || partes.some(p => p[0] > p[1]))
      falha(`As partes do mapa (rosto, corpo e parte traseira) não cobrem as ${cs.length} carreiras em ordem.`);
    const largura = total(cs[m.corpo[0] - 1]);
    for (let r = m.corpo[0]; r <= m.corpo[1]; r++) if (total(cs[r - 1]) !== largura)
      falha(`No mapa, as carreiras do corpo precisam ter o mesmo total. A carreira ${r} tem ${total(cs[r - 1])} pontos, e a ${m.corpo[0]} tem ${largura}.`, r);
    return receita;
  }

  // Todos os pontos produzidos, na ordem do trabalho: { id, r, i, n, op, parte, pais }.
  // i é a posição na carreira (de 0 a n - 1), parte diz qual dos dois pontos do aumento é,
  // e pais são os ids dos pontos da carreira anterior de onde ele nasce.
  function expandir(receita) {
    const todos = []; let antes = null;
    for (const c of receita.corpo.carreiras) {
      const desta = [], n = total(c); let furo = 0;
      for (const [op, vezes] of c.pontos) for (let k = 0; k < vezes; k++) {
        const usa = consome[op] || 1, pais = antes ? antes.slice(furo, furo + usa).map(p => p.id) : [];
        furo += usa;
        for (let parte = 0; parte < (produz[op] || 1); parte++) {
          const p = { id: todos.length, r: c.carreira, i: desta.length, n, op, parte, pais: pais.slice() };
          todos.push(p); desta.push(p);
        }
      }
      antes = desta;
    }
    return todos;
  }

  // Onde fica o alto do gatinho em cada carreira, em frações de volta a partir do 1º ponto.
  // A trama anda: a inclinação diz quantos pontos a cada 10 carreiras.
  function topo(receita, r, inclinacao) {
    const f = receita.forma || {}, chave = Object.keys(f).find(k => /^topo_na_carreira_\d+$/.test(k));
    const base = chave ? +chave.split("_").pop() : receita.mapa.corpo[0];
    const anda = inclinacao == null ? (f.inclinacao_padrao == null ? 1 : f.inclinacao_padrao) : inclinacao;
    return (chave ? f[chave] : .5) + (r - base) * anda / (10 * total(receita.corpo.carreiras[receita.mapa.corpo[0] - 1]));
  }

  // Ponto do outro lado do corpo, na mesma carreira.
  function outroLado(receita, r, i, inclinacao) {
    const n = total(receita.corpo.carreiras[r - 1]), j = Math.round(2 * n * topo(receita, r, inclinacao)) - 1 - i;
    return ((j % n) + n) % n;
  }

  // Cores para a outra mão: o trabalho de quem é canhota sai espelhado, então as letras de cada carreira
  // são espelhadas também e a mancha continua do mesmo lado do gatinho. Usa sempre a inclinação padrão da
  // receita: assim patinha cai em patinha, e ir e voltar devolve as mesmas cores com qualquer inclinação.
  function espelhar(receita, corpo) {
    const novo = {};
    for (const { carreira } of receita.corpo.carreiras) novo[carreira] = Array.from(corpo[carreira], (_, i) => corpo[carreira][outroLado(receita, carreira, i)]).join("");
    return novo;
  }

  const LETRAS = "ABCDEF";                       // até 6 cores por gatinho
  const LADOS = ["direita_do_gato", "esquerda_do_gato"];

  // Devolve o modelo pronto para usar nesta receita, com o que faltar preenchido. Se não servir, o erro diz por quê.
  function conferirModelo(receita, m) {
    if (!m || typeof m !== "object" || !m.corpo || !Array.isArray(m.paleta)) falha("O arquivo não contém um modelo válido.");
    const nome = typeof m.nome === "string" && m.nome.trim() ? m.nome.trim().slice(0, 60) : "modelo sem nome";
    if (m.receita !== receita.id) falha(`“${nome}” é de outra receita (${m.receita || "sem nome"}) e não foi aberto.`);
    const paleta = m.paleta.map(c => ({ letra: c && c.letra, nome: String((c && c.nome) || "").slice(0, 40) || `cor ${c && c.letra}`, cor: String((c && c.cor) || "").toLowerCase() }));
    const letras = paleta.map(c => c.letra);
    if (!paleta.length || new Set(letras).size !== letras.length || paleta.some(c => typeof c.letra !== "string" || c.letra.length !== 1 || !LETRAS.includes(c.letra) || !/^#[0-9a-f]{6}$/.test(c.cor)))
      falha(`As cores de “${nome}” são inválidas. O modelo aceita de 1 a ${LETRAS.length} cores, com letras de A a ${LETRAS[LETRAS.length - 1]}.`);
    const serve = s => typeof s === "string" && [...s].every(l => letras.includes(l)), corpo = {};
    for (const c of receita.corpo.carreiras) {
      const s = m.corpo[c.carreira], n = total(c);
      if (!serve(s) || s.length !== n) falha(`Em “${nome}”, a carreira ${c.carreira} precisa de ${n} pontos com as cores da paleta.`, c.carreira);
      corpo[c.carreira] = s;
    }
    const voltas = receita.rabo ? receita.rabo.carreiras : 0, o = m.orelhas || {};
    return {
      ...m, nome, paleta, corpo, rabo: serve(m.rabo) && m.rabo.length === voltas ? m.rabo : letras[0].repeat(voltas),
      orelhas: receita.orelhas ? Object.fromEntries(LADOS.map(l => [l, letras.includes(o[l]) ? o[l] : letras[0]])) : {},
      olho: /^#[0-9a-f]{6}$/i.test(m.olho || "") ? m.olho : "#0d0b0b", olho_nome: typeof m.olho_nome === "string" ? m.olho_nome : "pretos",
      nariz: m.nariz === "preto" ? "preto" : "rosa", carinha: m.carinha === "soninho" ? "soninho" : "olhinho",
      bordados: Array.isArray(m.bordados) ? m.bordados.filter(b => typeof b === "string") : [], mao: m.mao === "canhota" ? "canhota" : "destra",
      materiais: Array.isArray(m.materiais) ? m.materiais.filter(b => typeof b === "string" && b.trim()) : null
    };
  }

  // Um gatinho de uma cor só, para começar do zero.
  function modeloLiso(receita) {
    return conferirModelo(receita, {
      nome: "novo modelo", receita: receita.id, paleta: [{ letra: "A", nome: "branco", cor: "#f6f0e6" }, { letra: "B", nome: "preto", cor: "#3a3230" }],
      corpo: Object.fromEntries(receita.corpo.carreiras.map(c => [c.carreira, "A".repeat(total(c))]))
    });
  }

  // ---------- pintura ----------
  // Vizinhos de cada ponto: os dois do lado (a carreira dá a volta), os pais, os filhos e, na espiral,
  // o ponto que vem antes e o que vem depois.
  function vizinhos(pts) {
    const v = pts.map(() => new Set()), liga = (a, b) => { if (a !== b && pts[a] && pts[b]) { v[a].add(b); v[b].add(a); } };
    for (const p of pts) { liga(p.id, p.id + 1); if (p.i === 0) liga(p.id, p.id + p.n - 1); p.pais.forEach(q => liga(p.id, q)); }
    return v.map(s => [...s]);
  }
  // Balde: todos os pontos da mesma cor ligados a este.
  function area(viz, cores, id) {
    const vistos = new Set([id]), fila = [id];
    while (fila.length) for (const q of viz[fila.pop()]) if (!vistos.has(q) && cores[q] === cores[id]) { vistos.add(q); fila.push(q); }
    return [...vistos];
  }
  // Aumentos de duas cores ganham uma só: a que mais aparece em volta deles. Empate fica com a do 1º pb.
  // Devolve só o que muda: [[id, letra], ...], um por aumento.
  function arredondar(pts, viz, cores) {
    const muda = [];
    for (const p of pts) {
      if (p.op !== "aum" || p.parte || cores[p.id] === cores[p.id + 1]) continue;
      const a = cores[p.id], b = cores[p.id + 1], volta = new Set([...viz[p.id], ...viz[p.id + 1]]); let saldo = 0;
      volta.delete(p.id); volta.delete(p.id + 1);
      volta.forEach(q => { saldo += (cores[q] === a) - (cores[q] === b); });
      muda.push(saldo >= 0 ? [p.id + 1, a] : [p.id, b]);
    }
    return muda;
  }

  // Cada carreira vira uma lista de unidades { op, cores: [letra] ou [letra, letra] no aumento }.
  function unidades(pontos, letras) {
    const u = []; let i = 0;
    for (const [op, n] of pontos) for (let k = 0; k < n; k++) { const p = produz[op] || 1; u.push({ op, cores: letras.slice(i, i + p).split("") }); i += p; }
    if (i !== letras.length) throw new Error(`a carreira produz ${i} pontos, mas o modelo tem ${letras.length}`);
    return u;
  }
  const junta = ops => { const g = []; for (const op of ops) { const z = g[g.length - 1]; if (z && z[1] === op) z[0]++; else g.push([1, op]); } return g; };
  const lista = g => g.map(([n, op]) => `${n} ${op}`).join(", ");
  // Carreira de uma cor: usa o jeito curto, "(2 aum, 4 pb) × 3", quando ele encurta o texto.
  function curta(g) {
    const t = g.map(x => x.join(" ")); let melhor = lista(g);
    for (let a = 0; a < t.length; a++) for (let tam = 2; a + 2 * tam <= t.length; tam++) {
      let vezes = 1; while (t.slice(a + vezes * tam, a + (vezes + 1) * tam).join() === t.slice(a, a + tam).join() && a + (vezes + 1) * tam <= t.length) vezes++;
      if (vezes < 2) continue;
      const s = [...t.slice(0, a), `(${t.slice(a, a + tam).join(", ")}) × ${vezes}`, ...t.slice(a + vezes * tam)].join(", ");
      if (s.length < melhor.length) melhor = s;
    }
    return melhor;
  }
  // [{ de, ate, total, partes: [{ cor, texto }] }], com carreiras idênticas e de uma cor só agrupadas.
  function linhas(receita, modelo) {
    const out = [];
    for (const { carreira, pontos } of receita.corpo.carreiras) {
      const letras = modelo.corpo[carreira], u = unidades(pontos, letras), quantos = letras.length;
      const anel = out.length ? "" : " no am";
      if (new Set(letras).size === 1) {
        const texto = curta(junta(u.map(x => x.op))) + anel, z = out[out.length - 1];
        if (z && z.unica && z.partes[0].cor === letras[0] && z.partes[0].texto === texto) z.ate = carreira;
        else out.push({ de: carreira, ate: carreira, total: quantos, unica: true, partes: [{ cor: letras[0], texto }] });
        continue;
      }
      const segs = []; let cor = null;
      const abre = c => { if (c !== cor) { segs.push({ cor: c, g: [] }); cor = c; } return segs[segs.length - 1].g; };
      for (const { op, cores } of u) {
        const g = abre(cores[0]);
        if (cores[1] && cores[1] !== cores[0]) { g.push([1, `aum com o 2º pb em ${cores[1]}`]); }
        else { const z = g[g.length - 1]; if (z && z[1] === op) z[0]++; else g.push([1, op]); }
      }
      out.push({ de: carreira, ate: carreira, total: quantos, partes: segs.map((s, k) => ({ cor: s.cor, texto: lista(s.g) + (k === segs.length - 1 ? anel : "") })) });
    }
    return out;
  }
  // Fio levado por dentro: fila única de pontos, na ordem da espiral.
  function fio(modelo, limite = 40) {
    const seq = []; Object.keys(modelo.corpo).map(Number).sort((a, b) => a - b).forEach(r => { for (const c of modelo.corpo[r]) seq.push([c, r]); });
    const cores = {}; seq.forEach(([c, r], i) => (cores[c] ||= []).push([i, r]));
    const avisos = {}, resumo = {}, anota = (r, tipo, cor) => (avisos[r] ||= []).push({ tipo, cor });
    for (const c of Object.keys(cores).sort()) {
      const l = cores[c]; let recomecos = 0, maior = 0;
      anota(l[0][1], l[0][0] === 0 ? "comece" : "entra", c);
      for (let k = 1; k < l.length; k++) {
        const vao = l[k][0] - l[k - 1][0] - 1;
        if (vao > limite) { anota(l[k - 1][1], "corte", c); anota(l[k][1], "recomece", c); recomecos++; } else maior = Math.max(maior, vao);
      }
      if (l[l.length - 1][0] < seq.length - 1) anota(l[l.length - 1][1], "corte", c);
      resumo[c] = { pontos: l.length, recomecos, maiorVaoLevado: maior };
    }
    let trocas = 0; for (let i = 1; i < seq.length; i++) if (seq[i][0] !== seq[i - 1][0]) trocas++;
    return { trocas, avisos, resumo };
  }
  // Recado do fio para uma linha, juntando cores com a mesma ação.
  function recado(l, avisos, nome) {
    const por = {}; for (let r = l.de; r <= l.ate; r++) (avisos[r] || []).forEach(a => (por[a.tipo] ||= []).push(nome(a.cor)));
    const e = v => v.length < 2 ? v[0] : v.slice(0, -1).join(", ") + " e " + v[v.length - 1], f = v => v.length > 1 ? "os fios " : "o fio ";
    const t = []; if (por.comece) t.push(`comece com ${e(por.comece)}`); if (por.entra) t.push(`${por.entra.length > 1 ? "entram " : "entra "}${f(por.entra)}${e(por.entra)}`);
    if (por.recomece) t.push(`recomece ${f(por.recomece)}${e(por.recomece)}`); if (por.corte) t.push(`depois da última mancha, corte ${f(por.corte)}${e(por.corte)}`);
    const s = t.join(" · "); return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // A carinha escolhida (olhinho, soninho…) entra nos materiais, na montagem e no acabamento.
  function comCarinha(receita, modelo) {
    const c = (receita.carinhas || {})[modelo.carinha]; if (!c) return receita;
    const t = x => x.replace("{olhos}", modelo.olho_nome || "").replace(/ {2,}/g, " ");
    return { ...receita, materiais: [...receita.materiais, ...(c.materiais || []).map(t)], rosto: [...(c.rosto || []).map(t), ...receita.rosto],
      montagem: [...(c.montagem || []), ...receita.montagem].sort((a, b) => a.depois_da_carreira - b.depois_da_carreira) };
  }
  const rotulo = l => (l.de === l.ate ? `R${l.de}` : `R${l.de} a R${l.ate}`);
  const texto = l => `${rotulo(l)} ${l.partes.map(p => `[${p.cor}] ${p.texto}`.trim()).join(" ")} (${l.total})`;

  // ---------- o que a tela e o PDF mostram igual ----------
  const lum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; };
  const eLista = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1];
  // Os materiais deste gatinho, se ele tiver os seus, entram no lugar dos da receita.
  const comMateriais = (receita, modelo) => Array.isArray(modelo.materiais) && modelo.materiais.length ? { ...receita, materiais: modelo.materiais } : receita;
  // Rabo: carreiras seguidas da mesma cor numa linha só. [{ rotulo, cor, texto, total }]
  function raboLinhas(receita, modelo) {
    const rb = receita.rabo; if (!rb) return [];
    const n = rb.pontos_por_carreira, cs = [...modelo.rabo], out = []; let a = 1;
    for (let r = 1; r <= cs.length; r++) if (r === 1 || r === cs.length || cs[r] !== cs[r - 1]) {
      if (r === 1) out.push({ rotulo: "R1", cor: cs[0], texto: `${n} pb no am`, total: n });
      else out.push({ rotulo: a === r ? `R${r}` : `R${a} a R${r}`, cor: cs[r - 1], texto: `${n} pb` + (r > a ? ` (${r - a + 1} carreiras)` : ""), total: n });
      a = r + 1;
    }
    return out;
  }
  // A cor de fundo é a que tem mais pontos no corpo.
  const fundo = f => Object.keys(f.resumo).sort((a, b) => f.resumo[b].pontos - f.resumo[a].pontos)[0];
  // "Leve o fio por dentro: preto da R2 à R7 e da R9 à R16. …", ou "" se nenhuma cor é levada.
  function levadas(f, nome) {
    const base = fundo(f), out = [];
    for (const l of Object.keys(f.resumo).sort()) {
      let de = null; const tr = [], m = Object.entries(f.avisos).flatMap(([r, av]) => av.filter(q => q.cor === l).map(q => [+r, q.tipo]));
      for (const [r, t] of m) if (t === "corte") { if (r !== de) tr.push(`da R${de} à R${r}`); de = null; } else de = r;
      if (de && l !== base) tr.push(`da R${de} até o fim`);
      if (l !== base && tr.length) out.push(`${nome(l)} ${eLista(tr)}`);
    }
    return out.length ? `Leve o fio por dentro: ${out.join("; ")}. A cor nova entra na última laçada do ponto anterior.` : "";
  }
  // "R3, R5 a R7 e R9"
  function faixas(rs) {
    const g = []; for (const r of rs) { const z = g[g.length - 1]; if (z && r === z[1] + 1) z[1] = r; else g.push([r, r]); }
    return eLista(g.flatMap(([a, b]) => a === b ? [`R${a}`] : b === a + 1 ? [`R${a}`, `R${b}`] : [`R${a} a R${b}`]));
  }
  // Avisos de fio que não impedem nada: cor escura por dentro de clara, muitos fios levados juntos,
  // ponto isolado e carreira com muitas trocas. [{ tipo, texto }]
  const vizCache = new WeakMap();
  function alertas(receita, modelo, limite = 40) {
    const tinta = Object.fromEntries(modelo.paleta.map(c => [c.letra, c])), nome = l => tinta[l] ? tinta[l].nome : l, claro = l => lum(tinta[l] ? tinta[l].cor : "#000000");
    const seq = []; for (const c of receita.corpo.carreiras) [...modelo.corpo[c.carreira]].forEach((l, i) => seq.push({ l, r: c.carreira, i }));
    const usos = {}; seq.forEach((p, k) => (usos[p.l] ||= []).push(k));
    const levando = new Array(seq.length).fill(0), pares = new Map(), out = [];
    for (const l of Object.keys(usos).sort()) {
      const u = usos[l];
      for (let k = 1; k < u.length; k++) {
        const vao = u[k] - u[k - 1] - 1; if (vao < 1 || vao > limite) continue;
        for (let q = u[k - 1] + 1; q < u[k]; q++) {
          levando[q]++; const d = seq[q].l;
          if (claro(d) > 140 && claro(l) < claro(d) - 90) { if (!pares.has(l + d)) pares.set(l + d, { l, d, rs: new Set() }); pares.get(l + d).rs.add(seq[q].r); }
        }
      }
    }
    for (const { l, d, rs } of pares.values()) { const r = [...rs].sort((a, b) => a - b);
      out.push({ tipo: "aparece", texto: `${r.length > 1 ? "Nas" : "Na"} ${faixas(r)}, o fio ${nome(l)} passa por dentro do fio ${nome(d)} e pode aparecer.` }); }
    const muitos = [...new Set(seq.filter((p, k) => levando[k] > 2).map(p => p.r))];
    if (muitos.length) { const n = Math.max(...levando); out.push({ tipo: "fios", texto: `${muitos.length > 1 ? "Nas" : "Na"} ${faixas(muitos)}, há ${n} fios levados por dentro ao mesmo tempo.` }); }
    if (!vizCache.has(receita)) vizCache.set(receita, vizinhos(expandir(receita)));
    // a patinha (pipoca) sozinha na cor dela é de propósito
    const viz = vizCache.get(receita), ops = receita.corpo.carreiras.flatMap(c => c.pontos.flatMap(([op, n]) => Array(n * (produz[op] || 1)).fill(op)));
    const sos = seq.filter((p, k) => ops[k] !== "pipoca" && viz[k].length && viz[k].every(q => seq[q].l !== p.l));
    if (sos.length === 1) out.push({ tipo: "isolado", texto: `O ponto ${sos[0].i + 1} da R${sos[0].r} ficou isolado, sem vizinho da mesma cor.` });
    else if (sos.length) {
      const l = sos.slice(0, 5).map(p => `R${p.r} (ponto ${p.i + 1})`); if (sos.length > 5) l.push(`mais ${sos.length - 5}`);
      out.push({ tipo: "isolado", texto: `${sos.length} pontos ficaram isolados, sem vizinho da mesma cor: ${eLista(l)}.` });
    }
    const trocas = receita.corpo.carreiras.map(c => { const s = modelo.corpo[c.carreira]; let t = 0; for (let i = 1; i < s.length; i++) if (s[i] !== s[i - 1]) t++; return [c.carreira, t]; }).filter(([, t]) => t > 6);
    if (trocas.length === 1) out.push({ tipo: "trocas", texto: `A R${trocas[0][0]} tem ${trocas[0][1]} trocas de cor.` });
    else if (trocas.length) out.push({ tipo: "trocas", texto: `As carreiras ${faixas(trocas.map(t => t[0]))} têm mais de 6 trocas de cor.` });
    return out;
  }

  const R = { LETRAS, LADOS, conferirModelo, modeloLiso, vizinhos, area, arredondar, validar, expandir, total, topo, outroLado, espelhar, comCarinha, unidades, linhas, fio, recado, rotulo, texto,
    lum, comMateriais, raboLinhas, fundo, levadas, alertas };
  if (typeof module !== "undefined" && module.exports) module.exports = R; else raiz.GatinhosReceita = R;
})(globalThis);
