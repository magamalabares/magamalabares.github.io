/* inicio.js: a aba da imagem. Abrir, cortar, os 3 passos, as versões para escolher e as opções. */
(function () { 'use strict';
const $ = i => document.getElementById(i), todos = s => document.querySelectorAll(s);
const { Imagem, Grade, Leitura, Editor } = window, { clamp } = Imagem, { PRE } = Leitura;
const E = Leitura.novo(); let escolhido = false, versao = 0; // o estado está descrito no grade.js

/* ---------- canvas ⇄ {w, h, data} ---------- */
const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = c => c.getContext('2d', { willReadFrequently: true });
const dados = c => { const d = ctx(c).getImageData(0, 0, c.width, c.height); return { w: c.width, h: c.height, data: d.data }; };
const deDados = im => { const c = tela(im.w, im.h); ctx(c).putImageData(new ImageData(im.data, im.w, im.h), 0, 0); return c; };
let fonteCv = null, retaCv = null, retaDe = null;
E.reduz = (im, w, h) => { const c = tela(w, h); ctx(c).drawImage(im === E.src ? fonteCv : deDados(im), 0, 0, w, h); return dados(c); };

/* ---------- abrir ---------- */
function poeFonte(c) { // canvas com a imagem; se passa de 1800 px, diminui
  const k = Math.min(1, 1800 / Math.max(c.width, c.height)), r = tela(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k))), x = ctx(r);
  x.fillStyle = '#fff'; x.fillRect(0, 0, r.width, r.height); x.drawImage(c, 0, 0, r.width, r.height); // desenho sem fundo ganha fundo branco
  poeSrc(dados(r));
}
function poeSrc(im) { versao++; fonteCv = deDados(im); Grade.poeImagem(E, im); $('opcoes').hidden = true; mostra(); }
function abrirArquivo(f) {
  if (!f || !/^image\//.test(f.type)) return; const u = URL.createObjectURL(f), im = new Image();
  im.onload = () => { const c = tela(im.naturalWidth || 1000, im.naturalHeight || 1000); ctx(c).drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); if (!escolhido && E.preset != 'auto') Leitura.escolhePreset(E, 'auto'); vaiPara('prep'); poeFonte(c); };
  im.onerror = () => { URL.revokeObjectURL(u); diz('Não foi possível abrir a imagem. Selecionar um arquivo JPG, PNG ou WEBP.'); }; im.src = u;
}
$('escolher').onclick = () => $('arquivo').click();
$('arquivo').addEventListener('change', e => { abrirArquivo(e.target.files[0]); e.target.value = ''; });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); abrirArquivo(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const it = [...(e.clipboardData ? e.clipboardData.items : [])].find(i => i.type.startsWith('image/')); if (it) abrirArquivo(it.getAsFile()); });
$('girar').onclick = () => poeSrc(Imagem.gira(E.src)); $('espelhar').onclick = () => poeSrc(Imagem.espelha(E.src));
$('cantosTudo').onclick = () => { Grade.poeCantos(E, Imagem.cantosTudo(E.src)); mostra(); };

/* ---------- a imagem com os 4 pontos de corte ---------- */
let esc = 1;
function prepara(cv, w, h) { const W = cv.clientWidth || 600, k = W / w, dp = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * dp); cv.height = Math.round(h * k * dp); cv.style.height = Math.round(h * k) + 'px'; const x = cv.getContext('2d'); x.setTransform(dp * k, 0, 0, dp * k, 0, 0); return [x, k]; }
function desenhaFonte() {
  const s = E.src, c = E.cantos, [x, k] = prepara($('fonte'), s.w, s.h); esc = k; x.drawImage(fonteCv, 0, 0);
  x.fillStyle = 'rgba(74,50,32,.4)'; x.beginPath(); x.rect(0, 0, s.w, s.h); x.moveTo(...c[0]); x.lineTo(...c[3]); x.lineTo(...c[2]); x.lineTo(...c[1]); x.closePath(); x.fill('evenodd');
  x.beginPath(); c.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.strokeStyle = '#fff8ec'; x.lineWidth = 4 / k; x.stroke(); x.strokeStyle = '#c4161c'; x.lineWidth = 2 / k; x.stroke();
  c.forEach(p => { x.beginPath(); x.arc(p[0], p[1], 11 / k, 0, 7); x.fillStyle = '#c4161c'; x.fill(); x.lineWidth = 3 / k; x.strokeStyle = '#fff'; x.stroke(); });
}
{
  const cv = $('fonte'); let pega = -1; const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / esc, (e.clientY - r.top) / esc]; };
  cv.addEventListener('pointerdown', e => { if (e.button) return; const p = pos(e); let b = 1e9; E.cantos.forEach((c, i) => { const d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < b) { b = d; pega = i; } }); if (b * esc > 48) pega = -1; else { cv.setPointerCapture(e.pointerId); e.preventDefault(); } });
  cv.addEventListener('pointermove', e => { if (pega < 0) return; const p = pos(e); E.cantos = E.cantos.map((c, i) => i == pega ? [clamp(p[0], 0, E.src.w), clamp(p[1], 0, E.src.h)] : c); desenhaFonte(); });
  const solta = () => { if (pega >= 0) { pega = -1; Grade.poeCantos(E, E.cantos); mostra(); } }; cv.addEventListener('pointerup', solta); cv.addEventListener('pointercancel', solta);
}

