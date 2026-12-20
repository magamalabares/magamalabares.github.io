// O gatinho em 3D (three r128). Cada ponto é um X de laçada por baixo: um miolo no fundo e duas pernas que saem do furo
// da carreira anterior. Tudo é uma InstancedMesh só, e a cena é redesenhada só quando algo muda.
// Alvos: o número do ponto no corpo, "rabo0"… (0 é a ponta) ou "orelha_direita_do_gato" / "orelha_esquerda_do_gato".
(function (raiz) {
  "use strict";
  const T = raiz.THREE, F = raiz.GatinhosForma, VOLTA = Math.PI * 2;
  const BASE = 5.75;                            // raio em que a carinha foi desenhada; em outro corpo ela escala junto
  const ALTO = .95;                             // altura de um ponto
  const VISTAS = { frente: [.05, 0], costas: [.22, Math.PI + .35], direita: [.15, 1.3], esquerda: [.15, -1.3], cima: [1.25, 0], barriga: [-1.25, 0] };

  const lum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; };
  const V = (x, y, z) => new T.Vector3(x, y, z), vet = a => new T.Vector3(a[0], a[1], a[2]);
  const linear = c => new T.Color(c).convertSRGBToLinear();
  const mistura = (a, b, t) => {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), f = d => Math.round((x >> d & 255) * (1 - t) + (y >> d & 255) * t);
    return `rgb(${f(16)},${f(8)},${f(0)})`;
  };

  // ---------- peças de fio: [alvo, matriz, sombra] ----------
  function pecasDeFio(receita, pts, pecas) {
    const L = [], forma = receita.forma;
    function lobo(alvo, pos, t, b, sx, sy, sz, giro, sombra = 1) {
      const c = Math.cos(giro), s = Math.sin(giro), x = t.clone().multiplyScalar(c).addScaledVector(b, s), y = b.clone().multiplyScalar(c).addScaledVector(t, -s), z = V().crossVectors(x, y);
      L.push([alvo, new T.Matrix4().makeBasis(x.multiplyScalar(sx), y.multiplyScalar(sy), z.multiplyScalar(sz)).setPosition(pos), sombra]);
    }
    function perna(alvo, de, ate, n, larg, grossa, estica) {
      const y = ate.clone().sub(de), c = y.length(); y.normalize();
      const x = V().crossVectors(y, n).normalize(), z = V().crossVectors(x, y);
      L.push([alvo, new T.Matrix4().makeBasis(x.multiplyScalar(larg), y.multiplyScalar(c * .5 * estica), z.multiplyScalar(grossa)).setPosition(de.clone().add(ate).multiplyScalar(.5)), 1]);
    }
    // Um ponto: miolo escuro no furo, a perna que aparece só um pedaço e a perna grossa que cruza por cima.
    // No aumento e na diminuição as pernas abrem em leque a partir dos furos.
    function ponto(alvo, q, w, h, furos) {
      const N = q.nn, t = q.t, alto = q.pos.clone().addScaledVector(q.b, h * .4), f0 = furos[0], f1 = furos[furos.length - 1];
      lobo(alvo, q.pos.clone().addScaledVector(N, -.28), t, q.b, .74 * w, .7 * h, .2, 0, .6);
      const leque = q.op === "aum" || q.op === "dim" || q.r === 1, j = furos.length > 1 ? 0 : leque ? .06 * w : .25 * w;
      perna(alvo, f1.clone().addScaledVector(t, leque ? j : .36 * w).addScaledVector(N, leque ? -.4 : -.08), alto.clone().addScaledVector(t, (leque ? -.3 : -.38) * w).addScaledVector(N, leque ? .1 : .06), N, (leque ? .36 : .29) * w, leque ? .4 : .3, leque ? 1 : .98);
      perna(alvo, f0.clone().addScaledVector(t, -j).addScaledVector(N, -.3), alto.clone().addScaledVector(t, (leque ? .27 : .2) * w).addScaledVector(N, .2), N, (leque ? .4 : .41) * w, .44, 1.04);
    }

    for (const q of pts) {
      ponto(q.id, q, q.largura, ALTO, q.pais.length ? q.pais.map(k => pts[k].pos.clone().addScaledVector(pts[k].b, .47)) : [V(q.pos.x * .12, q.pos.y * .12, forma.meio_comprimento * .985)]);
      if (q.op !== "pipoca") continue;          // a patinha é um montinho por cima do ponto
      const o = q.pos.clone().addScaledVector(q.nn, .62); o.y -= .25;
      for (let j = 0; j < 7; j++) { const a = j / 7 * VOLTA; lobo(q.id, o.clone().addScaledVector(q.t, Math.cos(a) * .42).addScaledVector(q.b, Math.sin(a) * .42), q.t, q.b, .42, .42, .5, a); }
      lobo(q.id, o.clone().addScaledVector(q.nn, .3), q.t, q.b, .5, .5, .42, 0);
    }

    // orelhas: triângulo macio, levemente dobrado para a frente. [lobos, altura, meia largura]
    const ORELHA = [[5, .1, 1.3], [4, .62, 1.04], [4, 1.12, .8], [3, 1.6, .52], [2, 2.04, .24], [1, 2.4, 0]];
    for (const [lado, id] of Object.entries(pecas.orelhas)) {
      if (id == null) continue;
      const q = pts[id], s = Math.sign(q.pos.x), cima = V(s * .36, 1, .04).normalize(), n = V(s * .12, .05, 1).normalize(), t = V().crossVectors(cima, n).normalize();
      n.crossVectors(t, cima).normalize();
      for (const [quantos, alto, meia] of ORELHA) for (let j = 0; j < quantos; j++) {
        const x = quantos > 1 ? (j / (quantos - 1) * 2 - 1) * meia : 0;
        lobo("orelha_" + lado, q.pos.clone().addScaledVector(q.nn, -.1).addScaledVector(t, x).addScaledVector(cima, alto).addScaledVector(n, .06 * alto * alto - x * x * .12), t, cima, .43, .42, .4, x * -.35);
      }
    }

    // rabo: curto e curvado, com pontos como os do corpo
    if (pecas.rabo != null && receita.rabo) {
      const n = receita.rabo.carreiras, por = receita.rabo.pontos_por_carreira, e = n / 10, rz = pts[pecas.rabo].pos;
      const P = (x, y, z) => rz.clone().add(V(x * e, y < 0 ? y : y * e, z * e));
      const curva = new T.CatmullRomCurve3([P(0, -.5, .1), P(0, 1.5, -.75), P(0, 3.4, -1.1), P(.1, 5.2, -.75), P(.25, 6.6, .35), P(.4, 7, 1.7)]);
      const ponta = curva.getPointAt(1), g = curva.getTangentAt(1), ex = V(1, 0, 0);
      lobo("rabo0", ponta.clone().addScaledVector(g, -.2), ex, V().crossVectors(g, ex).normalize(), .78, .78, .5, 0);
      for (let k = 0; k < n; k++) {
        const pt = curva.getPointAt((k + .5) / n), tg = curva.getTangentAt((k + .5) / n), ey = V().crossVectors(tg, ex).normalize();
        for (let j = 0; j < por; j++) {
          const a = (j + k * .12) / por * VOLTA, nn = ex.clone().multiplyScalar(Math.cos(a)).addScaledVector(ey, Math.sin(a));
          const q = { pos: pt.clone().addScaledVector(nn, .74 * por / 6), nn, t: V().crossVectors(tg, nn).normalize(), b: tg.clone().negate() };
          ponto("rabo" + (n - 1 - k), q, .84, .9, [q.pos.clone().addScaledVector(tg, .42)]);
        }
      }
    }
    return L;
  }

  // Bolinha de fio: levemente irregular, com a base escura (o furo) e o alto sombreado (o sulco entre as carreiras).
  function bolinha() {
    const g = new T.SphereGeometry(1, 16, 12), p = g.attributes.position, v = V(), tons = [];
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      const f = 1 + .025 * Math.sin(v.x * 11 + v.y * 6) * Math.cos(v.z * 10 - v.y * 8), e = .93 + .13 * v.y;
      const som = (1 - .62 * Math.pow(Math.max(0, -v.y), 1.7) - .16 * Math.pow(Math.max(0, v.y), 5)) * (.8 + .2 * Math.max(0, Math.min(1, v.z + .5)));
      p.setXYZ(k, v.x * f * e, v.y * f, v.z * f * e); tons.push(som, som, som);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(tons, 3)); g.computeVertexNormals(); return g;
  }
  // Relevo de pelinho, sempre igual (sorteio com semente fixa).
  function pelinho() {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), d = g.createImageData(128, 128); let n = 7;
    for (let i = 0; i < 16384; i++) { n = (n * 16807) % 2147483647; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 110 + n % 146; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0); g.globalAlpha = .5; g.drawImage(c, 0, 0, 64, 64, 0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, .5); return t;
  }
  // Veludo: um brilho da própria cor na borda de cada ponto.
  function fioDeVeludo() {
    const m = new T.MeshStandardMaterial({ roughness: 1, vertexColors: true, bumpMap: pelinho(), bumpScale: .05 });
    m.userData.veludo = true;
    m.onBeforeCompile = sh => {
      if (m.userData.veludo) sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>",
        "float bd=pow(1.0-abs(dot(normalize(vViewPosition),normal)),2.4);gl_FragColor.rgb+=(diffuseColor.rgb*.45+.035)*bd*.55;\n#include <dithering_fragment>");
    };
    m.customProgramCacheKey = () => "fio" + m.userData.veludo;
    return m;
  }

  // Olhinho Sinint: íris em degradê, pupila grande e brilhos. Com preto, a íris fica num castanho bem escuro.
  function olhinho(cor) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d"), b = lum(cor) < 20 ? "#5a4038" : cor;
    const circulo = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, VOLTA); g.fill(); };
    const elipse = (x, y, rx, ry, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, VOLTA); g.fill(); };
    circulo(128, 128, 128, "#17110f");
    const d = g.createLinearGradient(0, 14, 0, 242);
    d.addColorStop(0, mistura(b, "#0c1208", .78)); d.addColorStop(.42, mistura(b, "#1c2a10", .2)); d.addColorStop(.75, mistura(b, "#ffffff", .28)); d.addColorStop(1, mistura(b, "#fffbe0", .66));
    circulo(128, 128, 118, d); elipse(128, 122, 56, 70, "#120d0c");
    g.save(); g.beginPath(); g.arc(128, 128, 118, 0, VOLTA); g.clip(); elipse(128, 6, 150, 52, "rgba(12,9,9,.5)"); g.restore();
    circulo(86, 84, 30, "#fff"); circulo(166, 164, 14, "#fff"); circulo(178, 104, 8, "rgba(255,255,255,.9)"); elipse(128, 222, 56, 10, "rgba(255,255,255,.35)");
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }

  /* criar(canvas, { aoTocar(alvo), aoPassar(alvo ou null), aoGirar(nome da vista ou null) }) */
  function criar(cv, ev = {}) {
    const rd = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), cena = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 1, 400), grupo = new T.Group();
    rd.outputEncoding = T.sRGBEncoding; cena.add(grupo);
    cena.add(new T.HemisphereLight(0xffffff, 0xb9a9a0, .7));
    const sol = new T.DirectionalLight(0xffffff, .62); sol.position.set(-8, 16, 14); cena.add(sol);
    const geo = bolinha(), fio = fioDeVeludo(), rosto = new T.Group(), rosa = linear("#f29aa2"), aviso = linear("#ffab00"), cor = new T.Color();
    grupo.add(rosto);

    let rec = null, pts = [], L = [], mesh = null, porAlvo = new Map(), tons = [], bochechas = [], k = 1, temRabo = false;
    let rx = .2, ry = -.55, zoom = 1, aceso = null, ultimaCara = "", nitidez = 2, pedido = 0;

    // ---------- corpo ----------
    // A canhota é montada como destra e virada no espelho no fim: o X inteiro vira junto, inclusive a perna grossa.
    function montar(receita, { inclinacao, canhota = false } = {}) {
      rec = receita; k = rec.forma.raio / BASE;
      const crus = F.pontos(rec, { inclinacao }), pecas = F.pecas(rec, crus, canhota); temRabo = pecas.rabo != null && !!rec.rabo;
      pts = crus.map(p => ({ ...p, pos: vet(p.pos), t: vet(p.t), b: vet(p.b), nn: vet(p.nn) }));
      L = pecasDeFio(rec, pts, pecas);
      if (canhota) {
        const s = new T.Matrix4().makeScale(-1, 1, 1);
        for (const l of L) l[1].premultiply(s).multiply(s);
        for (const p of pts) p.pos.x = -p.pos.x;
      }
      if (!mesh || mesh.count !== L.length) {
        if (mesh) { grupo.remove(mesh); mesh.dispose(); }
        mesh = new T.InstancedMesh(geo, fio, L.length); mesh.frustumCulled = false; grupo.add(mesh);
      }
      L.forEach((l, i) => mesh.setMatrixAt(i, l[1])); mesh.instanceMatrix.needsUpdate = true;
      porAlvo = new Map(); L.forEach((l, i) => { if (!porAlvo.has(l[0])) porAlvo.set(l[0], []); porAlvo.get(l[0]).push(i); });
      // a bochecha fica na altura do ponto mais próximo dela
      const perto = pts.filter(p => p.r <= rec.mapa.rosto[1] + 1);
      bochechas = [-1, 1].map(l => {
        const x = l * 3.75 * k, y = -1.15 * k;
        return V(x, y, perto.reduce((m, p) => { const h = Math.hypot(p.pos.x - x, p.pos.y - y); return h < m[0] ? [h, p.pos.z] : m; }, [9, 0])[1]);
      });
      aceso = null; tons = []; ultimaCara = "";
    }

    // corDe(alvo) devolve a cor em #rrggbb. O blush só puxa para rosa os pontos claros perto das bochechas: não muda a cor do fio.
    function pintar(corDe) {
      const ate = rec.mapa.rosto[1] + 2; tons = new Array(L.length);
      for (const [alvo, quais] of porAlvo) {
        const h = corDe(alvo); cor.copy(linear(h));
        if (typeof alvo === "number" && pts[alvo].r <= ate && lum(h) > 110) {
          let f = 0; for (const b of bochechas) { const d = pts[alvo].pos.distanceTo(b) / k; f = Math.max(f, Math.exp(-d * d / 1.5)); }
          cor.lerp(rosa, f * .62);
        }
        for (const i of quais) { tons[i] = cor.clone().multiplyScalar(L[i][2]); mesh.setColorAt(i, tons[i]); }
      }
      if (aceso != null) acende(aceso, true);
      mesh.instanceColor.needsUpdate = true; pedir();
    }
    function acende(alvo, liga) { for (const i of porAlvo.get(alvo) || []) mesh.setColorAt(i, liga ? cor.copy(tons[i]).lerp(aviso, .72) : tons[i]); }
    function destacar(alvo) {
      if (alvo === aceso || !tons.length) return;
      if (aceso != null) acende(aceso, false);
      aceso = alvo; if (alvo != null) acende(alvo, true);
      mesh.instanceColor.needsUpdate = true; pedir();
    }

    // ---------- carinha ----------
    function liso(x, y, d) {                    // a superfície sem os pontos, d para fora
      const { raio: A, meio_comprimento: B, expoente_perfil: e1, expoente_secao: e2 } = rec.forma;
      const ro = Math.pow(Math.pow(Math.abs(x), e2) + Math.pow(Math.abs(y / F.ACHATA), e2), 1 / e2) / A;
      return V(x, y, B * Math.pow(Math.max(0, 1 - Math.pow(Math.min(ro, 1), e1)), 1 / e1) + d);
    }
    function carinha({ tipo, olho, nariz, escuro }) {
      const chave = [tipo, olho, nariz, escuro].join(); if (chave === ultimaCara) return; ultimaCara = chave;
      for (const m of rosto.children.slice()) { rosto.remove(m); m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); }
      // em gatinho de rosto escuro o bordado fica claro
      const linha = (p, c, grossa, alto = .5) => {
        const curva = new T.CatmullRomCurve3(p.map(a => liso(a[0] * k, a[1] * k, alto)));
        rosto.add(new T.Mesh(new T.TubeGeometry(curva, 20, grossa * k, 8), new T.MeshStandardMaterial({ color: escuro ? new T.Color(0xf5f0ea) : linear(c), roughness: 1 })));
      };
      const R = 1.02 * k, ox = 2.85, oy = .42, PRETO = 0x1d1614;
      for (const l of [-1, 1]) {
        if (tipo === "soninho") {
          linha([[l * ox - .95, .35], [l * ox - .5, -.02], [l * ox, -.16], [l * ox + .5, -.02], [l * ox + .95, .35]], PRETO, .13, .52);
          for (const [x0, y0, x1, y1] of [[.95, .35, 1.35, .3], [.68, .08, 1.02, -.12]]) linha([[l * (ox + x0), y0], [l * (ox + (x0 + x1) / 2), (y0 + y1) / 2], [l * (ox + x1), y1]], PRETO, .085, .52);
          continue;
        }
        const g = new T.SphereGeometry(R, 40, 20, 0, VOLTA, 0, Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv; g.rotateX(Math.PI / 2);
        for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / R / 2, .5 + p.getY(i) / R / 2);
        const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: olhinho(olho) })), e = liso(l * ox * k, oy * k, .36);
        m.scale.z = .55; m.position.set(e.x, e.y, e.z + .12); m.rotation.y = l * .2; rosto.add(m);
      }
      const g = new T.SphereGeometry(.36 * k, 24, 18), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * (1 + p.getY(i) / k * 1.5));
      g.computeVertexNormals();
      const n = new T.Mesh(g, new T.MeshStandardMaterial({ color: linear(nariz === "preto" ? 0x1d1818 : 0xe58f93), roughness: .75 }));
      n.position.copy(liso(0, .1 * k, .42)); n.scale.set(1.15, .74, .6); rosto.add(n);
      for (const l of [-1, 1]) {
        linha([[0, -.1], [l * .06, -.42], [l * .34, -.62], [l * .66, -.5], [l * .8, -.24]], PRETO, .075);
        for (const [y0, y1] of [[.05, .12], [-.55, -.68]]) linha([[l * 4.25, y0], [l * 4.65, (y0 + y1) / 2 + .03], [l * 5.05, y1]], 0x6b5a55, .045, .6);
      }
      pedir();
    }

    // ---------- desenho ----------
    // dist e alto são as medidas do gatinho de rabo em pé; sem rabo a câmera chega mais perto e mira no meio
    function enquadra(w, h, dist, alto) {
      const d = dist * k * (temRabo ? 1 : .72), y = temRabo ? alto * k : 0;
      cam.aspect = w / h; cam.position.set(0, y, d); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
    }
    function desenhar() {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || !mesh || !tons.length) return;
      rd.setPixelRatio(Math.min(raiz.devicePixelRatio || 1, nitidez)); rd.setSize(w, h, false);
      enquadra(w, h, (w / h < .9 ? 50 : 46) * zoom, 2.7);
      grupo.rotation.set(rx, ry, 0); rd.render(cena, cam);
    }
    function pedir() { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; desenhar(); }); }
    // Foto em PNG transparente, sem o destaque e sem mexer no ângulo da tela.
    function foto(x, y, w, h, dist = 46, alto = 2.7) {
      const a = aceso, veludo = fio.userData.veludo; destacar(null);
      if (!veludo) { fio.userData.veludo = true; fio.needsUpdate = true; }
      rd.setPixelRatio(1); rd.setSize(w, h, false); enquadra(w, h, dist, alto); grupo.rotation.set(x, y, 0); rd.render(cena, cam);
      const u = cv.toDataURL("image/png");
      if (!veludo) { fio.userData.veludo = false; fio.needsUpdate = true; }
      destacar(a); desenhar(); return u;
    }
    function vista(nome) { [rx, ry] = VISTAS[nome]; zoom = 1; pedir(); if (ev.aoGirar) ev.aoGirar(nome); }

    // ---------- gestos: arrastar gira, toque curto pinta, pinça ou roda aproxima ----------
    const raio = new T.Raycaster(), dedos = new Map(); let andou = 0, pinca = 0, quadros = [], passando = 0;
    function alvoEm(x, y) {
      const b = cv.getBoundingClientRect(); raio.setFromCamera({ x: (x - b.left) / b.width * 2 - 1, y: 1 - (y - b.top) / b.height * 2 }, cam);
      const h = mesh && raio.intersectObject(mesh)[0]; return h ? L[h.instanceId][0] : null;
    }
    const aproxima = f => { zoom = Math.min(1.5, Math.max(.35, zoom * f)); pedir(); };
    const abertura = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    // Se girar estiver pesado num aparelho de toque, o veludo e a nitidez saem da tela (as fotos continuam completas).
    function alivia(t) {
      if (!fio.userData.veludo || !raiz.matchMedia("(pointer: coarse)").matches) return;
      quadros.push(t); if (quadros.length < 25) return;
      const media = (quadros[24] - quadros[4]) / 20; quadros = [];
      if (media > 45 && media < 400) { fio.userData.veludo = false; fio.needsUpdate = true; nitidez = 1; }
    }
    cv.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse" && e.button) return;
      if (dedos.size) andou = 99; else { andou = 0; quadros = []; }
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch { /* o toque já acabou */ }
      if (dedos.size === 2) pinca = abertura();
    });
    cv.addEventListener("pointermove", e => {
      const d = dedos.get(e.pointerId);
      if (!d) {
        if (e.pointerType === "mouse" && ev.aoPassar && !passando) { const { clientX: x, clientY: y } = e; passando = requestAnimationFrame(() => { passando = 0; ev.aoPassar(alvoEm(x, y)); }); }
        return;
      }
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
      if (dedos.size === 2) { const a = abertura(); if (pinca && a) aproxima(pinca / a); pinca = a; return; }
      const parado = andou <= 5; andou += Math.abs(dx) + Math.abs(dy);
      if (andou <= 5) return;
      if (parado) { if (ev.aoPassar) ev.aoPassar(null); if (ev.aoGirar) ev.aoGirar(null); }
      ry += dx * .01; rx = Math.max(-1.5, Math.min(1.5, rx + dy * .01)); pedir(); alivia(e.timeStamp);
    });
    const solta = e => {
      if (!dedos.delete(e.pointerId)) return;
      if (e.type === "pointerup" && !dedos.size && andou <= 5 && ev.aoTocar) { const a = alvoEm(e.clientX, e.clientY); if (a != null) ev.aoTocar(a); }
    };
    cv.addEventListener("pointerup", solta); cv.addEventListener("pointercancel", solta);
    cv.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !dedos.size && ev.aoPassar) { cancelAnimationFrame(passando); passando = 0; ev.aoPassar(null); } });
    cv.addEventListener("wheel", e => { e.preventDefault(); aproxima(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false });
    new ResizeObserver(pedir).observe(cv);

    return { montar, pintar, destacar, carinha, vista, foto, aproxima, alvoEm, angulo: () => [rx, ry, zoom] };
  }

  raiz.GatinhosGato3D = { criar, lum, VISTAS };
})(globalThis);
