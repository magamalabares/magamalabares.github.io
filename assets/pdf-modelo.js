/* pdf-modelo.js: desenho das receitas em PDF, em dois formatos (celular e computador).
   Uso: await PdfModelo.gerar(receita, 'celular' | 'computador')  →  { doc, paginas }
   `doc` é o jsPDF pronto para doc.save(...). `paginas` são os mesmos traços em SVG, para prévia.
   Precisa de jsPDF, SININT_ASSETS, GATINHOS_NUNITO e SININT_MARCA: os quatro arquivos que PdfSinint.carregar() já baixa. */
(function (raiz) {
'use strict';

/* ---------- medidas dos dois formatos, em pt ---------- */
const FORMATOS = {
  /* folha 9:16, uma coluna: a página enche a tela do celular em pé */
  celular: { W: 420, H: 747, margem: 24, colunas: 1, vao: 0, topo: 22, arte: 96,
    capa: { x: 210, y: 322, escala: 1, textoX: 210, textoL: 372, logoY: 32, logoH: 62, nomeY: 586, nomeT: 40, subT: 16, subY: 26, chipY: 48, chipT: 13.5, pe: 720, peT: 12 } },
  /* A4 deitado, duas colunas: lê na tela e imprime */
  computador: { W: 1080, H: 764, margem: 46, colunas: 2, vao: 48, topo: 34, arte: 116,
    capa: { x: 318, y: 384, escala: 1.52, textoX: 832, textoL: 392, logoY: 150, logoH: 86, nomeY: 372, nomeT: 50, subT: 20, subY: 34, chipY: 66, chipT: 16, pe: 612, peT: 14 } }
};
const COR = { vinho: '#6E1530', rosa: '#FDCCDF', claro: '#FCEAF1', papel: '#FFFAFA', verde: '#CFE6D6', branco: '#FFFFFF', linha: '#F3D5DF', recado: '#A03A5C', borda: '#B98C9A' };
const lum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; };
const sobre = c => lum(c) > 140 ? COR.vinho : '#FFFFFF';
const abre = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(Error('imagem não carregada')); i.src = src; });
const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };

/* foto cortada em quadrado, para entrar num círculo. foco: 0 = esquerda ou topo, 1 = direita ou base */
async function quadrada(foto) {
  const i = await abre(foto.src), l = Math.min(i.naturalWidth, i.naturalHeight), s = Math.min(l, 1100), c = tela(s, s), [fx, fy] = foto.foco || [.5, .5];
  c.getContext('2d').drawImage(i, (i.naturalWidth - l) * fx, (i.naturalHeight - l) * fy, l, l, 0, 0, s, s);
  return { src: c.toDataURL('image/jpeg', .9), lado: l };
}