/* ---------- a imagem endireitada com a grade ---------- */
function desenhaReta() {
  if (!$('mais-opcoes').open) return; const r = E.reta, { nx, ny } = E; if (retaDe !== r) { retaDe = r; retaCv = deDados(r); }
  const [x, k] = prepara($('reta'), r.w, r.h), pw = r.w / nx, ph = r.h / ny; x.drawImage(retaCv, 0, 0); x.lineWidth = 1 / k;
  x.strokeStyle = 'rgba(255,248,236,.9)'; x.beginPath(); for (let i = 0; i <= nx; i++) { x.moveTo(i * pw, 0); x.lineTo(i * pw, r.h); } for (let j = 0; j <= ny; j++) { x.moveTo(0, j * ph); x.lineTo(r.w, j * ph); } x.stroke();
  x.strokeStyle = 'rgba(196,22,28,.9)'; x.beginPath(); for (let i = 0; i <= nx; i += 10) { x.moveTo(r.w - i * pw, 0); x.lineTo(r.w - i * pw, r.h); } for (let j = 0; j <= ny; j += 10) { x.moveTo(0, r.h - j * ph); x.lineTo(r.w, r.h - j * ph); } x.stroke();
}
$('mais-opcoes').addEventListener('toggle', desenhaReta);

/* ---------- estado → página ---------- */
const tamanho = (w, h) => w + ' × ' + h + ' pontos · ' + Editor.tam(w * E.op.pontoL, h * E.op.pontoA), diz = t => { $('estado').textContent = t; };
function mostra(aviso = '{tam}') {
  const op = E.op, im = E.tipo == 'imagem' && !PRE[E.preset].bloco; desenhaFonte(); desenhaReta(); $('nx').value = E.nx; $('ny').value = E.ny; diz(aviso.replace('{tam}', tamanho(...(Leitura.eDesenho(E) ? [E.nx, E.ny] : Leitura.tamanhoFinal(E.nx, E.ny, op)))));
  todos('[data-preset]').forEach(b => b.setAttribute('aria-pressed', b.dataset.preset == E.preset)); $('nCores').value = op.cores; $('contorno').value = op.contorno; $('campoFundo').hidden = $('campoContorno').hidden = !im;
  ['limpar', 'detalhes', 'fundo', 'simbolos'].forEach(k => { $(k).checked = op[k]; }); $('natural').checked = op.medida == 'n';
  todos('input[name=medida]').forEach(r => { r.checked = r.value == (op.medida == 'a' ? 'a' : 'l'); });
  ['cm', 'pontoL', 'pontoA'].forEach(k => { if (document.activeElement != $(k)) $(k).value = op[k]; });
}
function refaz() { if (Leitura.eDesenho(E)) Grade.conta(E); mostra(); } // a medida mudou

/* ---------- presets e opções ---------- */
$('presets').innerHTML = Object.entries(PRE).map(([k, p]) => `<button class="pt-botao" type="button" data-preset="${k}" aria-pressed="false">${p.n}</button>`).join('');
todos('[data-preset]').forEach(b => b.onclick = () => { escolhido = true; Leitura.escolhePreset(E, b.dataset.preset); mostra(); });
$('nCores').innerHTML = '<option value="auto">automático</option>' + Array.from({ length: 11 }, (_, i) => `<option value="${i + 2}">${i + 2}</option>`).join('');
$('nCores').onchange = e => { E.op.cores = e.target.value; }; $('contorno').onchange = e => { E.op.contorno = e.target.value; };
['limpar', 'detalhes', 'fundo', 'simbolos'].forEach(k => { $(k).onchange = e => { E.op[k] = e.target.checked; }; });
$('natural').onchange = e => { E.op.medida = e.target.checked ? 'n' : 'l'; refaz(); };
todos('input[name=medida]').forEach(r => r.onchange = () => { E.op.medida = r.value; refaz(); });
$('cm').addEventListener('input', () => { E.op.cm = +$('cm').value || 60; if (E.op.medida == 'n') E.op.medida = 'l'; refaz(); });
const medida = i => Math.max(.2, +$(i).value || 1);
['pontoL', 'pontoA'].forEach(i => $(i).addEventListener('input', () => { E.op[i] = medida(i); $(i + '2').value = E.op[i]; Editor.poePonto(E.op.pontoL, E.op.pontoA); refaz(); }));
Editor.avisa.ponto = (l, a) => { E.op.pontoL = l; E.op.pontoA = a; if (E.src) refaz(); };
todos('[data-mexe]').forEach(b => b.onclick = () => { const k = b.dataset.mexe; E[k] = clamp(b.dataset.f ? Math.round(E[k] * b.dataset.f) : E[k] + +b.dataset.d, 2, 1600); mostra(); });
['nx', 'ny'].forEach(k => $(k).addEventListener('change', () => { E[k] = clamp(Math.round(+$(k).value || E[k]), 2, 1600); mostra(); }));
$('achar').onclick = () => mostra(Grade.acharGrade(E));

