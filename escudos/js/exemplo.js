// Nº 11 · gerador de escudos · escudo de exemplo, aberto quando a página carrega: base e dois relevos.
(function (r) {
  const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110">
<path fill="#176a4e" d="M50 2 L96 16 C96 62 80 92 50 108 C20 92 4 62 4 16 Z"/>
<path fill="#fff8ec" d="M50 12 L86 23 C86 60 73 84 50 97 C27 84 14 60 14 23 Z"/>
<path fill="#c4161c" d="M50 30 L57 48 L76 48 L61 59 L67 78 L50 66 L33 78 L39 59 L24 48 L43 48 Z"/>
</svg>`;
  if (typeof module === "object" && module.exports) module.exports = SVG; else r.ESCUDOS_EXEMPLO = SVG;
})(typeof self !== "undefined" ? self : this);