/* aperto: usado por dentro, quando a última página ficaria quase vazia */
async function gerar(X, qual, aperto = false) {
  const F = FORMATOS[qual], { W, H } = F, L = (W - 2 * F.margem - F.vao * (F.colunas - 1)) / F.colunas, FIM = H - 34, DUAS = F.colunas === 2;
  const doc = new raiz.jspdf.jsPDF({ unit: 'pt', format: [W, H], orientation: W > H ? 'l' : 'p', compress: true });
  const A = raiz.SININT_ASSETS, N = raiz.GATINHOS_NUNITO, K = raiz.SININT_MARCA;
  [['Fredoka.ttf', A.fredoka, 'Fredoka'], ['Nunito.ttf', N.bold, 'Nunito'], ['NunitoX.ttf', N.extra, 'NunitoX']].forEach(([a, d, f]) => { doc.addFileToVFS(a, d); doc.addFont(a, f, 'normal'); });
  doc.setProperties({ title: X.nome + (X.sub ? ' · ' + X.sub : ''), author: 'Sinint amigurumis' }); doc.setLanguage('pt-BR');
  const marca = {};
  for (const [k, s, h] of [['logo', K.principal, 420], ['flor', K.flor, 80]]) { const v = /viewBox="([\d.\-]+) ([\d.\-]+) ([\d.]+) ([\d.]+)"/.exec(s).slice(3).map(Number), c = tela(h * v[0] / v[1], h); c.getContext('2d').drawImage(await abre('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)), 0, 0, c.width, c.height); marca[k] = { src: c.toDataURL(), r: v[0] / v[1] }; }

  /* ---------- traço: cada função desenha no PDF e na prévia ---------- */
  const paginas = [[]], svg = s => paginas[paginas.length - 1].push(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); let ids = 0;
  const larg = (s, f, t) => { doc.setFont(f, 'normal'); doc.setFontSize(t); return doc.getTextWidth(String(s)); };
  const cabeEm = (s, f, t, w) => Math.min(t, t * w / Math.max(w, larg(s, f, t)));             /* maior tamanho até t em que o texto cabe em w */
  const quebra = (s, f, t, w) => { larg('', f, t); return doc.splitTextToSize(String(s), w); };
  const texto = (s, x, y, f, t, o = {}) => { larg('', f, t); doc.setTextColor(o.cor || COR.vinho); doc.text(String(s), x, y, { align: o.a || 'left' }); svg(`<text x="${x}" y="${y}" font-family="${f}" font-size="${t}" fill="${o.cor || COR.vinho}" text-anchor="${{ center: 'middle', right: 'end' }[o.a] || 'start'}">${esc(s)}</text>`); };
  const caixa = (x, y, w, h, r, cor) => { doc.setFillColor(cor); doc.roundedRect(x, y, w, h, r, r, 'F'); svg(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${cor}"/>`); };
  const circulo = (x, y, r, cor, borda) => { doc.setFillColor(cor); if (borda) { doc.setDrawColor(borda); doc.setLineWidth(1); } doc.circle(x, y, r, borda ? 'FD' : 'F'); svg(`<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"${borda ? ` stroke="${borda}"` : ''}/>`); };
  const risco = (x0, y0, x1, y1) => { doc.setDrawColor(COR.linha); doc.setLineWidth(1); doc.line(x0, y0, x1, y1); svg(`<path d="M${x0} ${y0}L${x1} ${y1}" stroke="${COR.linha}"/>`); };
  const imagem = (src, x, y, w, h) => { doc.addImage(src, /^data:image\/jpe/.test(src) ? 'JPEG' : 'PNG', x, y, w, h, src.length + src.slice(-60), 'FAST'); svg(`<image href="${src}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`); };
  const encaixa = (im, x, y, w, h) => { const k = Math.min(w / im.w, h / im.h); imagem(im.src, x + (w - im.w * k) / 2, y + (h - im.h * k) / 2, im.w * k, im.h * k); };
  const redonda = (src, x, y, r) => { doc.saveGraphicsState(); doc.circle(x, y, r, null); doc.clip(); doc.discardPath(); doc.addImage(src, 'JPEG', x - r, y - r, 2 * r, 2 * r, src.length + src.slice(-60), 'FAST'); doc.restoreGraphicsState(); const i = 'r' + qual + (++ids); svg(`<clipPath id="${i}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><image href="${src}" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#${i})"/>`); };

  /* ---------- páginas e colunas. M: começo da coluna atual; y: posição vertical ---------- */
  let M = F.margem, col = 0, y = 0, arteAte = -1;
  function nova() {                                                                     /* próxima coluna ou próxima página */
    arteAte = -1;
    if (DUAS && paginas.length > 1 && col === 0) { col = 1; M = F.margem + L + F.vao; y = F.topo; return; }
    col = 0; M = F.margem; doc.addPage([W, H], W > H ? 'l' : 'p'); paginas.push([]); caixa(0, 0, W, H, 0, COR.papel);
    /* o crédito nunca encolhe: se os dois não cabem, fica só ele */
    const junto = X.nome + ' · ' + X.credito, pe = larg(junto, 'Nunito', 10.5) <= W - 2 * F.margem - 40 ? junto : X.credito, n = String(paginas.length); texto(pe, M, H - 14, 'Nunito', cabeEm(pe, 'Nunito', 10.5, W - 2 * F.margem - 40), { cor: COR.recado }); texto(n, W - F.margem, H - 14, 'NunitoX', 10.5, { a: 'right', cor: COR.recado });
    if (DUAS) risco(W / 2, F.topo + 4, W / 2, FIM); y = F.topo;
  }
  const cabe = h => { if (y + h > FIM) nova(); };
  const largura = q => q < arteAte ? L - F.arte - 8 : L;                                /* ao lado do desenho da peça sobra menos espaço */

  /* ---------- a carreira: rótulo | instrução e, LOGO DEPOIS dela, o total numa pílula ----------
     O total nunca vai para a borda direita da folha: no celular o olho perde a linha. */
  const AL = 22, DX = 71, COM_COR = X.cores.length > 1, cores = Object.fromEntries(X.cores.map(c => [c.sinal, c]));
  function medeEm(l, T, junto) {
    const X0 = M + DX, X1 = M + largura(y), its = [], esp = larg(' ', 'Nunito', T); let x = X0, n = 0;
    const poe = (tipo, v, w, colado = 0) => { if (x + w + colado > X1 && x > X0) { x = X0; n++; } its.push({ tipo, v, x, n, w }); x += w + (tipo === 'texto' ? esp : tipo === 'cor' ? 5 : 0); };
    l.partes.forEach((p, i) => {
      if (i) x += 3;
      /* cada pedaço entre vírgulas fica inteiro; um grupo ( ) × N só quebra se não couber sozinho */
      const ps = (p.texto.match(/(?:[BF]LO )?\([^)]*\)(?: × \d+)?,?|[^,;(]+[,;]?/g) || []).map(s => s.trim()).filter(Boolean).flatMap(s => larg(s, 'Nunito', T) <= X1 - X0 - 22 ? [s] : s.split(' '));
      if (COM_COR && p.cor != null) poe('cor', p.cor, 18, ps.length ? larg(ps[0], 'Nunito', T) + 5 : 0);
      ps.forEach(s => poe('texto', s, larg(s, 'Nunito', T)));
    });
    if (junto && its.length > 1) { const u = its[its.length - 1]; if (u.tipo === 'texto' && u.x > X0 && its[its.length - 2].tipo === 'texto') { n++; u.n = n; u.x = X0; x = X0 + u.w + esp; } }
    if (l.total !== '') { const s = `(${l.total})`; x += 2; poe('total', s, larg(s, 'NunitoX', 15.5) + 14); }
    const nt = l.nota ? quebra(l.nota, 'Nunito', 13.5, X1 - X0) : [];
    return { X0, T, its, nt, n, h: (n + 1) * AL + (aperto ? 6 : 10) + (nt.length ? nt.length * 17 + 2 : 0) };
  }
  /* o total não fica sozinho na linha de baixo: a letra diminui um pouco ou o último pedaço desce com ele */
  function mede(l) { for (const t of [17, 16.2, 15.4, 14.8]) { const m = medeEm(l, t), u = m.its[m.its.length - 1]; if (u.tipo !== 'total' || m.its.some(q => q !== u && q.n === u.n)) return m; } return medeEm(l, 17, true); }
  function linha(l) {
    const m = mede(l), lg = largura(y), wr = Math.min(63, Math.max(40, larg(l.rotulo, 'Fredoka', 15) + 14));
    caixa(M, y + 5, wr, 22, 8, COR.verde); texto(l.rotulo, M + wr / 2, y + 21, 'Fredoka', cabeEm(l.rotulo, 'Fredoka', 15, 56), { a: 'center' });
    m.its.forEach(q => { const b = y + 21.5 + q.n * AL;
      if (q.tipo === 'total') { caixa(q.x, b - 15.5, q.w, 20.5, 10, COR.rosa); texto(q.v, q.x + q.w / 2, b - .3, 'NunitoX', 15.5, { a: 'center' }); }
      else if (q.tipo === 'cor') bolinha(q.v, q.x + 9, b - 5.6, 9); else texto(q.v, q.x, b, 'Nunito', m.T); });
    m.nt.forEach((q, i) => texto(q, m.X0, y + 18 + (m.n + 1) * AL + i * 17, 'Nunito', 13.5, { cor: COR.recado }));
    y += m.h; risco(M, y, M + lg, y);
  }
  const bolinha = (k, x, yc, r) => { const c = cores[k], s = String(c.sinal), t = s.length > 1 ? r : r * 1.25; circulo(x, yc, r, c.cor, COR.borda); texto(s, x, yc + t * .36, 'NunitoX', t, { a: 'center', cor: sobre(c.cor) }); };

  /* ---------- blocos ---------- */
  function titulo(s, etiqueta, arte) {
    if (arte) { encaixa(arte, M + L - F.arte, y - 2, F.arte, F.arte); arteAte = y + F.arte; }
    const we = etiqueta ? larg(etiqueta, 'NunitoX', 13) + 18 : 0, t = cabeEm(s, 'Fredoka', 27, L - (we ? we + 12 : 0) - (arte ? F.arte + 6 : 0)); texto(s, M, y + 26, 'Fredoka', t);
    if (etiqueta) { const x = M + larg(s, 'Fredoka', t) + 10; caixa(x, y + 7, we, 22, 11, COR.rosa); texto(etiqueta, x + we / 2, y + 22.3, 'NunitoX', 13, { a: 'center' }); }
    y += 38;
  }
  const altCaixa = s => quebra(s, 'Nunito', 15, largura(y + 8) - 26).length * 19.5 + (aperto ? 18 : 23);
  function aviso(s, cor = COR.claro) { cabe(altCaixa(s)); y += aperto ? 6 : 8; const lg = largura(y), q = quebra(s, 'Nunito', 15, lg - 26), h = q.length * 19.5 + (aperto ? 12 : 15); caixa(M, y, lg, h, 12, cor); q.forEach((t, i) => texto(t, M + 13, y + (aperto ? 19.5 : 21) + i * 19.5, 'Nunito', 15)); y += h; }
  function item(s) { const q = quebra(s, 'Nunito', 15.5, L - 22), h = q.length * 20 + 6; cabe(h); imagem(marca.flor.src, M, y + 4, 15, 15 / marca.flor.r); q.forEach((t, i) => texto(t, M + 22, y + 17 + i * 20, 'Nunito', 15.5)); y += h; }

  /* ---------- 1 · capa ----------
     Com foto do amigurumi: a foto ocupa a guirlanda e o modelo 3D vai na bolinha.
     Foto pequena (lado menor que 600 px) ou foto.pequena = true: troca, a foto fica na bolinha.
     Sem foto: só o modelo 3D, sem bolinha. */
  {
    const c = F.capa, e = c.escala, R = 131 * e, ft = X.foto ? await quadrada(X.foto) : null, menor = ft && (X.foto.pequena ?? ft.lado < 600), bx = c.x + 104 * e, by = c.y + 94 * e, br = (menor ? 56 : 50) * e;
    const boneco = (x, y0, r) => { circulo(x, y0, r, COR.verde); if (X.capa) encaixa(X.capa, x - r * .8, y0 - r * .84, r * 1.6, r * 1.68); };
    caixa(0, 0, W, H, 0, COR.rosa); imagem(marca.logo.src, c.textoX - c.logoH * marca.logo.r / 2, c.logoY, c.logoH * marca.logo.r, c.logoH);
    circulo(c.x, c.y, R + 10 * e, COR.papel); ft && !menor ? redonda(ft.src, c.x, c.y, R) : boneco(c.x, c.y, R);
    imagem(K.guirlanda, c.x - 199 * e, c.y - 195 * e, 398 * e, 398 * e);
    if (ft) { circulo(bx, by, br + 6 * e, COR.papel); menor ? redonda(ft.src, bx, by, br) : boneco(bx, by, br); }
    if (menor) { const s = X.foto.legenda || 'foto original', t = 11.5 * (DUAS ? 1.2 : 1), w = larg(s, 'NunitoX', t) + 16, yq = by + br - 6 * e; caixa(bx - w / 2, yq, w, t * 1.75, t * .87, COR.papel); texto(s, bx, yq + t * 1.22, 'NunitoX', t, { a: 'center' }); }
    texto(X.nome, c.textoX, c.nomeY, 'Fredoka', cabeEm(X.nome, 'Fredoka', c.nomeT, c.textoL), { a: 'center' });
    if (X.sub) texto(X.sub, c.textoX, c.nomeY + c.subY, 'Nunito', cabeEm(X.sub, 'Nunito', c.subT, c.textoL), { a: 'center' });
    const q = X.etiquetas || []; if (q.length) { const vaos = 28 * q.length - 8, t = Math.min(c.chipT, c.chipT * (c.textoL - vaos) / q.reduce((a, s) => a + larg(s, 'NunitoX', c.chipT), 0)), ws = q.map(s => larg(s, 'NunitoX', t) + 20), yk = c.nomeY + c.chipY; let x = c.textoX - (ws.reduce((a, b) => a + b, 0) + 8 * (q.length - 1)) / 2; q.forEach((s, i) => { caixa(x, yk, ws[i], t * 2, t, COR.papel); texto(s, x + ws[i] / 2, yk + t * 1.35, 'NunitoX', t, { a: 'center' }); x += ws[i] + 8; }); }
    texto('@sinint.gurumis', c.textoX, c.pe - 18, 'NunitoX', c.peT, { a: 'center' }); quebra(X.credito, 'Nunito', c.peT, c.textoL).forEach((t, i) => texto(t, c.textoX, c.pe + i * (c.peT + 2), 'Nunito', c.peT, { a: 'center' }));
  }

  /* ---------- 2 · materiais, cores e abreviações ---------- */
  nova(); titulo('materiais');
  if (COM_COR) { X.cores.forEach(c => { const u = c.uso ? quebra(c.uso, 'Nunito', 13, L - 40) : [], h = Math.max(34, 22 + u.length * 16); cabe(h); bolinha(c.sinal, M + 14, y + 16, 13); texto(c.nome, M + 38, y + (u.length ? 15 : 21), 'Fredoka', cabeEm(c.nome, 'Fredoka', 16, L - 40)); u.forEach((s, i) => texto(s, M + 38, y + 31 + i * 16, 'Nunito', 13, { cor: COR.recado })); y += h + 4; }); y += 6; }
  else X.cores.forEach(c => item('Fio ' + c.nome));
  (X.materiais || []).forEach(item); y += 12;
  cabe(110); titulo('abreviações'); X.abreviacoes.forEach(([s, d]) => { const q = quebra(d, 'Nunito', 15.5, L - 74), h = q.length * 19 + 5; cabe(h); texto(s, M, y + 16, 'Fredoka', cabeEm(s, 'Fredoka', 15.5, 66)); q.forEach((t, i) => texto(t, M + 74, y + 16 + i * 19, 'Nunito', 15.5)); y += h; }); y += 4;
  if (X.metodo) aviso(X.metodo, COR.rosa);

  /* ---------- 3 · como fica: as vistas do modelo na mesma escala e as medidas ---------- */
  const vs = X.vistas || [];
  if (vs.length) {
    const nc = vs.length <= 3 ? vs.length : vs.length === 4 ? 2 : 3, w = (L - 8 * (nc - 1)) / nc, k = Math.min(...vs.map(v => Math.min((w - 14) / v.img.w, 300 / v.img.h))), h = Math.max(...vs.map(v => v.img.h * k)) + 46;
    /* se só o fim dos materiais passou para esta coluna, as vistas entram logo abaixo; senão, começam em outra */
    if (y > F.topo + (FIM - F.topo) * .3) nova(); else { y += 16; cabe(38 + Math.ceil(vs.length / nc) * (h + 8)); }
    titulo('como fica');
    vs.forEach((v, i) => { const f = Math.floor(i / nc), nf = Math.min(nc, vs.length - f * nc), x = M + (L - nf * w - 8 * (nf - 1)) / 2 + (i % nc) * (w + 8), y0 = y + f * (h + 8), a = v.img.w * k, b = v.img.h * k; caixa(x, y0, w, h, 14, i % 2 ? COR.claro : COR.verde); imagem(v.img.src, x + (w - a) / 2, y0 + 10 + h - 46 - b, a, b); texto(v.nome, x + w / 2, y0 + h - 12, 'Fredoka', cabeEm(v.nome, 'Fredoka', 15, w - 10), { a: 'center' }); });
    y += Math.ceil(vs.length / nc) * (h + 8) + 8;
  }
  if ((X.medidas || []).length) {
    cabe(130); titulo('medidas', 'aproximadas'); const w = (L - 8) / 2; X.medidas.forEach(([v, n], i) => { if (i % 2 === 0) cabe(58); const x = M + i % 2 * (w + 8); caixa(x, y, w, 52, 14, COR.claro); texto(v, x + w / 2, y + 24, 'Fredoka', cabeEm(v, 'Fredoka', 20, w - 16), { a: 'center' }); texto(n, x + w / 2, y + 42, 'Nunito', cabeEm(n, 'Nunito', 13, w - 14), { a: 'center' }); if (i % 2 || i === X.medidas.length - 1) y += 60; });
  }
  if (X.recado) { const q = quebra(X.recado, 'Nunito', 12, L); cabe(q.length * 15 + 8); q.forEach((s, i) => texto(s, M, y + 12 + i * 15, 'Nunito', 12, { cor: COR.recado })); y += q.length * 15 + 8; }

  /* ---------- 4 · gráficos (gato, cachorro, tapeçaria): cada um numa coluna, o maior possível ---------- */
  function grafico(g) { const ls = g.texto ? quebra(g.texto, 'Nunito', 15, L - 26).length * 19.5 + 23 : 0; let h = Math.min(FIM - F.topo - 38 - ls - 6, g.img.h * L / g.img.w); cabe(38 + h + ls); titulo(g.titulo, g.etiqueta); encaixa(g.img, M, y, L, h); y += h + 6; if (g.texto) aviso(g.texto); }
  if ((X.graficos || []).length) { if (!vs.length) nova(); X.graficos.forEach((g, i) => { if (i || vs.length) y += 16; grafico(g); }); }

  /* ---------- 5 · peças: seguidas, sem buraco; o título leva junto as primeiras carreiras ---------- */
  nova();
  X.pecas.forEach((p, k) => {
    if (y < arteAte) y = arteAte; arteAte = -1; if (k) y += aperto ? 14 : 20;
    const h0 = (p.inicio || []).reduce((a, s) => a + altCaixa(s), 0) + p.linhas.slice(0, 3).reduce((a, l) => a + mede(l).h, 0); if (y > F.topo && y + 38 + Math.max(h0, p.arte ? F.arte - 38 : 0) > FIM) nova();
    titulo(p.nome, p.vezes, p.arte);
    if ((p.inicio || []).length) { y -= 6; p.inicio.forEach(s => aviso(s)); y += 4; }
    p.linhas.forEach(l => { const d = l.depois || []; cabe(mede(l).h + d.reduce((a, s) => a + altCaixa(s), 0)); linha(l); d.forEach(s => aviso(s)); });
    (p.fim || []).forEach(s => aviso(s));
  });

  /* ---------- 6 · montagem ---------- */
  if (y < arteAte) y = arteAte; arteAte = -1;
  if ((X.montagem || []).length) { y += aperto ? 12 : 20; cabe(74); titulo('montagem'); X.montagem.forEach(item); }
  /* sobrou pouca coisa na última página: tenta de novo com menos espaço entre as linhas */
  if (!aperto && col === 0 && y < H * .35) { const b = await gerar(X, qual, true); if (b.paginas.length < paginas.length) return b; }
  return { doc, paginas: paginas.map(p => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${p.join('')}</svg>`) };
}
raiz.PdfModelo = { gerar, FORMATOS, COR };
})(globalThis);
