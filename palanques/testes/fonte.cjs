// Leitor de fonte TrueType (tabelas cmap, glyf, loca e hmtx), só para os testes no Node: a página usa o opentype
// embutido no app.js. Transforma um texto em contornos (anéis de pontos, em mm), com a altura da letra H, a linha de
// base em y = 0 e sem kerning, como o app.js.
(function (raiz, fabrica) {
  const F = fabrica();
  if (typeof module === "object" && module.exports) module.exports = F;
  else raiz.SinintFonte = F;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SEG_CURVA = 8;   // segmentos por curva quadrática (o mesmo do palanques)

  function base64(b64) {
    const bin = atob(b64), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function ler(dados) {
    const bytes = typeof dados === "string" ? base64(dados) : dados;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = o => dv.getUint16(o), i16 = o => dv.getInt16(o), u32 = o => dv.getUint32(o);
    const tabelas = {};
    for (let i = 0, n = u16(4); i < n; i++) {
      const o = 12 + 16 * i;
      tabelas[String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3])] = { o: u32(o + 8), n: u32(o + 12) };
    }
    for (const t of ["cmap", "glyf", "loca", "head", "hhea", "hmtx", "maxp"]) if (!tabelas[t]) throw new Error(`fonte sem a tabela ${t}`);
    const upem = u16(tabelas.head.o + 18), locaLonga = i16(tabelas.head.o + 50) === 1;
    const nGlifos = u16(tabelas.maxp.o + 4), nMetricas = u16(tabelas.hhea.o + 34);

    // cmap: formato 4 (Unicode BMP)
    let sub = -1;
    for (let i = 0, n = u16(tabelas.cmap.o + 2); i < n; i++) {
      const r = tabelas.cmap.o + 4 + 8 * i, p = u16(r), e = u16(r + 2), o = tabelas.cmap.o + u32(r + 4);
      if (u16(o) === 4 && ((p === 3 && e === 1) || p === 0)) { sub = o; if (p === 3) break; }
    }
    if (sub < 0) throw new Error("fonte sem cmap Unicode");
    const nSeg = u16(sub + 6) / 2, ends = sub + 14, starts = ends + 2 * nSeg + 2, deltas = starts + 2 * nSeg, ranges = deltas + 2 * nSeg;
    function indice(cp) {
      if (cp > 0xffff) return 0;
      for (let s = 0; s < nSeg; s++) {
        if (cp > u16(ends + 2 * s)) continue;
        const ini = u16(starts + 2 * s);
        if (cp < ini) return 0;
        const ro = u16(ranges + 2 * s);
        if (!ro) return (cp + i16(deltas + 2 * s)) & 0xffff;
        const g = u16(ranges + 2 * s + ro + 2 * (cp - ini));
        return g ? (g + i16(deltas + 2 * s)) & 0xffff : 0;
      }
      return 0;
    }
    const avanco = g => u16(tabelas.hmtx.o + 4 * Math.min(g, nMetricas - 1));
    const loca = g => (locaLonga ? u32(tabelas.loca.o + 4 * g) : 2 * u16(tabelas.loca.o + 2 * g));

    // glifo → contornos com pontos { x, y, on }
    const cacheG = new Map();
    function contornos(g, prof = 0) {
      if (cacheG.has(g)) return cacheG.get(g);
      if (g >= nGlifos || prof > 6) return [];
      const ini = loca(g), fim = loca(g + 1);
      let out = [];
      if (fim > ini) {
        const o = tabelas.glyf.o + ini, nc = i16(o);
        if (nc >= 0) out = simples(o, nc);
        else out = composto(o, prof);
      }
      cacheG.set(g, out);
      return out;
    }
    function simples(o, nc) {
      const finais = [];
      for (let i = 0; i < nc; i++) finais.push(u16(o + 10 + 2 * i));
      const nPts = nc ? finais[nc - 1] + 1 : 0;
      let p = o + 10 + 2 * nc;
      p += 2 + u16(p);                                   // pula as instruções
      const flags = [];
      while (flags.length < nPts) {
        const f = bytes[p++];
        flags.push(f);
        if (f & 8) { let r = bytes[p++]; while (r--) flags.push(f); }
      }
      const xs = [], ys = [];
      let v = 0;
      for (const f of flags) {
        if (f & 2) { const d = bytes[p++]; v += f & 16 ? d : -d; }
        else if (!(f & 16)) { v += i16(p); p += 2; }
        xs.push(v);
      }
      v = 0;
      for (const f of flags) {
        if (f & 4) { const d = bytes[p++]; v += f & 32 ? d : -d; }
        else if (!(f & 32)) { v += i16(p); p += 2; }
        ys.push(v);
      }
      const out = [];
      let a = 0;
      for (const b of finais) {
        const c = [];
        for (let i = a; i <= b; i++) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
        out.push(c);
        a = b + 1;
      }
      return out;
    }
    function composto(o, prof) {
      let p = o + 10, mais = true;
      const out = [];
      while (mais) {
        const f = u16(p), g = u16(p + 2);
        p += 4;
        let dx = 0, dy = 0;
        if (f & 1) { dx = f & 2 ? i16(p) : 0; dy = f & 2 ? i16(p + 2) : 0; p += 4; }
        else { dx = f & 2 ? dv.getInt8(p) : 0; dy = f & 2 ? dv.getInt8(p + 1) : 0; p += 2; }
        let a = 1, b = 0, c = 0, d = 1;
        const f2 = o2 => i16(o2) / 16384;
        if (f & 8) { a = d = f2(p); p += 2; }
        else if (f & 0x40) { a = f2(p); d = f2(p + 2); p += 4; }
        else if (f & 0x80) { a = f2(p); b = f2(p + 2); c = f2(p + 4); d = f2(p + 6); p += 8; }
        for (const ct of contornos(g, prof + 1)) out.push(ct.map(q => ({ x: a * q.x + c * q.y + dx, y: b * q.x + d * q.y + dy, on: q.on })));
        mais = !!(f & 0x20);
      }
      return out;
    }
    // contorno de B-spline quadrática → polígono
    function achatar(c) {
      const n = c.length;
      if (n < 2) return [];
      let k0 = c.findIndex(q => q.on);
      const pts = [];
      let ini;
      if (k0 < 0) { ini = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2 }; k0 = 0; }
      else { ini = c[k0]; k0 = k0 + 1; }
      pts.push([ini.x, ini.y]);
      let atual = ini, ctrl = null;
      for (let i = 0; i < n; i++) {
        const q = c[(k0 + i) % n];
        if (q.on) {
          if (ctrl) curva(atual, ctrl, q); else pts.push([q.x, q.y]);
          atual = q; ctrl = null;
        } else if (ctrl) {
          const m = { x: (ctrl.x + q.x) / 2, y: (ctrl.y + q.y) / 2 };
          curva(atual, ctrl, m);
          atual = m; ctrl = q;
        } else ctrl = q;
      }
      if (ctrl) curva(atual, ctrl, ini);
      function curva(a, b, e) {
        for (let k = 1; k <= SEG_CURVA; k++) {
          const t = k / SEG_CURVA, u = 1 - t;
          pts.push([u * u * a.x + 2 * u * t * b.x + t * t * e.x, u * u * a.y + 2 * u * t * b.y + t * t * e.y]);
        }
      }
      const l = pts[pts.length - 1];
      if (Math.abs(l[0] - pts[0][0]) < 1e-9 && Math.abs(l[1] - pts[0][1]) < 1e-9) pts.pop();
      return pts;
    }

    const cacheP = new Map();
    function glifo(ch) {
      const cp = ch.codePointAt(0);
      if (!cacheP.has(cp)) {
        const g = indice(cp);
        cacheP.set(cp, { g, avanco: avanco(g), aneis: contornos(g).map(achatar).filter(a => a.length > 2) });
      }
      return cacheP.get(cp);
    }
    const hH = (() => { const g = glifo("H"); let y0 = Infinity, y1 = -Infinity; for (const a of g.aneis) for (const q of a) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } return y1 - y0; })();

    // Texto com a altura da letra H em mm, linha de base em y = 0, começando em x = 0.
    // espaco: mm a mais entre as letras. Devolve { aneis, largura, faltando }.
    function texto(str, altura, espaco = 0) {
      const k = altura / hH, aneis = [], faltando = [];
      let x = 0;
      for (const ch of Array.from(String(str))) {
        const g = glifo(ch);
        if (!g.g && ch !== " ") faltando.push(ch);
        for (const a of g.aneis) aneis.push(a.map(([px, py]) => [x + px * k, py * k]));
        x += g.avanco * k + espaco;
      }
      return { aneis, largura: Math.max(0, x - espaco), faltando };
    }
    const temGlifo = ch => ch === " " || glifo(ch).g > 0;

    return { upem, nGlifos, alturaH: hH, glifo, texto, temGlifo };
  }

  return { ler };
});
