/* pdf-formato.js: a caixa que pergunta o formato do PDF e carrega o que ele usa. Entra nas páginas que geram receita.
   const op = await PdfFormato.perguntar();  →  null ou { formato, foto }
     formato: 'retrato' e 'paisagem' (layout Sinint, pdf-sinint.js), 'celular' e 'computador' (compactos, pdf-modelo.js)
     foto: null ou { src }, só nos compactos; é usada só naquele PDF, sem envio e sem cópia guardada
   await PdfFormato.carregar('../', op.formato);  doc.save(PdfFormato.arquivo('nome - receita', op.formato)) */
(function (raiz) {
'use strict';
const FORMATOS = [
  { id: 'retrato', nome: 'a4 em pé', uso: 'para imprimir', w: 22, h: 31 },
  { id: 'paisagem', nome: 'a4 deitado', uso: 'para imprimir', w: 31, h: 22 },
  { id: 'celular', nome: 'celular', uso: 'compacto, em 1 coluna', w: 18, h: 32 },
  { id: 'computador', nome: 'computador', uso: 'compacto, em 2 colunas', w: 31, h: 22 }
];
const CHAVE = 'mg-pdf-formato', compacto = f => f === 'celular' || f === 'computador';
const lembrado = () => { try { const v = localStorage.getItem(CHAVE); return FORMATOS.some(f => f.id === v) ? v : 'retrato'; } catch (e) { return 'retrato'; } };

/* a foto é reduzida aqui mesmo, para uma foto grande do celular não pesar no PDF */
async function lerFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const i = new Image(); await new Promise((ok, erro) => { i.onload = ok; i.onerror = () => erro(Error('foto')); i.src = url; });
    const k = Math.min(1, 2000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    return { src: c.toDataURL('image/jpeg', .92) };
  } finally { URL.revokeObjectURL(url); }
}

let d = null;
function montar() {
  d = document.createElement('dialog'); d.className = 'mg-dialogo mg-pdf'; d.setAttribute('aria-labelledby', 'pdf-titulo');
  d.innerHTML = `<form method="dialog">
    <div class="mg-dialogo-topo" aria-hidden="true"></div>
    <div class="mg-dialogo-corpo">
      <h2 id="pdf-titulo">formato do pdf</h2>
      <div class="mg-pdf-formatos" role="radiogroup" aria-labelledby="pdf-titulo">${FORMATOS.map(f => `<label><input type="radio" name="pdf-formato" value="${f.id}"><span><svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true"><rect x="${17 - f.w / 2}" y="${17 - f.h / 2}" width="${f.w}" height="${f.h}" rx="2"/></svg><b>${f.nome}</b><small>${f.uso}</small></span></label>`).join('')}</div>
      <div class="mg-pdf-foto"><label for="pdf-foto">foto para a capa (opcional)</label><input type="file" id="pdf-foto" accept="image/*"><p class="mg-dica">usada só neste pdf; não é enviada nem salva</p></div>
      <p class="mg-pdf-erro" role="alert" hidden>Não foi possível abrir a foto. Selecionar uma imagem JPEG, PNG ou WebP.</p>
    </div>
    <div class="mg-dialogo-acoes"><button class="mg-botao-sec" type="button" data-cancela>cancelar</button><button class="mg-botao" type="submit" value="gerar">gerar pdf</button></div>
  </form>`;
  document.body.append(d);
}
function perguntar() {
  if (!d) montar();
  const $ = s => d.querySelector(s), campo = $('#pdf-foto'), erro = $('.mg-pdf-erro'), marcado = () => $('input[type=radio]:checked').value;
  const acerta = () => { $('.mg-pdf-foto').hidden = !compacto(marcado()); erro.hidden = true; };
  $(`input[value=${lembrado()}]`).checked = true; campo.value = ''; acerta(); d.returnValue = '';
  return new Promise(fim => {
    let resposta = null, lendo = false;
    d.onchange = acerta; $('[data-cancela]').onclick = () => d.close();
    d.onclose = () => fim(resposta);
    $('form').onsubmit = async e => {
      e.preventDefault(); if (lendo) return; lendo = true;
      const formato = marcado(), arquivo = compacto(formato) ? campo.files[0] : null;
      try {
        const foto = arquivo ? await lerFoto(arquivo) : null; if (!d.open) return;
        try { localStorage.setItem(CHAVE, formato); } catch (x) { /* sem espaço: só não lembra */ }
        resposta = { formato, foto }; d.close();
      } catch (x) { erro.hidden = false; campo.focus(); } finally { lendo = false; }
    };
    d.showModal(); $('input[type=radio]:checked').focus();
  });
}

const scripts = {};
const script = src => scripts[src] ||= new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; s.remove(); erro(Error('arquivo não carregado: ' + src)); }; document.head.append(s); });
async function carregar(base, formato) {
  await script(base + 'assets/pdf-sinint.js'); await raiz.PdfSinint.carregar(base);
  if (compacto(formato)) await script(base + 'assets/pdf-modelo.js');
}
const arquivo = (nome, formato) => nome + ({ paisagem: ', a4 deitado', celular: ', celular', computador: ', computador' }[formato] || '') + '.pdf';
raiz.PdfFormato = { perguntar, carregar, arquivo, compacto };
})(window);
