<img alt="Sementes de magamalabares" src="assets/banner-dia.svg">

Repositório pessoal de utilitários: calculadoras, scripts e pequenas ferramentas do dia a dia. Cada utilidade é um pacotinho de sementes, com variedade numerada e o mesmo rótulo.

## Canteiro

| Nº | Utilidade | |
|---|---|---|
| 1 | Quanto eu ganho vendendo? Shopee (CPF) e Nuvemshop, regras de nov/2026 | [abrir](vendas/) |
| 2 | Qual embalagem eu cadastro? Peso e medidas do pacote a partir do produto | [abrir](vendas/embalagem.html) |
| 3 | Folha de olhinhos para amigurumi (Sinint): PDF A4, PNG a 600 DPI ou JPEG 21×30 cm com olhos em degradê nos tamanhos exatos, em versão normal, pastel ou metade e metade | [abrir](olhinhos/) |
| 4 | Gerador de palanques (Sinint): palanque, haste em T e garra-pinça com a mola ajustada no navegador, ou um suporte de 3 pinos para bichos de quatro patas, num .zip pronto para o Bambu Studio (A1 mini) | [abrir](palanques/) |
| 5 | Gerador de carinhas (Sinint): olhos, bocas e focinhos de amigurumi para imprimir em 3D e colar, em vários tamanhos na mesma mesa, num .zip com um STL por cor ou só os olhos, a boca, a língua ou os brilhos em .stl | [abrir](carinhas/) |
| 6 | Gerador de cílios (Sinint): cílios 2D com furo para a haste do olho de segurança, em 6 modelos e qualquer diâmetro de olho, num .zip com os pares arrumados na mesa | [abrir](cilios/) |
| 7 | Gatinhos com manchas (Sinint): pinte as manchas do gatinho de crochê num mapa de pontos ou no 3D e veja onde trocar de cor | [abrir](gatinhos/) |
| 8 | Cachorro ponto por ponto (Sinint): pinte o cachorro de crochê ponto por ponto, no 3D ou no mapa de cada peça, e receba a receita de cada peça com as trocas de cor | [abrir](cachorro/) |
| 9 | Painel de tapeçaria: transforme uma foto, um desenho, um pixel art, um gráfico pronto ou a foto de uma peça em gráfico de crochê, no tamanho da peça e do seu ponto, para pintar, ajustar e baixar | [abrir](painel/) |
| 10 | Corpinhos de amigurumi (Sinint): mude, repita, crie ou apague carreiras de um corpinho de crochê e veja o boneco 3D se refazer ponto por ponto, com aviso quando a conta não fecha, versões guardadas e até 4 lado a lado | [abrir](corpinhos/) |

## Estrutura

