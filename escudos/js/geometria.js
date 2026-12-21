// Nº 11 · gerador de escudos · regiões de cor, alturas no grid da A1 mini, mesa, malha, 3MF e STL.
// Sem DOM: a página (app.js) e o teste (testes/testar.js) usam este mesmo arquivo.
(function (raiz, fabrica) {
  const G = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = G;
  else raiz.EscudosGeo = G;
})(typeof self !== "undefined" ? self : this, function (raiz) {
  "use strict";
  const pega = (nome, arquivo) => raiz[nome] || require(arquivo);
  const C = pega("ClipperLib", "./vendor/clipper.js");
  const earcut = pega("earcut", "./vendor/earcut.js");
  const fflate = pega("fflate", "./vendor/fflate.js");
  const PERFIS = pega("ESCUDOS_PERFIS", "./perfis.js");

  const SC = 1000;          // unidades do clipper por mm
  const MARGEM = 6;         // da borda da mesa até a primeira peça
  const NIVEIS = 4;         // relevos possíveis acima da base

  // ---------- A1 mini ----------
  const pontoXY = s => s.split("x").map(Number);
  const MESA = (() => {
    const area = PERFIS.base.printable_area.map(pontoXY);
    const zona = (PERFIS.base.head_wrap_detect_zone || []).map(pontoXY);
    const caixa = pts => pts.length ? {
      x0: Math.min(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])),
      x1: Math.max(...pts.map(p => p[0])), y1: Math.max(...pts.map(p => p[1]))
    } : null;
    const a = caixa(area), [bx, by] = pontoXY(PERFIS.base.best_object_pos || "0.5x0.5");
    return { l: a.x1 - a.x0, a: a.y1 - a.y0, zona: caixa(zona), alvo: [a.x0 + bx * (a.x1 - a.x0), a.y0 + by * (a.y1 - a.y0)] };
  })();

  const camadasDo = bico => PERFIS.bicos[bico].camadas;
  const camadaDe = (bico, h) => camadasDo(bico).find(c => Math.abs(c.h - h) < 1e-6) || camadasDo(bico).slice(-1)[0];

  // ---------- clipper ----------
  function recorte(a, b, tipo, fa = C.PolyFillType.pftNonZero, fb = C.PolyFillType.pftNonZero) {
    const c = new C.Clipper();
    c.AddPaths(a, C.PolyType.ptSubject, true);
    if (b && b.length) c.AddPaths(b, C.PolyType.ptClip, true);
    const out = new C.Paths();
    c.Execute(tipo, out, fa, fb);
    return out;
  }
  const uniao = (a, b = []) => recorte(a, b, C.ClipType.ctUnion);
  const menos = (a, b) => b.length ? recorte(a, b, C.ClipType.ctDifference) : a;
  const dentro = (a, b) => recorte(a, b, C.ClipType.ctIntersection);
  function desloca(p, d) {
    if (!p.length) return p;
    const o = new C.ClipperOffset(2, 0.02 * SC);
    o.AddPaths(p, C.JoinType.jtRound, C.EndType.etClosedPolygon);
    const out = new C.Paths();
    o.Execute(out, d * SC);
    return out;
  }
  const abre = (p, r) => desloca(desloca(p, -r), r);    // some o que é mais fino que 2r
  const fecha = (p, r) => desloca(desloca(p, r), -r);   // fecha frestas menores que 2r
  const area = p => Math.abs(C.JS.AreaOfPolygons(p)) / (SC * SC);
  function exPolys(p) {
    const c = new C.Clipper();
    c.AddPaths(p, C.PolyType.ptSubject, true);
    const t = new C.PolyTree();
    c.Execute(C.ClipType.ctUnion, t, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
    return C.JS.PolyTreeToExPolygons(t);
  }
  function limites(p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of p) for (const q of r) {
      if (q.X < x0) x0 = q.X; if (q.X > x1) x1 = q.X;
      if (q.Y < y0) y0 = q.Y; if (q.Y > y1) y1 = q.Y;
    }
    return { x0, y0, x1, y1 };
  }

  // ---------- regiões de cor ----------
  // formas: [{cor, aneis: [[[x, y], …]], parImpar}] na ordem do SVG (y para baixo).
  // Cada forma cobre o que veio antes; o resultado é uma região por cor, sem sobreposição, com y para cima.
  function regioes(formas) {
    let x0 = Infinity, y1 = -Infinity, x1 = -Infinity;
    for (const f of formas) for (const a of f.aneis) for (const [x, y] of a) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
    const k = 100 * SC / Math.max(x1 - x0, 1e-9);   // desenho com 100 mm de largura
    const porCor = new Map();
    for (const f of formas) {
      const regra = f.parImpar ? C.PolyFillType.pftEvenOdd : C.PolyFillType.pftNonZero;
      let p = f.aneis.map(a => a.map(([x, y]) => ({ X: Math.round((x - x0) * k), Y: Math.round((y1 - y) * k) })));
      p = recorte(p, [], C.ClipType.ctUnion, regra, regra);
      for (const [cor, reg] of porCor) porCor.set(cor, menos(reg, p));
      porCor.set(f.cor, uniao(porCor.get(f.cor) || [], p));
    }
    const cores = [...porCor].map(([cor, paths]) => ({ cor, paths, a: area(paths) })).filter(c => c.a > 1e-6);
    const total = cores.reduce((s, c) => s + c.a, 0);
    const ordem = [...new Set(formas.map(f => f.cor))];
    return cores.sort((a, b) => ordem.indexOf(a.cor) - ordem.indexOf(b.cor))
      .map(c => ({ cor: c.cor, paths: c.paths, fracao: c.a / total }));
  }
  // A primeira cor desenhada é a base; as três seguintes são relevos; o resto fica de fora.
  const papeisPadrao = cores => cores.map((c, i) => (i === 0 ? "base" : i <= 3 ? "r" + i : "fora"));

  // ---------- alturas ----------
  const arred = (x, casas = 4) => Math.round(x * 10 ** casas) / 10 ** casas;
  // Altura no grid de camadas: primeira camada e depois múltiplos da altura de camada.
  const noGrid = (v, h, primeira) => arred(v <= primeira ? primeira : primeira + Math.max(1, Math.round((v - primeira) / h)) * h);
  const emCamadas = (v, h) => arred(Math.max(1, Math.round(v / h)) * h);

  // op: {largura, base, relevo, bico, camada, simplificar, borda, estrelas: null | {n, tamanho, minimo, vao, altura}}
  function calcular(cores, papeis, op) {
    const avisos = [];
    const usadas = cores.map((c, i) => ({ ...c, papel: papeis[i] })).filter(c => c.papel !== "fora");
    if (!usadas.length) return { erro: "escolher ao menos uma cor para imprimir." };
    const W = op.largura, bico = op.bico, cam = camadaDe(bico, op.camada), h = cam.h, primeira = cam.primeira;
    let sil = []; usadas.forEach(c => (sil = uniao(sil, c.paths)));
    const b = limites(sil), k = (W * SC) / (b.x1 - b.x0);
    const escala = p => p.map(r => r.map(q => ({ X: Math.round((q.X - b.x0) * k), Y: Math.round((q.Y - b.y0) * k) })));
    sil = escala(sil);
    const Hs = (b.y1 - b.y0) * k / SC;
    const r = bico / 2 * 1.05;
    if (op.simplificar) sil = abre(sil, r);
    const miolo = op.borda > 0 ? desloca(sil, -op.borda) : sil;

    const baseCor = (usadas.find(c => c.papel === "base") || usadas[0]).cor;
    const niveis = [];
    for (let n = 1; n <= NIVEIS; n++) {
      const desta = usadas.filter(c => c.papel === "r" + n);
      if (!desta.length) continue;
      // Um relevo inclui tudo o que fica acima dele: as cores dos níveis de cima apoiam neste.
      let R = [];
      usadas.filter(c => c.papel[0] === "r" && +c.papel.slice(1) >= n).forEach(c => (R = uniao(R, c.paths)));
      R = escala(R);
      if (op.simplificar) R = fecha(abre(R, r), r);
      R = dentro(R, niveis.length ? niveis[niveis.length - 1].paths : miolo);
      if (op.simplificar) R = abre(R, r);
      if (area(R) < 1e-3) { avisos.push(["aviso", `o relevo ${desta[0].cor.toUpperCase()} fica sem área para imprimir neste tamanho.`]); continue; }
      niveis.push({ n, cor: desta[0].cor, paths: R });
    }

    const B = noGrid(op.base, h, primeira), t = emCamadas(op.relevo, h);
    const faixas = [[0, B, sil, baseCor]];
    niveis.forEach((R, i) => faixas.push([arred(B + i * t), arred(B + (i + 1) * t), R.paths, R.cor]));
    const H = faixas[faixas.length - 1][1];
    // A pausa entra antes da primeira camada da cor nova, que termina em (início do relevo + h).
    const pausas = niveis.map((R, i) => ({ z: arred(B + i * t + h, 3), de: i ? niveis[i - 1].cor : baseCor, para: R.cor, inicio: arred(B + i * t) }));

    if (!op.simplificar && niveis.length) {
      const total = niveis.reduce((s, R) => s + area(R.paths), 0);
      const perde = niveis.reduce((s, R) => s + area(R.paths) - area(abre(R.paths, bico / 2)), 0);
      if (total && perde / total > 0.15) avisos.push(["aviso", `cerca de ${Math.round(perde / total * 100)}% do relevo é mais fino que o bico de ${String(bico).replace(".", ",")} mm e pode não sair.`]);
    }

    let estrela = null;
    if (op.estrelas) {
      const e = op.estrelas, d = Math.max(e.tamanho / 100 * W, e.minimo);
      const vao = e.vao / 100 * W, cy = Hs + Math.max(e.altura / 100 * W, d / 2 + 0.4);
      const xs = e.n === 1 ? [W / 2] : Array.from({ length: e.n }, (_, i) => W / 2 - vao / 2 + vao * i / (e.n - 1));
      const uma = cx => {
        const R = d / 2, ri = R * 0.4775, pts = [];
        for (let i = 0; i < 10; i++) {
          const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : R;
          pts.push({ X: Math.round((cx + rr * Math.cos(a)) * SC), Y: Math.round((cy + rr * Math.sin(a)) * SC) });
        }
        return pts;
      };
      estrela = { paths: uniao(xs.map(uma)), d, topo: cy + d / 2, H };
      if (d < 2.5) avisos.push(["aviso", `as estrelas ficam com ${d.toFixed(1).replace(".", ",")} mm. Abaixo de 2,5 mm, as pontas não aparecem na impressão.`]);
      if (area(dentro(desloca(estrela.paths, 0.3), sil)) > 0) avisos.push(["aviso", "as estrelas encostam no escudo. Aumentar a altura acima do escudo."]);
    }
    return { W, Hs, h, primeira, bico, processo: cam.processo, B, t, H, faixas, pausas, baseCor, estrela, avisos };
  }

  // ---------- mesa ----------
  // Grade centrada na mesa, sem a zona de detecção de enrosco do bico (canto de trás, à direita):
  // com uma peça nessa zona, a A1 mini não confere o entupimento do bico durante a impressão.
  // Só quando as cópias não cabem de outro jeito, a zona é usada (naZona).
  // As peças ficam o mais perto possível do ponto preferido da A1 mini (best_object_pos do perfil).
  function mesa(w, a, n, vao) {
    const m = mesaCom(w, a, n, vao, MESA.zona);
    if (m.cabe || !MESA.zona) return { ...m, naZona: false };
    const sem = mesaCom(w, a, n, vao, null);
    return sem.cabe ? { ...sem, naZona: true } : { ...m, naZona: false };
  }
  function mesaCom(w, a, n, vao, Z) {
    const U = MESA.l - 2 * MARGEM, V = MESA.a - 2 * MARGEM;
    const cols = Math.floor((U + vao) / (w + vao)), lins = Math.floor((V + vao) / (a + vao));
    if (cols < 1 || lins < 1) return { pos: [], cabe: false, vagas: 0 };
    const x0 = (MESA.l - (cols * (w + vao) - vao)) / 2, y0 = (MESA.a - (lins * (a + vao) - vao)) / 2;
    const livre = (x, y) => !Z || x + w <= Z.x0 - 1 || y + a <= Z.y0 - 1;
    const vagas = cols * lins - (Z ? (() => { let k = 0; for (let j = 0; j < lins; j++) for (let i = 0; i < cols; i++) if (!livre(x0 + i * (w + vao), y0 + j * (a + vao))) k++; return k; })() : 0);
    const b = bloco(w, a, n, vao, cols, lins, livre, Z);
    if (b) return { pos: b, cabe: true, vagas };
    const celulas = [];
    for (let j = 0; j < lins; j++) for (let i = 0; i < cols; i++) {
      const x = x0 + i * (w + vao), y = y0 + j * (a + vao);
      if (livre(x, y)) celulas.push([x, y]);
    }
    const [ax, ay] = MESA.alvo, dist = ([x, y]) => (x + w / 2 - ax) ** 2 + (y + a / 2 - ay) ** 2;
    const escolha = celulas.sort((p, q) => dist(p) - dist(q) || p[1] - q[1] || p[0] - q[0]).slice(0, n);
    // Leva o grupo para o ponto preferido, sem sair da mesa nem entrar na zona do canto.
    if (escolha.length) {
      const gx0 = Math.min(...escolha.map(p => p[0])), gx1 = Math.max(...escolha.map(p => p[0])) + w;
      const gy0 = Math.min(...escolha.map(p => p[1])), gy1 = Math.max(...escolha.map(p => p[1])) + a;
      const dx = Math.max(MARGEM - gx0, Math.min(MESA.l - MARGEM - gx1, ax - (gx0 + gx1) / 2));
      const dy = Math.max(MARGEM - gy0, Math.min(MESA.a - MARGEM - gy1, ay - (gy0 + gy1) / 2));
      if (escolha.every(([x, y]) => livre(x + dx, y + dy))) escolha.forEach(p => { p[0] += dx; p[1] += dy; });
    }
    escolha.sort((p, q) => q[1] - p[1] || p[0] - q[0]);
    return { pos: escolha, cabe: escolha.length === n, vagas: celulas.length };
  }
  // Bloco retangular, o mais quadrado possível, centrado no ponto preferido; a última fila fica centrada.
  // Devolve null quando o bloco não cabe sem passar pela zona do canto: aí vale a grade inteira.
  function bloco(w, a, n, vao, cols, lins, livre, Z) {
    let c = Math.max(1, Math.min(cols, Math.round(Math.sqrt(n * (a + vao) / (w + vao))) || 1));
    if (Math.ceil(n / c) > lins) c = Math.ceil(n / lins);
    if (c > cols) return null;
    const r = Math.ceil(n / c), BW = c * (w + vao) - vao, BH = r * (a + vao) - vao;
    const [ax, ay] = MESA.alvo, lim = (v, min, max) => Math.max(min, Math.min(max, v));
    const y0 = lim(ay - BH / 2, MARGEM, MESA.a - MARGEM - BH);
    const celulas = bx => {
      const pos = [];
      for (let j = 0; j < r; j++) {
        const nesta = Math.min(c, n - j * c), sobra = (c - nesta) * (w + vao) / 2, y = y0 + (r - 1 - j) * (a + vao);
        for (let i = 0; i < nesta; i++) pos.push([bx + sobra + i * (w + vao), y]);
      }
      return pos;
    };
    let bx = lim(ax - BW / 2, MARGEM, MESA.l - MARGEM - BW), pos = celulas(bx);
    const fora = pos.filter(([x, y]) => !livre(x, y));
    if (fora.length && Z) {   // empurra para a esquerda até sair da zona
      bx -= Math.max(...fora.map(([x]) => x + w - (Z.x0 - 1)));
      if (bx < MARGEM - 1e-9) return null;
      pos = celulas(bx);
    }
    return pos.every(([x, y]) => livre(x, y)) ? pos : null;
  }

  // ---------- malha ----------
  function extrudar(paths, z0, z1, V, T) {
    for (const ex of exPolys(paths)) {
      const aneis = [ex.outer, ...ex.holes].filter(r => r.length >= 3);
      if (!aneis.length) continue;
      aneis.forEach((r, i) => { if ((i === 0) !== C.Clipper.Orientation(r)) r.reverse(); });   // externo anti-horário, furos horários
      const plano = [], furos = [];
      let cnt = 0;
      aneis.forEach((r, i) => { if (i) furos.push(cnt); r.forEach(q => { plano.push(q.X / SC, q.Y / SC); cnt++; }); });
      const base = V.length / 3;
      for (let i = 0; i < cnt; i++) V.push(plano[2 * i], plano[2 * i + 1], z0);
      for (let i = 0; i < cnt; i++) V.push(plano[2 * i], plano[2 * i + 1], z1);
      const tri = earcut(plano, furos, 2);
      for (let i = 0; i < tri.length; i += 3) {
        let p = tri[i], q = tri[i + 1], s = tri[i + 2];
        const cr = (plano[2 * q] - plano[2 * p]) * (plano[2 * s + 1] - plano[2 * p + 1]) - (plano[2 * q + 1] - plano[2 * p + 1]) * (plano[2 * s] - plano[2 * p]);
        if (cr < 0) [q, s] = [s, q];
        T.push(base + cnt + p, base + cnt + q, base + cnt + s);   // topo, normal +z
        T.push(base + p, base + s, base + q);                     // fundo, normal −z
      }
      let o = 0;
      for (const r of aneis) {
        const m = r.length;
        for (let i = 0; i < m; i++) {
          const p = o + i, q = o + (i + 1) % m;
          T.push(base + p, base + q, base + cnt + q, base + p, base + cnt + q, base + cnt + p);
        }
        o += m;
      }
    }
  }
  function malhaEscudo(res) { const V = [], T = []; res.faixas.forEach(([z0, z1, p]) => extrudar(p, z0, z1, V, T)); return caixaMalha({ V, T }); }
  function malhaEstrelas(res) { const V = [], T = []; extrudar(res.estrela.paths, 0, res.estrela.H, V, T); return caixaMalha({ V, T }); }
  function caixaMalha(m) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < m.V.length; i += 3) {
      if (m.V[i] < x0) x0 = m.V[i]; if (m.V[i] > x1) x1 = m.V[i];
      if (m.V[i + 1] < y0) y0 = m.V[i + 1]; if (m.V[i + 1] > y1) y1 = m.V[i + 1];
    }
    m.caixa = { x0, y0, x1, y1, l: x1 - x0, a: y1 - y0 };
    return m;
  }

  // ---------- 3MF para o Bambu Studio ----------
  const enc = s => new TextEncoder().encode(s);
  const num = v => (+v.toFixed(4)).toString();
  const xml = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // Ajustes em cima do perfil do sistema: paredes Arachne seguem os traços estreitos do desenho.
  const AJUSTES = { wall_generator: "arachne" };

  // Perfil completo da A1 mini para o bico e o processo escolhidos, com a cor do filamento inicial.
  function perfil(bico, processo, cor) {
    const c = JSON.parse(JSON.stringify(PERFIS.base));
    for (const [k, v] of Object.entries(PERFIS.dif[`${bico}|${processo}`] || {})) if (v === null) delete c[k]; else c[k] = v;
    Object.assign(c, AJUSTES);
    c.filament_colour = [cor.toUpperCase()];
    c.curr_bed_type = "Textured PEI Plate";
    c.different_settings_to_system = [Object.keys(AJUSTES).sort().join(";"), "", ""];
    return c;
  }

  // malha: {V, T, caixa}; pos: canto inferior esquerdo de cada cópia na mesa.
  // Uma peça só, com uma instância por cópia; as pausas valem para todas.
  function arquivo3mf(malha, pos, { nome, pausas = [], cor = "#ffffff", bico, processo }) {
    const { x0, y0 } = malha.caixa;
    const vs = [], ts = [];
    for (let i = 0; i < malha.V.length; i += 3) vs.push(`<vertex x="${num(malha.V[i] - x0)}" y="${num(malha.V[i + 1] - y0)}" z="${num(malha.V[i + 2])}"/>`);
    for (let i = 0; i < malha.T.length; i += 3) ts.push(`<triangle v1="${malha.T[i]}" v2="${malha.T[i + 1]}" v3="${malha.T[i + 2]}"/>`);
    const itens = pos.map(([x, y]) => `  <item objectid="1" transform="1 0 0 0 1 0 0 0 1 ${num(x)} ${num(y)} 0" printable="1"/>`).join("\n");
    const modelo = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">
 <metadata name="Application">BambuStudio-${PERFIS.versao}</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="Title">${xml(nome)}</metadata>
 <metadata name="Designer">magamalabares</metadata>
 <resources>
  <object id="1" name="${xml(nome)}" type="model"><mesh><vertices>${vs.join("")}</vertices><triangles>${ts.join("")}</triangles></mesh></object>
 </resources>
 <build>
${itens}
 </build>
</model>
`;
    const arquivos = {
      "[Content_Types].xml": enc(`<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
 <Default Extension="png" ContentType="image/png"/>
 <Default Extension="gcode" ContentType="text/x.gcode"/>
</Types>
`),
      "_rels/.rels": enc(`<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>
`),
      "3D/3dmodel.model": enc(modelo),
      "Metadata/project_settings.config": enc(JSON.stringify(perfil(bico, processo, cor), null, 4) + "\n")
    };
    if (pausas.length) {
      const camadas = pausas.map((p, i) =>
        `<layer top_z="${p.z}" type="1" extruder="1" color="" extra="${xml(`filamento ${i + 2}: ${p.para.toUpperCase()}`)}" gcode="${xml(PERFIS.base.machine_pause_gcode || "M400 U1")}"/>`).join("\n");
      arquivos["Metadata/custom_gcode_per_layer.xml"] = enc(`<?xml version="1.0" encoding="utf-8"?>
<custom_gcodes_per_layer>
<plate>
<plate_info id="1"/>
${camadas}
<mode value="SingleExtruder"/>
</plate>
</custom_gcodes_per_layer>
`);
    }
    return fflate.zipSync(arquivos, { level: 6 });
  }

  function stl(malha, pos) {
    const { x0, y0 } = malha.caixa, nt = malha.T.length / 3 * pos.length;
    const buf = new ArrayBuffer(84 + 50 * nt), dv = new DataView(buf);
    const cab = "magamalabares escudos";
    for (let i = 0; i < cab.length; i++) dv.setUint8(i, cab.charCodeAt(i));
    dv.setUint32(80, nt, true);
    let o = 84;
    for (const [px, py] of pos) for (let i = 0; i < malha.T.length; i += 3) {
      o += 12;
      for (let j = 0; j < 3; j++) {
        const v = malha.T[i + j] * 3;
        dv.setFloat32(o, malha.V[v] - x0 + px, true);
        dv.setFloat32(o + 4, malha.V[v + 1] - y0 + py, true);
        dv.setFloat32(o + 8, malha.V[v + 2], true);
        o += 12;
      }
      o += 2;
    }
    return buf;
  }

  return { SC, MESA, MARGEM, NIVEIS, PERFIS, camadasDo, camadaDe, regioes, papeisPadrao, noGrid, emCamadas, calcular, mesa, malhaEscudo, malhaEstrelas, perfil, arquivo3mf, stl, area, exPolys };
});
