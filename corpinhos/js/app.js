/* app.js: a tela. Receitas em abas, versoes, comparar, boneco (desenho simples e 3D), carreiras, consertos, ajustes e arquivos.
   As contas e a forma sao do motor.js; o desenho, do cena.js; ler e conferir arquivos, do arquivos.js. */
(function () {
'use strict';
const M = Motor, $ = i => document.getElementById(i), clone = o => JSON.parse(JSON.stringify(o));
const el = (tag, a, ...filhos) => {
  const e = document.createElement(tag);
  for (const k in a || {}) {
    if (k === 'on') for (const x in a.on) e.addEventListener(x, a.on[x]);
    else if (k in e) e[k] = a[k];
    else e.setAttribute(k, a[k]);
  }
  filhos.flat().forEach(x => x != null && e.append(x));
  return e;
};
const botao = (texto, clique, a) => el('button', Object.assign({ type: 'button', className: 'co-botao', on: { click: clique } }, a), texto);
const cm = x => (x / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const virgula = x => String(x).replace('.', ',');

/* ---------- o que fica neste navegador ---------- */
const CH = 'mg-corpinhos-', memoria = new Map();/* se o navegador nao deixar guardar, vale so enquanto a pagina esta aberta */
function pega(k) { try { return JSON.parse(memoria.has(k) ? memoria.get(k) : localStorage.getItem(CH + k)); } catch (e) { return null; } }
function guarda(k, v) {
  const t = JSON.stringify(v);
  try { localStorage.setItem(CH + k, t); memoria.delete(k); } catch (e) { memoria.set(k, t); }
  $('naoguarda').hidden = !memoria.size;
}
const limpas = (l, f) => (Array.isArray(l) ? l : []).flatMap(x => { try { return [f(x)]; } catch (e) { return []; } });
const pares = k => { const l = pega(k); try { return new Map(Array.isArray(l) ? l : []); } catch (e) { return new Map(); } };

/* ---------- estado ---------- */
const EX = Arquivos.confereReceita(EXEMPLO);
let R = limpas(pega('receitas'), Arquivos.confereReceita), V = limpas(pega('versoes'), Arquivos.confereVersao);/* receitas abertas e versoes guardadas */
/* o exemplo some quando ha receitas, a nao ser que tenha versoes. Versao que chegou antes da receita tambem ganha aba */
function abas() {
  const l = R.map(r => ({ id: r.id, nome: r.nome, orig: r }));
  if (!R.some(r => r.id === EX.id) && (V.some(v => v.receita === EX.id) || !R.length && !V.length)) l.push({ id: EX.id, nome: EX.nome, orig: EX });
  V.forEach(v => { if (!l.some(a => a.id === v.receita)) l.push({ id: v.receita, nome: v.rec.nome, orig: null }); });
  return l;
}
const est = new Map(), rascunhos = pares('rascunhos');/* de cada aba: receita aberta, desfazer, refazer e a ultima forma que fechou */
function estado(id) {
  if (!est.has(id)) {
    const a = abas().find(a => a.id === id); let r = null;
    try { if (rascunhos.has(id)) r = Arquivos.confereReceita(rascunhos.get(id)); } catch (e) { /* rascunho estragado: abre a original */ }
    est.set(id, { rec: r && r.id === id ? r : clone(a.orig || V.find(v => v.receita === id).rec), volta: [], vai: [], ult: null });
  }
  return est.get(id);
}
let qual = pega('aba'); if (!abas().some(a => a.id === qual)) qual = abas()[0].id;
let E = estado(qual), rec = E.rec, conta = M.confere(rec), sel = null, anat = false, comp = false, iguais = false, novo = 1;
const orig = () => abas().find(a => a.id === qual).orig;
const peca = id => rec.pecas.find(p => p.id === id);
const novoId = () => 'n' + Date.now().toString(36) + (novo++);

/* versoes da receita aberta, com a original na frente */
const todas = () => [...(orig() ? [{ k: 'o', nome: 'original', rec: orig() }] : []), ...V.filter(v => v.receita === qual).map(v => ({ k: 'v:' + v.id, nome: v.nome, rec: v.rec }))];
const resumo = o => JSON.stringify([o.mm, o.carr, o.cores, o.olhos.ref.l, o.olhos.ref.k, o.olhos.dist, o.olhos.mm, o.braco.l, o.braco.k, o.nariz || 0, ...['cilios', 'sobr', 'blush', 'branco'].map(k => (o.rosto || {})[k] !== false), !!(o.rosto || {}).reta, o.pecas.map(p => [p.id, p.ini.n, p.ini.cor || 0, p.R.map(w => [w.t, w.rep, w.cor || 0])])]);
const mesma = (a, b) => resumo(a) === resumo(b);
/* a versao que esta na tela sem mudancas, ou null. E.k desempata quando duas sao iguais */
function aberta() { const l = todas().filter(x => mesma(x.rec, rec)); return l.find(x => x.k === E.k) || l[0] || null; }

/* ---------- palco: o desenho simples entra primeiro; o 3D so toma o lugar depois de provar que desenhou ---------- */
const vista = { rx: .1, ry: .32, d: 120, o: [0, 0, 0], zoom: 1 };
let cv = $('tela'), cena = null, quer3 = location.hash !== '#simples', figs = [], atual = null, quadro = 0;/* figs = bonecos na cena; atual = o que esta sendo editado */

function enquadra(c) {
  if (!figs.length) return;
  let esq = 1e9, dir = -1e9, ma = 0;
  figs.forEach(f => { const l = f.lugar, m = f.J.med; esq = Math.min(esq, l.x - m.larg / 2 * l.e); dir = Math.max(dir, l.x + m.larg / 2 * l.e); ma = Math.max(ma, m.alt * l.e); });
  const varios = figs.length > 1, topo = (conta.ok ? 0 : ma * 40 / Math.max(120, c.clientHeight - 40)) + (varios ? 3 : 0);/* lugar da faixa de aviso e dos nomes */
  vista.o = [(esq + dir) / 2, (ma + topo) / 2, 0]; vista.alt = Math.max(ma, (dir - esq) * .8);
  const asp = c.clientWidth / Math.max(1, c.clientHeight), t = Math.tan(11 * Math.PI / 180);
  vista.d = Math.max((ma + topo + 4) / 2 / t, (dir - esq + 3) / 2 / t / asp) * 1.04 / vista.zoom + 6;
}
/* comparando, cada boneco gira no proprio lugar e a camera fica de frente */
function mostra(c, tela) {
  enquadra(tela); const varios = figs.length > 1;
  figs.forEach(f => f.b.gira(varios ? -vista.ry : 0)); c.ver(varios ? Object.assign({}, vista, { ry: 0 }) : vista);
}
function desenhaCena() { if (!cena) return; mostra(cena, cv); rotulos(); }
/* o nome de cada um fica em cima da cabeca dele */
function rotulos() {
  const c = $('nomes'), larg = cv.clientWidth / Math.max(1, figs.length); c.hidden = figs.length < 2; if (c.hidden) return;
  [...c.children].forEach((e, i) => {
    const l = figs[i].lugar, p = cena.tela([l.x, figs[i].J.med.alt * l.e + 1.2, 0]);
    e.style.maxWidth = Math.max(60, larg - 6) + 'px'; e.style.left = p[0] + 'px'; e.style.top = Math.max(conta.ok ? 4 : 44, p[1] - e.offsetHeight) + 'px';
  });
}
function redesenha() { if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; desenhaCena(); }); }

/* poe os bonecos numa cena; devolve o que esta sendo editado */
function povoa(c) {
  let a = null;
  figs.forEach(f => { f.b = c.boneco(f.J, f.lugar, f.rec.cores, f.rec.mm, f.rec.olhos.mm, Object.assign({}, f.rec.rosto, { anat })); if (f.atual) a = f.b; });
  if (a) a.pinta(sel && (q => q.li === sel));
  return a;
}
function telaNova() { const n = el('canvas', { role: 'img', 'aria-label': cv.getAttribute('aria-label') }); return n; }
function poeTela(n) { cv.replaceWith(n); n.id = 'tela'; n.removeAttribute('style'); cv = n; gestos(n); }
function largaTres(n) { n.fim = true; const gl = n.getContext('webgl2') || n.getContext('webgl'), x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }

function paraSimples() {
  const antes = cv, era3 = cena && cena.tipo === '3d', n = telaNova();
  poeTela(n); cena = CenaSimples(n); atual = povoa(cena); desenhaCena();
  if (era3) largaTres(antes);
  $('troca').textContent = 'ver em 3D';
}
/* le algumas linhas do quadro: tem de haver boneco, e com mais de um tom */
function desenhou(n) {
  const gl = n.getContext('webgl2') || n.getContext('webgl'), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * 4), tons = new Set();
  let cheio = 0;
  if (gl.isContextLost()) return false;
  for (let k = 1; k < 16; k++) {
    gl.readPixels(0, Math.floor(h * k / 16), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
    for (let i = 0; i < w * 4; i += 4) if (b[i + 3] > 200) { cheio++; tons.add(b[i] >> 4); }
  }
  return cheio > w * .3 && tons.size > 2;
}
function paraTres() {
  if (!figs.length || (cena && cena.tipo === '3d')) return;
  $('sem3d').hidden = true;
  const n = telaNova(), aqui = cena, antes = atual;
  n.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;width:' + cv.clientWidth + 'px;height:' + cv.clientHeight + 'px';
  $('palco').append(n);
  n.addEventListener('webglcontextlost', e => { e.preventDefault(); if (n.fim || cv !== n) return; quer3 = false; paraSimples(); $('sem3d').hidden = false; });
  try {
    if (typeof THREE === 'undefined') throw Error('three.js não carregou');
    const c = Cena(n);
    atual = povoa(c); mostra(c, n);
    if (!desenhou(n)) throw Error('o 3D ligou, mas saiu em branco');
    cena = c; poeTela(n); desenhaCena();
    $('troca').textContent = 'ver em 2D';
  } catch (e) {
    console.warn('3D: ' + (e && e.message || e));
    n.remove(); largaTres(n);
    cena = aqui; paraSimples();
    $('sem3d').hidden = false; quer3 = false;
  }
}
$('troca').onclick = () => { quer3 = cena.tipo !== '3d'; if (quer3) paraTres(); else { $('sem3d').hidden = true; paraSimples(); } };

/* girar com um dedo, zoom com dois ou com a roda, tocar escolhe a carreira */
function gestos(c) {
  const dedos = new Map(); let anda = 0, pinca = false;
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size === 1) { anda = 0; pinca = false; } });
  c.addEventListener('pointermove', e => {
    const a = dedos.get(e.pointerId); if (!a) return;
    const n = [e.clientX, e.clientY];
    if (dedos.size === 2) {
      const o = [...dedos].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(n[0] - o[0], n[1] - o[1]);
      zoom(d1 / (d0 || 1)); pinca = true;
    } else {
      vista.ry -= (n[0] - a[0]) * .009; vista.rx = Math.max(-1.4, Math.min(1.4, vista.rx + (n[1] - a[1]) * .009));
      anda += Math.abs(n[0] - a[0]) + Math.abs(n[1] - a[1]);
    }
    dedos.set(e.pointerId, n); redesenha();
  });
  const solta = e => { if (!dedos.delete(e.pointerId)) return; if (e.type === 'pointerup' && anda < 6 && !pinca) toca(e); };
  c.addEventListener('pointerup', solta); c.addEventListener('pointercancel', solta);
  c.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0012)); redesenha(); }, { passive: false });
  function zoom(f) { vista.zoom = Math.max(.6, Math.min(4, vista.zoom * f)); }
}
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { [vista.rx, vista.ry] = b.dataset.v.split(',').map(Number); vista.zoom = 1; redesenha(); });

