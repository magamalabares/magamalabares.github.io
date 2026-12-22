// Receita do gato em PDF, no layout Sinint (../../assets/pdf-sinint.js). Roda inteiro no navegador.
// vistas: { capa, frente, costas, direita, esquerda, cima } em PNG transparente, ou null sem 3D: a capa usa o gráfico
// e as páginas ficam sem as imagens. mapa: GatinhosVistas.mapa().
// formato: "retrato" ou "paisagem" (layout Sinint), "celular" ou "computador" (compactos, ../../assets/pdf-modelo.js, com `foto` opcional na capa).
(function (raiz) {
  "use strict";
  const VISTAS = [["frente", "frente"], ["costas", "costas"], ["direita", "lado direito"], ["esquerda", "lado esquerdo"], ["cima", "de cima"]];
  const METODO = r => `Trabalhe em espiral, sem fechar as carreiras. Marque o 1º ponto, que fica na barriga.${r.tamanho ? ` Tamanho final: ${r.tamanho}.` : ""}`;
  const LEITURA = "Na faixa do corpo, leia da direita para a esquerda e de baixo para cima. No rosto, leia do centro para fora. O número da carreira fica ao lado do 1º ponto.";
  const abreviacoes = r => [...Object.entries(r.abreviacoes || {}), ["R", "carreira"], ["( ) × N", "repita o grupo N vezes"], ["(40)", "total de pontos"]];
  const ORELHAS = [["direita_do_gato", "orelha direita do gato"], ["esquerda_do_gato", "orelha esquerda"]];
  // onde cada cor é usada: [{ chave, uso }]
  function usos(R, modelo, fio) {
    const usadas = {}, usa = (l, o) => (usadas[l] ||= new Set()).add(o), base = R.fundo(fio);
    Object.keys(fio.resumo).forEach(l => usa(l, l === base ? "corpo" : "manchas"));
    [...modelo.rabo].forEach(l => usa(l, "rabo")); Object.values(modelo.orelhas).forEach(l => usa(l, Object.values(modelo.orelhas).every(o => o === l) ? "orelhas" : "orelha"));
    return Object.keys(usadas).sort().map(l => ({ chave: l, uso: raiz.PdfSinint.eLista([...usadas[l]]) }));
  }
  // Células do gráfico; X leva um ponto do mapa para a folha, em pt.
  function celulas({ doc }, { modelo, mapa, cores }, X) {
    doc.setDrawColor("#A98792"); doc.setLineWidth(.45);
    for (const c of mapa.celulas) { const p = c.p.map(X); doc.setFillColor(cores[modelo.corpo[c.r][c.i]].cor); doc.lines(p.slice(1).map((q, i) => [q[0] - p[i][0], q[1] - p[i][1]]), p[0][0], p[0][1], [1, 1], "FD", true); }
  }
  // O gráfico com os sinais, os números e as legendas, entre ESQ e DIR, a partir de oy e na escala s. Vai para a folha ou para uma imagem.
  function grafico(P, dados, { ESQ, DIR, oy, s }) {
    const { doc, K, COR, lum, texto, larg, chip } = P, { receita, modelo, mapa, cores, fio } = dados, nomeCor = l => cores[l].nome;
    const ox = (ESQ + DIR) / 2 - mapa.largura * s / 2, X = p => [(ox + p[0] * s) * K, (oy + p[1] * s) * K];
    const cor = (r, i) => cores[modelo.corpo[r][i]].cor, tinta = c => lum(c) > 140 ? COR.vinho : "#FFFFFF";
    celulas(P, dados, X);
    doc.setLineWidth(1); doc.setLineJoin("round");
    for (const v of mapa.vs) { const p = v.p.map(X); doc.setDrawColor(tinta(cor(v.r, v.i))); doc.line(...p[0], ...p[1]); doc.line(...p[1], ...p[2]); }
    const marcas = { pipoca: "circulo", "pb com rabo": "losango", "pb BLO": "triangulo" }, meio = {};
    for (const c of mapa.celulas) if (marcas[c.op]) (meio[c.op + c.r + (c.op === "pipoca" ? c.i : c.op === "pb BLO" && c.i > modelo.corpo[c.r].length / 2 ? "b" : "a")] ||= []).push(c);
    const desenha = (t, x, yy, r, c) => { doc.setFillColor(c); if (t === "circulo") doc.circle(x, yy, r * .8, "F"); else if (t === "losango") doc.lines([[r, r], [-r, r], [-r, -r]], x, yy - r, [1, 1], "F", true); else doc.triangle(x, yy - r, x - r, yy + r * .8, x + r, yy + r * .8, "F"); };
    for (const k in meio) { const c = meio[k][Math.floor(meio[k].length / 2)], p = X(c.c); desenha(marcas[c.op], p[0], p[1], 4.2, tinta(cor(c.r, c.i))); }
    for (const o of mapa.olhos) { const p = X(o); doc.setFillColor("#1B1416"); doc.circle(p[0], p[1], 6.5 * s * K, "F"); }
    const [f0, f1] = receita.mapa.corpo;
    for (const c of mapa.celulas) if (c.i === 0) {                         // número da carreira, junto do 1º ponto
      if (c.r >= f0 && c.r <= f1) { const x = Math.max(...c.p.map(q => q[0])); texto(c.r, ox + x * s + 7, oy + c.c[1] * s + 5, "NunitoX", 13); }
      else if (modelo.corpo[c.r].length > 16) texto(c.r, ox + c.c[0] * s, oy + c.c[1] * s + 4, "NunitoX", 12, { align: "center", cor: tinta(cor(c.r, 0)) });
    }
    texto("parte traseira", ESQ, oy + 40 * s, "Fredoka", 20); texto(`R${receita.mapa.bumbum[0]} a R${receita.mapa.bumbum[1]}`, ESQ, oy + 40 * s + 22, "Nunito", 15); texto("V = diminuição", ESQ, oy + 40 * s + 43, "Nunito", 15);
    const yr = oy + (mapa.altura - 54) * s; texto("rosto", ESQ, yr, "Fredoka", 20); texto(`R${receita.mapa.rosto[0]} a R${receita.mapa.rosto[1]}`, ESQ, yr + 22, "Nunito", 15); texto("V = aumento", ESQ, yr + 43, "Nunito", 15);
    [["circulo", "pata", "pipoca"], ["triangulo", "orelha", "pb BLO"], ["losango", "rabo", "pb com rabo"]].filter(q => mapa.celulas.some(c => c.op === q[2])).forEach(([t, n], i) => { const yy = oy + 40 * s + i * 24; desenha(t, (DIR - 88) * K, (yy - 5) * K, 4.2, COR.vinho); texto(n, DIR - 74, yy, "Nunito", 15); });
    { const ls = Object.keys(fio.resumo).sort(), sobe = Math.max(0, ls.length - 4) * 27, lx = Math.min(DIR - 88, DIR - 18 - Math.max(...ls.map(l => larg(nomeCor(l), "Nunito", 15))));
      ls.forEach((l, i) => { chip(l, lx, yr - 4 + i * 27 - sobe); texto(nomeCor(l), lx + 18, yr + 1 + i * 27 - sobe, "Nunito", 15); }); }
  }

  async function gerar({ receita, modelo, vistas, mapa, limiteFio = 40, formato = "retrato", foto = null }) {
    if (formato === "celular" || formato === "computador") return (await raiz.PdfModelo.gerar(await compacta({ receita, modelo, vistas, mapa, limiteFio, foto }), formato)).doc;
    const deitado = formato === "paisagem", R = raiz.GatinhosReceita; receita = R.comCarinha(receita, modelo);
    const cores = Object.fromEntries(modelo.paleta.map(p => [p.letra, p]));
    const P = await raiz.PdfSinint.criar({ nome: modelo.nome, titulo: `${modelo.nome} · ${receita.nome}`, credito: receita.credito || "uso pessoal", tintas: cores, deitado });
    const { K, COR, LARG, FIM, texto, larg, caixa, imagem, quebra, paragrafo, chip, flor, pagina, cabe, titulo, nota, linha } = P;
    const nomeCor = l => cores[l].nome, linhas = R.linhas(receita, modelo), fio = R.fio(modelo, limiteFio);
    const dados = { receita, modelo, mapa, cores, fio };

    // ---------- 1 · capa ----------
    P.capa({
      sub: receita.nome.toLowerCase(),
      desenho(xc, yc) {
        if (vistas) return imagem(vistas.capa, xc - 262, yc - 268, 524, 524);
        const s = 420 / Math.hypot(mapa.largura, mapa.altura); celulas(P, dados, p => [(xc + (p[0] - mapa.largura / 2) * s) * K, (yc + (p[1] - mapa.altura / 2) * s) * K]);
      }
    });

    // ---------- 2 · materiais e abreviações ----------
    pagina(); titulo("materiais e abreviações", null, 44); if (deitado) P.colunas(2);
    P.materiais(usos(R, modelo, fio), receita.materiais || []);
    if (deitado) P.quadro("método", METODO(receita));
    P.abreviacoes(abreviacoes(receita));
    if (!deitado) { cabe(150); const h = Math.min(170, FIM - P.y); caixa(P.ESQ, P.y, LARG, h, 24, COR.rosa); texto("método", P.ESQ + 28, P.y + 40, "Fredoka", 22); paragrafo(METODO(receita), P.ESQ + 28, P.y + 68, vistas ? 400 : LARG - 56, 17); if (vistas) imagem(vistas.costas, P.DIR - 196, P.y - 20, h + 24, h + 24); }

    // ---------- 3 · manchas ----------
    if (vistas) { P.colunas(1); pagina(); titulo("cores do corpo", fio.trocas === 1 ? "1 troca de cor" : `${fio.trocas} trocas de cor`);
    const ESQ = P.ESQ, nc = deitado ? 3 : 2, LW = (LARG - 18 * (nc - 1)) / nc, LH = 262;
    VISTAS.forEach(([k, n], i) => { const x = ESQ + (i % nc) * (LW + 18), yy = P.y + Math.floor(i / nc) * (LH + 16); caixa(x, yy, LW, LH, 24, i % 3 === 0 ? COR.rosa : COR.claro); imagem(vistas[k], x + LW / 2 - 116, yy + 4, 232, 232); texto(n, x + LW / 2, yy + LH - 14, "Fredoka", 18, { align: "center" }); });
    { const x = ESQ + (5 % nc) * (LW + 18), yy = P.y + Math.floor(5 / nc) * (LH + 16); caixa(x, yy, LW, LH, 24, COR.branco, COR.linha); texto("cores", x + 24, yy + 42, "Fredoka", 24); let q = yy + 74;
      const ls = Object.keys(fio.resumo).sort();
      if (ls.length > 3) ls.forEach(l => { chip(l, x + 36, q - 6, 10); texto(nomeCor(l), x + 58, q, "Fredoka", 16); texto(`${fio.resumo[l].pontos} pontos`, x + LW - 24, q, "Nunito", 15, { align: "right" }); q += 25; });
      else ls.forEach(l => { const s = fio.resumo[l]; chip(l, x + 36, q - 6, 12); texto(nomeCor(l), x + 58, q, "Fredoka", 18); texto(`${s.pontos} pontos no corpo`, x + 58, q + 21, "Nunito", 15); q += 52; });
      texto("direita e esquerda são os lados do gato", x + 24, yy + LH - 18, "Nunito", 13); } }

    // ---------- 4 · gráfico ----------
    P.colunas(1); pagina(); titulo("gráfico", "1 quadrado = 1 ponto");
    if (deitado) {                                                         // o quadro de leitura fica ao lado, para o gráfico usar a altura toda
      const w = 300, s = Math.min((LARG - w - 24) / mapa.largura, (FIM - P.y - 4) / mapa.altura);
      grafico(P, dados, { ESQ: P.ESQ, DIR: P.DIR - w - 24, oy: P.y, s });
      const h = quebra(LEITURA, "Nunito", 16, w - 44).length * 23.2 + 30; caixa(P.DIR - w, P.y, w, h, 20, COR.claro); paragrafo(LEITURA, P.DIR - w + 22, P.y + 31, w - 44, 16);
    } else {
      const s = Math.min(LARG / mapa.largura, (FIM - P.y - 92) / mapa.altura), oy = P.y - 6; grafico(P, dados, { ESQ: P.ESQ, DIR: P.DIR, oy, s }); P.y = oy + mapa.altura * s + 4;
      caixa(P.ESQ, P.y, LARG, 70, 20, COR.claro); paragrafo(LEITURA, P.ESQ + 22, P.y + 29, LARG - 44, 16);
    }

    // ---------- 5 · rabo e corpo ----------
    pagina(); if (deitado) P.colunas(2);
    if (receita.rabo) {                                                    // receita sem rabo pula esta parte
      titulo("rabo", "faça 1"); R.raboLinhas(receita, modelo).forEach(l => linha(l.rotulo, [{ cor: l.cor, texto: l.texto }], l.total));
      if (receita.rabo.notas && receita.rabo.notas.length) nota(receita.rabo.notas.join(" "));
      P.y += 14;
    }
    titulo("corpo e cabeça", "começa pelo rosto");
    { const s = R.levadas(fio, nomeCor); if (s) nota(s); }
    for (const l of linhas) {
      const partes = l.partes.map(p => ({ cor: p.cor, texto: p.texto + (l.ate > l.de ? ` (${l.ate - l.de + 1} carreiras)` : "") })), depois = receita.montagem.filter(m => m.depois_da_carreira >= l.de && m.depois_da_carreira <= l.ate);
      if (depois.length) cabe(140);                                        // a carreira e o recado dela ficam juntos
      linha(R.rotulo(l), partes, l.total, R.recado(l, fio.avisos, nomeCor));
      depois.forEach(m => nota(m.texto));
    }

    // ---------- 6 · orelhas e acabamento ----------
    if (receita.orelhas) {                                                // receita sem orelhas pula esta parte
    P.y += 16; cabe(deitado ? 330 : 760); titulo("orelhas", "faça 2");
    if (deitado) P.y += paragrafo(receita.orelhas.intro || "", P.ESQ, P.y + 8, P.LARG, 17) - 6; else { texto(receita.orelhas.intro, P.ESQ, P.y + 8, "Nunito", 17); P.y += 18; }
    receita.orelhas.passos.forEach((p, i) => linha(String(i + 1), [{ texto: p }], ""));
    P.y += 14; cabe(60); { let x = P.ESQ; for (const [k, n] of ORELHAS) { if (deitado && k !== ORELHAS[0][0]) { x = P.ESQ; P.y += 28; } chip(modelo.orelhas[k], x + 12, P.y + 10, 12); const s = `${n}: ${nomeCor(modelo.orelhas[k])}`; texto(s, x + 32, P.y + 16, "Nunito", 17); x += larg(s, "Nunito", 17) + 70; } P.y += 44; } }
    if (!deitado) titulo("acabamento");
    { const im = vistas ? deitado ? 190 : 360 : 0, wa = !vistas ? P.LARG - 80 : deitado ? P.LARG - 250 : 270, its = [...receita.rosto, ...(modelo.bordados || [])], alt = its.reduce((s, t) => s + quebra(t, "Nunito", 17, wa).length * 24 + 10, 0);
      const h = !vistas ? alt + 48 : deitado ? Math.max(210, alt + 48) : Math.max(300, alt + 48, Math.min(400, FIM - P.y)); if (deitado) { cabe(h + 58); titulo("acabamento"); } else cabe(h); caixa(P.ESQ, P.y, P.LARG, h, 28, COR.rosa);
      if (vistas) imagem(vistas.frente, P.DIR - im + (deitado ? -6 : 16), P.y + h / 2 - (deitado ? 98 : 186), im, im);
      let yy = P.y + 44; its.forEach(t => { flor(P.ESQ + 31, yy); yy += paragrafo(t, P.ESQ + 48, yy, wa, 17, "Nunito", 24 / 17) + 10; }); P.y += h; }
    return P.doc;
  }

  // A mesma receita no formato que pdf-modelo.js recebe.
  async function compacta({ receita, modelo, vistas, mapa, limiteFio, foto }) {
    const R = raiz.GatinhosReceita, S = raiz.PdfSinint; receita = R.comCarinha(receita, modelo);
    const cores = Object.fromEntries(modelo.paleta.map(p => [p.letra, p])), nomeCor = l => cores[l].nome, fio = R.fio(modelo, limiteFio), dados = { receita, modelo, mapa, cores, fio };
    // à direita do gráfico sobra o espaço do número das carreiras
    const L = 520, s = L / mapa.largura, T = await S.tela(L + 40, mapa.altura * s + 12, 2.6, cores); grafico(T, dados, { ESQ: 8, DIR: L + 8, oy: 6, s }); const inteiro = T.pronta();
    const fotos = {}; if (vistas) for (const k in vistas) fotos[k] = await S.recorta(vistas[k]);
    const us = usos(R, modelo, fio), grupo = t => t.replace(/ \((\d+) carreiras\)$/, ", por $1 carreiras"), curto = r => r.replace(/^R(\d+) a R(\d+)$/, "R$1-$2"), pecas = [];
    if (receita.rabo) pecas.push({ nome: "rabo", vezes: "faça 1", arte: null, inicio: [], linhas: R.raboLinhas(receita, modelo).map(l => ({ rotulo: curto(l.rotulo), partes: [{ cor: l.cor, texto: grupo(l.texto) }], total: l.total, nota: "" })), fim: receita.rabo.notas || [] });
    const leva = R.levadas(fio, nomeCor);
    pecas.push({ nome: "corpo e cabeça", vezes: "começa pelo rosto", arte: null, inicio: leva ? [leva] : [], fim: [], linhas: R.linhas(receita, modelo).map(l => ({
      rotulo: curto(R.rotulo(l)), partes: l.partes.map((p, k) => ({ cor: p.cor, texto: p.texto + (l.ate > l.de && k === l.partes.length - 1 ? `, por ${l.ate - l.de + 1} carreiras` : "") })), total: l.total,
      nota: R.recado(l, fio.avisos, nomeCor), depois: receita.montagem.filter(m => m.depois_da_carreira >= l.de && m.depois_da_carreira <= l.ate).map(m => m.texto) })) });
    if (receita.orelhas) pecas.push({ nome: "orelhas", vezes: "faça 2", arte: null, inicio: [receita.orelhas.intro].filter(Boolean), linhas: (receita.orelhas.passos || []).map((p, i) => ({ rotulo: String(i + 1), partes: [{ cor: null, texto: p }], total: "", nota: "" })), fim: [ORELHAS.map(([k, n]) => `${n}: ${nomeCor(modelo.orelhas[k])}`).join("; ")] });
    return {
      nome: modelo.nome, sub: receita.nome.toLowerCase(), credito: receita.credito || "uso pessoal", foto, capa: fotos.capa || inteiro,
      etiquetas: [us.length === 1 ? "1 cor" : `${us.length} cores`, ...(fio.trocas ? [fio.trocas === 1 ? "1 troca de cor" : `${fio.trocas} trocas de cor`] : [])],
      cores: us.map(({ chave: l, uso }) => ({ sinal: l, nome: nomeCor(l), cor: cores[l].cor, uso: uso + (fio.resumo[l] ? ` · ${fio.resumo[l].pontos} pontos no corpo` : "") })),
      materiais: receita.materiais || [], abreviacoes: abreviacoes(receita), metodo: METODO(receita),
      vistas: VISTAS.filter(([k]) => fotos[k]).map(([k, n]) => ({ nome: n, img: fotos[k] })), medidas: [], recado: vistas ? "Direita e esquerda são os lados do gato." : "",
      graficos: [{ titulo: "gráfico", etiqueta: "1 quadrado = 1 ponto", img: inteiro, texto: LEITURA }], pecas, montagem: [...receita.rosto, ...(modelo.bordados || [])]
    };
  }
  raiz.GatinhosPDF = { gerar };
})(globalThis);
