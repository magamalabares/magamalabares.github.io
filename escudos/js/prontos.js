// Nº 11 · gerador de escudos · escudos prontos: desenhos e medidas já testadas, vindos do pacote de dados.
// Formato: {formato: "escudos-prontos-1", escudos: [{id, nome, versoes: {nome: "<svg…>"}, estrelas, tamanhos: [...]}]}
(function (r, fabrica) {
  const P = fabrica();
  if (typeof module === "object" && module.exports) module.exports = P; else r.EscudosProntos = P;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const CHAVE = "mg-escudos-prontos";
  const cai = t => { throw Error(t); };
  const numero = (v, min, max) => typeof v === "number" && v >= min && v <= max;

  function conferir(dados) {
    if (!dados || dados.formato !== "escudos-prontos-1" || !Array.isArray(dados.escudos)) cai("o arquivo não contém escudos prontos.");
    return dados.escudos.map(e => {
      const nome = e && typeof e.nome === "string" && e.nome.trim();
      if (!nome || !/^[a-z0-9-]+$/.test(e.id || "")) cai("um escudo está sem nome ou sem id.");
      const versoes = e.versoes && typeof e.versoes === "object" ? e.versoes : cai(`“${nome}” não tem desenho.`);
      for (const v of Object.values(versoes)) if (typeof v !== "string" || !/<svg[\s>]/i.test(v)) cai(`“${nome}” tem um desenho que não é SVG.`);
      const est = e.estrelas || null;
      if (est && !(numero(est.n, 1, 5) && numero(est.tamanho, 1, 60) && numero(est.vao, 0, 150) && numero(est.altura, 0, 60))) cai(`“${nome}” tem estrelas com medidas inválidas.`);
      const tamanhos = (Array.isArray(e.tamanhos) ? e.tamanhos : []).map(t => {
        if (!(t && numero(t.largura, 4, 170) && numero(t.base, 0.1, 5) && numero(t.relevo, 0.05, 2) && versoes[t.versao])) cai(`“${nome}” tem um tamanho inválido.`);
        return {
          largura: t.largura, base: t.base, relevo: t.relevo, versao: t.versao,
          bico: 0.4, camada: numero(t.camada, 0.04, 0.3) ? t.camada : 0.2,
          simplificar: t.simplificar !== false, borda: numero(t.borda, 0, 3) ? t.borda : 0.3, estrelas: !!(t.estrelas && est)
        };
      });
      return { id: e.id, nome, versoes, estrelas: est && { n: est.n, tamanho: est.tamanho, minimo: numero(est.minimo, 0, 20) ? est.minimo : 2.5, vao: est.vao, altura: est.altura }, tamanhos };
    });
  }

  // Opções do cálculo para um tamanho pronto.
  const opcoes = (e, t) => ({
    largura: t.largura, base: t.base, relevo: t.relevo, bico: t.bico, camada: t.camada,
    simplificar: t.simplificar, borda: t.borda, estrelas: t.estrelas ? e.estrelas : null
  });

  function ler() {
    try { const d = JSON.parse(localStorage.getItem(CHAVE)); return d ? conferir(d) : []; } catch { return []; }
  }
  function guardar(dados) {
    const escudos = conferir(dados);
    localStorage.setItem(CHAVE, JSON.stringify({ formato: "escudos-prontos-1", escudos }));
    return escudos;
  }
  const remover = () => { try { localStorage.removeItem(CHAVE); } catch {} };

  return { CHAVE, conferir, opcoes, ler, guardar, remover };
});
