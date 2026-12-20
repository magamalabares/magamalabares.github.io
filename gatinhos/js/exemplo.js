// Receita de exemplo: uma bolinha simples, para a página não abrir vazia. Mesmo formato de qualquer outra receita.
(function (raiz) {
  "use strict";
  const receita = {
    formato: "gatinhos-receita/1",
    id: "bolinha",
    nome: "Bolinha de exemplo",
    credito: "receita de exemplo",
    abreviacoes: { am: "anel mágico", pb: "ponto baixo", aum: "aumento (2 pb no mesmo ponto)", dim: "diminuição (2 pontos juntos)" },
    corpo: {
      inicio: "anel mágico",
      carreiras: [
        [["pb", 6]],
        [["aum", 6]],
        vezes(6, ["pb", 1], ["aum", 1]),
        vezes(6, ["pb", 2], ["aum", 1]),
        [["pb", 24]],
        [["pb", 24]],
        [["pb", 24]],
        vezes(6, ["pb", 2], ["dim", 1]),
        vezes(6, ["pb", 1], ["dim", 1]),
        [["dim", 6]]
      ].map((pontos, k) => ({ carreira: k + 1, pontos }))
    },
    olhos: { tamanho_mm: 8, entre_carreiras: [2, 3] },
    montagem: [
      { depois_da_carreira: 9, texto: "Encha a bolinha." },
      { depois_da_carreira: 10, texto: "Arremate, feche os 6 pontos e esconda o fio." }
    ],
    mapa: { rosto: [1, 3], corpo: [4, 7], bumbum: [8, 10] },
    forma: { raio: 3.5, meio_comprimento: 3.2, expoente_perfil: 2, expoente_secao: 2, topo_na_carreira_4: .5, inclinacao_padrao: 1 },
    materiais: ["Fio de sua preferência", "Agulha de crochê", "Enchimento"],
    tamanho: "o tamanho que o fio der",
    rosto: ["Borde o nariz e a boquinha."],
    carinhas: {
      olhinho: {
        nome: "Olhinho Sinint", materiais: ["Olhinhos Sinint {olhos} de 8 mm"], rosto: [],
        montagem: [{ depois_da_carreira: 7, texto: "Coloque os olhinhos entre a R2 e a R3." }]
      },
      soninho: { nome: "Soninho", materiais: [], montagem: [], rosto: ["Borde os olhos fechados entre a R2 e a R3."] }
    }
  };
  function vezes(n, ...pontos) { return Array.from({ length: n }, () => pontos).flat(); }

  const modelos = [{
    nome: "Bolinha manchada", receita: "bolinha",
    paleta: [{ letra: "A", nome: "creme", cor: "#f6ecd8" }, { letra: "B", nome: "caramelo", cor: "#c98a4b" }],
    corpo: {
      1: "AAAAAA", 2: "AAAAAAAAAAAA", 3: "AAAAAAAAAABBBAAAAA", 4: "AAAAAAAAAAAAABBBBBAAAAAA", 5: "AAAAAAAAAAAAABBBBBBAAAAA",
      6: "AAAABBBAAAAAAABBBBAAAAAA", 7: "AAAABBBAAAAAAAAAAAAAAAAA", 8: "AAAAAAAAAAAAAAAAAA", 9: "AAAAAAAAAAAA", 10: "AAAAAA"
    },
    olho: "#5a4038", olho_nome: "castanhos", nariz: "preto", carinha: "olhinho", bordados: []
  }];

  const E = { receita, modelos };
  if (typeof module !== "undefined" && module.exports) module.exports = E; else raiz.GATINHOS_EXEMPLO = E;
})(globalThis);
