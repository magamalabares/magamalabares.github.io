# gerador de suportes

Página estática (sem servidor): gera a base (`palanque` no código), a haste em T e a garra-pinça e entrega um `.zip` para o Bambu Studio (A1 mini, PLA Speed+). O visual vem de `../assets/magamalabares.css` e `palanques.css`.

Para testar no computador, servir a raiz do site por HTTP (o simulador da garra roda num *web worker*, que o navegador não abre direto de `file://`):

```
python3 -m http.server 8000
# abrir http://localhost:8000/palanques/
```

## O que tem aqui

```
index.html              página (ficha, prévia 3D, guia de impressão)
palanques.css           estilos próprios da página
js/assets.js            fontes (Fredoka, Nunito) e o manifold.wasm, em base64
js/app.js               o gerador (three.js, opentype, fflate e manifold embutidos)
js/garra/pinca.js       garra-pinça, haste em T e furo em T + ajuste automático da mola
js/garra/fea-core.js    simulador da mola (elementos finitos 2D, sem dependências de tela)
js/garra/fea-worker.js  roda o simulador em segundo plano
js/suporte.js           suporte 3 pinos: base redonda, pinos das patas e pino do corpo
js/casal.js             suportes para casal: oval, deque de ripas, cerquinha, arco e coração
js/vendor/malha.js      Delaunator + Constrainautor (malha triangular), num arquivo só
testes/                 testes no Node (a página não usa)
```

`js/app.js` é o gerador antigo (arquivo único) formatado. As únicas mudanças nele chamam `globalThis.SinintPinca` (busque por esse nome): furo do palanque, torre das bases finas, haste deitada e em pé, garra, afastamento da haste (`stMax`), prévia, download e textos do LEIA-ME. As marcadas com `SinintVista` (busque por esse nome) mostram cada peça sozinha na prévia (montado, base, garra, haste) e baixam o .stl de uma peça só.

As marcadas com `SinintSuporte` ligam o suporte 3 pinos. As marcadas com `SinintCasal` ligam os suportes para casal.

A ficha tem quatro abas (`SinintAbas`): **suportes padrão** (os modelos de base, um amigurumi), **temáticos** (um amigurumi), **modelo fixo** (a base com 3 pinos, em que só a posição e a altura dos pinos mudam) e **suportes de casal**. A aba segue o modelo escolhido; ao trocar de aba, volta o último modelo usado nela (guardado no navegador).

## Aba de temáticos, largura do amigurumi e espessura

- Busque por `SinintLargura` no `app.js`. A base só aumenta: `aplicarLargura` troca `R`, `off` e `pleats` da tabela `jt` (os valores de fábrica ficam em `jt0`), e furo, pé, mola, selo e validações seguem daí. Os temáticos crescem por igual nas três medidas, então nenhum detalhe fica menor e nenhum balanço piora.
- Para um temático novo: `util` é a maior largura de amigurumi que cabe em cima e `caixa` é largura × profundidade, em mm, no desenho de Ø 6 cm.
- O limite é a base caber na mesa (`MESA_BASE`, 170 mm). A largura só vale na aba temáticos; os suportes padrão usam sempre os valores de fábrica.
- `SinintEspessura`: temáticos com `estica: [baixo, cima]` têm espessura ajustável (mm). Só o miolo da altura estica; a borda e os sulcos do tampo ficam iguais.
- Temáticos de 22/12/2026 feitos para uma cor e bico de 0,4 mm. Fonte das malhas em Python, fora do site.

## Suportes para casal

Cinco modelos para dois amigurumis lado a lado na mesma base: **oval**, **deque de ripas**, **cerquinha**, **arco** e **coração**. A ficha é a mesma do gerador: cada amigurumi escolhe a altura nas mesmas fichas (8 a 30 cm), a fixação é uma só para os dois (garra no pescoço, pino central ou pinos nos pés, com arame no furo) e as medidas da fixação aparecem em duas colunas, esquerda e direita (vistos de frente). A garra só aparece quando os dois tamanhos têm garra (12 cm ou mais).