```
index.html              ← canteiro com todas as utilidades
assets/
  magamalabares.css     ← cores, fontes, componentes e imagens do cursor
  cursor.js             ← cursor de morango, brilhinhos e a caixa Configurações
  pacote.js             ← abre o pacote .zip de Configurações e guarda cada dado na sua utilidade
  testes/               ← testes do pacote no Node, sem instalar nada: node assets/testes/testar.js
  banner-dia.svg
modelo/index.html       ← copie para plantar uma utilidade nova
vendas/
  index.html            ← Nº 1 · arquivo único, funciona sem internet
  test.js               ← testes das taxas: node vendas/test.js
  embalagem.html        ← Nº 2 · estimador de embalagem, arquivo único
  test-embalagem.js     ← testes da embalagem: node vendas/test-embalagem.js
olhinhos/
  index.html, olhinhos.css  ← Nº 3 · página e estilos próprios
  olhos.js              ← desenha os olhos (degradê, efeitos e motivos portados de magic_eyes.py e ds_eyes.py),
                          monta a folha A4 e gera o PDF (jsPDF) e as imagens a 600 DPI;
                          PASTEL_SAT, PASTEL_BRANCO e PASTEL_ESCURO_MAX no topo ajustam a versão pastel
  personagens.js        ← biblioteca: 80 personagens em 13 temas (edite aqui; "Prefixo · Categoria" vira subaba do anime)
  ferramentas/gerar_personagens.py  ← regenera personagens.js a partir de personagens_finais.json
  logo.js               ← logo e selo Sinint obrigatórios dos PDFs (marca nova, SVG só com <path>)
  assets-kanji.js       ← subset de Noto Serif JP Bold só com 上弦壱弐参肆伍陸 (OFL)
  app.js, assets.js, vendor/, fontes/, gerador_olhinhos_sinint.zip
palanques/
  index.html, palanques.css ← Nº 4 · página e estilos próprios
  js/                   ← o gerador (three.js, manifold, garra-pinça e simulador da mola)
  testes/               ← testes no Node: cd palanques/testes && npm install
  README.md             ← como a garra funciona, ajuste automático e calibração
carinhas/
  index.html, carinhas.css  ← Nº 5 · página e estilos próprios
  carinhas.json         ← geometria das 7 carinhas aprovadas, em mm (a fonte da verdade)
  js/dados.js           ← cópia de carinhas.json para abrir sem servidor
  js/geometria.js       ← extrusão dos níveis, língua com folga, mesa 180 × 180, STL e .zip
  js/app.js             ← miniaturas, tamanhos, prévia das mesas e download
  js/vendor/            ← manifold-3d 3.5.5 como <script> comum, com o mesmo wasm do Nº 4
  testes/               ← testes no Node, sem instalar nada: node carinhas/testes/testar.js
                          (depois de mudar carinhas.json: node carinhas/testes/testar.js --atualizar-dados)
cilios/
  index.html, cilios.css    ← Nº 6 · página e estilos próprios
  js/geometria.js       ← porte de ferramentas/cilios_ref.py: pálpebra, cílios, ponte escondida, furo,
                          mesa 180 × 180, STL e .zip
  js/app.js             ← olho, modelos com miniaturas, ajustes finos, prévia do par, mesa e download
  js/vendor/            ← manifold-3d 3.5.5 como <script> comum, com o mesmo wasm do Nº 4
  ferramentas/cilios_ref.py ← referência da geometria em Python (shapely)
  testes/               ← testes no Node, sem instalar nada: node cilios/testes/testar.js
gatinhos/
  index.html, gatinhos.css  ← Nº 7 · página e estilos próprios
  js/exemplo.js         ← bolinha de exemplo, no mesmo formato JSON das receitas que a página abre
  js/receita.js         ← confere a receita, liga cada ponto aos pais, escreve as carreiras com as trocas de cor,
                          calcula o fio levado por dentro, espelha para canhota e arredonda aumentos
  js/forma.js           ← posição de cada ponto no 3D e no mapa, só números
  js/gato3d.js          ← cena em three.js: ponto em X, orelhas, rabo, veludo, blush e as duas carinhas
  js/mapa.js            ← mapa de pontos em SVG
  js/app.js             ← estado, pintura, desfazer, controles e arquivos
  js/vendor/            ← three.js r128 como <script> comum
  testes/               ← testes no Node, sem instalar nada: node gatinhos/testes/testar.js
cachorro/
  index.html, cachorro.css  ← Nº 8 · página e estilos próprios (usa o three.js do Nº 7)
  js/trama.js           ← receita escrita → pontos com pais, forma com enchimento e o caminho do fio de cada ponto
  js/ver.js             ← cada ponto vira um gomo de chenille com cor por vértice (three.js r128)
  js/plano.js           ← o mesmo bicho em canvas 2D, para quando o navegador não abre o 3D
  js/bicho.js           ← lê e confere o arquivo de dados, acha o outro lado e escreve a receita com as trocas de cor
  js/exemplo.js         ← bolinha de exemplo, no formato do arquivo de dados
  js/editor.js          ← modelos, fios, pintar no 3D e no mapa, peça por peça, abrir e esquecer dados
  testes/               ← testes no Node, sem instalar nada: node cachorro/testes/testar.js
painel/
  index.html, painel.css    ← Nº 9 · página e estilos próprios
  js/imagem.js          ← cores (OKLab), girar, espelhar, homografia, endireitar e a florzinha de exemplo
  js/grade.js           ← acha os pontos: grade de linhas, textura do crochê (FFT), blocos de pixel art e a peça no fundo liso
  js/leitura.js         ← presets e leitura: gráfico pronto, pixel art, peça e desenho (k-means, contorno, olhos e detalhes),
                          tamanho final e as versões Simples, Médio e Detalhado
  js/editor.js          ← gráfico: pintar, cores, desfazer, zoom, tamanho, PNG com legenda e projeto em JSON
  js/inicio.js          ← abrir e cortar a imagem, os 3 passos, as versões para escolher e as opções
  testes/               ← testes no Node, sem instalar nada: node painel/testes/testar.js
                          (com a pasta painel-privado/, fora do repositório, abre também as imagens de teste no Chrome ou Edge)
corpinhos/
  index.html, corpinhos.css ← Nº 10 · página e estilos próprios (usa o three.js do Nº 7)
  js/motor.js           ← carreira escrita → conta conferida, conserto sugerido e a posição de cada ponto, sem DOM
  js/cena.js            ← o boneco em three.js r128 e o mesmo desenho em canvas 2D, para quando o navegador não abre o 3D
  js/exemplo.js         ← corpinho de exemplo, no formato das receitas que a página abre
  js/arquivos.js        ← lê e confere receitas e versões, junta com as que já estão guardadas e escreve o arquivo de versões
  js/app.js             ← abas, versões, comparar, carreiras, ajustes, desfazer e arquivos
  testes/               ← testes no Node, sem instalar nada: node corpinhos/testes/testar.js
                          (com a pasta corpinhos-privado/, fora do repositório, confere também as receitas de lá)
```

