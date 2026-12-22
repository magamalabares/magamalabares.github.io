/* receita-pdf.js: a receita do corpo em PDF, no layout Sinint (../../assets/pdf-sinint.js).
   linhas: [{ peca, rotulo, cor, texto, rep, da, nota }], na ordem da tela; medidas: [[nome, valor, unidade]];
   fotos: { capa, frente, lado, costas, pecas: { id: imagem } }, cada uma { src, w, h } ou null. A contagem ja vem conferida.
   formato: 'retrato' ou 'paisagem' (layout Sinint), 'celular' ou 'computador' (compactos, ../../assets/pdf-modelo.js, com `foto` opcional na capa). */
(function (G) {
'use strict';
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const METODO = 'Trabalhe em espiral, sem fechar as carreiras, e marque o 1º ponto. Na troca de cor, a cor nova entra na última laçada do ponto anterior.';
const VISTAS = [['frente', 'frente'], ['lado', 'lado'], ['costas', 'costas']];
const inicio = p => p.ini.t === 'corr' ? `Comece com ${p.ini.n} correntinhas.` : p.ini.t === 'uniao' ? 'Continue a partir da 2ª perna.' : '';
const fim = p => (p.fim || []).map(f => (f.r ? f.r + ': ' : '') + f.t);
const montagem = (posicoes, rosto) => [...posicoes, ...(rosto.length ? [`Detalhes do rosto no modelo: ${G.PdfSinint.eLista(rosto)}.`] : [])];
const daAltura = (n, u) => u === '% da altura' ? n + ' em relação à altura' : n;
function abreviacoes(rec, linhas) {
  const tudo = [...linhas.map(x => x.texto), ...rec.pecas.flatMap(p => (p.fim || []).map(f => f.t)), ...linhas.map(x => x.nota || '')].join(' '), corr = rec.pecas.some(p => p.ini.t === 'corr') || /corr/.test(tudo);
  return [[/ am\b/.test(tudo), 'am', 'anel mágico'], [corr, 'corr', 'correntinha'], [true, 'pb', 'ponto baixo'], [/\bpbx\b/.test(tudo), 'pbx', 'ponto baixíssimo'], [/FLO/.test(tudo), 'FLO', 'somente na alça da frente'], [/aum/.test(tudo), 'aum', 'aumento (2 pb no mesmo ponto)'], [/dim/.test(tudo), 'dim', 'diminuição (2 pontos juntos)'],
    [/BLO/.test(tudo), 'BLO', 'somente na alça de trás'], [true, 'R', 'carreira'], [true, '( ) × N', 'repita o grupo N vezes'], [true, '(40)', 'total de pontos']].filter(x => x[0]).map(x => x.slice(1));
}
async function gerar({ rec, linhas, sub, medidas, posicoes, rosto, fotos, formato = 'retrato', foto = null }) {
  const deitado = formato === 'paisagem';
  const vezes = p => /^faça 2/.test(p.vezes) ? 2 : 1, conta = {}, onde = {}, tintas = {};
  /* só os fios usados nas carreiras ganham marcador, na ordem da lista de fios */
  linhas.forEach(x => { const p = rec.pecas.find(p => p.id === x.peca); conta[x.cor] = (conta[x.cor] || 0) + x.da * x.rep * vezes(p); (onde[x.cor] ||= new Set()).add(p.nome.toLowerCase()); });
  const usados = rec.cores.map((c, i) => i).filter(i => conta[i]);
  rec.cores.forEach((c, i) => { tintas[i] = { nome: c[0], cor: c[1], sinal: usados.includes(i) ? LETRAS[usados.indexOf(i)] : '' }; });
  const credito = rec.autora && !rec.propria ? 'uso pessoal · receita base de ' + rec.autora : 'uso pessoal';
  const materiais = rec.materiais || [`Olhos de ${rec.olhos.mm} mm`, 'Enchimento'], nota = `Medidas calculadas com pontos de ${String(rec.mm).replace('.', ',')} mm de largura.`;
  if (formato === 'celular' || formato === 'computador') return (await G.PdfModelo.gerar({
    nome: rec.nome, sub: sub || 'corpo de amigurumi', credito, foto, capa: fotos.capa, etiquetas: [`${medidas[0][1]} ${medidas[0][2]}`, `olhos ${String(rec.olhos.mm).replace('.', ',')} mm`],
    cores: usados.map(i => ({ sinal: tintas[i].sinal, nome: tintas[i].nome, cor: tintas[i].cor, uso: G.PdfSinint.eLista([...onde[i]]) })), materiais, abreviacoes: abreviacoes(rec, linhas), metodo: METODO,
    vistas: VISTAS.filter(v => fotos[v[0]]).map(([k, n]) => ({ nome: n, img: fotos[k] })), medidas: medidas.map(([n, v, u]) => [v + (u ? (u === '% da altura' ? '%' : ' ' + u) : ''), daAltura(n, u)]), recado: nota, graficos: [],
    pecas: rec.pecas.map(p => ({ nome: p.nome.toLowerCase(), vezes: p.vezes || '', arte: (fotos.pecas || {})[p.id] || null, inicio: [inicio(p)].filter(Boolean), fim: fim(p),
      linhas: linhas.filter(x => x.peca === p.id).map(x => ({ rotulo: x.rotulo.replace(/^R(\d+) a R(\d+)$/, 'R$1-$2'), partes: [{ cor: tintas[x.cor].sinal, texto: x.texto + (x.rep > 1 ? `, por ${x.rep} carreiras` : '') }], total: x.da, nota: x.nota || '' })) })),
    montagem: montagem(posicoes, rosto)
  }, formato)).doc;
  const P = await G.PdfSinint.criar({ nome: rec.nome, titulo: rec.nome + (sub ? ' · ' + sub : ''), credito, tintas, deitado });
  const { ESQ, LARG, COR } = P;

  /* 1 · capa */
  P.capa({ sub: sub || 'corpo de amigurumi', desenho: (xc, yc) => { if (fotos.capa) P.encaixa(fotos.capa, xc - 180, yc - 200, 360, 400); } });

  /* 2 · materiais e abreviacoes */
  P.pagina(); P.titulo('materiais e abreviações', null, 44); if (deitado) P.colunas(2);
  P.materiais(usados.map(i => ({ chave: i, uso: P.eLista([...onde[i]]) })), materiais);
  if (deitado) P.quadro('método', METODO);
  P.abreviacoes(abreviacoes(rec, linhas));
  if (!deitado) P.quadro('método', METODO); P.colunas(1);

  /* 3 · medidas e vistas */
  P.pagina(); P.titulo('medidas', 'aproximadas');
  const lm = (LARG - 18 * (medidas.length - 1)) / medidas.length;
  medidas.forEach(([n, v, u], i) => { const x = ESQ + i * (lm + 18), s = v + (u ? ' ' + u.replace('% da altura', '%') : ''); P.caixa(x, P.y, lm, 84, 18, COR.branco, COR.linha); P.texto(s, x + lm / 2, P.y + 40, 'Fredoka', P.cabeEm(s, 'Fredoka', 26, lm - 20), { align: 'center' }); P.texto(daAltura(n, u), x + lm / 2, P.y + 64, 'Nunito', P.cabeEm(daAltura(n, u), 'Nunito', 14, lm - 16), { align: 'center' }); });
  P.y += 100; P.texto(nota, ESQ, P.y + 8, 'Nunito', 14); P.y += 28;
  const vs = VISTAS.filter(v => fotos[v[0]]), lv = (LARG - 18 * (vs.length - 1)) / Math.max(1, vs.length);
  /* a mesma escala nas três vistas */
  const esc = Math.min(...vs.map(v => Math.min((lv - 24) / fotos[v[0]].w, (deitado ? P.FIM - P.y - 72 : 448) / fotos[v[0]].h))), hv = Math.max(...vs.map(v => fotos[v[0]].h * esc)) + 72;
  vs.forEach(([k, n], i) => { const x = ESQ + i * (lv + 18); P.caixa(x, P.y, lv, hv, 24, i % 2 ? COR.claro : COR.rosa); const f = fotos[k], w = f.w * esc, h = f.h * esc; P.imagem(f.src, x + (lv - w) / 2, P.y + hv - 52 - h, w, h); P.texto(n, x + lv / 2, P.y + hv - 18, 'Fredoka', 18, { align: 'center' }); });

  /* 4 · peças */
  P.pagina(); if (deitado) P.colunas(2);
  rec.pecas.forEach((p, k) => {
    if (k) P.y += 26;
    P.cabe(230); P.titulo(p.nome.toLowerCase(), p.vezes || null, 34);
    if (inicio(p)) P.nota(inicio(p));
    linhas.filter(x => x.peca === p.id).forEach(x => P.linha(x.rotulo, [{ cor: x.cor, texto: x.texto + (x.rep > 1 ? ` (${x.rep} carreiras)` : '') }], x.da, x.nota));
    fim(p).forEach(f => P.nota(f));
  });

  /* 5 · montagem */
  P.y += 26; P.cabe(220); P.titulo('montagem', null, 34); P.y += 4;
  P.lista(montagem(posicoes, rosto));
  return P.doc;
}
G.CorpinhosPDF = { gerar };
})(window);
