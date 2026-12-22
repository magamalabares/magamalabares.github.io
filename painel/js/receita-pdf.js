/* receita-pdf.js: o gráfico de tapeçaria em PDF, no layout Sinint (../../assets/pdf-sinint.js).
   grafico: { w, h, c, pal, pontoL, pontoA }; conta: pontos por cor; circular: todas as carreiras no mesmo sentido;
   confirma(n): recebe o número de páginas antes do desenho e devolve se o PDF deve ser gerado (nos compactos, o número é aproximado).
   formato: 'retrato' ou 'paisagem' (layout Sinint), 'celular' ou 'computador' (compactos, ../../assets/pdf-modelo.js, com `foto` opcional na capa). */
(function (raiz) { 'use strict';
const mil = n => n.toLocaleString('pt-BR'), pontos = n => mil(n) + (n == 1 ? ' ponto' : ' pontos');

/* cada cor usada ganha um símbolo; "cor B" fica com o B, e as outras com as letras livres */
function simbolos(pal, conta) {
  const usadas = pal.map((p, k) => k).filter(k => conta[k]), s = {}, tem = new Set();
  usadas.forEach(k => { const m = /^cor ([A-Z])$/i.exec(pal[k].nome); if (m && !tem.has(m[1].toUpperCase())) tem.add(s[k] = m[1].toUpperCase()); });
  let n = 0; const nova = () => { for (;;) { const i = n++, l = i < 26 ? String.fromCharCode(65 + i) : String(i - 25); if (!tem.has(l)) return l; } };
  usadas.forEach(k => { if (!s[k]) tem.add(s[k] = nova()); });
  return { usadas, s };
}
/* carreiras por extenso, de baixo para cima; as pares voltam da esquerda para a direita na peça de ida e volta. Seguidas iguais viram uma só */
function carreiras(G, circular) {
  const L = [];
  for (let n = 1; n <= G.h; n++) {
    const y = (G.h - n) * G.w, daEsq = !circular && n % 2 == 0, t = [];
    for (let i = 0; i < G.w; i++) { const v = G.c[y + (daEsq ? i : G.w - 1 - i)], u = t[t.length - 1]; if (u && u.cor == v) u.n++; else t.push({ cor: v, n: 1 }); }
    const chave = t.map(u => u.cor + ':' + u.n).join(), a = L[L.length - 1]; if (a && a.chave == chave) a.ate = n; else L.push({ de: n, ate: n, chave, t });
  }
  return L;
}
/* uma folha só quando a célula fica legível; senão, folhas com múltiplos de 10 a partir do canto inferior direito */
const AREA = { L: 606, A: 810, um: 10, umA: 9, min: 12, minA: 10.5, teto: 26 }, AREA_DEITADA = { ...AREA, L: 935, A: 555 };
/* nos compactos, a célula tem pelo menos 12 pt; as medidas são px de K pt, e em volta ficam os números das carreiras e dos pontos */
const LADO = 30, PE = 22;
function areaCompacta(formato) {
  const F = raiz.PdfModelo.FORMATOS[formato], K = raiz.PdfSinint.K, L = (F.W - 2 * F.margem - F.vao * (F.colunas - 1)) / F.colunas, alt = F.H - 34 - F.topo;
  return { L: L / K - 2 * LADO, A: (alt - 46) / K - PE, um: 12 / K, umA: 12 / K, min: 12 / K, minA: 12 / K, teto: 26, larg: L, alt };
}
function folhas(G, R = AREA) {
  const AREA_L = R.L, AREA_A = R.A, p = Math.min(2.5, Math.max(.4, G.pontoA / G.pontoL)), um = Math.min(R.teto, AREA_L / G.w, AREA_A / (G.h * p));
  let cw = um, col = G.w, lin = G.h;
  if (um < R.um - 1e-9 || um * p < R.umA - 1e-9) { // o gráfico é dividido por igual, para não sobrar uma tira na última folha
    const min = Math.max(R.min, R.minA / p), cabeL = Math.max(10, Math.floor(AREA_L / min / 10) * 10), cabeA = Math.max(10, Math.floor(AREA_A / (min * p) / 10) * 10), parte = (n, max) => Math.ceil(n / Math.ceil(n / max) / 10) * 10;
    col = parte(G.w, cabeL); lin = parte(G.h, cabeA); cw = Math.min(Math.max(R.teto, R === AREA ? 0 : min), AREA_L / col, AREA_A / (lin * p));
  }
  const F = []; for (let y = 0; y < G.h; y += lin) for (let x = 0; x < G.w; x += col) F.push({ x0: x + 1, x1: Math.min(G.w, x + col), y0: y + 1, y1: Math.min(G.h, y + lin) });
  return { F, cw, ch: cw * p, p };
}
const PARTE = 120, PARTE_DEITADA = 60; // trocas de cor por bloco: carreira maior que isso continua no bloco seguinte
const blocos = (L, w, PARTE_ = PARTE) => L.flatMap(r => { const rot = r.de == r.ate ? 'R' + r.de : `R${r.de} a R${r.ate}`, q = Math.ceil(r.t.length / PARTE_); return Array.from({ length: q }, (_, i) => ({ rot: i ? 'continuação' : rot, partes: r.t.slice(i * PARTE_, (i + 1) * PARTE_).map(u => ({ cor: u.cor, texto: String(u.n) })), total: i == q - 1 ? mil(w) : '' })); });

const notaDe = circular => circular ? 'Leia todas as carreiras da direita para a esquerda.' : 'Leia as carreiras ímpares da direita para a esquerda e as pares da esquerda para a direita.';
const leitura = circular => `Comece no canto inferior direito do gráfico. ${notaDe(circular)} Cada célula é um ponto, e a letra indica a cor. Na troca de cor, a cor nova entra na última laçada do ponto anterior.`;
const num = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
const quadros = (G, tamanho) => [[mil(G.w), 'pontos por carreira'], [mil(G.h), 'carreiras'], [tamanho, 'tamanho da peça'], [`${num(G.pontoL)} × ${num(G.pontoA)} cm`, 'tamanho do ponto']];
const nomeDaFolha = (nF, i, f) => [nF > 1 ? 'folha ' + (i + 1) : 'gráfico', `pontos ${f.x0} a ${f.x1} · carreiras ${f.y0} a ${f.y1}`];
const respira = () => new Promise(r => setTimeout(r)); // a página continua respondendo

/* o gráfico inteiro como imagem */
function imagemInteira(G, p) {
  const passo = Math.max(1, Math.min(40, Math.floor(1000 / Math.max(G.w, G.h * p)))), cv = document.createElement('canvas'); cv.width = G.w * passo; cv.height = Math.max(1, Math.round(G.h * passo * p));
  const x = cv.getContext('2d'); G.c.forEach((v, k) => { const j = (k / G.w) | 0, a = Math.round(j * passo * p); x.fillStyle = G.pal[v].hex; x.fillRect(k % G.w * passo, a, passo, Math.round((j + 1) * passo * p) - a); });
  return { src: cv.toDataURL('image/png'), w: cv.width, h: cv.height, cv };
}
/* o número de cada folha sobre o gráfico inteiro, em P (a página ou uma imagem) */
function marcaFolhas(P, G, D, x0, y0, W, H) {
  const { doc, K, COR } = P, cx = W / G.w, cy = H / G.h;
  D.F.forEach((f, i) => {
    const a = x0 + (G.w - f.x1) * cx, b = y0 + (G.h - f.y1) * cy, w = (f.x1 - f.x0 + 1) * cx, h = (f.y1 - f.y0 + 1) * cy, r = Math.min(20, w * .42, h * .42);
    doc.setDrawColor(COR.vinho); doc.setLineWidth(1.6 * K); doc.rect(a * K, b * K, w * K, h * K); P.circulo(a + w / 2, b + h / 2, r, COR.papel, COR.vinho, 1.4); P.texto(i + 1, a + w / 2, b + h / 2 + r * .36, 'NunitoX', r, { align: 'center' });
  });
}
/* uma folha do gráfico, com símbolos, grade e números, a partir de (x0, y0) */
function desenhaFolha(P, G, D, f, x0, y0, { usadas, s, circular }) {
  const { doc, K, COR } = P, { cw, ch } = D, col = f.x1 - f.x0 + 1, lin = f.y1 - f.y0 + 1, W = col * cw, H = lin * ch, T = Math.min(cw, ch) * .62;
  const cel = (x, y) => G.c[(G.h - y) * G.w + G.w - x]; // x e y contados a partir do canto inferior direito
  for (let j = 0; j < lin; j++) for (let a = 0; a < col;) { const v = cel(f.x1 - a, f.y1 - j); let b = a + 1; while (b < col && cel(f.x1 - b, f.y1 - j) == v) b++; doc.setFillColor(G.pal[v].hex); doc.rect((x0 + a * cw) * K, (y0 + j * ch) * K, (b - a) * cw * K, ch * K, 'F'); a = b; }
  /* os símbolos vão agrupados por cor, para a fonte e a tinta mudarem poucas vezes */
  for (const v of usadas) {
    const t = s[v], corpo = t.length > 1 ? T * .8 : T, tinta = P.tintaSobre(G.pal[v].hex); let pronta = false;
    for (let j = 0; j < lin; j++) for (let a = 0; a < col; a++) if (cel(f.x1 - a, f.y1 - j) == v) { if (!pronta) { P.fonte('NunitoX', corpo); doc.setTextColor(tinta); pronta = doc.getTextWidth(t) / 2; } doc.text(t, (x0 + (a + .5) * cw) * K - pronta, (y0 + (j + .5) * ch + corpo * .35) * K); }
  }
  const risco = (cor, esp, a, b, c, d) => { doc.setDrawColor(cor); doc.setLineWidth(esp * K); doc.line(a * K, b * K, c * K, d * K); };
  for (const grossa of [false, true]) { // linha mais grossa a cada 10, contando da direita e de baixo
    for (let a = 0; a <= col; a++) if (((f.x1 - a) % 10 == 0 || a == 0 || a == col) == grossa) risco(grossa ? COR.vinho : '#A98792', grossa ? 1.5 : .5, x0 + a * cw, y0, x0 + a * cw, y0 + H);
    for (let j = 0; j <= lin; j++) if (((f.y1 - j) % 10 == 0 || j == 0 || j == lin) == grossa) risco(grossa ? COR.vinho : '#A98792', grossa ? 1.5 : .5, x0, y0 + j * ch, x0 + W, y0 + j * ch);
  }
  const passoX = cw >= 17 ? 1 : 5, TN = Math.min(13, ch * .85);
  for (let x = f.x0; x <= f.x1; x++) if (x == f.x0 || x == f.x1 && x % 5 > 1 || x % passoX == 0) P.texto(x, x0 + (f.x1 - x + .5) * cw, y0 + H + 16, 'NunitoX', 11, { align: 'center' });
  /* o número fica do lado em que a carreira começa */
  for (let q = f.y0; q <= f.y1; q++) { const esq = !circular && q % 2 == 0, yb = y0 + (f.y1 - q + .5) * ch + TN * .35; P.texto(q, esq ? x0 - 6 : x0 + W + 6, yb, 'NunitoX', TN, { align: esq ? 'right' : 'left' }); }
}

async function gerar({ grafico: G, conta, tamanho, circular, confirma = () => true, formato = 'retrato', foto = null }) {
  if (formato === 'celular' || formato === 'computador') return compacta({ G, conta, tamanho, circular, confirma, formato, foto });
  const deitado = formato === 'paisagem';
  const { usadas, s } = simbolos(G.pal, conta), tintas = {}; G.pal.forEach((p, k) => { tintas[k] = { nome: p.nome || 'cor ' + (s[k] || k), cor: p.hex, sinal: s[k] || '' }; });
  const P = await raiz.PdfSinint.criar({ nome: 'gráfico de tapeçaria', titulo: `gráfico de tapeçaria · ${G.w} × ${G.h} pontos`, credito: 'uso pessoal', tintas, deitado });
  const { doc, ESQ, LARG, FIM } = P, D = folhas(G, deitado ? AREA_DEITADA : AREA), B = blocos(carreiras(G, circular), G.w, deitado ? PARTE_DEITADA : PARTE), nF = D.F.length;

  /* número de páginas, antes de desenhar */
  const porFolha = deitado ? 8 * 4 : 13 * 3, folhasDeCor = Math.ceil(usadas.length / porFolha), TOPO = deitado ? 84 : 106, NOTA = notaDe(circular), nCol = deitado ? 2 : 1;
  if (deitado) P.colunas(2); // as carreiras são medidas na largura da coluna em que vão entrar
  let y = TOPO + 58 + 49 + P.quebra(NOTA, 'Nunito', 17, P.LARG - 44).length * 25 + 1, cols = 1; const alt = B.map(b => P.mede(b.partes, b.total).h);
  alt.forEach(h => { if (y + h > FIM) { cols++; y = TOPO; } y += h; });
  if (deitado) P.colunas(1);
  const n = 1 + folhasDeCor + (nF > 1 ? 1 : 0) + nF + Math.ceil(cols / nCol);
  if (!await confirma(n)) return null;
  const inteiro = imagemInteira(G, D.p);

  /* 1 · capa */
  P.capa({ chamada: 'receita de crochê', sub: `${G.w} × ${G.h} pontos · ${tamanho}`, desenho: (xc, yc, r) => { const k = 2 * (r - 18) / Math.hypot(inteiro.w, inteiro.h); P.imagem(inteiro.src, xc - inteiro.w * k / 2, yc - inteiro.h * k / 2, inteiro.w * k, inteiro.h * k); } });

  /* 2 · medidas, cores e leitura */
  P.pagina(); P.titulo('medidas e cores');
  P.medidas(quadros(G, tamanho));
  for (let i = 0; i < folhasDeCor; i++) { if (i) P.pagina(); P.materiais(usadas.slice(i * porFolha, (i + 1) * porFolha).map(k => ({ chave: k, uso: pontos(conta[k]) })), []); }
  P.quadro('leitura', leitura(circular));

  /* 3 · posição das folhas */
  if (nF > 1) {
    P.pagina(); P.titulo('posição das folhas', nF + ' folhas');
    const k = Math.min(LARG / inteiro.w, (deitado ? FIM - P.y - 10 : 840) / inteiro.h), W = inteiro.w * k, H = inteiro.h * k, x0 = ESQ + (LARG - W) / 2, y0 = P.y + 6; P.imagem(inteiro.src, x0, y0, W, H);
    marcaFolhas(P, G, D, x0, y0, W, H);
  }

  /* 4 · folhas do gráfico */
  for (const [i, f] of D.F.entries()) {
    P.pagina(); P.titulo(...nomeDaFolha(nF, i, f), 34);
    const x0 = ESQ + (LARG - (f.x1 - f.x0 + 1) * D.cw) / 2, y0 = P.y + 4;
    desenhaFolha(P, G, D, f, x0, y0, { usadas, s, circular });
    await respira();
  }

  /* 5 · carreiras por extenso */
  P.pagina(); if (deitado) P.colunas(2); P.titulo('carreiras', `${mil(G.w)} pontos em cada`); P.nota(NOTA);
  for (const [i, b] of B.entries()) { P.linha(b.rot, b.partes, b.total); if (i % 200 == 199) await respira(); }
  doc.paginasPrevistas = n;
  return doc;
}

/* o mesmo gráfico no formato que pdf-modelo.js recebe; as folhas são divididas de novo para a área do formato */
async function compacta({ G, conta, tamanho, circular, confirma, formato, foto }) {
  const { usadas, s } = simbolos(G.pal, conta), R = areaCompacta(formato), D = folhas(G, R), nF = D.F.length, B = blocos(carreiras(G, circular), G.w), K = raiz.PdfSinint.K, nCol = raiz.PdfModelo.FORMATOS[formato].colunas;
  /* número aproximado de páginas: capa, materiais, folhas e carreiras, estas com cerca de 48 pt por troca de cor */
  const porLinha = Math.max(1, Math.floor((R.larg - 71) / 48)), altDasLinhas = B.reduce((a, b) => a + Math.ceil((b.partes.length + 1) / porLinha) * 22 + 10, 90), n = 2 + Math.ceil((nF + (nF > 1 ? 1 : 0)) / nCol) + Math.ceil(altDasLinhas / R.alt / nCol);
  if (!await confirma(n)) return null;
  const inteiro = imagemInteira(G, D.p), graficos = [];
  if (nF > 1) { const k = 600 / Math.max(inteiro.w, inteiro.h), W = inteiro.w * k, H = inteiro.h * k, T = await raiz.PdfSinint.tela(W + 4, H + 4, 2); T.desenha(inteiro.cv, 2, 2, W, H); marcaFolhas(T, G, D, 2, 2, W, H); graficos.push({ titulo: 'posição das folhas', etiqueta: nF + ' folhas', img: T.pronta(), texto: '' }); }
  for (const [i, f] of D.F.entries()) {
    const W = (f.x1 - f.x0 + 1) * D.cw + 2 * LADO, H = (f.y1 - f.y0 + 1) * D.ch + PE + 2, T = await raiz.PdfSinint.tela(W, H, Math.min(3 * R.larg / W, 3 * R.alt / H, 4)), [titulo, etiqueta] = nomeDaFolha(nF, i, f);
    desenhaFolha(T, G, D, f, LADO, 2, { usadas, s, circular }); graficos.push({ titulo, etiqueta, img: T.pronta(T.COR.papel), texto: '' }); await respira();
  }
  const { doc } = await raiz.PdfModelo.gerar({
    nome: 'gráfico de tapeçaria', sub: `${G.w} × ${G.h} pontos · ${tamanho}`, credito: 'uso pessoal', foto, capa: inteiro, etiquetas: [usadas.length === 1 ? '1 cor' : usadas.length + ' cores'],
    cores: usadas.map(k => ({ sinal: s[k], nome: G.pal[k].nome || 'cor ' + s[k], cor: G.pal[k].hex, uso: pontos(conta[k]) })), materiais: [],
    abreviacoes: [['R', 'carreira'], [s[usadas[0]] + ' 12', `12 pontos seguidos na cor ${s[usadas[0]]}`], [`(${mil(G.w)})`, 'total de pontos da carreira']], metodo: leitura(circular), vistas: [], medidas: quadros(G, tamanho), recado: '', graficos,
    pecas: [{ nome: 'carreiras', vezes: `${mil(G.w)} pontos em cada`, arte: null, inicio: [notaDe(circular)], fim: [], linhas: B.map(b => ({ rotulo: b.rot.replace(/^R(\d+) a R(\d+)$/, 'R$1-$2'), partes: b.partes.map(q => ({ cor: s[q.cor], texto: q.texto })), total: b.total, nota: '' })) }], montagem: []
  }, formato);
  doc.paginasPrevistas = n;
  return doc;
}
raiz.PainelPDF = { gerar, simbolos, carreiras, folhas, areaCompacta, AREA_DEITADA, blocos };
})(typeof window == 'undefined' ? module.exports : window);