Os PDFs do Nº 3 saem iguais aos de referência gerados pelos scripts Python (mesmo texto e posições, olhos iguais pixel a pixel nas prévias); a diferença é só o logo e o selo, que agora são os da marca nova. Os detalhes do original continuam: os personagens com quantidade dobrada ficam no fim da seção, e o espaçamento de 0,8 pt do nome vale também para os rótulos 12MM/10MM e para a régua.

### Pacote de dados

Em **Configurações**, **Abrir pacote .zip** guarda de uma vez, no navegador, os dados do Nº 7, do Nº 8 e do Nº 10. Funciona em qualquer página, menos nas de `vendas/`. Os nomes das pastas não importam: cada `.json` (ou `*-dados.js`) é reconhecido pelo formato e conferido pela própria utilidade, e o resto do .zip é ignorado. No Nº 10, a receita original do pacote substitui a que estava no navegador, e uma versão com o mesmo `id` e outro conteúdo entra como cópia. O pacote fica fora do repositório.

### Arquivo de dados do Nº 8

O Nº 8 não traz nenhum bicho de receita: ele abre um arquivo de dados. No computador, procura `cachorro-privado/cachorro-dados.js` (pasta fora do repositório); no site, o arquivo entra por **Abrir dados** ou arrastando, e fica guardado no navegador (IndexedDB) até **Esquecer dados**. Sem arquivo, abre a bolinha de `cachorro/js/exemplo.js`, que segue este formato.

O arquivo é JSON, e pode vir depois de `window.SININT_BICHO =`. Ele é lido, nunca executado. Formato 1:

| Campo | O que é |
|---|---|
| `formato` | `1` |
| `id` | letras minúsculas, números e hífen; a pintura fica guardada com esse nome |
| `nome` | aparece ao lado de "Bicho" |
| `pecas` | `[{id, nome, par, eixo, fina, faca, notas}]`, na ordem dos pontos. `par`: a peça espelhada; `eixo`: o x do espelho (0 se faltar); `fina`: peça fina, vista dos dois lados; `faca`: por exemplo "faça 2"; `notas`: `{carreira: texto}`, mostrado embaixo da carreira |
| `ops` | os nomes dos pontos usados em `pontos`: `pb`, `aum`, `dim`, `pip` (pipoca), `junta` (pb pegando os dois lados), `bx` (pbx), `tri` (3 pb no mesmo ponto), `mpa` |
| `pontos` | um por ponto, na ordem em que é feito: `[peça, carreira, op, lado do aumento, fio de base, anterior, pais, x, y, z, nx, ny, nz, tx, ty, tz]`. `peça` e `op` são posições em `pecas` e `ops`; `anterior` é o ponto feito logo antes no mesmo fio (−1 no começo); `pais` são os pontos da carreira de baixo em que a agulha entrou; depois vêm a posição, a normal e a direção do fio |
| `faces` | opcional: triângulos (3 posições de ponto cada) do forro por trás da trama |
| `fios` | `[{id, nome, cor, mistura}]`: `id` é uma letra; `cor` em `#rrggbb`; `mistura` é a cor do segundo fio de um fio duplo |
| `modelos` | `[{nome, cores}]`: `cores` tem uma letra de fio por ponto. O primeiro abre primeiro |
| `inteiro` | `{nome, d, olha, rx, ry}`: a vista do bicho inteiro (distância, ponto que a câmera olha e ângulos) |
| `vistas` | `[{nome, pecas, junto, d, rx, ry}]`: uma por botão de peça; a primeira de `pecas` dá o mapa e a receita; as de `junto` aparecem no desenho e também se pintam, sem mapa nem receita |
| `olhos` | opcional: `{peca, itens: [{p, n, r, esc, f, lado}]}`; `lado` −1 e 1 são os olhos, 0 é o nariz |
| `espelho` | opcional: para cada ponto, o ponto do outro lado. Sem ele, cada carreira é refletida no `eixo`, na peça `par` |