/* o ponto embaixo do dedo: o mais perto do toque, entre os da frente */
function acha(e) {
  if (!atual) return null;
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, g = atual.lugar, giro = figs.length > 1 ? -vista.ry : 0, co = Math.cos(giro), si = Math.sin(giro), vira = p => [p[0] * co + p[2] * si, p[1], p[2] * co - p[0] * si], perto = [];
  atual.ps.forEach(q => {
    const P = vira(q.p), N = vira(q.n), p = [P[0] * g.e + g.x, P[1] * g.e + g.y, P[2] * g.e], d = cena.perto(p);
    if (d[0] * N[0] + d[1] * N[1] + d[2] * N[2] < 0) return;
    const s = cena.tela(p), l = Math.hypot(s[0] - x, s[1] - y);
    if (l < 26) perto.push([Math.hypot(...d), l, q]);
  });
  if (!perto.length) return null;
  const f = Math.min(...perto.map(c => c[0]));
  return perto.filter(c => c[0] < f + 4).sort((a, b) => a[1] - b[1])[0][2];
}
function toca(e) { const q = acha(e); seleciona(q ? q.li : null, true); if (q) $('qual').textContent = conta1(q); }
function conta1(q) {
  const pais = q.pais.map(i => atual.J.pts[i]).filter(p => p.i), onde = q.i ? `R${q.r}, ponto ${q.i} de ${q.de}: ` : '';
  if (q.op === 'aum') return onde + `aumento, ${q.j < 0 ? '1º' : '2º'} dos 2 pontos que saem do ${pais[0] ? `ponto ${pais[0].i} da R${pais[0].r}` : 'mesmo ponto'}`;
  if (q.op === 'dim') return onde + `diminuição que une os pontos ${pais.map(p => p.i).join(' e ')} da R${pais[0] ? pais[0].r : q.r - 1}`;
  return onde + 'ponto baixo' + (pais[0] ? `, sobre o ponto ${pais[0].i} da R${pais[0].r}` : '');
}
const palcoFim = () => innerWidth < 900 ? $('palco').getBoundingClientRect().bottom : 16;
function seleciona(id, rola) {
  sel = id; $('qual').textContent = '';
  if (atual) atual.pinta(sel && (q => q.li === sel));
  redesenha(); ancorado(id && `[data-l="${id}"]`, desenhaLista);
  const li = rola && id && document.querySelector(`[data-l="${id}"]`); if (!li) return;
  const r = li.getBoundingClientRect();
  if (r.top < palcoFim() + 8 || r.bottom > innerHeight) scrollBy({ top: r.top - palcoFim() - 14, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
$('anat').onclick = () => { anat = !anat; $('anat').setAttribute('aria-pressed', String(anat)); $('chave').hidden = !anat; figs.forEach(f => { f.b.anat = anat; f.b.pinta(f.atual && sel && (q => q.li === sel)); }); redesenha(); };

/* ---------- forma ---------- */
const molda = (r, c) => M.junta(r, c.L, M.forma(r, c.L));
const pontos = (r, c) => c.L.reduce((a, x) => a + x.da * (x.uniao ? 1 : x.row.rep + (x.row.aba ? 1 : 0)) * (/^faça 2/.test(r.pecas.find(p => p.id === x.peca).vezes) ? 2 : 1), 0);
const formas = new Map();/* as ultimas formas prontas, para nao refazer as que so estao na comparacao */
function forma(r) {
  const k = JSON.stringify(r); let f = formas.get(k);
  if (!f) { const c = M.confere(r); f = c.ok ? { rec: JSON.parse(k), c, J: molda(r, c) } : null; }
  formas.delete(k); formas.set(k, f); if (formas.size > 14) formas.delete(formas.keys().next().value);
  return f;
}
function refaz() {
  let falhou = false;
  if (conta.ok) try { E.ult = forma(rec); } catch (e) { console.error(e); falhou = true; }
  $('fechou').hidden = conta.ok && !falhou;
  $('fechou').textContent = falhou ? 'não foi possível gerar esta forma' : conta.ok ? '' : E.ult ? 'há erro na contagem; o modelo mostra a última versão correta' : 'há erro na contagem desta versão';
  const l = E.ult ? [Object.assign({}, E.ult, { nome: (aberta() || { nome: 'não salva' }).nome, atual: true })] : [];
  if (comp && l.length) l.unshift(...escolhidas().filter(x => !mesma(x.rec, rec) && serve(x)).slice(0, 3).map(x => Object.assign({}, forma(x.rec), { nome: x.nome })));
  figs.forEach(f => f.b && f.b.fora());
  let x = 0;
  l.forEach((f, i) => {
    const e = iguais && !f.atual ? E.ult.J.med.alt / f.J.med.alt : f.rec.mm / E.ult.rec.mm, w = f.J.med.larg * e;
    if (i) x += w / 2 + 1.6;
    f.lugar = { x, y: -f.J.med.mi * e, e }; x += w / 2;
  });
  figs = l; atual = null;
  $('nomes').replaceChildren(...figs.map(f => el('span', {}, f.nome)));
  if (cena) { atual = povoa(cena); if (quer3 && cena.tipo === '2d' && figs.length) setTimeout(paraTres, 60); redesenha(); }
  tabela();
  if (!E.ult) { $('medidas').replaceChildren(); return; }
  const o = orig(); let b = null; try { b = o && forma(o); } catch (e) { /* sem a original, so nao diz o que mudou */ }
  const antes = b && medidas(b.rec, b.c, b.J);
  $('medidas').replaceChildren(...medidas(E.ult.rec, E.ult.c, E.ult.J).map(([n, v, u], i) => el('div', {}, el('dt', {}, n), el('dd', {}, el('b', {}, v), ' ' + u, antes && v !== antes[i][1] ? el('small', {}, 'original: ' + antes[i][1]) : null))));
}
const medidas = (r, c, J) => [['altura', cm(J.med.alt * r.mm), 'cm'], ['largura', cm(J.med.larg * r.mm), 'cm'], ['cabeça', Math.round(J.med.cabAlt / J.med.alt * 100) + '', '% da altura'], ['pontos', pontos(r, c).toLocaleString('pt-BR'), '']];

/* ---------- mudar, com desfazer ---------- */
function muda(f) { E.volta.push(JSON.stringify(rec)); if (E.volta.length > 80) E.volta.shift(); E.vai = []; f(); depois(); }
function depois() {
  E.rec = rec; rascunhos.set(qual, rec); guarda('rascunhos', [...rascunhos]);
  conta = M.confere(rec); if (sel && !conta.L.some(x => x.row.id === sel)) sel = null;
  $('qual').textContent = ''; refaz(); desenha();
}
function anda(de, para) { if (!E[de].length) return; E[para].push(JSON.stringify(rec)); rec = JSON.parse(E[de].pop()); depois(); }
$('desfaz').onclick = () => anda('volta', 'vai'); $('refazer').onclick = () => anda('vai', 'volta');
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'z' || e.target.matches('input[type=text],textarea:not([readonly])')) return;
  e.preventDefault(); if (document.querySelector('dialog[open]')) return;
  if (e.shiftKey) anda('vai', 'volta'); else anda('volta', 'vai');
});

