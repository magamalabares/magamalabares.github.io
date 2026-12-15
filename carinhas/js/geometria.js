// Nº 5 · Gerador de carinhas · geometria, mesa, STL e .zip.
// Sem DOM: a página (app.js) e o teste (testes/testar.js) usam este mesmo arquivo.
// M é o módulo do manifold-3d já com setup() feito.
(function (raiz, fabrica) {
  const G = fabrica();
  if (typeof module === "object" && module.exports) module.exports = G;
  else raiz.CarinhasGeo = G;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MESA_MM = 180;
  const VAO_MM = 6;
  const FOLGA_PADRAO_MM = 0.15;

  const arred = (x, casas = 6) => Math.round(x * 10 ** casas) / 10 ** casas;

  // ---------- Tamanho ----------
  const minimo = c => c.largura_base_mm * c.escala_minima;
  // Arredondado para cima em 0,1 mm: o número mostrado é sempre aceito.
  const minimoMostrado = c => Math.ceil(arred(minimo(c) * 10, 6)) / 10;
  const tamanhoValido = (c, largura) => largura >= minimo(c) - 1e-9;
  const escalaDe = (c, largura) => largura / c.largura_base_mm;
  const alturaNivel = (camadas, camada) => arred(camadas * camada);

  // ---------- Polígonos ----------
  function aneis(poligonos, s) {
    const r = [];
    for (const p of poligonos) for (const anel of p) r.push(anel.map(([x, y]) => [x * s, y * s]));
    return r;
  }

  const coresDe = c => [...new Set(c.pecas.map(p => p.cor))];

  // Partes para baixar separado: olhos (com sobrancelhas), boca (ou focinho e boca), língua e brilhos.
  // Peças com encaixe (língua, brilhos) são sempre partes próprias: cada uma é de outra cor.
  const PARTES = { olhos: "Olhos", boca: "Boca e focinho", lingua: "Língua", brilhos: "Brilhos" };
  const parteDe = peca =>
    peca.encaixe ? (/^brilho/i.test(peca.peca) ? "brilhos" : "lingua")
    : /^(olho|sobrancelha)/i.test(peca.peca) ? "olhos" : "boca";

  // Caixa de uma carinha numa cor, nas coordenadas do desenho.
  // Peça com encaixe é o vão recuado pela folga: a caixa do vão encolhe a folga de cada lado.
  function caixa(c, largura, cor) {
    const s = escalaDe(c, largura);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const peca of c.pecas) {
      if (peca.cor !== cor) continue;
      const recuo = peca.encaixe ? (peca.encaixe.folga_mm ?? FOLGA_PADRAO_MM) : 0;
      const contorno = peca.encaixe ? aneis(peca.encaixe.poligonos, s) : aneis(peca.niveis.flatMap(n => n.poligonos), s);
      for (const anel of contorno) for (const [x, y] of anel) {
        if (x + recuo < x0) x0 = x + recuo; if (x - recuo > x1) x1 = x - recuo;
        if (y + recuo < y0) y0 = y + recuo; if (y - recuo > y1) y1 = y - recuo;
      }
    }
    return { x0, y0, x1, y1, l: x1 - x0, a: y1 - y0 };
  }

  const alturaMax = (c, camada, cor) =>
    Math.max(...c.pecas.filter(p => p.cor === cor).flatMap(p => p.niveis.map(n => alturaNivel(n.camadas, camada))));

  // ---------- Mesa ----------
  // Prateleiras: maiores primeiro, da esquerda para a direita, 6 mm entre blocos.
  // Cada bloco é uma carinha num tamanho, com as peças na posição do desenho.
  function arrumar(blocos) {
    const ordem = blocos.map((b, i) => i).sort((i, j) => blocos[j].caixa.a - blocos[i].caixa.a || i - j);
    let x = 0, y = 0, alturaLinha = 0, larguraUsada = 0;
    const pos = [];
    for (const i of ordem) {
      const { l, a } = blocos[i].caixa;
      if (x > 0 && x + l > MESA_MM + 1e-9) { y += alturaLinha + VAO_MM; x = 0; alturaLinha = 0; }
      pos[i] = { x, y };
      x += l + VAO_MM;
      alturaLinha = Math.max(alturaLinha, a);
      larguraUsada = Math.max(larguraUsada, x - VAO_MM);
    }
    const alturaUsada = blocos.length ? y + alturaLinha : 0;
    const cabe = larguraUsada <= MESA_MM + 1e-9 && alturaUsada <= MESA_MM + 1e-9;
    // Centraliza o conjunto na área útil; y cresce para o fundo da mesa.
    const dx = cabe ? (MESA_MM - larguraUsada) / 2 : 0;
    const dy = cabe ? (MESA_MM - alturaUsada) / 2 : 0;
    const topo = dy + alturaUsada;
    blocos.forEach((b, i) => {
      // Primeira prateleira no fundo da mesa (y alto), as seguintes para a frente.
      const px = dx + pos[i].x;
      const py = topo - pos[i].y - b.caixa.a;
      b.desloc = [px - b.caixa.x0, py - b.caixa.y0];
      b.pos = [px, py];
    });
    return { blocos, cabe, largura: larguraUsada, altura: alturaUsada, x0: dx, y0: dy };
  }

  // pedidos: [{ carinha, largura }]. Devolve { cor: mesa } na ordem das cores.
  function mesas(pedidos, camada) {
    const porCor = {};
    for (const { carinha, largura } of pedidos) {
      for (const cor of coresDe(carinha)) {
        (porCor[cor] ||= []).push({
          carinha, largura, cor,
          caixa: caixa(carinha, largura, cor),
          altura: alturaMax(carinha, camada, cor),
          pecas: carinha.pecas.filter(p => p.cor === cor).length,
        });
      }
    }
    const r = {};
    for (const cor of Object.keys(porCor)) r[cor] = arrumar(porCor[cor]);
    return r;
  }

  // ---------- Sólidos ----------
  function pecaSolida(M, peca, s, camada) {
    const { Manifold, CrossSection } = M;
    const partes = peca.niveis.map(nivel => {
      let cs;
      if (peca.encaixe) {
        // Cada peça com encaixe usa o próprio vão. A folga não escala: escala o vão e recua depois.
        const vao = new CrossSection(aneis(peca.encaixe.poligonos, s), "Positive");
        cs = vao.offset(-(peca.encaixe.folga_mm ?? FOLGA_PADRAO_MM), "Round");
        vao.delete();
      } else {
        cs = new CrossSection(aneis(nivel.poligonos, s), "Positive");
      }
      const m = Manifold.extrude(cs, alturaNivel(nivel.camadas, camada));
      cs.delete();
      return m;
    });
    if (partes.length === 1) return partes[0];
    const u = Manifold.union(partes);
    partes.forEach(p => p.delete());
    return u;
  }

  // Uma carinha no desenho original (x = 0 no meio do rosto, y = 0 na linha dos olhos). { cor: Manifold }
  // filtro (opcional) escolhe as peças; uma cor sem peças escolhidas fica de fora.
  function gerarCarinha(M, c, largura, camada, filtro = () => true) {
    const s = escalaDe(c, largura);
    const r = {};
    for (const cor of coresDe(c)) {
      const escolhidas = c.pecas.filter(p => p.cor === cor && filtro(p));
      if (!escolhidas.length) continue;
      const pecas = escolhidas.map(p => pecaSolida(M, p, s, camada));
      r[cor] = M.Manifold.compose(pecas);
      pecas.forEach(p => p.delete());
    }
    return r;
  }

  // Todas as carinhas pedidas, arrumadas na mesa. { cor: { solido, mesa } }
  // Com filtro, sai só parte das peças, cada uma no mesmo lugar da mesa completa.
  function gerarMesas(M, pedidos, camada, filtro = () => true) {
    const ms = mesas(pedidos, camada);
    const r = {};
    for (const [cor, mesa] of Object.entries(ms)) {
      const partes = [];
      for (const b of mesa.blocos) {
        const solidos = gerarCarinha(M, b.carinha, b.largura, camada, p => p.cor === cor && filtro(p));
        if (solidos[cor]) { partes.push(solidos[cor].translate([b.desloc[0], b.desloc[1], 0])); solidos[cor].delete(); }
      }
      if (!partes.length) continue;
      r[cor] = { solido: M.Manifold.compose(partes), mesa };
      partes.forEach(p => p.delete());
    }
    return r;
  }

  // ---------- STL binário ----------
  function stl(solido, titulo = "magamalabares carinhas") {
    const mesh = solido.getMesh();
    const { vertProperties: v, triVerts: t, numProp: np } = mesh;
    const n = t.length / 3;
    const buf = new ArrayBuffer(84 + n * 50);
    const dv = new DataView(buf);
    const cab = new TextEncoder().encode(titulo.slice(0, 80));
    new Uint8Array(buf, 0, cab.length).set(cab);
    dv.setUint32(80, n, true);
    let o = 84;
    for (let i = 0; i < n; i++) {
      const a = t[3 * i] * np, b = t[3 * i + 1] * np, c = t[3 * i + 2] * np;
      const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
      const wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const len = Math.hypot(nx, ny, nz) || 1;
      dv.setFloat32(o, nx / len, true); dv.setFloat32(o + 4, ny / len, true); dv.setFloat32(o + 8, nz / len, true);
      o += 12;
      for (const k of [a, b, c]) {
        dv.setFloat32(o, v[k], true); dv.setFloat32(o + 4, v[k + 1], true); dv.setFloat32(o + 8, v[k + 2], true);
        o += 12;
      }
      o += 2;
    }
    return new Uint8Array(buf);
  }

  // ---------- .zip (sem compressão) ----------
  const TABELA_CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(d) {
    let c = 0xffffffff;
    for (let i = 0; i < d.length; i++) c = TABELA_CRC[(c ^ d[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // arquivos: [{ nome, dados: Uint8Array | string }]
  function zip(arquivos, data = new Date()) {
    const enc = new TextEncoder();
    const hora = (data.getHours() << 11) | (data.getMinutes() << 5) | (data.getSeconds() >> 1);
    const dia = ((data.getFullYear() - 1980) << 9) | ((data.getMonth() + 1) << 5) | data.getDate();
    const locais = [], centrais = [];
    let desloc = 0;
    for (const a of arquivos) {
      const nome = enc.encode(a.nome);
      const dados = typeof a.dados === "string" ? enc.encode(a.dados) : a.dados;
      const crc = crc32(dados);
      const loc = new DataView(new ArrayBuffer(30));
      loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true);
      loc.setUint16(8, 0, true); loc.setUint16(10, hora, true); loc.setUint16(12, dia, true);
      loc.setUint32(14, crc, true); loc.setUint32(18, dados.length, true); loc.setUint32(22, dados.length, true);
      loc.setUint16(26, nome.length, true); loc.setUint16(28, 0, true);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
      cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true); cen.setUint16(12, hora, true); cen.setUint16(14, dia, true);
      cen.setUint32(16, crc, true); cen.setUint32(20, dados.length, true); cen.setUint32(24, dados.length, true);
      cen.setUint16(28, nome.length, true); cen.setUint32(42, desloc, true);
      locais.push(new Uint8Array(loc.buffer), nome, dados);
      centrais.push(new Uint8Array(cen.buffer), nome);
      desloc += 30 + nome.length + dados.length;
    }
    const tamCentral = centrais.reduce((s, p) => s + p.length, 0);
    const fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true);
    fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
    fim.setUint32(12, tamCentral, true); fim.setUint32(16, desloc, true);
    const partes = [...locais, ...centrais, new Uint8Array(fim.buffer)];
    const out = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of partes) { out.set(p, o); o += p.length; }
    return out;
  }

  return {
    MESA_MM, VAO_MM, PARTES, parteDe, minimo, minimoMostrado, tamanhoValido, escalaDe, alturaNivel, aneis, coresDe,
    caixa, mesas, gerarCarinha, gerarMesas, stl, zip, crc32,
  };
});
