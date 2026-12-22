/* editor.js: a aba do gráfico. Pintar, cores, zoom, tamanho, baixar, salvar e abrir projeto. */
(function () { 'use strict';
const $ = i => document.getElementById(i), todos = s => document.querySelectorAll(s);
const { clamp, hex2rgb } = window.Imagem, { podaPaleta } = window.Leitura;

/* ---------- estado: G = {w, h, c, pal, pontoL, pontoA} ---------- */
let G = null, atual = 1, fer = 'pincel', vista = 'grade', z = 16, hist = [], refa = [], mexeu = false;
const CHAVE = 'mg-painel', avisa = { ponto() {}, abriu() {} };
const num = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
const tam = (a, b) => a >= 100 || b >= 100 ? num(a / 100) + ' × ' + num(b / 100) + ' m' : num(a) + ' × ' + num(b) + ' cm';
const conta = () => { const n = G.pal.map(() => 0); for (const v of G.c) n[v]++; return n; };

/* ---------- caixa do app no lugar de alert() e confirm() ---------- */
function caixa(o) {
  const d = $('caixa'); $('caixa-titulo').textContent = o.titulo; $('caixa-texto').textContent = o.texto || ''; $('caixa-texto').hidden = !o.texto;
  $('caixa-sim').textContent = o.ok || 'fechar'; $('caixa-nao').hidden = !o.cancelar; if (o.cancelar) $('caixa-nao').textContent = o.cancelar;
  return new Promise(fim => { d.addEventListener('close', () => fim(d.returnValue == 'sim'), { once: true }); d.returnValue = ''; d.showModal(); (o.cancelar ? $('caixa-nao') : $('caixa-sim')).focus(); });
}
const podeTrocar = async () => !G || !mexeu || caixa({ titulo: 'substituir o gráfico atual?', texto: 'as alterações feitas no gráfico atual serão apagadas', ok: 'substituir', cancelar: 'cancelar' });

/* ---------- desenho: serve para a tela e para a imagem baixada ---------- */
const ML = 8, MT = 8, MB = 30, MR = 40; // margens: números embaixo e na direita
function geom(z) { const ch = z * G.pontoA / G.pontoL; return { cw: z, ch, W: ML + G.w * z + MR, H: MT + G.h * ch + MB }; }
function pinta(x, z, vista) {
  const { cw, ch } = geom(z), ox = ML, oy = MT, L = G.w * cw, A = G.h * ch;
  const tons = G.pal.map(p => { const c = hex2rgb(p.hex); return [`rgb(${c.map(t => t * .62 | 0)})`, `rgb(${c.map(t => Math.min(255, t * 1.12 + 14) | 0)})`]; });
  for (let j = 0; j < G.h; j++) for (let i = 0; i < G.w; i++) {
    const v = G.c[j * G.w + i], X = ox + i * cw, Y = oy + j * ch; x.fillStyle = G.pal[v].hex; x.fillRect(X, Y, cw + .5, ch + .5);
    if (vista == 'pontos' && cw >= 6) { // o ponto em X: uma perna clara por baixo e a outra por cima
      x.fillStyle = tons[v][0]; x.fillRect(X, Y, cw, ch); x.lineCap = 'round';
      x.lineWidth = cw * .34; x.strokeStyle = tons[v][1]; x.beginPath(); x.moveTo(X + cw * .24, Y + ch * .22); x.lineTo(X + cw * .78, Y + ch * .8); x.stroke();
      x.lineWidth = cw * .4; x.strokeStyle = G.pal[v].hex; x.beginPath(); x.moveTo(X + cw * .8, Y + ch * .2); x.lineTo(X + cw * .22, Y + ch * .82); x.stroke();
    }
  }
  if (vista == 'grade' && cw >= 4) {
    x.lineWidth = 1; x.strokeStyle = 'rgba(110,110,110,.45)'; x.beginPath();
    for (let i = 0; i <= G.w; i++) { const X = Math.round(ox + i * cw) + .5; x.moveTo(X, oy); x.lineTo(X, oy + A); }
    for (let j = 0; j <= G.h; j++) { const Y = Math.round(oy + j * ch) + .5; x.moveTo(ox, Y); x.lineTo(ox + L, Y); } x.stroke();
  }
  // linha mais grossa a cada 10, contando da direita e de baixo
  x.lineWidth = 1.6; x.strokeStyle = vista == 'grade' ? 'rgba(50,28,14,.85)' : 'rgba(50,28,14,.5)'; x.beginPath();
  for (let i = 0; i <= G.w; i += 10) { const X = Math.round(ox + (G.w - i) * cw) + .5; x.moveTo(X, oy); x.lineTo(X, oy + A); }
  for (let j = 0; j <= G.h; j += 10) { const Y = Math.round(oy + (G.h - j) * ch) + .5; x.moveTo(ox, Y); x.lineTo(ox + L, Y); }
  x.rect(ox + .5, oy + .5, L, A); x.stroke();
  x.fillStyle = '#4a3220'; x.font = '700 11px Nunito, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'top';
  const pc = cw >= 18 ? 1 : cw >= 9 ? 5 : 10, pr = ch >= 14 ? 1 : ch >= 7 ? 5 : 10;
  for (let n = 1; n <= G.w; n++) if (n == 1 || n % pc == 0) x.fillText(n, ox + (G.w - n + .5) * cw, oy + A + 6);
  x.textAlign = 'left'; x.textBaseline = 'middle'; for (let n = 1; n <= G.h; n++) if (n == 1 || n % pr == 0) x.fillText(n, ox + L + 6, oy + (G.h - n + .5) * ch);
}
function desenha() {
  if (!G) return; const cv = $('graf'), { W, H } = geom(z), dp = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(W * dp); cv.height = Math.round(H * dp); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const x = cv.getContext('2d'); x.setTransform(dp, 0, 0, dp, 0, 0); pinta(x, z, vista);
}
let fila = 0; const desenhaJa = () => { if (!fila) fila = requestAnimationFrame(() => { fila = 0; desenha(); }); };
function mostra() { if (!G) return; atual = clamp(atual, 0, G.pal.length - 1); desenha(); info(); botoes(); }
function mudou() { mexeu = true; mostra(); guarda(); }

/* ---------- lista de cores ---------- */
const cria = (tag, o) => Object.assign(document.createElement(tag), o);
function info() {
  const n = conta(), box = $('cores'); $('info').textContent = G.w + ' × ' + G.h + ' pontos · ' + tam(G.w * G.pontoL, G.h * G.pontoA) + ' · ' + G.pal.length + (G.pal.length == 1 ? ' cor' : ' cores');
  box.textContent = '';
  G.pal.forEach((p, k) => {
    const d = cria('div', { className: 'pt-cor' }); d.setAttribute('aria-current', k == atual);
    const c = cria('input', { type: 'color', value: p.hex }); c.setAttribute('aria-label', 'tom de ' + p.nome); let nova = true;
    c.oninput = () => { if (nova) { foto(); nova = false; botoes(); } p.hex = c.value; mexeu = true; desenhaJa(); guarda(); }; c.onchange = () => { nova = true; };
    const t = cria('input', { type: 'text', className: 'pt-entrada', value: p.nome }); t.setAttribute('aria-label', 'nome da cor'); t.onchange = () => { p.nome = t.value; mexeu = true; guarda(); info(); };
    const u = cria('button', { type: 'button', className: 'pt-usar' }); u.append(cria('small', { textContent: (k == atual ? '✓ em uso · ' : '') + n[k] + (n[k] == 1 ? ' ponto' : ' pontos') })); u.setAttribute('aria-label', 'pintar com ' + p.nome);
    const j = cria('select', { className: 'mg-select pt-entrada' }); j.setAttribute('aria-label', 'unir ' + p.nome + ' a outra cor'); j.append(cria('option', { value: '', textContent: 'unir a…' }));
    G.pal.forEach((q, m) => { if (m != k) j.append(cria('option', { value: m, textContent: q.nome })); });
    j.onchange = () => { if (j.value === '') return; foto(); const m = +j.value; for (let i = 0; i < G.c.length; i++) if (G.c[i] == k) G.c[i] = m; if (atual == k) atual = m; poda(); mudou(); };
    d.onclick = e => { if (e.target.closest('input,select')) return; atual = k; info(); };
    d.append(c, t, u, j); box.append(d);
  });
}
function poda() { const r = podaPaleta(G.c, G.pal); G.c = r.c; G.pal = r.pal; atual = r.mapa[atual] ?? 0; } // a cor escolhida continua a mesma quando outra sai da lista

/* ---------- desfazer ---------- */
const copia = () => ({ w: G.w, h: G.h, c: G.c.slice(), pal: G.pal.map(p => ({ ...p })) });
function foto() { hist.push(copia()); if (hist.length > 60) hist.shift(); refa = []; }
function botoes() { $('desfazer').disabled = !hist.length; $('refazer').disabled = !refa.length; }
function volta(de, para) { const s = de.pop(); if (!s) return; para.push(copia()); Object.assign(G, s); mudou(); }
$('desfazer').onclick = () => volta(hist, refa); $('refazer').onclick = () => volta(refa, hist);
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() != 'z' || $('graf-sec').hidden || $('caixa').open || e.target.matches('input[type=text],input[type=number]')) return;
  e.preventDefault(); e.shiftKey ? volta(refa, hist) : volta(hist, refa);
});

