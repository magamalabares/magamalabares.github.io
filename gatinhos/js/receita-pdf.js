// Receita do gato em PDF, no layout Sinint (../../assets/pdf-sinint.js). Roda inteiro no navegador.
// vistas: { capa, frente, costas, direita, esquerda, cima } em PNG transparente, ou null sem 3D: a capa usa o gráfico
// e as páginas ficam sem as imagens. mapa: GatinhosVistas.mapa().
(function (raiz) {
  "use strict";
  async function gerar({ receita, modelo, vistas, mapa, limiteFio = 40 }) {
    const R = raiz.GatinhosReceita; receita = R.comCarinha(receita, modelo);
    const cores = Object.fromEntries(modelo.paleta.map(p => [p.letra, p]));
    const P = await raiz.PdfSinint.criar({ nome: modelo.nome, titulo: `${modelo.nome} · ${receita.nome}`, credito: receita.credito || "uso pessoal", tintas: cores });
    const { doc, K, COR, ESQ, DIR, LARG, FIM, lum, eLista, texto, larg, caixa, imagem, quebra, paragrafo, chip, flor, pagina, cabe, titulo, nota, linha } = P;
    const nomeCor = l => cores[l].nome, linhas = R.linhas(receita, modelo), fio = R.fio(modelo, limiteFio);
    const corDoPonto = (r, i) => cores[modelo.corpo[r][i]].cor;
    // Células do gráfico; X leva um ponto do mapa para a folha, em pt.
    function celulas(X) {
      doc.setDrawColor("#A98792"); doc.setLineWidth(.45);
      for (const c of mapa.celulas) { const p = c.p.map(X); doc.setFillColor(corDoPonto(c.r, c.i)); doc.lines(p.slice(1).map((q, i) => [q[0] - p[i][0], q[1] - p[i][1]]), p[0][0], p[0][1], [1, 1], "FD", true); }
    }

    // ---------- 1 · capa ----------
    P.capa({
      sub: receita.nome.toLowerCase(),
      desenho(xc, yc) {
        if (vistas) return imagem(vistas.capa, xc - 262, yc - 268, 524, 524);
        const s = 420 / Math.hypot(mapa.largura, mapa.altura); celulas(p => [(xc + (p[0] - mapa.largura / 2) * s) * K, (yc + (p[1] - mapa.altura / 2) * s) * K]);
      }
    });

    // ---------- 2 · materiais e abreviações ----------
    pagina(); titulo("materiais e abreviações", null, 44);
    const usadas = {}; const usa = (l, o) => (usadas[l] ||= new Set()).add(o), base = R.fundo(fio);
    Object.keys(fio.resumo).forEach(l => usa(l, l === base ? "corpo" : "manchas"));
    [...modelo.rabo].forEach(l => usa(l, "rabo")); Object.values(modelo.orelhas).forEach(l => usa(l, Object.values(modelo.orelhas).every(o => o === l) ? "orelhas" : "orelha"));
    P.materiais(Object.keys(usadas).sort().map(l => ({ chave: l, uso: eLista([...usadas[l]]) })), receita.materiais || []);
    P.abreviacoes([...Object.entries(receita.abreviacoes || {}), ["R", "carreira"], ["( ) × N", "repita o grupo N vezes"], ["(40)", "total de pontos"]]);
    { cabe(150); const h = Math.min(170, FIM - P.y); caixa(ESQ, P.y, LARG, h, 24, COR.rosa); texto("método", ESQ + 28, P.y + 40, "Fredoka", 22); paragrafo(`Trabalhe em espiral, sem fechar as carreiras. Marque o 1º ponto, que fica na barriga.${receita.tamanho ? ` Tamanho final: ${receita.tamanho}.` : ""}`, ESQ + 28, P.y + 68, vistas ? 400 : LARG - 56, 17); if (vistas) imagem(vistas.costas, DIR - 196, P.y - 20, h + 24, h + 24); }

    // ---------- 3 · manchas ----------
    if (vistas) { pagina(); titulo("cores do corpo", fio.trocas === 1 ? "1 troca de cor" : `${fio.trocas} trocas de cor`);
    const vs = [["frente", "frente"], ["costas", "costas"], ["direita", "lado direito"], ["esquerda", "lado esquerdo"], ["cima", "de cima"]], LW = (LARG - 18) / 2, LH = 262;
    vs.forEach(([k, n], i) => { const x = ESQ + (i % 2) * (LW + 18), yy = P.y + Math.floor(i / 2) * (LH + 16); caixa(x, yy, LW, LH, 24, i % 3 === 0 ? COR.rosa : COR.claro); imagem(vistas[k], x + LW / 2 - 116, yy + 4, 232, 232); texto(n, x + LW / 2, yy + LH - 14, "Fredoka", 18, { align: "center" }); });
    { const x = ESQ + LW + 18, yy = P.y + 2 * (LH + 16); caixa(x, yy, LW, LH, 24, COR.branco, COR.linha); texto("cores", x + 24, yy + 42, "Fredoka", 24); let q = yy + 74;
      const ls = Object.keys(fio.resumo).sort();
      if (ls.length > 3) ls.forEach(l => { chip(l, x + 36, q - 6, 10); texto(nomeCor(l), x + 58, q, "Fredoka", 16); texto(`${fio.resumo[l].pontos} pontos`, x + LW - 24, q, "Nunito", 15, { align: "right" }); q += 25; });
      else ls.forEach(l => { const s = fio.resumo[l]; chip(l, x + 36, q - 6, 12); texto(nomeCor(l), x + 58, q, "Fredoka", 18); texto(`${s.pontos} pontos no corpo`, x + 58, q + 21, "Nunito", 15); q += 52; });
      texto("direita e esquerda são os lados do gato", x + 24, yy + LH - 18, "Nunito", 13); } }

    // ---------- 4 · gráfico ----------
    pagina(); titulo("gráfico", "1 quadrado = 1 ponto");
    { const s = Math.min(LARG / mapa.largura, (FIM - P.y - 92) / mapa.altura), ox = 397 - mapa.largura * s / 2, oy = P.y - 6, X = p => [(ox + p[0] * s) * K, (oy + p[1] * s) * K];
      const cor = (r, i) => cores[modelo.corpo[r][i]].cor, tinta = c => lum(c) > 140 ? COR.vinho : "#FFFFFF";
      celulas(X);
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
      P.y = oy + mapa.altura * s + 4; }
    { caixa(ESQ, P.y, LARG, 70, 20, COR.claro); paragrafo("Na faixa do corpo, leia da direita para a esquerda e de baixo para cima. No rosto, leia do centro para fora. O número da carreira fica ao lado do 1º ponto.", ESQ + 22, P.y + 29, LARG - 44, 16); }

    // ---------- 5 · rabo e corpo ----------
    pagina();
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
    P.y += 16; cabe(760); titulo("orelhas", "faça 2");
    texto(receita.orelhas.intro, ESQ, P.y + 8, "Nunito", 17); P.y += 18;
    receita.orelhas.passos.forEach((p, i) => linha(String(i + 1), [{ texto: p }], ""));
    P.y += 14; { let x = ESQ; for (const [k, n] of [["direita_do_gato", "orelha direita do gato"], ["esquerda_do_gato", "orelha esquerda"]]) { chip(modelo.orelhas[k], x + 12, P.y + 10, 12); const s = `${n}: ${nomeCor(modelo.orelhas[k])}`; texto(s, x + 32, P.y + 16, "Nunito", 17); x += larg(s, "Nunito", 17) + 70; } P.y += 44; } }
    titulo("acabamento");
    { const wa = vistas ? 270 : LARG - 80, its = [...receita.rosto, ...(modelo.bordados || [])], alt = its.reduce((s, t) => s + quebra(t, "Nunito", 17, wa).length * 24 + 10, 0), h = vistas ? Math.max(300, alt + 48, Math.min(400, FIM - P.y)) : alt + 48; cabe(h); caixa(ESQ, P.y, LARG, h, 28, COR.rosa); if (vistas) imagem(vistas.frente, DIR - 344, P.y + h / 2 - 186, 360, 360); let yy = P.y + 44; its.forEach(t => { flor(ESQ + 31, yy); yy += paragrafo(t, ESQ + 48, yy, wa, 17, "Nunito", 24 / 17) + 10; }); P.y += h; }
    return doc;
  }
  raiz.GatinhosPDF = { gerar };
})(globalThis);