/* uma carreira nova ao lado de outra que fica dentro da cabeca tambem fica dentro */
function poeDepois(p, w, n) { p.R.splice(p.R.indexOf(w) + 1, 0, n); if (p.dentro && p.dentro.includes(w.id)) p.dentro.push(n.id); }
/* aumento ou diminuicao numa carreira repetida: vale para a 1a, e as outras seguem retas com os pontos novos */
function troca(p, w, t) {
  w.t = t; if (w.rep < 2) return;
  let z; try { z = M.ler(t); } catch (e) { return; }
  if (z.usa === z.da) return;
  const n = { id: novoId(), t: z.da + ' pb', rep: w.rep - 1, cor: w.cor };
  poeDepois(p, w, n); [rec.braco, rec.olhos.ref].forEach(r => { if (r.l === w.id && r.k > 1) { r.l = n.id; r.k--; } }); w.rep = 1;
}
/* olhos e bracos presos numa carreira apagada passam para a vizinha */
function apaga(p, w) {
  const i = p.R.indexOf(w), z = p.R[i - 1];
  [rec.braco, rec.olhos.ref].forEach(r => { if (r.l === w.id) { r.l = z.id; r.k = z.rep; } });
  if (p.dentro) p.dentro = p.dentro.filter(d => d !== w.id);
  p.R.splice(i, 1);
}
/* leva a mudanca: cada carreira quebrada passa a usar os pontos que tem, com os aumentos e diminuicoes dela.
   Trabalha numa copia e so devolve se o resultado tiver menos erros */
function levar(pid) {
  const r = clone(rec), erros = c => c.L.filter(x => x.erro).length;
  try {
    for (let v = 0; v < 200; v++) {
      const x = M.confere(r).L.find(x => x.erro && x.conta && (x.peca === pid || pid === 'perna' && x.peca === 'corpo')); if (!x) break;
      const t = M.acompanha(x.row.t, x.tem); if (!t || t === x.row.t) return null;
      x.row.t = t;
    }
  } catch (e) { return null; }
  return erros(M.confere(r)) < erros(conta) ? r : null;
}
function conserto(x) {
  const b = [];
  if (x.conta) {
    const so = M.equilibra(x.tem, x.da, x.blo);
    if (so && so !== x.row.t) b.push(botao(`corrigir somente esta carreira: ${so} (${x.da})`, () => muda(() => x.row.t = so), { 'data-k': 'so-' + x.row.id }));
    const r = levar(x.peca);
    if (r) { const l = M.confere(r).L.filter(z => z.peca === (x.peca === 'perna' ? 'corpo' : x.peca)); b.push(botao(`ajustar todas as carreiras seguintes (termina com ${l[l.length - 1].da})`, () => muda(() => rec = r), { 'data-k': 'fim-' + x.row.id })); }
  } else if (/repetir/.test(x.erro)) b.push(botao('remover a repetição', () => muda(() => x.row.rep = 1), { 'data-k': 'uma-' + x.row.id }));
  return el('div', { className: 'mg-alerta' }, el('p', {}, x.erro), b);
}

