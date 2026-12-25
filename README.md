<img alt="magamalabares" src="assets/banner-dia.svg">

Ferramentas para amigurumi, crochê e vendas. Páginas estáticas, sem etapa de build.

O site é um catálogo de sementes: cada ferramenta é uma variedade numerada, com o visual de um pacote de sementes, e cada grupo é um canteiro.

## Canteiros

| Nº | Variedade | O que faz | Saída | |
|---|---|---|---|---|
| | **Receitas de crochê** | | | |
| 7 | editor de cores: gato | Define as cores de um gato no modelo 3D ou no mapa de pontos e escreve a receita com as trocas de cor | PDF | [abrir](gatinhos/) |
| 8 | editor de cores: cachorro | Define as cores de um cachorro no modelo 3D ou no mapa de cada peça e escreve a receita com as trocas de cor | PDF | [abrir](cachorro/) |
| 9 | gráfico de tapeçaria | Converte uma foto, um desenho ou um gráfico pronto em gráfico de crochê, nas medidas da peça e do ponto | PDF, PNG | [abrir](painel/) |
| 10 | editor de corpo de amigurumi | Altera, cria e exclui carreiras de um corpo, confere a contagem de pontos e mostra o resultado em 3D | PDF, texto | [abrir](corpinhos/) |
| | **Peças para amigurumi** | | | |
| 3 | folha de olhos para amigurumi | Monta folhas A4 com olhos de 6 a 14 mm para impressão em papel, em tamanho real | PDF, PNG, JPEG | [abrir](olhinhos/) |
| 4 | gerador de suportes | Gera base, haste e garra, ou um suporte de 3 pinos para bichos de quatro patas | 3MF, STL | [abrir](palanques/) |
| 5 | gerador de rostos | Gera olhos, bocas e focinhos para impressão 3D, com um STL por cor, em mesas de rosto completo, só de olhos ou só de focinhos | .zip com STL | [abrir](carinhas/) |
| 6 | gerador de cílios | Gera cílios com furo para a haste do olho de segurança, em 6 modelos | .zip com STL | [abrir](cilios/) |
| 11 | gerador de escudos | Gera um escudo em relevo a partir de um SVG, com as pausas de troca de filamento marcadas, para a A1 mini com bico de 0,4 mm | 3MF, STL | [abrir](escudos/) |
| 12 | gerador de óculos | Gera óculos planos em 4 modelos (redonda, gatinho, retangular e panto), com hastes encaixadas ou para colar | .zip com 3MF e STL | [abrir](oculos/) |
| | **Vendas** | | | |
| 1 | calculadora de taxas de venda | Calcula o valor recebido na Shopee (CPF) e na Nuvemshop, com as regras de nov/2026 | cálculo | [abrir](vendas/) |
| 2 | estimador de embalagem | Estima o peso e as medidas do pacote a partir do produto | cálculo | [abrir](vendas/embalagem.html) |

## Estrutura

