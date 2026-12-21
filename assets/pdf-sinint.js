// Layout Sinint das receitas em PDF, usado pelo gato, pelo cachorro, pelo corpo e pela tapeçaria.
// Uso: carregar este arquivo no clique, depois `await PdfSinint.carregar("../")` (raiz do site) e
// `const P = await PdfSinint.criar({ nome, titulo, credito, tintas })`. As medidas são px de uma folha de 794 × 1123.
// `P.y` é a posição vertical atual; `tintas` é { chave: { nome, cor, sinal? } }, e o sinal é o texto do marcador de cor.
(function (raiz) {
  "use strict";
  const K = 595.28 / 794;
  const COR = { vinho: "#6E1530", rosa: "#FDCCDF", claro: "#FCEAF1", papel: "#FFFAFA", verde: "#CFE6D6", branco: "#FFFFFF", linha: "#F3E1E7", ponto: "#C9A3AF", recado: "#A03A5C" };
  const ESQ = 64, DIR = 730, LARG = DIR - ESQ, FIM = 1036;
  const lum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; };
  const tintaSobre = c => lum(c) > 140 ? COR.vinho : "#FFFFFF";
  const eLista = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1];
  // A biblioteca de PDF, as fontes e a marca só são baixadas quando o PDF é pedido.
  const BIBLIOTECAS = ["olhinhos/vendor/jspdf.umd.min.js", "olhinhos/assets.js", "gatinhos/js/marca.js", "gatinhos/js/fontes-nunito.js"];
  const scripts = {};
  const script = src => scripts[src] ||= new Promise((ok, erro) => {
    const s = document.createElement("script"); s.src = src; s.onload = ok;
    s.onerror = () => { delete scripts[src]; s.remove(); erro(new Error("arquivo não carregado: " + src)); };
    document.head.appendChild(s);
  });
  async function carregar(base) { for (const b of BIBLIOTECAS) await script(base + b); }

  // Desenhos em SVG viram PNG uma vez só.
  const png = new Map();
  const caixaDoSvg = codigo => /viewBox="([\d.\-]+) ([\d.\-]+) ([\d.]+) ([\d.]+)"/.exec(codigo).slice(1).map(Number);
  async function prepara(codigo, alt) {
    if (png.has(codigo)) return;
    const vb = caixaDoSvg(codigo), im = new Image();
    await new Promise((ok, erro) => { im.onload = ok; im.onerror = erro; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(codigo); });
    const c = document.createElement("canvas"); c.height = alt; c.width = Math.round(alt * vb[2] / vb[3]); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); png.set(codigo, c.toDataURL("image/png"));
  }

  async function criar({ nome, titulo: assunto = nome, credito = "", tintas = {} }) {
    const doc = new raiz.jspdf.jsPDF({ unit: "pt", format: "a4", compress: true });
    const A = raiz.SININT_ASSETS, N = raiz.GATINHOS_NUNITO, M = raiz.SININT_MARCA;
    for (const [arq, dados, f] of [["Fredoka.ttf", A.fredoka, "Fredoka"], ["Nunito.ttf", N.bold, "Nunito"], ["NunitoX.ttf", N.extra, "NunitoX"]]) { doc.addFileToVFS(arq, dados); doc.addFont(arq, f, "normal"); }
    doc.setProperties({ title: assunto, author: "Sinint amigurumis" });
    doc.setLanguage("pt-BR");
    await prepara(M.corrido, 260); await prepara(M.principal, 700); await prepara(M.flor, 160);
    let pag = 1;
    const P = { doc, y: 0, K, COR, ESQ, DIR, LARG, FIM, lum, tintaSobre, eLista, get pagina_atual() { return pag; } };

    // ---------- traço básico, em px ----------
    const fonte = (f, t) => { doc.setFont(f, "normal"); doc.setFontSize(t * K); };
    const texto = (s, x, yb, f, t, op = {}) => { fonte(f, t); doc.setTextColor(op.cor || COR.vinho); doc.text(String(s), x * K, yb * K, { align: op.align || "left", charSpace: (op.esp || 0) * K }); };
    const larg = (s, f, t) => { fonte(f, t); return doc.getTextWidth(String(s)) / K; };
    // o maior tamanho até `t` em que o texto cabe na largura
    const cabeEm = (s, f, t, w) => Math.min(t, t * w / Math.max(w, larg(s, f, t)));
    const caixa = (x, y0, w, h, r, cor, borda) => { doc.setFillColor(cor); if (borda) { doc.setDrawColor(borda); doc.setLineWidth(1.5 * K); } doc.roundedRect(x * K, y0 * K, w * K, h * K, r * K, r * K, borda ? "FD" : "F"); };
    const circulo = (x, y0, r, cor, borda, esp = 1.2) => { doc.setFillColor(cor); if (borda) { doc.setDrawColor(borda); doc.setLineWidth(esp * K); } doc.circle(x * K, y0 * K, r * K, borda ? "FD" : "F"); };
    const imagem = (src, x, y0, w, h) => doc.addImage(src, "PNG", x * K, y0 * K, w * K, h * K, src.length + src.slice(-60), "MEDIUM");
    // encaixa a imagem inteira numa área, centrada; im = { src, w, h }
    const encaixa = (im, x, y0, w, h) => { const k = Math.min(w / im.w, h / im.h); imagem(im.src, x + (w - im.w * k) / 2, y0 + (h - im.h * k) / 2, im.w * k, im.h * k); };
    const quebra = (s, f, t, w) => { fonte(f, t); return doc.splitTextToSize(String(s), w * K); };
    const paragrafo = (s, x, yb, w, t = 17, f = "Nunito", alt = 1.45, op = {}) => { const l = quebra(s, f, t, w); l.forEach((q, i) => texto(q, x, yb + i * t * alt, f, t, op)); return l.length * t * alt; };
    const sinal = k => String(tintas[k].sinal ?? k);
    const chip = (k, xc, yc, r = 10) => { const c = tintas[k].cor, s = sinal(k); circulo(xc, yc, r, c, "#B98C9A", 1); const t = s.length > 1 ? r : r * 1.2; texto(s, xc, yc + t * .35, "NunitoX", t, { align: "center", cor: tintaSobre(c) }); };
    function svg(codigo, x, y0, h) {
      const vb = caixaDoSvg(codigo), k = h / vb[3];
      doc.addImage(png.get(codigo), "PNG", x * K, y0 * K, vb[2] * k * K, h * K, "svg" + codigo.length, "MEDIUM"); return vb[2] * k;
    }
    const flor = (x, yb) => svg(M.flor, x - 9, yb - 15, 18);

    // ---------- páginas e blocos ----------
    function pagina() {
      doc.addPage(); pag++; doc.setFillColor(COR.papel); doc.rect(0, 0, 596, 842, "F");
      svg(M.corrido, ESQ, 52, 28); texto(nome, DIR, 71, "Nunito", cabeEm(nome, "Nunito", 15, 430), { align: "right" });
      texto("@sinint.gurumis", ESQ, 1074, "Nunito", 14); texto(credito, 397, 1074, "Nunito", cabeEm(credito, "Nunito", 12, 380), { align: "center" }); texto(pag, DIR, 1074, "Nunito", 14, { align: "right" });
      P.y = 106;
    }
    const cabe = h => { if (P.y + h > FIM) { pagina(); return true; } return false; };
    function titulo(s, etiqueta, t = 40) {
      cabe(130); t = cabeEm(s, "Fredoka", t, LARG - (etiqueta ? larg(etiqueta, "NunitoX", 15) + 60 : 0)); texto(s, ESQ, P.y + t * .92, "Fredoka", t);
      if (etiqueta) { const x = ESQ + larg(s, "Fredoka", t) + 16, w = larg(etiqueta, "NunitoX", 15) + 32; caixa(x, P.y + t * .58 - 16, w, 32, 16, COR.rosa); texto(etiqueta, x + 16, P.y + t * .58 + 5, "NunitoX", 15); }
      P.y += t * 1.15 + 12;
    }
    function nota(s) { const h = quebra(s, "Nunito", 17, LARG - 44).length * 25 + 26; cabe(h + 12); P.y += 12; caixa(ESQ, P.y, LARG, h, 18, COR.claro); paragrafo(s, ESQ + 22, P.y + 31, LARG - 44, 17, "Nunito", 25 / 17); P.y += h + 12; }

    // Uma carreira: rótulo, instrução com marcadores de cor, total e recado.
    // partes: [{ cor: chave da tinta ou null, texto }]. Rótulo comprido reduz para caber na coluna.
    const medidas18 = new Map(), larg18 = s => { let w = medidas18.get(s); if (w === undefined) medidas18.set(s, w = larg(s, "Nunito", 18)); return w; };
    function mede(partes, total, recado, op = {}) {
      const colRot = op.rotulo || 104, x0 = ESQ + colRot, wt = total ? Math.max(60, larg(`(${total})`, "NunitoX", 18) + 14) : 60, x1 = DIR - wt, AL = 28, its = [];
      let x = x0, l = 0;
      const poe = (tipo, v, w) => { if (x + w > x1 && x > x0) { x = x0; l++; } its.push({ tipo, v, x, l }); x += w; };
      partes.forEach((p, k) => {
        if (k) x += 6;
        const blocos = p.texto ? p.texto.split(/, (?![^(]*\))/) : [];
        if (p.cor != null) { const w1 = blocos.length ? larg18(blocos[0]) : 0; if (x + 26 + Math.min(w1, 200) > x1 && x > x0) { x = x0; l++; } poe("chip", p.cor, 26); }
        blocos.forEach((b, i) => {
          const s = b + (i < blocos.length - 1 ? "," : ""), w = larg18(s);
          if (w > x1 - x0 - 30) s.split(" ").forEach(q => poe("txt", q, larg18(q + " "))); else { poe("txt", s, w); x += 5; }
        });
      });
      const rl = recado ? quebra(recado, "NunitoX", 14, DIR - x0) : [];
      return { colRot, x0, l, AL, its, rl, h: (l + 1) * AL + 14 + rl.length * 22 };
    }
    function linha(rot, partes, total, recado, op = {}) {
      const T = 18, { colRot, x0, l, AL, its, rl, h } = mede(partes, total, recado, op); cabe(h);
      texto(rot, ESQ, P.y + 27, "Fredoka", cabeEm(rot, "Fredoka", T, colRot - 8));
      its.forEach(q => { const yb = P.y + 27 + q.l * AL; q.tipo === "chip" ? chip(q.v, q.x + 11, yb - 6) : texto(q.v, q.x, yb, "Nunito", T); });
      if (total) texto(`(${total})`, DIR, P.y + 27, "NunitoX", T, { align: "right" });
      rl.forEach((q, i) => texto(q, x0, P.y + 27 + (l + 1) * AL - 5 + i * 22, "NunitoX", 14, { cor: COR.recado }));
      P.y += h; pontilhado();
    }
    function pontilhado() { doc.setDrawColor(COR.ponto); doc.setLineWidth(1.5 * K); doc.setLineCap("round"); doc.setLineDashPattern([.1, 4 * K], 0); doc.line(ESQ * K, P.y * K, DIR * K, P.y * K); doc.setLineDashPattern([], 0); }

    // Capa: `desenho(xc, yc, raio)` desenha dentro do círculo, por baixo da guirlanda.
    function capa({ desenho, nome: n = nome, sub = "", chamada = "receita de amigurumi" }) {
      doc.setFillColor(COR.rosa); doc.rect(0, 0, 596, 842, "F");
      svg(M.principal, 307, 56, 180 * 259.11 / 552.17);
      const xc = 397, yc = 505; circulo(xc, yc, 240, COR.papel); circulo(xc, yc, 230, COR.verde);
      desenho(xc, yc, 230); imagem(M.guirlanda, 47, 162, 700, 700);
      texto(chamada, 397, 884, "NunitoX", 16, { align: "center" });
      texto(n, 397, 966, "Fredoka", cabeEm(n, "Fredoka", 92, 640), { align: "center" });
      texto(sub, 397, 1002, "Nunito", cabeEm(sub, "Nunito", 20, 640), { align: "center" }); texto("@sinint.gurumis", 397, 1066, "NunitoX", 16, { align: "center" });
    }

    // Quadros lado a lado, cada um com um valor e o nome da medida: [[valor, nome], …]
    function medidas(lista) {
      const w = (LARG - 18 * (lista.length - 1)) / lista.length; cabe(100);
      lista.forEach(([v, n], i) => { const x = ESQ + i * (w + 18), c = x + w / 2; caixa(x, P.y, w, 84, 18, COR.branco, COR.linha); texto(v, c, P.y + 40, "Fredoka", cabeEm(v, "Fredoka", 26, w - 20), { align: "center" }); texto(n, c, P.y + 64, "Nunito", cabeEm(n, "Nunito", 14, w - 16), { align: "center" }); });
      P.y += 100;
    }

    // Quadro de materiais: cores em três colunas (com o uso de cada uma) e a lista em duas.
    // cores: [{ chave, uso }]
    function materiais(cores, mats) {
      const metade = Math.ceil(mats.length / 2), cols = [mats.slice(0, metade), mats.slice(metade)], hs = cols.map(c => c.reduce((s, m) => s + quebra(m, "Nunito", 17, 250).length * 24 + 8, 0));
      const nc = Math.min(3, Math.max(1, cores.length)), passo = nc === 3 ? 206 : (LARG - 56) / nc, larguraCor = i => nc === 3 && i % 3 < 2 ? 150 : passo - 56;
      // o uso que não cabe em uma linha quebra; a altura da fileira acompanha
      const usos = cores.map(({ uso = "" }, i) => !uso ? [] : larg(uso, "Nunito", 15) <= larguraCor(i) ? [uso] : quebra(uso, "Nunito", 13, larguraCor(i)));
      const topos = []; let alturaCor = 0; for (let i = 0; i < cores.length; i += nc) { topos.push(alturaCor); alturaCor += 42 + 16 * Math.max(1, ...usos.slice(i, i + nc).map(l => l.length)); }
      const h = 74 + alturaCor + (mats.length ? Math.max(...hs) + 14 : 0);
      cabe(h); caixa(ESQ, P.y, LARG, h, 24, COR.claro); texto("materiais", ESQ + 28, P.y + 43, "Fredoka", 26);
      cores.forEach(({ chave }, i) => {
        const x = ESQ + 28 + (i % nc) * passo, yy = P.y + 62 + topos[Math.floor(i / nc)], c = tintas[chave], w = larguraCor(i), uso = usos[i];
        circulo(x + 19, yy + 22, 18, c.cor, "#D9B5C1", 2); texto(sinal(chave), x + 19, yy + 28, "NunitoX", 16, { align: "center", cor: tintaSobre(c.cor) });
        texto(c.nome, x + 50, yy + (uso.length ? 19 : 28), "Fredoka", cabeEm(c.nome, "Fredoka", 18, w)); uso.forEach((l, j) => texto(l, x + 50, yy + 38 + j * 16, "Nunito", uso.length > 1 ? 13 : 15));
      });
      cols.forEach((c, k) => { let yy = P.y + 88 + alturaCor; c.forEach(m => { const x = ESQ + 28 + k * 310; flor(x + 7, yy); yy += paragrafo(m, x + 24, yy, 250, 17, "Nunito", 24 / 17) + 8; }); });
      P.y += h + 22;
    }
    // Quadro de abreviações: [[sigla, significado], …] em duas colunas.
    function abreviacoes(ab) {
      const meia = Math.ceil(ab.length / 2), cols = [ab.slice(0, meia), ab.slice(meia)].map(c => c.map(([s, d]) => ({ s, l: quebra(d, "Nunito", 16, 194) }))), h = 60 + Math.max(...cols.map(c => c.reduce((s, q) => s + q.l.length * 21 + 9, 0))) + 10;
      cabe(h); caixa(ESQ, P.y, LARG, h, 24, COR.branco, COR.linha); texto("abreviações", ESQ + 28, P.y + 43, "Fredoka", 26);
      cols.forEach((c, k) => { let yy = P.y + 74; c.forEach(q => { const x = ESQ + 28 + k * 316; texto(q.s, x, yy, "Fredoka", cabeEm(q.s, "Fredoka", 16, 92)); q.l.forEach((t, i) => texto(t, x + 98, yy + i * 21, "Nunito", 16)); yy += q.l.length * 21 + 9; }); });
      P.y += h + 22;
    }
    // Quadro com título e parágrafo; `im` opcional fica à direita.
    function quadro(t, s, im) {
      const w = LARG - 56 - (im ? 200 : 0), h = Math.max(im ? 170 : 0, quebra(s, "Nunito", 17, w).length * 24.65 + 62);
      cabe(h); caixa(ESQ, P.y, LARG, h, 24, COR.rosa); texto(t, ESQ + 28, P.y + 40, "Fredoka", 22); paragrafo(s, ESQ + 28, P.y + 68, w, 17);
      if (im) encaixa(im, DIR - 208, P.y + 10, 190, h - 20);
      P.y += h + 22;
    }
    // Lista com a flor da marca, uma frase por item.
    function lista(itens, w = LARG - 24) {
      for (const s of itens) { const h = quebra(s, "Nunito", 17, w).length * 24 + 10; cabe(h); flor(ESQ + 9, P.y + 22); paragrafo(s, ESQ + 26, P.y + 22, w, 17, "Nunito", 24 / 17); P.y += h; }
    }
    return Object.assign(P, { fonte, texto, larg, cabeEm, caixa, circulo, imagem, encaixa, quebra, paragrafo, chip, svg, flor, pagina, cabe, titulo, nota, mede, linha, pontilhado, capa, medidas, materiais, abreviacoes, quadro, lista });
  }
  raiz.PdfSinint = { carregar, criar, script, COR, K, lum, eLista };
})(globalThis);