- Cada amigurumi ocupa o círculo do palanque do seu tamanho (`R` da tabela `jt`); os dois círculos ficam centrados em x = 0. A distância de partida é R + R + 12 mm, sem passar de 158 − R − R (para a base caber na mesa).
- **Lugar e giro:** cada amigurumi tem a distância ao centro da base, o avanço para a frente (−60 a 100 mm) e o giro (−90 a 90°, positivo para o par). A **garra** pode girar em volta do pescoço (`giroGarra`, −120 a 120°) sem virar o amigurumi: a haste, o pé e o furo em T vão junto. Nos **pinos dos pés**, além da distância entre eles, o `passo` deixa um pé à frente do outro. A planta da ficha (vista de cima) muda tudo isso arrastando; os campos valem para o teclado. A base se ajusta em volta e os nomes ficam na frente de tudo.
- **Espelhar** (`espelhar`): o lugar, o giro, o giro da garra e o passo de um lado são copiados para o outro (o passo com o sinal trocado). Ao ligar, vale a maior das duas distâncias ao centro. Tamanho e distância entre os pés continuam de cada um.
- **Espaço atrás** (`fundo`), a partir da linha y = 0: até a cerca (de partida, R + 10 mm), até o arco (0,2 R) ou até a borda de trás (R + 2 mm; é um mínimo, porque a base ainda precisa conter o resto).
- Hastes, pinos, cerca e colunas que se encostam viram erro, com a dica do que mudar.
- A prévia mostra amigurumis de exemplo translúcidos (`boneco`), que não vão para o .zip.
- A base contém os dois círculos, os pés das hastes, os nomes e, no arco, os rasgos das colunas. O oval e o arco são a menor elipse que contém tudo (profundidade ÷ largura de 0,64 a 0,78 no oval e de 0,5 a 0,75 no arco); o coração (`MEIO_CORACAO`: dois lóbulos, recorte e ponta arredondados) é a menor escala que contém tudo.
- Espessura: a do palanque fino do maior amigurumi + 2 mm (oval e cerquinha) ou + 4 mm (os outros); com pinos, ao menos 7 mm (furo de 5,5 mm).
- Garra: a haste em T e o furo em T do gerador, atrás de cada pescoço, com o pé das bases finas (o escolhido na ficha). Cada garra tem a mola calculada para o seu pescoço e a sua haste: o `pinca.js` guarda uma garra por lado e faz as contas uma de cada vez.
- Pinos: furo de Ø fio + 0,25 mm, com a profundidade e os cortes do arame do gerador. O pé esquerdo é o do amigurumi (que olha para a frente).
- Cerquinha: cerca de 2,4 mm impressa deitada, encaixada num rasgo de 8 mm do ressalto de trás, com portão vazado em coração. De partida, cada garra tem a própria haste e a cerca fica livre atrás. Com “prender as garras nas estacas da cerca” (`estacas`), as duas estacas altas da cerca têm o T da haste (aba virada para os amigurumis) a partir de 12 mm abaixo da garra, e as duas hastes ficam à mesma distância dos pescoços (a maior das duas); nesse modo não há avanço nem giro.
- Arco: duas colunas de 12 × 5 mm com folhas, encaixadas em rasgos da base, e meio arco com coração no alto, encaixado nas espigas das colunas. Altura das colunas de partida: a do maior amigurumi + 1 cm, até 20 cm.
- Deque: 9 tábuas com as pontas de trás desencontradas e juntas de 0,8 mm (que param antes dos furos e dos postes), tábua dos nomes na frente e dois postes de amarração (opcionais).
- Nomes e data (opcionais) gravados 0,6 mm na frente do tampo, na Fredoka: 6 mm e 4,5 mm, menores ou em duas linhas quando não cabem. Os caracteres que a fonte não tem são avisados e não são gravados.
- Selo: o do gerador, procurado em volta do centro da base, fora dos furos e dos pés das hastes.
- O .zip traz um .3mf por mesa (a peça que só cabe na diagonal vai numa mesa própria, girada 45°), um .stl de cada peça e o LEIA-ME. Quando a base ou uma peça não cabe na mesa, a página avisa e sugere o que mudar.

Ainda não testado: as bases para casal não foram impressas; as folgas dos encaixes novos (0,2 mm de cada lado no rasgo da cerca, nos rasgos das colunas e nas espigas do arco) e a firmeza da cerca de 2,4 mm segurando as garras. A página e o LEIA-ME avisam, junto com o aviso de peças pequenas (não usar em brinquedos para crianças menores de 3 anos).

## Suporte 3 pinos

É um modelo que traz a própria base e os próprios pinos, para bichos de quatro patas. Os dois pinos menores (Ø 4 mm) vão nas patas e o maior (Ø 5 mm) no corpo. Tudo sai de duas distâncias, de centro a centro: entre as patas, e do centro do bicho à linha das patas. A base é centrada no menor círculo que passa pelos três furos, com 14,4 mm de sobra em volta, até 17,6 cm (a mesa da A1 mini). As medidas de partida são as do suporte do cachorro: 60 e 80 mm, pinos de 3 e 6 cm, base de 12 cm.

Os pinos têm um lado chato, que fica na mesa na impressão e só deixa o pino entrar no furo de um jeito. O selo não passa por cima dos furos, porque o chão deles (0,8 mm) é mais fino que a gravação.

## Como a garra funciona

- A haste é em T (aba 6,0 × 1,4 mm + nervura 1,6 mm, 4,5 mm no total; ponta chanfrada 0,4). A aba fica virada para a boneca, como no suporte comprado. Nas bonecas de 25 e 30 cm a haste e a garra são as mesmas, escaladas 1,25× (ainda sem teste).
- A garra é uma chapa impressa deitada. A fenda da nervura é mais estreita que a nervura (o **aperto**). A cabeça é cortada ao meio e as duas metades só se ligam pela moldura da janela e pelo arco de trás da argola: isso é a **mola**.
- Ao abrir, cada metade gira (abre em "V", mais atrás que na frente). Por isso a fenda da nervura é levemente **cônica**, mais estreita atrás: na haste, as paredes ficam paralelas e encostam na nervura inteira.
- A haste entra pelo lado de baixo da garra (a face da mesa, com chanfro de 0,6 mm).

