/* arquivos.js: le e confere os arquivos de receitas e versoes, junta com o que ja esta guardado e escreve o arquivo
   de versoes. Sem DOM. Nada daqui apaga nem troca: o que ja existe com outro conteudo volta como "duvida". */
(function (G) {
'use strict';
const ORDEM = ['perna', 'corpo', 'cabeca', 'braco', 'orelha'], NOMES = { perna: 'as pernas', corpo: 'o corpo', braco: 'os braços' };
const ID = /^[\w-]{1,60}$/, clone = o => JSON.parse(JSON.stringify(o));
const cai = m => { throw Error(m); };
const numero = (v, a, b, o) => typeof v === 'number' && v >= a && v <= b ? v : cai(o + ' tem um valor inválido');
const inteiro = (v, a, b, o) => Number.isInteger(numero(v, a, b, o)) ? v : cai(o + ' tem um valor inválido');
const texto = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const ident = (v, o) => ID.test(v) ? String(v) : cai(o + ' está sem identificação');

/* devolve a receita limpa, sempre com os campos na mesma ordem, ou joga um erro em portugues */
function confereReceita(r) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.pecas)) cai('não tem as peças de uma receita');
  const s = { id: ident(r.id, 'a receita'), nome: texto(r.nome, 60) || 'receita sem nome' };
  if (texto(r.autora, 60)) s.autora = texto(r.autora, 60);
  if (r.propria) s.propria = true;
  s.mm = numero(r.mm, .5, 30, 'a largura do ponto');
  if (r.carr != null) s.carr = numero(r.carr, .5, 1.5, 'a altura da carreira');
  if (r.rosto && typeof r.rosto === 'object') { s.rosto = {}; ['cilios', 'sobr', 'blush', 'branco', 'reta'].forEach(k => { if (typeof r.rosto[k] === 'boolean') s.rosto[k] = r.rosto[k]; }); }
  if (s.rosto && r.rosto.nariz === true) s.rosto.nariz = true;/* blush tambem no nariz e nas palpebras */
  if (s.rosto && r.rosto.corSobr != null) s.rosto.corSobr = /^#[0-9a-f]{6}$/i.test(r.rosto.corSobr) ? r.rosto.corSobr.toLowerCase() : cai('a cor da sobrancelha é inválida');
  if (s.rosto && r.rosto.corNariz != null) s.rosto.corNariz = /^#[0-9a-f]{6}$/i.test(r.rosto.corNariz) ? r.rosto.corNariz.toLowerCase() : cai('a cor do nariz é inválida');
  if (s.rosto && r.rosto.brancoFora === true) s.rosto.brancoFora = true;
  const frases = (v, max) => (Array.isArray(v) ? v : []).map(x => texto(x, 400)).filter(Boolean).slice(0, max);
  ['materiais', 'montagem'].forEach(k => { const l = frases(r[k], 20); if (l.length) s[k] = l; });
  if (!Array.isArray(r.cores) || !r.cores.length || r.cores.length > 24) cai('não tem as cores dos fios');
  s.cores = r.cores.map((c, i) => Array.isArray(c) && /^#[0-9a-f]{6}$/i.test(c[1]) ? [texto(c[0], 18) || 'fio ' + (i + 1), c[1].toLowerCase()] : cai(`a cor do fio ${i + 1} é inválida`));

  const por = new Map(), ids = new Set();
  const linhaNova = id => { if (ids.has(id)) cai('tem duas carreiras com a mesma identificação'); ids.add(id); return id; };
  r.pecas.forEach(p => {
    const id = p && p.id;
    if (!ORDEM.includes(id)) cai(`tem uma peça desconhecida: “${texto(p && p.nome, 40) || id || 'sem nome'}”`);
    if (por.has(id)) cai(`tem a peça “${texto(p.nome, 40) || id}” duas vezes`);
    const ini = p.ini || {}, nome = texto(p.nome, 40) || id, q = { id, nome, vezes: texto(p.vezes, 40) }, onde = `o começo da peça “${nome}”`;
    if (id === 'corpo') {
      if (ini.t !== 'uniao') cai(onde + ' tem um valor inválido');
      q.ini = { t: 'uniao', n: inteiro(ini.n, 0, 30, onde), id: linhaNova(ident(ini.id, 'a união das pernas')), cor: ini.cor == null ? 0 : inteiro(ini.cor, 0, s.cores.length - 1, 'a cor da união') };
      if (ini.antes) q.ini.antes = inteiro(ini.antes, 1, 100, onde);
      if (texto(ini.nota, 400)) q.ini.nota = texto(ini.nota, 400);
    } else if (ini.t === 'corr' && id !== 'orelha') q.ini = { t: 'corr', n: inteiro(ini.n, 3, 60, onde) };
    else if (ini.t === 'am') q.ini = { t: 'am' };
    else cai(onde + ' tem um valor inválido');
    if (!Array.isArray(p.R) || !p.R.length || p.R.length > 400) cai(`a peça “${nome}” não tem carreiras`);
    if (id === 'orelha' && p.R.length > 1) cai('a orelha só pode ter uma carreira');
    q.R = p.R.map((w, i) => {
      const o = `a carreira ${i + 1} da peça “${nome}”`; if (!w || typeof w.t !== 'string' || !w.t.trim() || w.t.length > 600) cai(o + ' está vazia ou é inválida');
      const x = { id: linhaNova(ident(w.id, o)), t: w.t.trim(), rep: w.rep == null ? 1 : inteiro(w.rep, 1, 200, o), cor: w.cor == null ? 0 : inteiro(w.cor, 0, s.cores.length - 1, 'a cor d' + o) };
      if (texto(w.nota, 400)) x.nota = texto(w.nota, 400);
      if (w.aba) x.aba = w.aba === 'pbx' ? 'pbx' : true;
      return x;
    });
    if (id === 'cabeca' || Array.isArray(p.dentro)) q.dentro = (Array.isArray(p.dentro) ? p.dentro : []).filter(d => q.R.some(w => w.id === d));
    if (q.dentro && q.dentro.length === q.R.length) cai(`a peça “${nome}” está inteira na parte interna`);
    if (p.fecha === 'ponta' || p.fecha === 'reta') q.fecha = p.fecha;
    if (p.oco) q.oco = true;
    if (id === 'cabeca' && p.sentido === 'cima') q.sentido = 'cima';
    if (id === 'cabeca' && p.redonda) q.redonda = numero(p.redonda, 0, 1, 'o arredondado da cabeça');
    if (id === 'cabeca' && p.entra != null) q.entra = inteiro(p.entra, 0, 60, 'a parte do pescoço dentro da cabeça');
    if (id === 'orelha' && p.dist != null) q.dist = numero(p.dist, 0, 30, 'a distância das orelhas');
    if (id === 'orelha' && p.desce) q.desce = numero(p.desce, -10, 10, 'a altura das orelhas');
    /* passos escritos depois da última carreira: fechamento, borda. Não entram na conta */
    const fim = (Array.isArray(p.fim) ? p.fim : []).slice(0, 10).map(f => ({ r: texto(f && f.r, 12), t: texto(f && f.t, 400) })).filter(f => f.t); if (fim.length) q.fim = fim;
    if (['solto', 'arame', 'curto', 'caido'].includes(p.pose)) q.pose = p.pose;
    por.set(id, q);
  });
  for (const k in NOMES) if (!por.has(k)) cai('não tem ' + NOMES[k]);
  s.pecas = ORDEM.filter(k => por.has(k)).map(k => por.get(k));
  const ref = (o, q) => { if (!o || !ID.test(o.l)) cai(q + ' não têm posição definida'); return { l: String(o.l), k: inteiro(o.k, 1, 200, 'o lugar d' + q) }; };
  s.braco = ref(r.braco, 'os braços');
  const o = r.olhos || {};
  s.olhos = { ref: ref(o.ref, 'os olhos'), dist: numero(o.dist, .5, 60, 'a distância dos olhos'), mm: numero(o.mm, 1, 60, 'o tamanho dos olhos') };
  if (r.sobr) s.sobr = { alt: numero(r.sobr.alt, 0, 20, 'a altura da sobrancelha'), desce: numero(r.sobr.desce, -10, 10, 'a sobrancelha'), meio: numero(r.sobr.meio, 0, 40, 'a sobrancelha'), larg: numero(r.sobr.larg, .5, 20, 'a sobrancelha') };
  if (Array.isArray(r.blush)) s.blush = r.blush.slice(0, 20).map(b => { const o = 'uma mancha do blush', f = numero(b && b.f, 0, 1, o); return b.peca ? { peca: ORDEM.includes(b.peca) ? b.peca : cai(o + ' está em uma peça desconhecida'), de: inteiro(b.de, 1, 400, o), ate: inteiro(b.ate, 1, 400, o), ...(b.frente ? { frente: true } : {}), f } : { r: numero(b.r, 1, 400, o), pt: numero(b.pt, 0, 60, o), alt: numero(b.alt, .1, 20, o), larg: numero(b.larg, .1, 20, o), f }; });
  if (r.nariz) s.nariz = numero(r.nariz, -20, 20, 'o lugar do nariz');
  /* se a conta fecha, a forma tem de sair inteira */
  const M = G.Motor, c = M.confere(s);
  if (c.L.reduce((a, x) => a + (x.da || 0) * (x.row.rep || 1), 0) > 30000) cai('tem mais de 30.000 pontos');
  if (c.ok) { let bom = false; try { bom = M.junta(s, c.L, M.forma(s, c.L)).pts.every(q => q.p.every(isFinite)); } catch (e) { /* cai logo abaixo */ } if (!bom) cai('não forma um corpo completo'); }
  return s;
}
function confereVersao(v) {
  if (!v || typeof v !== 'object') cai('é inválida');
  const receita = ident(v.receita, 'a receita desta versão'), s = { id: ident(v.id, 'a versão'), receita, nome: texto(v.nome, 40) || 'versão sem nome' };
  if (texto(v.descricao, 600)) s.descricao = texto(v.descricao, 600);
  s.rec = confereReceita(Object.assign({}, v.rec, { id: receita }));
  return s;
}
/* texto de um arquivo -> o que presta e a lista do que foi recusado */
function le(t) {
  const estranho = 'não é um arquivo de receitas nem de versões'; let d; try { d = JSON.parse(t); } catch (e) { cai(estranho); }
  const so = d && Array.isArray(d.pecas), R = so ? [d] : d && d.receitas, V = d && d.versoes, sai = { receitas: [], versoes: [], recusas: [] };
  if (!Array.isArray(R) && !Array.isArray(V)) cai(estranho);
  const passa = (l, f, q, para) => (Array.isArray(l) ? l : []).forEach(x => { try { para.push(f(x)); } catch (e) { sai.recusas.push(`${q} “${texto(x && x.nome, 40) || 'sem nome'}”: ${e.message}.`); } });
  passa(R, confereReceita, 'A receita', sai.receitas); passa(V, confereVersao, 'A versão', sai.versoes);
  return sai;
}

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b), COPIA = ' (do arquivo)';
/* compara o que chegou com o que ja existe. novas entram direto; duvidas (mesma id, outro conteudo) esperam resposta */
function compara(tem, chega) {
  const novas = [], duvidas = [], vistas = new Map(tem.map(x => [x.id, x])); let iguais = 0;
  chega.forEach(x => {
    const a = vistas.get(x.id);
    if (!a) { novas.push(x); vistas.set(x.id, x); }
    else if (igual(a, x) || tem.some(y => y.receita && y.receita === x.receita && y.nome === x.nome + COPIA && igual(y.rec, x.rec))) iguais++;
    else duvidas.push(x);
  });
  return { novas, duvidas, iguais };
}
const troca = (tem, l) => tem.map(x => l.find(y => y.id === x.id) || x);
const copias = (l, id) => l.map(x => Object.assign(clone(x), { id: id(), nome: x.nome + COPIA }));
const escreveVersoes = V => JSON.stringify({ formato: 'corpinhos-versoes-1', versoes: V }, null, 1);

G.Arquivos = { confereReceita, confereVersao, le, compara, troca, copias, escreveVersoes };
})(typeof window === 'undefined' ? globalThis : window);