/* ---------- lista de carreiras ---------- */
const passo = (k, rot, val, f, menos, mais) => el('div', { className: 'co-passo', role: 'group', 'aria-label': rot }, el('span', {}, rot),
  botao('−', () => f(-1), { disabled: !!menos, 'aria-label': 'diminuir: ' + rot, 'data-k': k + '-' }), el('output', {}, val), botao('+', () => f(1), { disabled: !!mais, 'aria-label': 'aumentar: ' + rot, 'data-k': k + '+' }));
const cor = w => rec.cores[w.cor || 0] || rec.cores[0];
const bola = w => { const i = el('i', { className: 'co-bola', title: cor(w)[0] }); i.style.background = cor(w)[1]; return i; };
const paleta = w => el('div', { className: 'co-cores', role: 'group', 'aria-label': 'cor da carreira' }, rec.cores.map((c, i) => {
  const b = el('button', { type: 'button', 'aria-pressed': String((w.cor || 0) === i), 'aria-label': c[0], title: c[0], 'data-k': `cor${i}-${w.id}`, on: { click: () => muda(() => w.cor = i) } });
  b.style.setProperty('--c', c[1]); return b;
}));
const nome = x => x.de === x.ate ? 'R' + x.de : `R${x.de} a R${x.ate}`;
const uniao = x => x.row.n ? comCorr(x) : x.row.antes ? `${x.row.antes} pb na 2ª perna, ${x.tem} pb na 1ª perna, ${x.tem - x.row.antes} pb na 2ª perna` : `${x.tem} pb na 1ª perna, ${x.tem} pb na 2ª perna`;
const comCorr = x => `${x.tem} pb na 1ª perna, ${x.row.n} pb nas corr, ${x.tem} pb na 2ª perna, ${x.row.n} pb nas corr`;