/* ---------- gerar ---------- */
function trabalha(faz) { // deixa o "gerando…" aparecer antes da conta
  const b = [$('gerar'), $('ler')]; b.forEach(x => { x.disabled = true; }); $('opcoes').hidden = true; diz('gerando…');
  setTimeout(async () => { try { await faz(); } finally { b.forEach(x => { x.disabled = false; }); } }, 40);
}
async function usa(g) { if (!await Editor.podeTrocar()) return; Editor.troca({ ...g, pontoL: E.op.pontoL, pontoA: E.op.pontoA }); vaiPara('graf'); }
$('gerar').onclick = () => trabalha(async () => { mostra(Grade.acharGrade(E)); const v = Leitura.versoes(E); if (v.length < 2) await usa(v[0].g); else escolhe(v); });
$('ler').onclick = () => trabalha(async () => { const g = Leitura.ler(E); mostra(); await usa(g); });
function escolhe(v) {
  diz(tamanho(v[0].g.w, v[0].g.h)); $('ops').textContent = '';
  v.forEach(({ nome, g }) => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.className = 'pt-op'; s.textContent = g.pal.length + (g.pal.length == 1 ? ' cor' : ' cores'); b.append(miniatura(g), nome, s); b.onclick = () => usa(g); $('ops').append(b); });
  $('opcoes').hidden = false; $('opcoes').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}
function miniatura(g) { const a = E.op.pontoA / E.op.pontoL, z = Math.max(2, Math.floor(220 / Math.max(g.w, g.h * a))), c = tela(g.w * z, Math.max(1, Math.round(g.h * z * a))), x = c.getContext('2d'); g.c.forEach((v, k) => { x.fillStyle = g.pal[v].hex; x.fillRect(k % g.w * z, Math.floor(((k / g.w) | 0) * z * a), z, Math.ceil(z * a)); }); return c; }

/* ---------- abas ---------- */
function vaiPara(a) {
  const g = a == 'graf' && !!Editor.G; $('prep').hidden = g; $('graf-sec').hidden = !g; $('abaGraf').disabled = !Editor.G;
  [['abaPrep', !g], ['abaGraf', g]].forEach(([i, sim]) => { $(i).setAttribute('aria-selected', sim); $(i).tabIndex = sim ? 0 : -1; }); if (g) Editor.ajusta(); else { desenhaFonte(); desenhaReta(); }
}
$('abaPrep').onclick = () => vaiPara('prep'); $('abaGraf').onclick = () => vaiPara('graf');
document.querySelector('.mg-abas').addEventListener('keydown', e => { if ((e.key != 'ArrowLeft' && e.key != 'ArrowRight') || !Editor.G) return; const g = $('graf-sec').hidden; vaiPara(g ? 'graf' : 'prep'); $(g ? 'abaGraf' : 'abaPrep').focus(); });
Editor.avisa.abriu = () => vaiPara('graf');
let larg = innerWidth; addEventListener('resize', () => { if (innerWidth == larg) return; larg = innerWidth; if ($('graf-sec').hidden) { desenhaFonte(); desenhaReta(); } else Editor.ajusta(); });

/* ---------- começo: a imagem de exemplo, e o gráfico guardado neste navegador, se houver ---------- */
{
  const f = Imagem.florzinha(), c = deDados(f), x = ctx(c); x.fillStyle = '#777'; x.font = '11px sans-serif'; x.textAlign = 'center'; for (let i = 0; i < f.nx; i++) x.fillText(f.nx - i, i * f.s + f.s / 2, f.ny * f.s + 16);
  poeFonte(c); Grade.acharGrade(E);
  const ha = Editor.lembra(); mostra(); vaiPara(ha ? 'graf' : 'prep');
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => Editor.mostra());
window.Painel = { E, get versao() { return versao; }, vaiPara, mostra }; // para os testes e o console
})();