```
index.html              ← página inicial: expositor com um pacote de sementes por variedade, em três grupos
assets/
  magamalabares.css     ← cores, fontes, componentes e imagens do cursor
  cursor.js             ← cursor de morango, brilhos e a caixa "configurações"
  pacote.js             ← abre o pacote .zip de "configurações" e guarda cada dado na ferramenta dele
  pdf-formato.js        ← a caixa "formato do pdf", aberta em "baixar pdf": a4 em pé, a4 deitado, celular ou computador,
                          com foto opcional na capa dos dois compactos
  pdf-modelo.js         ← layout compacto dos PDFs de receita: celular (420 × 747 pt, 1 coluna) e computador (1080 × 764 pt, 2 colunas)
  pdf-sinint.js         ← layout Sinint dos PDFs de receita, em A4 em pé ou deitado: capa, cabeçalho, carreiras, quadros e quebra de página;
                          as bibliotecas e as fontes só são carregadas no clique de "baixar pdf"
  testes/               ← testes no Node, sem instalar nada: node assets/testes/testar.js (pacote de dados)
                          e node assets/testes/pdf.js (toda carreira da tela está no PDF, com o mesmo total, nos 4 formatos)
  banner-dia.svg
modelo/index.html       ← base para uma ferramenta nova
vendas/
  index.html            ← calculadora de taxas de venda, arquivo único, funciona sem internet
  test.js               ← testes das taxas: node vendas/test.js
  embalagem.html        ← estimador de embalagem, arquivo único
  test-embalagem.js     ← testes da embalagem: node vendas/test-embalagem.js
olhinhos/
  index.html, olhinhos.css  ← página e estilos próprios
  olhos.js              ← desenha os olhos (degradê, efeitos e motivos portados de magic_eyes.py e ds_eyes.py),
                          monta a folha A4 e gera o PDF (jsPDF) e as imagens a 600 DPI;
                          PASTEL_SAT, PASTEL_BRANCO e PASTEL_ESCURO_MAX no topo ajustam a versão pastel
  personagens.js        ← biblioteca: 80 personagens em 13 temas (editar neste arquivo; "Prefixo · Categoria" vira subaba do anime)
  ferramentas/gerar_personagens.py  ← regenera personagens.js a partir de personagens_finais.json
  logo.js               ← logo e selo Sinint obrigatórios dos PDFs (marca nova, SVG só com <path>)
  assets-kanji.js       ← subset de Noto Serif JP Bold só com 上弦壱弐参肆伍陸 (OFL)
  app.js, assets.js, vendor/, fontes/, gerador_olhinhos_sinint.zip
palanques/
  index.html, palanques.css ← página e estilos próprios
  js/                   ← o gerador (three.js, manifold, garra-pinça e simulador da mola)
  testes/               ← testes no Node: cd palanques/testes && npm install
  README.md             ← como a garra funciona, ajuste automático e calibração
carinhas/
  index.html, carinhas.css  ← página e estilos próprios
  carinhas.json         ← geometria das 7 carinhas aprovadas, em mm (a fonte da verdade)
  js/dados.js           ← cópia de carinhas.json para abrir sem servidor
  js/geometria.js       ← extrusão dos níveis, língua com folga, mesa 180 × 180, STL e .zip
  js/app.js             ← miniaturas, tamanhos, prévia das mesas e download
  js/vendor/            ← manifold-3d 3.5.5 como <script> comum, com o mesmo wasm de palanques/
  testes/               ← testes no Node, sem instalar nada: node carinhas/testes/testar.js
                          (depois de mudar carinhas.json: node carinhas/testes/testar.js --atualizar-dados)
cilios/
  index.html, cilios.css    ← página e estilos próprios
  js/geometria.js       ← porte de ferramentas/cilios_ref.py: pálpebra, cílios, ponte escondida, furo,
                          mesa 180 × 180, STL e .zip
  js/app.js             ← olho, modelos com miniaturas, ajustes finos, prévia do par, mesa e download
  js/vendor/            ← manifold-3d 3.5.5 como <script> comum, com o mesmo wasm de palanques/
  ferramentas/cilios_ref.py ← referência da geometria em Python (shapely)
  testes/               ← testes no Node, sem instalar nada: node cilios/testes/testar.js
oculos/
  index.html, oculos.css    ← página e estilos próprios
  js/geometria.js       ← os 4 modelos (contornos do projeto em CAD aprovado), armação plana com ponte em arco,
                          ponteira com furo, haste com espiga, mesa 180 × 180, STL, 3MF e .zip
  js/app.js             ← olho, distância, modelo, medidas, hastes, prévia de frente, haste, mesa e download
  js/vendor/            ← manifold-3d 3.5.5 como <script> comum, com o mesmo wasm de palanques/
  testes/               ← testes no Node, sem instalar nada: node oculos/testes/testar.js
gatinhos/
  index.html, gatinhos.css  ← página e estilos próprios
  js/exemplo.js         ← esfera de exemplo, no mesmo formato JSON das receitas que a página abre
  js/receita.js         ← confere a receita, liga cada ponto aos pais, escreve as carreiras com as trocas de cor,
                          calcula o fio levado por dentro, espelha para canhota e arredonda aumentos
  js/receita-pdf.js     ← a receita em PDF; js/marca.js e js/fontes-nunito.js são a marca e as fontes dos PDFs
  js/forma.js           ← posição de cada ponto no 3D e no mapa, só números
  js/gato3d.js          ← cena em three.js: ponto em X, orelhas, rabo, veludo, blush e as duas carinhas
  js/mapa.js            ← mapa de pontos em SVG
  js/app.js             ← estado, pintura, desfazer, controles e arquivos
  js/vendor/            ← three.js r128 como <script> comum
  testes/               ← testes no Node, sem instalar nada: node gatinhos/testes/testar.js
cachorro/
  index.html, cachorro.css  ← página e estilos próprios (usa o three.js de gatinhos/)
  js/trama.js           ← receita escrita → pontos com pais, forma com enchimento e o caminho do fio de cada ponto
  js/ver.js             ← cada ponto vira um gomo de chenille com cor por vértice (three.js r128)
  js/plano.js           ← o mesmo bicho em canvas 2D, para quando o navegador não abre o 3D
  js/bicho.js           ← lê e confere o arquivo de dados, acha o outro lado e escreve a receita com as trocas de cor
  js/exemplo.js         ← esfera de exemplo, no formato do arquivo de dados
  js/editor.js          ← modelos, fios, pintar no 3D e no mapa, desfazer e refazer, peça por peça, importar e remover dados
  js/receita-pdf.js     ← a receita em PDF, com o mapa e as carreiras de cada peça
  testes/               ← testes no Node, sem instalar nada: node cachorro/testes/testar.js
painel/
  index.html, painel.css    ← página e estilos próprios
  js/imagem.js          ← cores (OKLab), girar, espelhar, homografia, endireitar e a flor de exemplo
  js/grade.js           ← acha os pontos: grade de linhas, textura do crochê (FFT), blocos de pixel art e a peça no fundo liso
  js/leitura.js         ← presets e leitura: gráfico pronto, pixel art, peça e desenho (k-means, contorno, olhos e detalhes),
                          tamanho final e as versões simples, médio e detalhado
  js/editor.js          ← gráfico: pintar, cores, desfazer, zoom, tamanho, PNG com legenda e projeto em JSON
  js/receita-pdf.js     ← o gráfico em PDF: folhas com um símbolo por cor e as carreiras por extenso
  js/inicio.js          ← abrir e cortar a imagem, os 3 passos, as versões para escolher e as opções
  testes/               ← testes no Node, sem instalar nada: node painel/testes/testar.js
                          (com a pasta painel-privado/, fora do repositório, abre também as imagens de teste no Chrome ou Edge)
escudos/
  index.html, escudos.css   ← página e estilos próprios
  js/geometria.js       ← regiões de cor do SVG, alturas no grid de camadas, pausas, mesa da A1 mini, malha, 3MF e STL, sem DOM
  js/perfis.js          ← perfis da A1 mini (bico de 0,4 mm, PLA Basic) do Bambu Studio, com a herança resolvida;
                          gerado por ferramentas/gerar-perfis.js, que lê os presets do Bambu Studio instalado
  js/prontos.js         ← confere e guarda os escudos prontos que vêm do pacote de dados
  js/exemplo.js         ← escudo de exemplo, aberto quando a página carrega
  js/app.js             ← SVG, cores, opções, prévia, mesa, trocas de filamento e downloads
  js/vendor/            ← Clipper, earcut, fflate e path-data-polyfill como <script> comum
  testes/               ← testes no Node, sem instalar nada: node escudos/testes/testar.js
                          (com a pasta escudos-privado/, fora do repositório, confere também os escudos prontos de lá)
corpinhos/
  index.html, corpinhos.css ← página e estilos próprios (usa o three.js de gatinhos/)
  js/motor.js           ← carreira escrita → conta conferida, conserto sugerido e a posição de cada ponto, sem DOM
  js/cena.js            ← o boneco em three.js r128 e o mesmo desenho em canvas 2D, para quando o navegador não abre o 3D
  js/exemplo.js         ← corpo de exemplo, no formato das receitas que a página abre
  js/arquivos.js        ← lê e confere receitas e versões, junta com as que já estão guardadas e escreve o arquivo de versões
  js/app.js             ← abas, versões, comparar, carreiras, ajustes, desfazer e arquivos
  js/receita-pdf.js     ← a receita em PDF, com medidas, vistas e montagem
  testes/               ← testes no Node, sem instalar nada: node corpinhos/testes/testar.js
                          (com a pasta corpinhos-privado/, fora do repositório, confere também as receitas de lá)
```