function linha(x, antes) {
  const w = x.row, aberta = sel === w.id, o = antes && antes.get(w.id), marca = x.uniao || !antes ? '' : !o ? 'nova' : o.t !== w.t || o.rep !== w.rep ? 'alterada' : '';
  const texto = x.uniao ? 'união: ' + uniao(x) : w.t.replace(/ × /g, '\u00a0×\u00a0').replace(/(\d) (?=pb|aum|dim)/g, '$1\u00a0') + (w.rep > 1 ? ` · ${w.rep}\u00a0carreiras` : '');
  const li = el('li', { 'data-l': w.id, className: (aberta ? 'co-aberta ' : '') + (x.erro ? 'co-erro' : '') },
    el('button', { type: 'button', className: 'co-cab', 'aria-expanded': String(aberta), 'data-k': 'cab-' + w.id, on: { click: () => seleciona(aberta ? null : w.id) } },
      el('b', {}, nome(x)), el('span', {}, bola(w), texto, marca ? el('small', {}, marca) : null), el('em', {}, x.da != null ? `(${x.da})` : '')));
  if (x.erro) li.append(conserto(x));
  if (aberta) li.append(x.uniao
    ? el('div', { className: 'co-edita' }, passo('corr', 'correntinhas entre as pernas', w.n, d => muda(() => w.n += d), w.n <= 0, w.n >= 12), paleta(w), w.nota ? el('p', {}, w.nota) : null)
    : edita(x));
  return li;
}
function edita(x) {
  const w = x.row, p = peca(x.peca), primeira = p.R[0] === w, orelha = p.id === 'orelha', k = w.id;
  const inp = el('input', { type: 'text', value: w.t, autocomplete: 'off', spellcheck: false, 'aria-label': 'pontos da ' + nome(x), 'data-k': 't-' + k, autocapitalize: 'off' });
  const aplica = () => { const t = inp.value.trim().replace(/\s*[x*]\s*(\d)/g, ' × $1'); if (t && t !== w.t && inp.isConnected) muda(() => troca(p, w, t)); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') aplica(); });
  inp.addEventListener('change', aplica);
  const tecla = s => botao(s, () => {
    const i = inp.selectionStart ?? inp.value.length, a = inp.value.slice(0, i), b = inp.value.slice(inp.selectionEnd ?? i), t = (a && !/[\s(]$/.test(a) && !/[),]/.test(s) ? ' ' : '') + s + (s === ',' ? ' ' : '');
    inp.value = a + t + b; inp.focus(); inp.setSelectionRange(i + t.length, i + t.length); suja = true;
  });
  /* a tecla pronta nao tira o cursor do campo; ao sair dele, o texto vale mesmo sem o navegador avisar que mudou */
  let suja = false;
  const teclas = ['pb', 'aum', 'dim', '(', ')', '×', ',', 'BLO'].map(s => { const b = tecla(s); b.addEventListener('pointerdown', e => e.preventDefault()); return b; });
  inp.addEventListener('blur', () => { if (suja) { suja = false; aplica(); } });

  const fim = d => muda(() => { if (x.primeira) w.t = x.da + d + ' pb no am'; else troca(p, w, M.equilibra(x.tem, x.da + d, x.blo) || w.t); });
  const pode = d => x.primeira ? x.da + d >= 3 && x.da + d <= 16 : !!x.tem && x.da + d > 0 && !!M.equilibra(x.tem, x.da + d, x.blo);
  const corr = p.ini.t === 'corr', passos = [];
  if (orelha) passos.push(passo('fim' + k, 'pontos', x.da, d => muda(() => w.t = x.da + d + ' pb no am'), !(x.da > 3), !(x.da < 9)));
  else if (x.da != null && !(primeira && corr)) passos.push(passo('fim' + k, 'total de pontos', x.da, fim, !pode(-1), !pode(1)));
  if (primeira && corr) passos.push(passo('ini' + k, 'correntinhas iniciais', p.ini.n, d => muda(() => { p.ini.n += d; const m = p.ini.n - 3; w.t = `1 aum, ${m} pb, 1 aum, 1 aum, ${m} pb, 1 aum`; }), p.ini.n <= 4, p.ini.n >= 14));
  if (!primeira) passos.push(passo('rep' + k, 'repetições da carreira', w.rep + '×', d => muda(() => w.rep += d), w.rep <= 1, w.rep >= 40 || x.usa !== x.da));
  const acoes = orelha ? null : el('div', { className: 'co-barra' },
    botao('adicionar carreira depois', () => { const n = { id: novoId(), t: (x.da || x.tem) + ' pb', rep: 1, cor: w.cor }; muda(() => { poeDepois(p, w, n); sel = n.id; }); }, { 'data-k': 'nova-' + k }),
    primeira ? null : botao('excluir carreira', () => muda(() => { apaga(p, w); sel = null; }), { disabled: p.R.length < 3, 'data-k': 'apaga-' + k }));
  return el('div', { className: 'co-edita' }, inp, el('div', { className: 'co-teclas' }, teclas), el('div', { className: 'co-passos' }, passos), acoes, paleta(w), w.nota ? el('p', {}, w.nota) : null);
}
/* refaz um pedaco da tela sem perder o foco do teclado */
function refeita(lugar, filhos) {
  const f = document.activeElement, k = f && lugar.contains(f) && f.getAttribute('data-k');
  lugar.replaceChildren(...filhos);
  const n = k && lugar.querySelector(`[data-k="${k}"]`); if (n) n.focus({ preventScroll: true });
}
/* faz a mudanca e devolve o que esta em uso para a mesma altura da tela */
function ancorado(css, f) {
  const a = css && document.querySelector(css), y = a && a.getBoundingClientRect().top;
  f(); const b = a && document.querySelector(css); if (b) scrollBy(0, b.getBoundingClientRect().top - y);
}
const comeco = p => p.ini.t === 'corr' ? p.ini.n + ' correntinhas' : p.ini.t === 'uniao' ? 'continua a partir da 2ª perna' : '';
function desenhaLista() {
  const o = orig(), antes = o && new Map(o.pecas.flatMap(p => p.R.map(w => [w.id, w])));
  refeita($('lista'), [...rec.pecas.map(p => el('section', {}, el('h2', {}, p.nome, el('small', {}, [p.vezes, comeco(p)].filter(Boolean).join(' · '))), el('ol', {}, conta.L.filter(x => x.peca === p.id).map(x => linha(x, antes)), (p.fim || []).map(f => el('li', { className: 'co-fim' }, el('b', {}, f.r || 'fim'), el('span', {}, f.t)))))),
    ...[['materiais', rec.materiais], ['montagem', rec.montagem]].filter(x => x[1]).map(([n, l]) => el('section', {}, el('h2', {}, n), el('ul', { className: 'co-notas' }, l.map(t => el('li', {}, t)))))]);
}
/* digitar no campo e tocar direto num botao: sair do campo refaz a lista antes do clique chegar.
   O toque vai para o botao igual da lista nova */
let apertado = null;
$('lista').addEventListener('pointerdown', e => { const b = e.target.closest('button[data-k]'); apertado = b && { b, k: b.getAttribute('data-k'), r: b.getBoundingClientRect() }; });
addEventListener('pointerup', e => {
  const a = apertado; apertado = null;
  if (!a || a.b.isConnected || e.clientX < a.r.left || e.clientX > a.r.right || e.clientY < a.r.top || e.clientY > a.r.bottom) return;
  const n = $('lista').querySelector(`[data-k="${a.k}"]`); if (n && !n.disabled) n.click();
});

/* ---------- rosto, bracos, tamanho e fios ---------- */
const ROSTO = [['cilios', 'cílios'], ['sobr', 'sobrancelhas'], ['blush', 'blush'], ['branco', 'parte branca dos olhos']];
function ajustes() {
  const pr = peca('cabeca') ? 'cabeca' : 'corpo', L = conta.L, re = M.acha(L, rec.olhos.ref, pr), rb = M.acha(L, rec.braco, 'corpo'), o = rec.olhos;
  const tem = (r, pc) => !!M.refDe(L, r, pc) && !!M.refDe(L, r + 1, pc);
  refeita($('ajustes'), [
    passo('olho', 'olhos entre', `R${re} e R${re + 1}`, d => muda(() => o.ref = M.refDe(L, re + d, pr)), !tem(re - 1, pr), !tem(re + 1, pr)),
    passo('dist', 'pontos entre os olhos', virgula(o.dist), d => muda(() => o.dist += d * .5), o.dist <= 1, o.dist >= 16),
    passo('tam', 'tamanho dos olhos', o.mm + ' mm', d => muda(() => o.mm += d), o.mm <= 3, o.mm >= 24),
    passo('braco', 'braços entre', `R${rb} e R${rb + 1}`, d => muda(() => rec.braco = M.refDe(L, rb + d, 'corpo')), !tem(rb - 1, 'corpo'), !tem(rb + 1, 'corpo')),
    passo('mm', 'largura de 1 ponto', virgula(rec.mm.toFixed(1)) + ' mm', d => muda(() => rec.mm = Math.round(rec.mm * 10 + d) / 10), rec.mm <= 1.5, rec.mm >= 15)]);
  refeita($('rosto'), ROSTO.map(([k, t]) => { const on = (rec.rosto || {})[k] !== false; return botao(t, () => muda(() => rec.rosto = Object.assign({}, rec.rosto, { [k]: !on })), { 'aria-pressed': String(on), 'data-k': k }); }));
  refeita($('fios'), rec.cores.map((c, i) => {
    const a = el('input', { type: 'color', value: c[1], 'aria-label': 'cor do fio ' + c[0], 'data-k': 'hex' + i }), b = el('input', { type: 'text', value: c[0], maxLength: 18, 'aria-label': `nome do fio ${i + 1}`, 'data-k': 'fio' + i });
    a.addEventListener('change', () => { if (a.value !== c[1]) muda(() => rec.cores[i][1] = a.value); });
    b.addEventListener('change', () => { const n = b.value.trim() || 'fio ' + (i + 1); if (n !== c[0]) muda(() => rec.cores[i][0] = n); });
    return el('div', {}, a, b);
  }));
}
function desenha() {
  const f = document.activeElement, k = f && f.getAttribute && f.getAttribute('data-k');
  ancorado(k ? `[data-k="${k}"]` : sel && `[data-l="${sel}"]`, () => {
    $('desfaz').disabled = !E.volta.length; $('refazer').disabled = !E.vai.length;
    versoes(); painel(); desenhaLista(); ajustes();
  });
}

/* ---------- abas e versoes ---------- */
function desenhaAbas() {
  refeita($('abas'), abas().map(a => el('button', { type: 'button', role: 'tab', id: 'aba-' + a.id, 'aria-selected': String(a.id === qual), 'aria-controls': 'painel', tabIndex: a.id === qual ? 0 : -1, 'data-k': 'aba-' + a.id, on: { click: () => abreAba(a.id) } }, a.nome)));
  $('painel').setAttribute('aria-labelledby', 'aba-' + qual); aparece($('abas'), $('aba-' + qual));
  $('credito').textContent = rec.autora && !rec.propria ? `receita base de ${rec.autora}, para uso pessoal` : ''; $('credito').hidden = !$('credito').textContent;
  $('esquecer').hidden = !R.length && !V.length; $('dicaExemplo').hidden = !!R.length || qual !== EX.id; $('exportar').disabled = !V.length;
}
$('abas').addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], l = abas(); if (!d || l.length < 2) return;
  e.preventDefault(); const i = (l.findIndex(a => a.id === qual) + d + l.length) % l.length; abreAba(l[i].id); $('aba-' + l[i].id).focus();
});
function abreAba(id) {
  if (!abas().some(a => a.id === id)) id = abas()[0].id;
  if (id !== qual) { sel = null; vista.zoom = 1; }
  qual = id; E = estado(id); rec = E.rec; conta = M.confere(rec); guarda('aba', id); $('qual').textContent = '';
  if (sel && !conta.L.some(x => x.row.id === sel)) sel = null;
  desenhaAbas(); refaz(); desenha();
}
/* numa fila que rola para o lado, traz o escolhido para a vista */
function aparece(c, b) { if (b && (b.offsetLeft < c.scrollLeft || b.offsetLeft + b.offsetWidth > c.scrollLeft + c.clientWidth)) c.scrollLeft = b.offsetLeft - 20; }
function versoes() {
  const a = aberta(), c = $('versoes');
  if (a) E.k = a.k;
  refeita(c, todas().map(x => botao(x.nome, () => abreVersao(x), { 'aria-pressed': String(!!a && a.k === x.k), 'data-k': 'versao-' + x.k })));
  $('solta').hidden = !!a; $('renomear').hidden = $('apagar').hidden = !a || a.k === 'o'; $('exportar').disabled = !V.length;
  aparece(c, c.querySelector('[aria-pressed=true]'));
}
/* trocar de versao tambem se desfaz: o que nao foi guardado volta com desfazer */
function poe(r) { E.ult = null; muda(() => { rec = clone(r); sel = null; }); }
function abreVersao(x) {
  const a = aberta(); E.k = x.k;
  if (a && mesma(a.rec, x.rec)) versoes(); else poe(x.rec);
}
const daAberta = () => { const a = aberta(); return a && V.find(v => 'v:' + v.id === a.k); };
function poeVersoes(l) { V = l; guarda('versoes', V); }
$('guardar').onclick = async () => {
  const n = V.filter(v => v.receita === qual).reduce((m, v) => Math.max(m, +(/^versão (\d+)$/i.exec(v.nome) || [0, 0])[1]), 0) + 1;
  const nome = await pergunta('salvar como nova versão', 'versão ' + n, 'salvar'); if (!nome) return;
  let v; try { v = Arquivos.confereVersao({ id: 'v' + novoId(), receita: qual, nome, rec }); } catch (e) { caixa({ titulo: 'não foi possível salvar', texto: `A versão ${e.message}.`, botoes: [['', 'fechar']] }); return; }
  poeVersoes([...V, v]); E.k = 'v:' + v.id; desenhaAbas(); refaz(); desenha();
};
$('renomear').onclick = async () => {
  const v = daAberta(), nome = v && await pergunta('renomear a versão', v.nome, 'renomear'); if (!nome || nome === v.nome) return;
  poeVersoes(V.map(x => x.id === v.id ? Object.assign({}, x, { nome }) : x)); refaz(); desenha();
};
$('apagar').onclick = async () => {
  const v = daAberta(); if (!v || await caixa({ titulo: 'excluir esta versão?', texto: `A versão “${v.nome}” será excluída deste navegador.`, botoes: [['', 'cancelar'], ['sim', 'excluir']] }) !== 'sim') return;
  poeVersoes(V.filter(x => x.id !== v.id)); E.k = null;
  const x = abas().some(a => a.id === qual) && todas()[0];
  if (x) { poe(x.rec); desenhaAbas(); return; }
  est.delete(qual); rascunhos.delete(qual); guarda('rascunhos', [...rascunhos]); abreAba(abas()[0].id);
};

