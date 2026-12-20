// Receita em PDF no padrão Sinint (o mesmo da receita do coelhinho). Roda inteiro no navegador com jsPDF.
// Usa: GatinhosReceita, SININT_ASSETS (Fredoka), GATINHOS_NUNITO e SININT_MARCA (marca.js).
// vistas: { capa, frente, costas, direita, esquerda, cima } em PNG transparente. mapa: GatinhosVistas.mapa().
(function (raiz) {
  "use strict";
  const K = 595.28 / 794;                       // desenho em px de uma folha de 794 × 1123
  const COR = { vinho: "#6E1530", rosa: "#FDCCDF", claro: "#FCEAF1", papel: "#FFFAFA", verde: "#CFE6D6", branco: "#FFFFFF", linha: "#F3E1E7", ponto: "#C9A3AF" };
  const ESQ = 64, DIR = 730, LARG = DIR - ESQ, FIM = 1036;
  const lum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; };
  const eLista = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1];

  async function gerar({ receita, modelo, vistas, mapa, limiteFio = 40 }) {
    const R = raiz.GatinhosReceita; receita = R.comCarinha(receita, modelo);
    const doc = new raiz.jspdf.jsPDF({ unit: "pt", format: "a4", compress: true });
    const A = raiz.SININT_ASSETS, N = raiz.GATINHOS_NUNITO;
    for (const [arq, dados, nome] of [["Fredoka.ttf", A.fredoka, "Fredoka"], ["Nunito.ttf", N.bold, "Nunito"], ["NunitoX.ttf", N.extra, "NunitoX"]]) { doc.addFileToVFS(arq, dados); doc.addFont(arq, nome, "normal"); }
    doc.setProperties({ title: `${modelo.nome} · ${receita.nome}`, author: "Sinint amigurumis" });
    const cores = Object.fromEntries(modelo.paleta.map(p => [p.letra, p]));
    const nomeCor = l => cores[l].nome, linhas = R.linhas(receita, modelo), fio = R.fio(modelo, limiteFio);
    let pag = 1, y = 0;

    // ---------- traço básico, em px ----------
    const fonte = (f, t) => { doc.setFont(f, "normal"); doc.setFontSize(t * K); };
    const texto = (s, x, yb, f, t, op = {}) => { fonte(f, t); doc.setTextColor(op.cor || COR.vinho); doc.text(String(s), x * K, yb * K, { align: op.align || "left", charSpace: (op.esp || 0) * K }); };
    const larg = (s, f, t) => { fonte(f, t); return doc.getTextWidth(String(s)) / K; };
    const caixa = (x, y0, w, h, r, cor, borda) => { doc.setFillColor(cor); if (borda) { doc.setDrawColor(borda); doc.setLineWidth(1.5 * K); } doc.roundedRect(x * K, y0 * K, w * K, h * K, r * K, r * K, borda ? "FD" : "F"); };
    const circulo = (x, y0, r, cor, borda, esp = 1.2) => { doc.setFillColor(cor); if (borda) { doc.setDrawColor(borda); doc.setLineWidth(esp * K); } doc.circle(x * K, y0 * K, r * K, borda ? "FD" : "F"); };
    const imagem = (src, x, y0, w, h) => doc.addImage(src, "PNG", x * K, y0 * K, w * K, h * K, src.length + src.slice(-60), "MEDIUM");
    const quebra = (s, f, t, w) => { fonte(f, t); return doc.splitTextToSize(s, w * K); };
    const paragrafo = (s, x, yb, w, t = 17, f = "Nunito", alt = 1.45, op = {}) => { const l = quebra(s, f, t, w); l.forEach((q, i) => texto(q, x, yb + i * t * alt, f, t, op)); return l.length * t * alt; };
    const chip = (l, xc, yc, r = 10) => { const c = cores[l].cor; circulo(xc, yc, r, c, "#B98C9A", 1); texto(l, xc, yc + r * .42, "NunitoX", r * 1.2, { align: "center", cor: lum(c) > 140 ? COR.vinho : "#FFFFFF" }); };
    function svg(codigo, x, y0, h) {
      const vb = /viewBox="([\d.\-]+) ([\d.\-]+) ([\d.]+) ([\d.]+)"/.exec(codigo).slice(1).map(Number), k = h / vb[3];
      const im = raiz.__svgCache[codigo]; doc.addImage(im, "PNG", x * K, y0 * K, vb[2] * k * K, h * K, "svg" + codigo.length, "MEDIUM"); return vb[2] * k;
    }
    async function prepara(codigo, alt) {
      raiz.__svgCache ||= {}; if (raiz.__svgCache[codigo]) return;
      const vb = /viewBox="([\d.\-]+) ([\d.\-]+) ([\d.]+) ([\d.]+)"/.exec(codigo).slice(1).map(Number), im = new Image();
      await new Promise((ok, erro) => { im.onload = ok; im.onerror = erro; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(codigo); });
      const c = document.createElement("canvas"); c.height = alt; c.width = Math.round(alt * vb[2] / vb[3]); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); raiz.__svgCache[codigo] = c.toDataURL("image/png");
    }
    const M = raiz.SININT_MARCA, LOGO = M.corrido; await prepara(LOGO, 260); await prepara(M.principal, 700); await prepara(M.flor, 160);
    const flor = (x, yb) => svg(M.flor, x - 9, yb - 15, 18);

    function pagina() {
      doc.addPage(); pag++; doc.setFillColor(COR.papel); doc.rect(0, 0, 596, 842, "F");
      svg(LOGO, ESQ, 52, 28); texto(modelo.nome, DIR, 71, "Nunito", 15, { align: "right" });
      texto("@sinint.gurumis", ESQ, 1074, "Nunito", 14); texto(receita.credito || "", 397, 1074, "Nunito", 12, { align: "center" }); texto(pag, DIR, 1074, "Nunito", 14, { align: "right" });
      y = 106;
    }
    const cabe = h => { if (y + h > FIM) pagina(); };
    function titulo(s, etiqueta, t = 40) {
      cabe(130); texto(s, ESQ, y + t * .92, "Fredoka", t);
      if (etiqueta) { const x = ESQ + larg(s, "Fredoka", t) + 16, w = larg(etiqueta, "NunitoX", 15) + 32; caixa(x, y + t * .58 - 16, w, 32, 16, COR.rosa); texto(etiqueta, x + 16, y + t * .58 + 5, "NunitoX", 15); }
      y += t * 1.15 + 12;
    }
    function nota(s) { const h = quebra(s, "Nunito", 17, LARG - 44).length * 25 + 26; cabe(h + 12); y += 12; caixa(ESQ, y, LARG, h, 18, COR.claro); paragrafo(s, ESQ + 22, y + 31, LARG - 44, 17, "Nunito", 25 / 17); y += h + 12; }

    // Uma linha da tabela: rótulo, instrução com bolinhas de cor, total e recado do fio.
    function linha(rot, partes, total, recado) {
      const x0 = ESQ + 104, x1 = DIR - 60, T = 18, AL = 28, its = [];
      let x = x0, l = 0;
      const poe = (tipo, v, w) => { if (x + w > x1 && x > x0) { x = x0; l++; } its.push({ tipo, v, x, l }); x += w; };
      partes.forEach((p, k) => {
        if (k) x += 6;
        const blocos = p.texto ? p.texto.split(/, (?![^(]*\))/) : [];
        if (p.cor) { const w1 = blocos.length ? larg(blocos[0], "Nunito", T) : 0; if (x + 26 + Math.min(w1, 200) > x1 && x > x0) { x = x0; l++; } poe("chip", p.cor, 26); }
        blocos.forEach((b, i) => {
          const s = b + (i < blocos.length - 1 ? "," : ""), w = larg(s, "Nunito", T);
          if (w > x1 - x0 - 30) s.split(" ").forEach(q => poe("txt", q, larg(q + " ", "Nunito", T))); else { poe("txt", s, w); x += 5; }
        });
      });
      const rl = recado ? quebra(recado, "NunitoX", 14, DIR - x0) : [];   // recado comprido quebra em mais linhas
      const h = (l + 1) * AL + 14 + rl.length * 22; cabe(h);
      texto(rot, ESQ, y + 27, "Fredoka", T);
      its.forEach(q => { const yb = y + 27 + q.l * AL; q.tipo === "chip" ? chip(q.v, q.x + 11, yb - 6) : texto(q.v, q.x, yb, "Nunito", T); });
      if (total) texto(`(${total})`, DIR, y + 27, "NunitoX", T, { align: "right" });
      rl.forEach((q, i) => texto(q, x0, y + 27 + (l + 1) * AL - 5 + i * 22, "NunitoX", 14, { cor: "#A03A5C" }));
      y += h; doc.setDrawColor(COR.ponto); doc.setLineWidth(1.5 * K); doc.setLineCap("round"); doc.setLineDashPattern([.1, 4 * K], 0); doc.line(ESQ * K, y * K, DIR * K, y * K); doc.setLineDashPattern([], 0);
    }

    // ---------- 1 · capa ----------
    doc.setFillColor(COR.rosa); doc.rect(0, 0, 596, 842, "F");
    svg(M.principal, 307, 56, 180 * 259.11 / 552.17);
    const cxC = 397, cyC = 505; circulo(cxC, cyC, 240, COR.papel); circulo(cxC, cyC, 230, COR.verde);
    imagem(vistas.capa, cxC - 262, cyC - 268, 524, 524); imagem(M.guirlanda, 47, 162, 700, 700);
    texto("RECEITA DE AMIGURUMI", 397, 884, "NunitoX", 14, { align: "center", esp: 0 });
    texto(modelo.nome, 397, 966, "Fredoka", Math.min(92, 92 * 640 / Math.max(640, larg(modelo.nome, "Fredoka", 92))), { align: "center" });
    texto(receita.nome.toLowerCase(), 397, 1002, "Nunito", 20, { align: "center" }); texto("@sinint.gurumis", 397, 1066, "NunitoX", 16, { align: "center" });

    // ---------- 2 · antes de começar ----------
    pagina(); titulo("Antes de começar", null, 44);
    const usadas = {}; const usa = (l, o) => (usadas[l] ||= new Set()).add(o);
    const base = Object.keys(fio.resumo).sort((a, b) => fio.resumo[b].pontos - fio.resumo[a].pontos)[0];
    Object.keys(fio.resumo).forEach(l => usa(l, l === base ? "corpo" : "manchas"));
    [...modelo.rabo].forEach(l => usa(l, "rabo")); Object.values(modelo.orelhas).forEach(l => usa(l, Object.values(modelo.orelhas).every(o => o === l) ? "orelhas" : "orelha"));
    const us = Object.keys(usadas).sort(), mats = receita.materiais;
    const metade = Math.ceil(mats.length / 2), hs = [mats.slice(0, metade), mats.slice(metade)].map(c => c.reduce((s, m) => s + quebra(m, "Nunito", 17, 250).length * 24 + 8, 0));
    const hMat = 74 + Math.ceil(us.length / 3) * 58 + Math.max(...hs) + 14; caixa(ESQ, y, LARG, hMat, 24, COR.claro); texto("Materiais", ESQ + 28, y + 43, "Fredoka", 26);
    us.forEach((l, i) => { const x = ESQ + 28 + (i % 3) * 206, yy = y + 62 + Math.floor(i / 3) * 58; circulo(x + 19, yy + 22, 18, cores[l].cor, "#D9B5C1", 2); texto(l, x + 19, yy + 28, "NunitoX", 16, { align: "center", cor: lum(cores[l].cor) > 140 ? COR.vinho : "#FFFFFF" }); texto(cores[l].nome, x + 50, yy + 19, "Fredoka", 18); const u = eLista([...usadas[l]]); texto(u, x + 50, yy + 38, "Nunito", i % 3 < 2 && i + 1 < us.length && larg(u, "Nunito", 15) > 150 ? 13 : 15); });
    [mats.slice(0, metade), mats.slice(metade)].forEach((c, k) => { let yy = y + 88 + Math.ceil(us.length / 3) * 58; c.forEach(m => { const x = ESQ + 28 + k * 310; flor(x + 7, yy); yy += paragrafo(m, x + 24, yy, 250, 17, "Nunito", 24 / 17) + 8; }); });
    y += hMat + 22;
    const ab = [...Object.entries(receita.abreviacoes), ["R", "carreira"], ["( ) × N", "repita o grupo N vezes"], ["(40)", "total de pontos"]], meia = Math.ceil(ab.length / 2);
    const colAb = [ab.slice(0, meia), ab.slice(meia)].map(c => c.map(([s, d]) => ({ s, l: quebra(d, "Nunito", 16, 194) }))), hAb = 60 + Math.max(...colAb.map(c => c.reduce((s, q) => s + q.l.length * 21 + 9, 0))) + 10;
    caixa(ESQ, y, LARG, hAb, 24, COR.branco, COR.linha); texto("Abreviações", ESQ + 28, y + 43, "Fredoka", 26);
    colAb.forEach((c, k) => { let yy = y + 74; c.forEach(q => { const x = ESQ + 28 + k * 316; texto(q.s, x, yy, "Fredoka", 16); q.l.forEach((t, i) => texto(t, x + 98, yy + i * 21, "Nunito", 16)); yy += q.l.length * 21 + 9; }); });
    y += hAb + 22;
    { const h = Math.min(170, FIM - y); caixa(ESQ, y, LARG, h, 24, COR.rosa); texto("Como trabalhar", ESQ + 28, y + 40, "Fredoka", 22); paragrafo(`Em espiral, sem fechar as carreiras. Use o marcador no 1º ponto, que fica na barriga. Pronto, o gatinho tem ${receita.tamanho}.`, ESQ + 28, y + 68, 400, 17); imagem(vistas.costas, DIR - 196, y - 20, h + 24, h + 24); }

    // ---------- 3 · manchas ----------
    pagina(); titulo(`As manchas`, `${fio.trocas} trocas de cor`);
    const vs = [["frente", "Frente"], ["costas", "Costas"], ["direita", "Lado direito"], ["esquerda", "Lado esquerdo"], ["cima", "De cima"]], LW = (LARG - 18) / 2, LH = 262;
    vs.forEach(([k, n], i) => { const x = ESQ + (i % 2) * (LW + 18), yy = y + Math.floor(i / 2) * (LH + 16); caixa(x, yy, LW, LH, 24, i % 3 === 0 ? COR.rosa : COR.claro); imagem(vistas[k], x + LW / 2 - 116, yy + 4, 232, 232); texto(n, x + LW / 2, yy + LH - 14, "Fredoka", 18, { align: "center" }); });
    { const x = ESQ + LW + 18, yy = y + 2 * (LH + 16); caixa(x, yy, LW, LH, 24, COR.branco, COR.linha); texto("Cores", x + 24, yy + 42, "Fredoka", 24); let q = yy + 74;
      const ls = Object.keys(fio.resumo).sort();
      if (ls.length > 3) ls.forEach(l => { chip(l, x + 36, q - 6, 10); texto(nomeCor(l), x + 58, q, "Fredoka", 16); texto(`${fio.resumo[l].pontos} pontos`, x + LW - 24, q, "Nunito", 15, { align: "right" }); q += 25; });
      else ls.forEach(l => { const s = fio.resumo[l]; chip(l, x + 36, q - 6, 12); texto(nomeCor(l), x + 58, q, "Fredoka", 18); texto(`${s.pontos} pontos no corpo`, x + 58, q + 21, "Nunito", 15); q += 52; });
      texto("O lado é o do gatinho, não o de quem olha.", x + 24, yy + LH - 18, "Nunito", 13); }

    // ---------- 4 · gráfico ----------
    pagina(); titulo("Gráfico", "1 quadradinho = 1 ponto");
    { const s = Math.min(LARG / mapa.largura, (FIM - y - 92) / mapa.altura), ox = 397 - mapa.largura * s / 2, oy = y - 6, X = p => [(ox + p[0] * s) * K, (oy + p[1] * s) * K];
      const cor = (r, i) => cores[modelo.corpo[r][i]].cor, tinta = c => lum(c) > 140 ? COR.vinho : "#FFFFFF";
      doc.setDrawColor("#A98792"); doc.setLineWidth(.45);
      for (const c of mapa.celulas) { const p = c.p.map(X); doc.setFillColor(cor(c.r, c.i)); doc.lines(p.slice(1).map((q, i) => [q[0] - p[i][0], q[1] - p[i][1]]), p[0][0], p[0][1], [1, 1], "FD", true); }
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
      texto("Bumbum", ESQ, oy + 40 * s, "Fredoka", 20); texto(`R${receita.mapa.bumbum[0]} a R${receita.mapa.bumbum[1]}`, ESQ, oy + 40 * s + 22, "Nunito", 15); texto("V = diminuição", ESQ, oy + 40 * s + 43, "Nunito", 15);
      const yr = oy + (mapa.altura - 54) * s; texto("Rosto", ESQ, yr, "Fredoka", 20); texto(`R${receita.mapa.rosto[0]} a R${receita.mapa.rosto[1]}`, ESQ, yr + 22, "Nunito", 15); texto("V = aumento", ESQ, yr + 43, "Nunito", 15);
      [["circulo", "patinha"], ["triangulo", "orelha"], ["losango", "rabo"]].forEach(([t, n], i) => { const yy = oy + 40 * s + i * 24; desenha(t, (DIR - 88) * K, (yy - 5) * K, 4.2, COR.vinho); texto(n, DIR - 74, yy, "Nunito", 15); });
      { const ls = Object.keys(fio.resumo).sort(), sobe = Math.max(0, ls.length - 4) * 27, lx = Math.min(DIR - 88, DIR - 18 - Math.max(...ls.map(l => larg(nomeCor(l), "Nunito", 15))));
        ls.forEach((l, i) => { chip(l, lx, yr - 4 + i * 27 - sobe); texto(nomeCor(l), lx + 18, yr + 1 + i * 27 - sobe, "Nunito", 15); }); }
      y = oy + mapa.altura * s + 4; }
    { caixa(ESQ, y, LARG, 70, 20, COR.claro); paragrafo("Na faixa do corpo, leia da direita para a esquerda e de baixo para cima. No rosto, do centro para fora. O número da carreira fica ao lado do 1º ponto.", ESQ + 22, y + 29, LARG - 44, 16); }

    // ---------- 5 · rabo e corpo ----------
    pagina();
    if (receita.rabo) { titulo("Rabo", "faça 1");                       // receita sem rabo pula esta parte
    { const rb = receita.rabo, n = rb.pontos_por_carreira; let a = 1; const cs = [...modelo.rabo];
      for (let r = 1; r <= cs.length; r++) if (r === 1 || r === cs.length || cs[r] !== cs[r - 1]) { if (r === 1) linha("R1", [{ cor: cs[0], texto: `${n} pb no am` }], n); else linha(a === r ? `R${r}` : `R${a} a R${r}`, [{ cor: cs[r - 1], texto: `${n} pb` + (r > a ? ` (${r - a + 1} carreiras)` : "") }], n); a = r + 1; }
      nota(rb.notas.join(" ")); y += 14; } }
    titulo("Corpo e cabeça", "começa pelo rosto");
    { const levadas = [];
      for (const l of Object.keys(fio.resumo).sort()) { let de = null; const tr = [], m = Object.entries(fio.avisos).flatMap(([r, av]) => av.filter(q => q.cor === l).map(q => [+r, q.tipo])); for (const [r, t] of m) if (t === "corte") { if (r !== de) tr.push(`da R${de} à R${r}`); de = null; } else de = r; if (de && l !== base) tr.push(`da R${de} até o fim`); if (l !== base && tr.length) levadas.push(`${nomeCor(l)} ${eLista(tr)}`); }
      if (levadas.length) nota(`Leve o fio por dentro: ${levadas.join("; ")}. A cor nova entra na última laçada do ponto anterior.`); }
    for (const l of linhas) {
      const partes = l.partes.map(p => ({ cor: p.cor, texto: p.texto + (l.ate > l.de ? ` (${l.ate - l.de + 1} carreiras)` : "") })), depois = receita.montagem.filter(m => m.depois_da_carreira >= l.de && m.depois_da_carreira <= l.ate);
      if (depois.length) cabe(140);                                        // a carreira e o recado dela ficam juntos
      linha(R.rotulo(l), partes, l.total, R.recado(l, fio.avisos, nomeCor));
      depois.forEach(m => nota(m.texto));
    }

    // ---------- 6 · orelhas e acabamento ----------
    if (receita.orelhas) {                                                // receita sem orelhas pula esta parte
    y += 16; cabe(760); titulo("Orelhas", "faça 2");
    texto(receita.orelhas.intro, ESQ, y + 8, "Nunito", 17); y += 18;
    receita.orelhas.passos.forEach((p, i) => linha(String(i + 1), [{ texto: p }], ""));
    y += 14; { let x = ESQ; for (const [k, n] of [["direita_do_gato", "orelha direita do gatinho"], ["esquerda_do_gato", "orelha esquerda"]]) { chip(modelo.orelhas[k], x + 12, y + 10, 12); const s = `${n}: ${nomeCor(modelo.orelhas[k])}`; texto(s, x + 32, y + 16, "Nunito", 17); x += larg(s, "Nunito", 17) + 70; } y += 44; } }
    titulo("Acabamento");
    { const its = [...receita.rosto, ...(modelo.bordados || [])], alt = its.reduce((s, t) => s + quebra(t, "Nunito", 17, 270).length * 24 + 10, 0), h = Math.max(300, alt + 48, Math.min(400, FIM - y)); caixa(ESQ, y, LARG, h, 28, COR.rosa); imagem(vistas.frente, DIR - 344, y + h / 2 - 186, 360, 360); let yy = y + 44; its.forEach(t => { flor(ESQ + 31, yy); yy += paragrafo(t, ESQ + 48, yy, 270, 17, "Nunito", 24 / 17) + 10; }); y += h; }
    return doc;
  }
  raiz.GatinhosPDF = { gerar };
})(globalThis);