Os PDFs de `olhinhos/` saem iguais aos de referência gerados pelos scripts Python (mesmo texto e posições, olhos iguais pixel a pixel nas prévias); a diferença é só o logo e o selo, que agora são os da marca nova. Os detalhes do original continuam: os personagens com quantidade dobrada ficam no fim da seção, e o espaçamento de 0,8 pt do nome vale também para os rótulos 12MM/10MM e para a régua.

### Pacote de dados

Em **configurações**, **importar pacote .zip** guarda de uma vez, no navegador, os dados de `gatinhos/`, `cachorro/`, `corpinhos/` e `escudos/`. Funciona em qualquer página, menos nas de `vendas/`. Os nomes das pastas não importam: cada `.json` (ou `*-dados.js`) é reconhecido pelo formato e conferido pela própria ferramenta, e o resto do .zip é ignorado. Em `corpinhos/`, a receita original do pacote substitui a que estava no navegador, e uma versão com o mesmo `id` e outro conteúdo entra como cópia. Em `escudos/`, um escudo pronto com o mesmo `id` substitui o que estava no navegador. O pacote fica fora do repositório.

### Escudos prontos

Desenhos e medidas já testados aparecem em **escudos prontos**. No computador, a página lê `escudos-privado/escudos-dados.js` (pasta fora do repositório); no site, eles entram pelo pacote de dados. O arquivo é JSON, e pode vir depois de `window.MG_ESCUDOS_DADOS =`: `{"formato": "escudos-prontos-1", "escudos": [...]}`. Cada escudo é `{id, nome, versoes, estrelas, tamanhos}`: `versoes` liga um nome a um SVG (por exemplo, um desenho mais simples para os tamanhos pequenos); `estrelas` é opcional, `{n, tamanho, minimo, vao, altura}`, com tamanho, vão e altura em % da largura; cada tamanho é `{largura, base, relevo, versao, camada, simplificar, borda, estrelas}`, em mm, com `estrelas` ligado ou desligado.