/* ---------- comparar: cada receita e um mundo, so entram a original e as versoes dela ---------- */
const quem = pares('comparar');
const serve = x => { try { return !!forma(x.rec); } catch (e) { return false; } };
function escolhidas() {
  const l = todas(), k = quem.get(qual); if (Array.isArray(k)) return l.filter(x => k.includes(x.k));
  return l.filter(x => !mesma(x.rec, rec) && serve(x)).slice(0, 3);
}
$('compara').onclick = () => { comp = !comp; vista.zoom = 1; $('compara').setAttribute('aria-pressed', String(comp)); refaz(); painel(); };
$('igualar').onclick = () => { iguais = !iguais; $('igualar').setAttribute('aria-pressed', String(iguais)); refaz(); };
function painel() {
  $('comparar').hidden = !comp; if (!comp) return;
  const l = todas(), on = escolhidas().map(x => x.k), outras = l.filter(x => !mesma(x.rec, rec)), cheio = outras.filter(x => on.includes(x.k)).length >= 3;
  refeita($('quem'), l.map(x => {
    const eu = mesma(x.rec, rec), foi = !eu && on.includes(x.k), nao = eu || !serve(x);
    return botao(x.nome, () => { quem.set(qual, foi ? on.filter(k => k !== x.k) : [...on.filter(k => outras.some(y => y.k === k)), x.k]); guarda('comparar', [...quem]); vista.zoom = 1; refaz(); painel(); },
      { 'aria-pressed': String(foi), disabled: nao || !foi && cheio, title: eu ? 'versão aberta' : nao ? 'há erro na contagem desta versão' : '', 'data-k': 'quem-' + x.k });
  }));
  $('so').hidden = outras.length > 0; $('igualar').hidden = !outras.length;
}
function tabela() {
  const f = figs; if (!comp || f.length < 2) { $('tabela').replaceChildren(); return; }
  const aberto = !!$('tabela').querySelector('details[open]'), med = [['altura', x => cm(x.J.med.alt * x.rec.mm) + ' cm'], ['ombros', x => cm(x.J.med.omb * x.rec.mm) + ' cm'], ['cintura', x => cm(x.J.med.cin * x.rec.mm) + ' cm'], ['quadril', x => cm(x.J.med.quad * x.rec.mm) + ' cm'],
    ['ombros ÷ quadril', x => virgula((x.J.med.omb / x.J.med.quad).toFixed(2))], ['cabeça em relação à altura', x => Math.round(x.J.med.cabAlt / x.J.med.alt * 100) + '%'], ['pontos', x => pontos(x.rec, x.c).toLocaleString('pt-BR')]];
  const corpo = f.map(x => x.c.L.filter(l => l.peca === 'corpo').flatMap(l => Array(l.ate - l.de + 1).fill(l.da))), n = Math.max(...corpo.map(c => c.length));
  const tab = (canto, linhas) => el('div', { className: 'co-rola', tabIndex: 0, role: 'region', 'aria-label': canto }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, canto), f.map(x => el('th', { scope: 'col' }, x.nome)))), el('tbody', {}, linhas.map(([a, ...b]) => el('tr', {}, el('th', { scope: 'row' }, a), b.map(c => el('td', {}, c)))))));
  $('tabela').replaceChildren(tab('medidas', med.map(([a, g]) => [a, ...f.map(g)])),
    el('details', { open: aberto }, el('summary', {}, 'pontos do corpo por carreira'), tab('carreira', Array.from({ length: n }, (_, i) => [i ? i + 1 + 'ª' : 'união', ...corpo.map(c => c[i] == null ? '' : c[i] + '')]))));
}

/* ---------- caixas do app, no lugar de alert e confirm ---------- */
let fila = Promise.resolve();
function caixa(o) {
  const mostraCaixa = () => new Promise(fim => {
    const d = $('caixa'), n = $('caixa-nome');
    $('caixa-titulo').textContent = o.titulo; $('caixa-texto').replaceChildren(...[].concat(o.texto || []).map(x => el('p', {}, x)));
    $('caixa-campo').hidden = o.nome == null; n.value = o.nome || '';
    $('caixa-acoes').replaceChildren(...o.botoes.map(([v, x], i) => el('button', { value: v, className: i === o.botoes.length - 1 ? 'mg-botao' : 'mg-botao-sec', type: v ? 'submit' : 'button', on: v ? {} : { click: () => d.close('') } }, x)));
    d.returnValue = '';
    d.addEventListener('close', () => fim(d.returnValue), { once: true });
    d.showModal(); if (o.nome != null) { n.focus(); n.select(); } else $('caixa-acoes').firstChild.focus();
  });
  return fila = fila.then(mostraCaixa, mostraCaixa);
}
async function pergunta(titulo, nome, ok) { return await caixa({ titulo, nome, botoes: [['', 'cancelar'], ['sim', ok]] }) === 'sim' ? $('caixa-nome').value.trim().slice(0, 40) || nome : null; }