## Pé da haste (bases finas)

Nas bases finas o furo em T não cabe no palanque, então a haste ganha um pé em volta do furo (no lugar da antiga torre quadrada com 4 aletas). O pé é escolhido na ficha (`name="peHaste"`) e fica lembrado no navegador. Medidas da haste de 4 mm; na de 5 mm (25 e 30 cm) tudo escala 1,25×. Todos afinam para cima (imprimem sem suporte) e deixam o furo em T inteiro dentro do pé.

- **Discreto:** contorno do T + 1,6 mm de parede, cantos redondos, chanfro de 0,4 mm no topo, saia côncava de 1,8 mm na base.
- **Elegante** (padrão): contorno do T + 1,6 mm de parede com cantos vivos, chanfro de 0,4 mm no topo, saia em parábola que encosta na parede sem quina, abrindo 2 mm na base, nos 60% de baixo; os cantos da saia são arredondados.
- **Trompete:** redondo, Ø 12 mm no topo com borda arredondada de 0,8 mm, abrindo em curva côncava até Ø 20 mm nos 70% de baixo.

O pé inteiro fica dentro do palanque, a pelo menos 1 mm da borda (2 mm no babadinho, por causa do babado em relevo). Se não couber, a haste chega mais perto do centro, como já acontece no degrau e no oval; o pescoço continua no centro e só o braço da garra encurta. Isso pesa mais no trompete (Ø 20 mm, 25 mm nas de 25 e 30 cm): no oval fino, no babadinho e nas bases finas de 25 cm a haste fica de 1 a 7 mm mais perto do centro. A conta fica em `peLimite` no `app.js`, com o contorno da base do pé que vem de `pegada()` no `pinca.js`.

O pé fica em `torre(rod, altura, off, tipo)` no `pinca.js` (medidas em `PES`). As curvas são empilhadas em fatias de 0,12 mm, a altura da camada; o trompete é girado em volta da haste.

## Ajuste automático (pinca.js → `afinar`)

Para cada estilo, pescoço e afastamento da haste, o gerador simula a mola no navegador (cada conta leva ~0,5 s; o ajuste todo, alguns segundos) e escolhe:

1. a **moldura** mais larga que ainda deixa o aperto ≥ 0,9 mm com a tensão no limite (`SIGMA_LIM_PADRAO`, 25,5 MPa, a das garras coração firme e bem firme aprovadas em 06/12/2026);
2. o **aperto** = limite de tensão ÷ (tensão por mm de aperto), entre 0,9 e 1,2 mm;
3. a **chapa** que dá a força escolhida (múltiplo de 0,12 mm, de 3 a 7,2 mm);
4. se não couber, **afasta a haste** 1 mm por vez até o limite do modelo, e avisa.

As forças (`FIRMEZAS`) são contadas com o contato real: normal 1,8 N (a garra de 4 pontos aprovada em 06/12/2026), firme 2,3 N e bem firme 2,8 N (as garras coração aprovadas em 06/12/2026), de cada lado da nervura. O resultado fica guardado no navegador (`localStorage`), então a mesma combinação não é calculada de novo.

O quadro "Mola da garra" mostra a força, a chapa, o aperto, a tensão e um mapa de onde a peça trabalha mais.

## Calibrar

Os números que mais importam ficam no topo de `js/garra/pinca.js`:

- `FIRMEZAS` — força de cada nível (N);
- `SIGMA_LIM_PADRAO` — tensão máxima parada na haste (o PLA cede com o tempo, mais rápido com tensão alta e calor);
- `APERTO_MIN`, `APERTO_MAX` — faixa do aperto;
- `FATOR_TENSAO` — margem do simulador do navegador sobre o Python de referência.

Depois de mudar, apagar o cálculo guardado no navegador (ou trocar `CHAVE_LS`, hoje `sinint-pinca-v2`, para `sinint-pinca-v3`).

## Testes

```
cd testes
npm install
node validar-fea.mjs        # simulador do navegador × referência em Python (k ≤ 5%, tensão ≤ 8%)
node testar-pinca.mjs 12 19 # ajuste para pescoço 12 mm, haste a 19 mm do centro
node testar-hastes.mjs      # haste em T cabe no furo do palanque
node testar-suporte.mjs     # suporte 3 pinos × peças originais, e outras medidas
node testar-casal.mjs       # suportes para casal: 5 modelos × fixações × pares de tamanhos (demora; "rapido" para alguns pares, "c_arco" etc. para um modelo, "posicoes" para lugar e giro)
```

Resultado em 06/12/2026: rigidez +1,6 a +2,3% e tensão −3 a −7% em relação ao Python (por isso o `FATOR_TENSAO` de 1,07).

## Licenças das bibliotecas embutidas

three.js (MIT), opentype.js (MIT), fflate (MIT), manifold-3d (Apache-2.0), Delaunator (ISC), Constrainautor (ISC), robust-predicates (Unlicense). Fontes Fredoka e Nunito (SIL Open Font License).