/* ---------- pintar ---------- */
{
  const cv = $('graf'), palco = $('palco'), dedos = new Map(); let ativo = false, ult = -1, rola = null;
  const centro = () => { const l = [...dedos.values()]; return [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]; };
  const cel = e => { const r = cv.getBoundingClientRect(), { cw, ch } = geom(z), i = Math.floor((e.clientX - r.left - ML) / cw), j = Math.floor((e.clientY - r.top - MT) / ch); return i < 0 || j < 0 || i >= G.w || j >= G.h ? -1 : j * G.w + i; };
  // dois dedos rolam o gráfico ampliado; o que o primeiro dedo pintou volta
  cv.addEventListener('pointerdown', e => { if (e.pointerType == 'touch') dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size == 2) { rola = centro(); if (ativo) { ativo = false; Object.assign(G, hist.pop()); mostra(); } } });
  cv.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (rola && dedos.size == 2) { const c = centro(); palco.scrollLeft -= c[0] - rola[0]; palco.scrollTop -= c[1] - rola[1]; rola = c; } });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, e => { dedos.delete(e.pointerId); if (!dedos.size) rola = null; }));
  cv.addEventListener('pointerdown', e => {
    if (!G || e.button || ativo || rola) return; const k = cel(e); if (k < 0) return; e.preventDefault();
    if (fer == 'gotas') { atual = G.c[k]; info(); return; }
    const de = G.c[k]; if (fer == 'balde') {
      const w = G.w, pilha = [k]; if (de == atual) return; foto();
      while (pilha.length) { const q = pilha.pop(); if (G.c[q] != de) continue; G.c[q] = atual; const x = q % w; if (x > 0) pilha.push(q - 1); if (x < w - 1) pilha.push(q + 1); if (q >= w) pilha.push(q - w); if (q < w * (G.h - 1)) pilha.push(q + w); }
      mudou(); return;
    }
    foto(); ativo = true; ult = k; G.c[k] = atual; cv.setPointerCapture(e.pointerId); desenhaJa();
  });
  cv.addEventListener('pointermove', e => { if (!ativo) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const p of l.length ? l : [e]) { const k = cel(p); if (k >= 0 && k != ult) { ult = k; G.c[k] = atual; desenhaJa(); } } });
  const fim = () => { if (!ativo) return; ativo = false; const s = hist[hist.length - 1]; if (s.c.every((v, k) => v == G.c[k])) { hist.pop(); mostra(); } else mudou(); };
  cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
}
todos('input[name=ferramenta]').forEach(r => { r.checked = r.value == fer; r.onchange = () => { fer = r.value; }; });
todos('input[name=vista]').forEach(r => { r.checked = r.value == vista; r.onchange = () => { vista = r.value; desenha(); }; });
$('novaCor').onclick = () => { if (G.pal.length > 250) return; foto(); G.pal.push({ hex: '#e8a33d', nome: window.Leitura.nomeCor(G.pal.length) }); atual = G.pal.length - 1; mudou(); };