/* ---------- abrir, importar, exportar e esquecer ---------- */
const nomes = l => l.map(x => `“${x.nome}”`).join(', ').replace(/, ([^,]*)$/, ' e $1'), quantas = (n, uma, mais) => n + ' ' + (n === 1 ? uma : mais);
async function abre(arquivos) {
  const chega = { receitas: [], versoes: [] }, erros = [];
  for (const f of arquivos) try {
    if (f.size > 8e6) throw Error('o arquivo tem mais de 8 MB');
    const d = Arquivos.le((await f.text()).replace(/^\uFEFF/, '')); chega.receitas.push(...d.receitas); chega.versoes.push(...d.versoes); erros.push(...d.recusas);
  } catch (e) { erros.push(`“${f.name}”: ${e.message}.`); }
  const r = Arquivos.compara(R, chega.receitas), v = Arquivos.compara(V, chega.versoes);
  let trocaR = false, comoV = '';
  if (r.duvidas.length) {
    const m = r.duvidas.length > 1;
    trocaR = await caixa({ titulo: m ? 'receitas já existentes' : 'receita já existente', texto: `${nomes(r.duvidas)}: o conteúdo do arquivo é diferente do salvo neste navegador. As versões salvas não serão alteradas.`, botoes: [['', 'manter o conteúdo salvo'], ['sim', 'usar o conteúdo do arquivo']] }) === 'sim';
  }
  if (v.duvidas.length) {
    const m = v.duvidas.length > 1;
    comoV = await caixa({ titulo: m ? 'versões já existentes' : 'versão já existente', texto: `${nomes(v.duvidas)}: o conteúdo do arquivo é diferente do salvo neste navegador.`, botoes: [['', 'manter o conteúdo salvo'], ['troca', 'usar o conteúdo do arquivo'], ['copia', 'manter os dois']] });
  }
  /* so agora mexe no que esta guardado: as respostas ja chegaram */
  const antes = abas().map(a => a.id), nR = r.novas.length + (trocaR ? r.duvidas.length : 0), nV = v.novas.length + (comoV ? v.duvidas.length : 0);
  if (nR) {
    /* quem estava com a original aberta, sem mudancas, passa para a original nova */
    if (trocaR) r.duvidas.forEach(x => { const o = R.find(y => y.id === x.id), e = est.get(x.id), d = e ? e.rec : rascunhos.get(x.id); try { if (d && mesma(d, o)) { est.delete(x.id); rascunhos.delete(x.id); } } catch (z) { rascunhos.delete(x.id); } });
    R = [...(trocaR ? Arquivos.troca(R, r.duvidas) : R), ...r.novas]; guarda('receitas', R); guarda('rascunhos', [...rascunhos]);
  }
  if (nV) poeVersoes([...(comoV === 'troca' ? Arquivos.troca(V, v.duvidas) : V), ...v.novas, ...(comoV === 'copia' ? Arquivos.copias(v.duvidas, () => 'v' + novoId()) : [])]);
  if (nR || nV) {
    const nova = abas().find(a => !antes.includes(a.id)); abreAba(nova ? nova.id : qual);
    recado([nR && quantas(nR, 'receita aberta', 'receitas abertas'), nV && quantas(nV, 'versão importada', 'versões importadas')].filter(Boolean).join(' e '));
  } else if (!erros.length) recado(r.duvidas.length || v.duvidas.length ? 'nenhuma alteração foi feita' : 'o conteúdo do arquivo já estava salvo');
  if (erros.length) await caixa({ titulo: nR || nV ? 'parte do conteúdo não foi aberta' : 'não foi possível abrir o arquivo', texto: erros.slice(0, 6), botoes: [['', 'fechar']] });
}
let some = 0;
function recado(t) { $('recado').textContent = t; clearTimeout(some); some = setTimeout(() => $('recado').textContent = '', 8000); }
$('abrir').onclick = $('importar').onclick = () => $('arquivo').click();
$('arquivo').onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) abre(l); };
const traz = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files'), solta = v => document.body.classList.toggle('co-soltar', v);
addEventListener('dragover', e => { if (traz(e)) { e.preventDefault(); solta(true); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) solta(false); });
addEventListener('drop', e => { if (!traz(e)) return; e.preventDefault(); solta(false); if (!document.querySelector('dialog[open]')) abre([...e.dataTransfer.files]); });
function exporta() {
  const u = URL.createObjectURL(new Blob([Arquivos.escreveVersoes(V)], { type: 'application/json' })), a = el('a', { href: u, download: 'versoes-corpo.json' });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
$('exportar').onclick = exporta;
$('esquecer').onclick = async () => {
  const q = [R.length && quantas(R.length, 'receita', 'receitas'), V.length && quantas(V.length, 'versão', 'versões')].filter(Boolean).join(' e ');
  const s = await caixa({ titulo: 'remover as receitas deste navegador?', texto: `Conteúdo a remover: ${q}. As alterações não salvas também serão perdidas.`, botoes: [['', 'cancelar'], ...(V.length ? [['exporta', 'exportar versões e remover']] : []), ['sim', 'remover']] });
  if (!s) return; if (s === 'exporta') exporta();
  R = []; V = []; est.clear(); rascunhos.clear(); quem.clear(); formas.clear(); memoria.clear();
  comp = false; $('compara').setAttribute('aria-pressed', 'false'); abreAba(EX.id);
  ['receitas', 'versoes', 'rascunhos', 'comparar', 'aba'].forEach(k => { try { localStorage.removeItem(CH + k); } catch (e) { /* nao estava guardado */ } });
  recado('receitas removidas deste navegador');
};
/* outra aba do navegador mexeu nas receitas ou nas versoes */
addEventListener('storage', e => {
  if (e.key !== null && e.key !== CH + 'receitas' && e.key !== CH + 'versoes') return;
  R = limpas(pega('receitas'), Arquivos.confereReceita); V = limpas(pega('versoes'), Arquivos.confereVersao);
  const l = abas().map(a => a.id); [...est.keys()].forEach(k => { if (!l.includes(k)) est.delete(k); }); abreAba(qual);
});

/* ---------- copiar a receita escrita ---------- */
function escrita() {
  const L = conta.L, a = aberta(), s = [rec.nome + (!a ? ' · versão não salva' : a.k === 'o' ? '' : ' · ' + a.nome)], varias = new Set(L.map(x => x.row.cor || 0)).size > 1;
  if (!rec.propria && rec.autora) s.push('receita base de ' + rec.autora + ' · uso pessoal');
  s.push('');
  if (rec.materiais) s.push('materiais', ...rec.materiais, '');
  rec.pecas.forEach(p => {
    s.push(p.nome.toLowerCase() + ' · ' + p.vezes);
    if (p.ini.t === 'corr') s.push('Comece com ' + p.ini.n + ' corr');
    L.filter(x => x.peca === p.id).forEach(x => {
      s.push(`${nome(x)}  ${varias ? '[' + cor(x.row)[0] + '] ' : ''}${x.uniao ? uniao(x) : x.row.t}  (${x.da})${x.erro ? '  (conferir: ' + x.erro + ')' : ''}`);
      if (x.row.nota) s.push('     ' + x.row.nota);
    });
    (p.fim || []).forEach(f => s.push(`${f.r || 'fim'}  ${f.t}`));
    s.push('');
  });
  s.push(...posicoes());
  return s.join('\n');
}
/* onde ficam os olhos e os bracos, no texto copiado e no PDF */
function posicoes() {
  const L = conta.L, pr = peca('cabeca') ? 'cabeca' : 'corpo', re = M.acha(L, rec.olhos.ref, pr), rb = M.acha(L, rec.braco, 'corpo');
  return [`Olhos de ${rec.olhos.mm} mm entre a R${re} e a R${re + 1}${pr === 'cabeca' ? ' da cabeça' : ''}, com ${virgula(rec.olhos.dist)} pontos entre eles.`, `Braços nas laterais do corpo, entre a R${rb} e a R${rb + 1}.`, ...(rec.montagem || [])];
}
$('copiar').onclick = async () => {
  const b = $('copiar'), t = escrita(); let foi = false;
  try { await navigator.clipboard.writeText(t); foi = true; } catch (e) { /* sem permissao: mostra o texto para copiar na mao */ }
  $('copia').hidden = foi; if (!foi) { $('copia').value = t; $('copia').focus(); $('copia').select(); }
  b.textContent = foi ? 'receita copiada' : 'copiar o texto do quadro'; setTimeout(() => b.textContent = 'copiar receita', 2500);
};

/* ---------- receita em PDF ---------- */
/* o boneco sozinho, numa tela fora da vista: uma imagem por posicao, sem as sobras em volta */
function fotos(posicoesDaCamera) {
  const n = telaNova(); n.style.cssText = 'position:fixed;left:-3000px;top:0;width:700px;height:900px'; document.body.append(n);
  let c, tres = cena && cena.tipo === '3d';
  try { c = tres ? Cena(n) : CenaSimples(n); } catch (e) { tres = false; c = CenaSimples(n); }
  try {
    const J = forma(rec).J, m = J.med, t = Math.tan(11 * Math.PI / 180);
    c.boneco(J, { x: 0, y: -m.mi, e: 1 }, rec.cores, rec.mm, rec.olhos.mm, Object.assign({}, rec.rosto, { anat: false }));
    const d = Math.max((m.alt + 4) / 2 / t, (m.larg + 3) / 2 / t / (700 / 900)) * 1.04 + 6;
    return posicoesDaCamera.map(([rx, ry]) => { c.ver({ rx, ry, d, o: [0, m.alt / 2, 0], zoom: 1, alt: m.alt }); return recorta(n); });
  } finally { if (tres) largaTres(n); n.remove(); }
}
/* imagem de cada peca sozinha, para o lado do titulo nos formatos compactos; so no 3D */
function fotosDasPecas() {
  const S = {}; if (!cena || cena.tipo !== '3d') return S;
  const n = telaNova(); n.style.cssText = 'position:fixed;left:-3000px;top:0;width:400px;height:400px'; document.body.append(n);
  try {
    const c = Cena(n), J = forma(rec).J, t = Math.tan(11 * Math.PI / 180), doRosto = peca('cabeca') ? 'cabeca' : 'corpo';
    rec.pecas.filter(p => p.id !== 'orelha').forEach(p => {
      const novo = new Map(), pts = []; /* pernas e bracos: so o de um lado */
      J.pts.forEach((q, i) => { if ((q.pc === p.id || p.id === 'cabeca' && q.pc === 'orelha') && (!['perna', 'braco'].includes(p.id) || q.p[0] > 0)) { novo.set(i, pts.length); pts.push(q); } });
      const firmes = pts.filter(q => q.op !== 'corr'); if (!firmes.length) return;
      const faces = J.faces.filter(f => f.every(i => novo.has(i))).map(f => f.map(i => novo.get(i))), lim = d => { const v = firmes.map(q => q.p[d]); return [Math.min(...v), Math.max(...v)]; }, [x0, x1] = lim(0), [y0, y1] = lim(1);
      const b = c.boneco({ pts, faces, med: J.med, ex: p.id === doRosto ? J.ex : { olhos: [] } }, { x: 0, y: 0, e: 1 }, rec.cores, rec.mm, rec.olhos.mm, Object.assign({}, rec.rosto, { anat: false }));
      b.g.children.forEach(m => { if (m.geometry && m.geometry.type === 'PlaneGeometry') m.visible = false; }); /* sem a sombra do chao */
      c.ver({ rx: .12, ry: p.id === 'braco' ? 0 : -.3, d: Math.max(y1 - y0 + 1.6, x1 - x0 + 1.6) / 2 / t * 1.08 + 5, o: [(x0 + x1) / 2, (y0 + y1) / 2, 0], zoom: 1, alt: J.med.alt });
      S[p.id] = recorta(n); b.fora();
    });
  } catch (e) { console.warn(e); /* o PDF sai sem os desenhos das pecas */ } finally { largaTres(n); n.remove(); }
  return S;
}
function recorta(n) {
  const o = document.createElement('canvas'), w = o.width = n.width, h = o.height = n.height, g = o.getContext('2d'); g.drawImage(n, 0, 0);
  const b = g.getImageData(0, 0, w, h).data; let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (b[(y * w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) return null;
  const q = document.createElement('canvas'); q.width = x1 - x0 + 1; q.height = y1 - y0 + 1; q.getContext('2d').drawImage(o, -x0, -y0);
  return { src: q.toDataURL('image/png'), w: q.width, h: q.height };
}
const script = src => new Promise((ok, nao) => { const s = el('script', { src }); s.onload = ok; s.onerror = () => { s.remove(); nao(Error('arquivo não carregado: ' + src)); }; document.head.append(s); });
$('pdf').onclick = async () => {
  const b = $('pdf'), t = b.textContent; if (b.disabled) return;
  if (!conta.ok) {
    const l = conta.L.filter(x => x.erro).map(x => `${peca(x.peca).nome}, ${nome(x)}: ${x.erro}.`);
    await caixa({ titulo: 'corrigir a contagem antes de gerar o pdf', texto: l.length > 6 ? [...l.slice(0, 6), `Há mais ${l.length - 6} com erro.`] : l, botoes: [['', 'fechar']] }); return;
  }
  const op = await PdfFormato.perguntar(); if (!op) return;
  b.disabled = true; b.textContent = 'gerando o pdf…';
  try {
    await PdfFormato.carregar('../', op.formato); if (!window.CorpinhosPDF) await script('js/receita-pdf.js');
    await new Promise(r => setTimeout(r, 30));
    const a = aberta(), sub = a ? a.k === 'o' ? '' : a.nome : 'versão não salva', J = forma(rec).J, [capa, frente, lado, costas] = fotos([[.1, .32], [.08, 0], [.05, 1.5708], [.08, 3.1416]]);
    const doc = await CorpinhosPDF.gerar({ ...op, rec, linhas: conta.L.map(x => ({ peca: x.peca, rotulo: nome(x), cor: x.row.cor || 0, texto: x.uniao ? uniao(x) : x.row.t, rep: x.uniao ? 1 : x.row.rep, da: x.da, nota: x.row.nota || '' })), sub, medidas: medidas(rec, conta, J), posicoes: posicoes(), rosto: ROSTO.filter(([k]) => (rec.rosto || {})[k] !== false).map(x => x[1]), fotos: { capa, frente, lado, costas, pecas: PdfFormato.compacto(op.formato) ? fotosDasPecas() : {} } });
    doc.save(PdfFormato.arquivo(`${rec.nome}${sub ? ', ' + sub : ''} - receita`, op.formato));
  } catch (e) {
    console.error(e); await caixa({ titulo: 'não foi possível gerar o pdf', texto: 'Tentar novamente. Se o erro continuar, recarregar a página.', botoes: [['', 'fechar']] });
  } finally { b.disabled = false; b.textContent = t; }
};

/* ---------- comeco ---------- */
desenhaAbas(); paraSimples(); refaz(); desenha();
new ResizeObserver(redesenha).observe($('palco'));
window.CO = { get rec() { return rec; }, get conta() { return conta; }, get cena() { return cena; }, get atual() { return atual; }, get sel() { return sel; }, get V() { return V; }, get R() { return R; }, get figs() { return figs; }, get aba() { return qual; }, vista, redesenha, escrita, seleciona };
})();