### 3MF da A1 mini

O 3MF do gerador de escudos leva o perfil inteiro da A1 mini com bico de 0,4 mm (impressora, processo da altura de camada escolhida e Bambu PLA Basic), com paredes Arachne, e as pausas em `Metadata/custom_gcode_per_layer.xml`, com o comando de pausa da A1 mini (`M400 U1`). Depois de atualizar o Bambu Studio: `node escudos/ferramentas/gerar-perfis.js`.

### Arquivo de dados do cachorro

A página não traz a receita: ela lê um arquivo de dados. No computador, procura `cachorro-privado/cachorro-dados.js` (pasta fora do repositório); no site, o arquivo entra por **abrir dados** ou arrastando, e fica guardado no navegador (IndexedDB) até **remover dados**. Sem arquivo, abre a esfera de `cachorro/js/exemplo.js`, que segue este formato.

O arquivo é JSON, e pode vir depois de `window.SININT_BICHO =`. Ele é lido, nunca executado. Formato 1:

| Campo | O que é |
|---|---|
| `formato` | `1` |
| `id` | letras minúsculas, números e hífen; a pintura fica guardada com esse nome |
| `nome` | nome do bicho, na página e na capa do PDF |
| `autora`, `materiais` | opcionais, usados no PDF: `autora` entra no crédito do rodapé (sem ela, só "uso pessoal"); `materiais` é uma lista de textos |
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