/* ---------- zoom ---------- */
function ajusta() { if (!G) return; z = clamp(Math.floor(($('palco').clientWidth - 24 - ML - MR) / G.w), 2, 40); desenha(); }
$('ajusta').onclick = ajusta; $('mais').onclick = () => { z = Math.min(60, z + 2); desenha(); }; $('menos').onclick = () => { z = Math.max(2, z - 2); desenha(); };

/* ---------- tamanho ---------- */
function vazio() { // a cor que mais aparece na beirada
  const n = G.pal.map(() => 0), { w, h, c } = G; for (let x = 0; x < w; x++) { n[c[x]]++; n[c[(h - 1) * w + x]]++; } for (let y = 0; y < h; y++) { n[c[y * w]]++; n[c[y * w + w - 1]]++; } return n.indexOf(Math.max(...n));
}
function recorta(x0, y0, w, h, f = 0) { // novo gráfico a partir de (x0, y0); fora do antigo entra a cor f
  if (w < 2 || h < 2 || w * h > 800000) return; foto(); const c = new Uint8Array(w * h).fill(f);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + x0, Y = y + y0; if (X >= 0 && Y >= 0 && X < G.w && Y < G.h) c[y * w + x] = G.c[Y * G.w + X]; }
  Object.assign(G, { w, h, c }); poda(); mudou();
}
const margem = d => recorta(-d, -d, G.w + 2 * d, G.h + 2 * d, vazio());
$('margMais').onclick = () => margem(1); $('margMenos').onclick = () => margem(-1);
$('cortaVazio').onclick = () => {
  const f = vazio(); let x0 = G.w, x1 = -1, y0 = G.h, y1 = -1; G.c.forEach((v, k) => { if (v == f) return; const x = k % G.w, y = (k / G.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  if (x1 >= 0 && (x1 - x0 + 1 < G.w || y1 - y0 + 1 < G.h)) recorta(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
};
todos('[data-amp]').forEach(b => b.onclick = () => {
  const f = +b.dataset.amp, w = G.w * f, h = G.h * f; if (w * h > 800000) return; foto(); const c = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c[y * w + x] = G.c[((y / f) | 0) * G.w + ((x / f) | 0)]; Object.assign(G, { w, h, c }); mudou(); ajusta();
});
const medida = i => Math.max(.2, +$(i).value || 1);
['pontoL2', 'pontoA2'].forEach(i => $(i).addEventListener('input', () => { poePonto(medida('pontoL2'), medida('pontoA2')); avisa.ponto(G.pontoL, G.pontoA); }));
function poePonto(l, a) { if (!G) return; G.pontoL = l; G.pontoA = a; mostra(); guarda(); }

/* ---------- arquivos ---------- */
function entrega(nome, blob) { const a = cria('a', { href: URL.createObjectURL(blob), download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
$('baixar').onclick = () => {
  if (!G) return; const zz = clamp(Math.floor(2400 / G.w), 14, 28), { W, H } = geom(zz), leg = 26 + 22 * G.pal.length, T = H + leg;
  // o navegador não faz imagem com mais de 16 mil px de lado: painel enorme sai com menos resolução
  const dp = Math.min(Math.min(2, Math.max(1, devicePixelRatio || 1)), 16000 / W, 16000 / T, Math.sqrt(2e8 / (W * T)));
  const c = cria('canvas', { width: Math.round(W * dp), height: Math.round(T * dp) }), x = c.getContext('2d'), n = conta(); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.scale(dp, dp); pinta(x, zz, 'grade');
  x.font = '700 13px Nunito, system-ui, sans-serif'; x.fillStyle = '#4a3220'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(G.w + ' × ' + G.h + ' pontos · ' + tam(G.w * G.pontoL, G.h * G.pontoA), ML, H + 12);
  G.pal.forEach((p, k) => { const y = H + 32 + 22 * k; x.fillStyle = p.hex; x.fillRect(ML, y - 8, 16, 16); x.lineWidth = 1; x.strokeStyle = '#888'; x.strokeRect(ML + .5, y - 7.5, 16, 16); x.fillStyle = '#4a3220'; x.fillText(p.nome + ' · ' + n[k] + ' pontos', ML + 24, y); });
  c.toBlob(b => { if (b) entrega('grafico-painel.png', b); else caixa({ titulo: 'não foi possível baixar o png', texto: 'reduzir o número de pontos e tentar novamente' }); }, 'image/png');
};
const serial = () => ({ v: 1, w: G.w, h: G.h, c: Array.from(G.c).join(','), pal: G.pal, pontoL: G.pontoL, pontoA: G.pontoA });
function deserial(o) { // confere tudo antes de trocar o gráfico aberto
  const int = v => Number.isInteger(v) && v >= 1 && v <= 5000; if (!o || !int(o.w) || !int(o.h) || o.w * o.h > 800000 || !Array.isArray(o.pal) || !o.pal.length || o.pal.length > 255) throw Error('projeto');
  const c = String(o.c).split(',').map(Number), pal = o.pal.map(p => { if (!/^#[0-9a-f]{6}$/i.test(p.hex)) throw Error('cor'); return { hex: p.hex.toLowerCase(), nome: String(p.nome ?? '').slice(0, 60).replace(/^(Fundo|Cor [A-Z])$/, s => s.replace(/^./, l => l.toLowerCase())) }; });
  if (c.length != o.w * o.h || !c.every(v => Number.isInteger(v) && v >= 0 && v < pal.length)) throw Error('pontos');
  const m = v => v > 0 && v < 1000 ? +v : 1; return { w: o.w, h: o.h, c: new Uint8Array(c), pal, pontoL: m(o.pontoL), pontoA: m(o.pontoA) };
}
function guarda() { try { localStorage.setItem(CHAVE, JSON.stringify({ ...serial(), mexeu })); } catch (e) {} }
$('salvar').onclick = () => { if (G) entrega('painel.json', new Blob([JSON.stringify(serial())], { type: 'application/json' })); };
todos('[data-abrir]').forEach(b => b.onclick = () => $('projeto').click());
$('projeto').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return; let g, t = ''; try { t = await f.text(); } catch (x) {} e.target.value = '';
  try { g = deserial(JSON.parse(t)); } catch (x) { caixa({ titulo: 'não foi possível abrir o projeto', texto: 'selecionar um arquivo .json salvo por esta página' }); return; }
  if (await podeTrocar()) { troca(g); avisa.abriu(); }
});

/* ---------- pdf: as bibliotecas só são carregadas no clique ---------- */
const LEITURA = 'mg-painel-leitura';
{ let l = ''; try { l = localStorage.getItem(LEITURA); } catch (e) {} todos('input[name=leitura]').forEach(r => { r.checked = r.value == (l == 'circular' ? l : 'volta'); r.onchange = () => { try { localStorage.setItem(LEITURA, r.value); } catch (e) {} }; }); }
const script = src => new Promise((ok, erro) => { const s = cria('script', { src, onload: ok, onerror: () => { s.remove(); erro(Error('arquivo não carregado: ' + src)); } }); document.head.append(s); });
$('pdf').onclick = async () => {
  const b = $('pdf'), t = b.textContent; if (!G || b.disabled) return;
  const op = await PdfFormato.perguntar(); if (!op) return; b.disabled = true; b.textContent = 'gerando o pdf…';
  try {
    await PdfFormato.carregar('../', op.formato); if (!window.PainelPDF) await script('js/receita-pdf.js');
    const doc = await PainelPDF.gerar({
      ...op,
      grafico: { ...G, c: G.c.slice() }, conta: conta(), tamanho: tam(G.w * G.pontoL, G.h * G.pontoA), circular: document.querySelector('input[name=leitura]:checked').value == 'circular',
      confirma: n => n <= 40 || caixa({ titulo: 'o pdf terá ' + (PdfFormato.compacto(op.formato) ? 'cerca de ' : '') + n + ' páginas', texto: 'reduzir o número de pontos ou de cores diminui o número de páginas', ok: 'gerar o pdf', cancelar: 'cancelar' })
    });
    if (doc) doc.save(PdfFormato.arquivo('gráfico de tapeçaria, ' + G.w + ' × ' + G.h + ' pontos', op.formato));
  } catch (e) { console.error(e); caixa({ titulo: 'não foi possível gerar o pdf', texto: 'Tentar novamente. Se o erro continuar, recarregar a página.' }); }
  finally { b.disabled = false; b.textContent = t; }
};

/* ---------- para o inicio.js ---------- */
function troca(g, jaMexeu = false) {
  G = { w: g.w, h: g.h, c: g.c.slice(), pal: g.pal.map(p => ({ ...p })), pontoL: g.pontoL, pontoA: g.pontoA }; hist = []; refa = []; mexeu = jaMexeu; atual = Math.min(1, G.pal.length - 1);
  $('pontoL2').value = G.pontoL; $('pontoA2').value = G.pontoA; avisa.ponto(G.pontoL, G.pontoA); mostra(); guarda();
}
function lembra() { try { const o = JSON.parse(localStorage.getItem(CHAVE)); if (!o) return false; troca(deserial(o), !!o.mexeu); return true; } catch (e) { return false; } }
window.Editor = { get G() { return G; }, avisa, troca, podeTrocar, lembra, ajusta, mostra, poePonto, tam };
})();
