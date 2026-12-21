# Gerador de palanques Sinint

Página estática (sem servidor): gera o palanque, a haste em T e a garra-pinça e entrega um `.zip` pronto para o Bambu Studio (A1 mini, PLA Speed+). É a variedade Nº 4 do magamalabares; o visual vem de `../assets/magamalabares.css` e `palanques.css`.

Para testar no computador, sirva a raiz do site por HTTP (o simulador da garra roda num *web worker*, que o navegador não abre direto de `file://`):

```
python3 -m http.server 8000
# abra http://localhost:8000/palanques/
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
js/vendor/malha.js      Delaunator + Constrainautor (malha triangular), num arquivo só
testes/                 testes no Node (a página não usa)
```

`js/app.js` é o gerador antigo (arquivo único) formatado. As únicas mudanças nele chamam `globalThis.SinintPinca` (busque por esse nome): furo do palanque, torrinha das bases finas, haste deitada e em pé, garra, afastamento da haste (`stMax`), prévia, download e textos do LEIA-ME. As marcadas com `SinintVista` (busque por esse nome) mostram cada peça sozinha na prévia (Montado, Palanque, Garra, Haste) e baixam o .stl de uma peça só.

As marcadas com `SinintSuporte` ligam o suporte 3 pinos.

## Suporte 3 pinos

É um modelo que traz a própria base e os próprios pinos, para bichos de quatro patas. Os dois pinos menores (Ø 4 mm) vão nas patas e o maior (Ø 5 mm) no corpo. Tudo sai de duas distâncias, de centro a centro: entre as patas, e do centro do bicho à linha das patas. A base é centrada no menor círculo que passa pelos três furos, com 14,4 mm de sobra em volta, até 17,6 cm (a mesa da A1 mini). As medidas de partida são as do suporte do cachorro: 60 e 80 mm, pinos de 3 e 6 cm, base de 12 cm.

Os pinos têm um lado chato, que fica na mesa na impressão e só deixa o pino entrar no furo de um jeito. O selo não passa por cima dos furos, porque o chão deles (0,8 mm) é mais fino que a gravação.

## Como a garra funciona

- A haste é em T (aba 6,0 × 1,4 mm + nervura 1,6 mm, 4,5 mm no total; ponta chanfrada 0,4). A aba fica virada para a boneca, como no suporte comprado. Nas bonecas de 25 e 30 cm a haste e a garra são as mesmas, escaladas 1,25× (ainda sem teste).
- A garra é uma chapa impressa deitada. A fenda da nervura é mais estreita que a nervura (o **aperto**). A cabeça é cortada ao meio e as duas metades só se ligam pela moldura da janela e pelo arco de trás da argola: isso é a **mola**.
- Ao abrir, cada metade gira (abre em "V", mais atrás que na frente). Por isso a fenda da nervura é levemente **cônica**, mais estreita atrás: na haste, as paredes ficam paralelas e encostam na nervura inteira.
- A haste entra pelo lado de baixo da garra (a face da mesa, com chanfro de 0,6 mm).

## Pé da haste (bases finas)

Nas bases finas o furo em T não cabe no palanque, então a haste ganha um pé em volta do furo (no lugar da antiga torrinha quadrada com 4 aletas). O pé é escolhido na ficha (`name="peHaste"`) e fica lembrado no navegador. Medidas da haste de 4 mm; na de 5 mm (25 e 30 cm) tudo escala 1,25×. Todos afinam para cima (imprimem sem suporte) e deixam o furo em T inteiro dentro do pé.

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

As forças (`FIRMEZAS`) são contadas com o contato real: normal 1,8 N (a garra de 4 pontinhos aprovada em 06/12/2026), firme 2,3 N e bem firme 2,8 N (as garras coração aprovadas em 06/12/2026), de cada lado da nervura. O resultado fica guardado no navegador (`localStorage`), então a mesma combinação não é calculada de novo.

O quadro "Mola da garra" mostra a força, a chapa, o aperto, a tensão e um mapa de onde a peça trabalha mais.

## Calibrar

Os números que mais importam ficam no topo de `js/garra/pinca.js`:

- `FIRMEZAS` — força de cada nível (N);
- `SIGMA_LIM_PADRAO` — tensão máxima parada na haste (o PLA cede com o tempo, mais rápido com tensão alta e calor);
- `APERTO_MIN`, `APERTO_MAX` — faixa do aperto;
- `FATOR_TENSAO` — margem do simulador do navegador sobre o Python de referência.

Depois de mudar, apague o cálculo guardado no navegador (ou troque `CHAVE_LS`, hoje `sinint-pinca-v2`, para `sinint-pinca-v3`).

## Testes

```
cd testes
npm install
node validar-fea.mjs        # simulador do navegador × referência em Python (k ≤ 5%, tensão ≤ 8%)
node testar-pinca.mjs 12 19 # ajuste para pescoço 12 mm, haste a 19 mm do centro
node testar-hastes.mjs      # haste em T cabe no furo do palanque
node testar-suporte.mjs     # suporte 3 pinos × peças originais, e outras medidas
```

Resultado em 06/12/2026: rigidez +1,6 a +2,3% e tensão −3 a −7% em relação ao Python (por isso o `FATOR_TENSAO` de 1,07).

## Licenças das bibliotecas embutidas

three.js (MIT), opentype.js (MIT), fflate (MIT), manifold-3d (Apache-2.0), Delaunator (ISC), Constrainautor (ISC), robust-predicates (Unlicense). Fontes Fredoka e Nunito (SIL Open Font License).