### Arquivos do corpo de amigurumi

A página traz só o corpo de exemplo. As receitas entram por **abrir receita** ou arrastando, e ficam guardadas no navegador (localStorage) até **remover receitas**. São dois arquivos JSON, que podem vir juntos ou separados: `{"formato": "corpinhos-receitas-1", "receitas": [...]}` e `{"formato": "corpinhos-versoes-1", "versoes": [...]}`. O segundo é o mesmo que **exportar versões** escreve. Por esse botão, nada do que já está guardado é trocado sem perguntar.

Cada versão é `{id, receita, nome, descricao, rec}`: `receita` é o `id` da receita original e `rec` é a receita inteira, já mudada. Cada receita tem:

| Campo | O que é |
|---|---|
| `id`, `nome`, `autora` | o `id` usa letras, números e hífen; `autora` aparece no crédito |
| `mm`, `carr` | largura de 1 ponto em mm e altura da carreira em relação a essa largura |
| `cores` | `[[nome, "#rrggbb"]]`, os fios |
| `rosto` | opcional: `cilios`, `sobr`, `blush` e `branco` ligados ou desligados; `reta` faz a sobrancelha reta; `nariz` leva o blush também ao nariz e às pálpebras; `corSobr` é a cor da sobrancelha (`#rrggbb`); `corNariz` faz o nariz bordado, com 2 pontinhos dessa cor; `brancoFora` põe o branco do olho no lado de fora |
| `materiais`, `montagem` | opcionais: listas de frases, mostradas depois das peças, no texto copiado e no PDF |
| `blush` | opcional: lista de manchas, no lugar do blush padrão. No rosto, `{r, pt, alt, larg, f}`: carreira, pontos a partir do meio (vale para os dois lados), altura, largura e força de 0 a 1. Em outra peça, `{peca, de, ate, frente, f}`: carreiras inteiras, ou só a frente delas |
| `sobr` | opcional: `{alt, desce, meio, larg}`, a sobrancelha contada em carreiras acima dos olhos (`alt`), carreiras que desce até a ponta (`desce`), pontos entre as duas (`meio`) e pontos de largura (`larg`) |
| `pecas` | `perna`, `corpo` e `braco`, mais `cabeca` e `orelha` se houver. Uma peça com outro `id` é recusada |
| `braco`, `olhos`, `nariz` | onde ficam: `{l, k}` é o `id` da linha e a repetição dela; `olhos` é `{ref: {l, k}, dist, mm}`, com a distância em pontos; `nariz` é a distância dos olhos, em carreiras |

Cada peça é `{id, nome, vezes, ini, R}`, e pode ter `dentro` (linhas escondidas dentro da cabeça), `fecha` (`ponta` ou `reta`), `oco` e `pose` (`solto`, `arame`, `curto` ou `caido`). `ini` é `{t: "am"}` para anel mágico, `{t: "corr", n}` para correntinha ou `{t: "uniao", n, id}` para a união das pernas com `n` correntinhas (`0` une direto; `antes` é quantos pontos são feitos na 2ª perna antes de unir, e `nota` explica a união). `sentido: "cima"` na cabeça é a que começa pelo encaixe do pescoço e termina no topo: as carreiras do encaixe vão em `dentro`. Na cabeça feita de cima para baixo, `redonda` (0 a 1) arredonda a forma, e `entra` é quantas carreiras do pescoço ficam escondidas (sem ele, tantas quantas houver em `dentro`). `dist` na orelha é a distância do olho, em pontos, e `desce` é quantas carreiras ela fica abaixo da linha dos olhos. `fim` é `[{r, t}]`, os passos depois da última carreira (fechamento, borda), fora da conta. Cada linha de `R` é `{id, t, rep, cor, nota, aba}`: `t` é a carreira escrita, como `(3 pb, 1 aum) × 6`, com pb, aum, dim, BLO, parênteses e ×; `rep` é quantas vezes ela repete; `aba` é a sola feita nas alças livres (`true` em pb, `"pbx"` para uma borda fina em ponto baixíssimo).