### Arquivos do Nº 10

O Nº 10 traz só o corpinho de exemplo. As receitas entram por **Abrir receita** ou arrastando, e ficam guardadas no navegador (localStorage) até **Esquecer receitas**. São dois arquivos JSON, que podem vir juntos ou separados: `{"formato": "corpinhos-receitas-1", "receitas": [...]}` e `{"formato": "corpinhos-versoes-1", "versoes": [...]}`. O segundo é o mesmo que **Exportar versões** escreve. Por esse botão, nada do que já está guardado é trocado sem perguntar.

Cada versão é `{id, receita, nome, descricao, rec}`: `receita` é o `id` da receita original e `rec` é a receita inteira, já mudada. Cada receita tem:

| Campo | O que é |
|---|---|
| `id`, `nome`, `autora` | o `id` usa letras, números e hífen; `autora` aparece no crédito |
| `mm`, `carr` | largura de 1 ponto em mm e altura da carreira em relação a essa largura |
| `cores` | `[[nome, "#rrggbb"]]`, os fios |
| `rosto` | opcional: `cilios`, `sobr`, `blush` e `branco` ligados ou desligados; `reta` faz a sobrancelha reta |
| `pecas` | `perna`, `corpo` e `braco`, mais `cabeca` e `orelha` se houver. Uma peça com outro `id` é recusada |
| `braco`, `olhos`, `nariz` | onde ficam: `{l, k}` é o `id` da linha e a repetição dela; `olhos` é `{ref: {l, k}, dist, mm}`, com a distância em pontos; `nariz` é a distância dos olhos, em carreiras |

Cada peça é `{id, nome, vezes, ini, R}`, e pode ter `dentro` (linhas escondidas dentro da cabeça), `fecha` (`ponta` ou `reta`), `oco` e `pose` (`solto`, `arame` ou `curto`). `ini` é `{t: "am"}` para anel mágico, `{t: "corr", n}` para correntinha ou `{t: "uniao", n, id}` para a união das pernas com `n` correntinhas. Cada linha de `R` é `{id, t, rep, cor, nota, aba}`: `t` é a carreira escrita, como `(3 pb, 1 aum) × 6`, com pb, aum, dim, BLO, parênteses e ×; `rep` é quantas vezes ela repete; `aba` é a solinha feita nas alças livres.

As páginas em `vendas/` têm uma cópia do CSS e do `cursor.js` embutida para funcionar sozinhas. Ao mudar o visual, mude `assets/magamalabares.css` ou `assets/cursor.js` e copie para elas.

## Marca, em resumo

- **Logotipo** em Cherry Bomb One, sempre em minúsculas: `magamalabares`.
- **Cores:** só o modo claro, fundo e papel creme, com o vermelho e o verde-folha do cursor de morango (xadrez verde). Sem rosa. Morango para títulos, links e botões; texto em folha só para resultado positivo e rótulos de variedade.
- **Fontes:** Cherry Bomb One (títulos e valores), Patrick Hand (subtítulos e anotações, nunca em campos), Nunito (texto), DM Mono (variedade, etiquetas).
- **Pacote:** topo xadrez, bordas de 2px, tracejado nas divisórias, cantos de 6px em campos, botões em pílula, sem sombras.

## Utilidade nova

1. Copie `modelo/` para uma pasta com nome curto em minúsculas.
2. Use a próxima variedade livre (Nº 3, Nº 4…).
3. Título como pergunta ou ação; subtítulo com contexto e data das regras.
4. Bloco BOM SABER curto para limitações; regras, fontes e explicações longas dentro de um dropdown (`details.mg-sanfona.mg-letrinha`).
5. Adicione a linha na tabela acima e um `.mg-semente` no `index.html`.

## Créditos

Cursores: [Strawberry Macro & Micro](https://toumeya.itch.io/strawberry-macromicro-cursor-pack), de [Karenza Sparks](https://toumeya.itch.io/). Grátis para uso não comercial com crédito; a arte não pode ser modificada nem redistribuída.