As páginas em `vendas/` têm uma cópia do CSS e do `cursor.js` embutida para funcionar sozinhas. Toda mudança em `assets/magamalabares.css` ou `assets/cursor.js` precisa ser copiada para elas.

## Marca, em resumo

- **Logotipo** em Cherry Bomb One, sempre em minúsculas: `magamalabares`.
- **Cores:** só o modo claro, fundo e papel creme, com o vermelho e o verde-folha do cursor de morango (xadrez verde). Sem rosa. Morango para títulos, links e botões; texto em folha só para resultado positivo.
- **Fontes:** Cherry Bomb One (títulos e valores), Patrick Hand (subtítulos e anotações, nunca em campos), Nunito (texto), DM Mono (etiquetas).
- **Pacote:** topo xadrez, bordas de 2px, tracejado nas divisórias, cantos de 6px em campos, botões em pílula, sem sombras.
- **Página inicial:** toldo xadrez, uma tábua por grupo e os pacotes pendurados, cada um com a aba serrilhada, o desenho de uma planta e a ficha "entrega" e "requer". Só ali os pacotes têm sombra.

## Texto

- **Impessoal e direto:** sem "eu", "meu", "sua" ou "você", sem diminutivo, elogio ou conselho. Só entra a instrução necessária para a ação.
- **Caixa baixa** em títulos, abas, botões, rótulos, dicas e mensagens de uma frase. Maiúscula normal em textos com mais de uma frase, nomes próprios e siglas (Shopee, PDF, STL, A1 mini, R1, BLO).
- **Fazenda** no conceito, não na instrução: "variedade nº", "canteiro" e "catálogo de sementes" identificam as partes do site; botões, campos, mensagens e receitas usam o termo comum.
- **Página** no infinitivo ("informar a largura"); **receita** no imperativo ("faça 2", "leia da direita para a esquerda").
- **Um verbo por ação:** abrir, salvar, baixar, importar, exportar, excluir, desfazer. Para apagar dados guardados: "remover … deste navegador".
- **Erro** diz o que houve e o que fazer: "Não foi possível abrir o arquivo. Selecionar um .json exportado por esta página."

## Ferramenta nova

1. Copiar `modelo/` para uma pasta com nome curto em minúsculas.
2. Usar o próximo número de variedade livre (nº 13, nº 14…), no título da aba e em `.mg-numero`. Título com o nome da ferramenta; subtítulo de uma linha com o que ela faz e o que entrega.
3. Limites em um bloco curto; regras, fontes e textos longos dentro de `details.mg-sanfona.mg-letrinha`.
4. Se a ferramenta produz uma receita, perguntar o formato com `assets/pdf-formato.js`, gerar o PDF com `assets/pdf-sinint.js` e `assets/pdf-modelo.js` e incluir o caso em `assets/testes/pdf.js`.
5. Adicionar a linha na tabela acima e um pacote (`.mg-semente`) no grupo correspondente do `index.html`, com nome e descrição.

## Créditos

Cursores: [Strawberry Macro & Micro](https://toumeya.itch.io/strawberry-macromicro-cursor-pack), de [Karenza Sparks](https://toumeya.itch.io/). Grátis para uso não comercial com crédito; a arte não pode ser modificada nem redistribuída.
