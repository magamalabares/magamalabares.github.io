// O mapa de pontos em SVG: bumbum em cima, corpo no meio, rosto embaixo. A geometria vem de forma.js.
(function (raiz) {
  "use strict";
  const n2 = v => +v.toFixed(2), par = p => n2(p[0]) + " " + n2(p[1]);
  const SINAIS = { patinha: "●", orelha: "▲", rabo: "◆" };
  const FOLGA = 16;                             // espaço dos lados para o número das carreiras
  const lum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; };

  function contorno(c) {
    if (!c.arco) return "M" + c.p.map(par).join("L") + "Z";
    const [a, b, d, e] = c.arco.cantos, [r0, r1] = c.arco.raios.map(n2), s = +c.arco.horario;
    return `M${par(a)}A${r0} ${r0} 0 0 ${s} ${par(b)}L${par(d)}A${r1} ${r1} 0 0 ${1 - s} ${par(e)}Z`;
  }

  /* criar(svg, { comeca(id), passa(id), termina(), cancela(), aponta(id ou null), aproximou(sim ou não) })
   *   comeca, passa e termina são um arrasto só; aponta é passar por cima sem pintar.
   *   Dois dedos aproximam e movem o mapa; o traço que o 1º dedo tinha começado é cancelado. */
  function criar(svg, ev) {
    let m = null, cel = [], tinta = [], anel = null, aceso = null, foco = 0, paraFrente = "ArrowLeft";

    function montar(dados, receita, canhota) {
      m = dados; aceso = null; foco = Math.min(foco, m.celulas.length - 1); paraFrente = canhota ? "ArrowRight" : "ArrowLeft";
      const { rosto, bumbum } = receita.mapa, lado = canhota ? -1 : 1, tem = t => m.marcas.some(k => k.tipo === t);
      inteiro();
      let h = m.celulas.map(c => `<path class="ga-cel" data-id="${c.id}" d="${contorno(c)}"/>`).join("");
      h += m.vs.map(v => `<polyline class="ga-v" data-de="${v.id}" points="${v.p.map(par).join(" ")}"/>`).join("");
      h += m.marcas.map(k => `<text class="ga-marca" data-de="${k.id}" x="${n2(k.p[0])}" y="${n2(k.p[1] + 3.5)}">${SINAIS[k.tipo]}</text>`).join("");
      h += m.olhos.map(o => `<circle class="ga-olho" cx="${n2(o[0])}" cy="${n2(o[1])}" r="${n2(m.rosto.raio * 6.5 / 88)}"/>`).join("");
      // começo de cada carreira: um traço na beira do 1º ponto, com o número
      for (const c of m.celulas) if (c.i === 0) {
        if (c.arco) {
          const [a, , , e] = c.arco.cantos, x = (a[0] + e[0]) / 2, y = (a[1] + e[1]) / 2;
          h += `<g class="ga-num"><path d="M${par(a)}L${par(e)}"/><circle cx="${n2(x)}" cy="${n2(y)}" r="4.6"/><text x="${n2(x)}" y="${n2(y + 2.3)}">${c.r}</text></g>`;
        } else {
          const xs = c.p.map(q => q[0]), x = canhota ? Math.min(...xs) : Math.max(...xs), y0 = Math.min(...c.p.map(q => q[1]));
          h += `<g class="ga-num"><path d="M${n2(x)} ${n2(y0)}v${n2(m.faixa.linha)}"/><text class="ga-num-lado" x="${n2(x + lado * 8.5)}" y="${n2(c.c[1] + 3)}">${c.r}</text></g>`;
        }
      }
      const esq = -FOLGA + 4, dir = m.largura + FOLGA - 4, pe = m.rosto.y + m.rosto.raio;
      const textos = (x, y, l, fim) => l.filter(Boolean).map((t, i) => `<text class="ga-leg${fim ? " ga-fim" : i ? "" : " ga-tit"}" x="${x}" y="${n2(y + i * 13.5)}">${t}</text>`).join("");
      const carr = p => `carr. ${p[0]} a ${p[1]}`;
      h += textos(esq, 18, ["parte traseira", carr(bumbum), "V = diminuição"]);
      h += textos(dir, 18, ["patinha", "orelha", "rabo"].map(t => tem(t) && `${SINAIS[t]} ${t === "patinha" ? "pata" : t}`), true);
      h += textos(esq, pe - 32, ["rosto", carr(rosto), "V = aumento"]);
      svg.innerHTML = `<title>mapa de pontos do gato</title>${h}<path class="ga-anel" visibility="hidden" d="M0 0"/>`;
      cel = []; svg.querySelectorAll(".ga-cel").forEach(e => { cel[+e.dataset.id] = e; });
      tinta = [...svg.querySelectorAll("[data-de]")].map(e => [e, +e.dataset.de]);
      anel = svg.querySelector(".ga-anel");
    }

    function pintar(corDe) {
      cel.forEach((e, id) => { const c = corDe(id); if (e.dataset.cor !== c) { e.style.fill = c; e.dataset.cor = c; } });
      for (const [e, id] of tinta) e.classList.toggle("ga-clara", lum(corDe(id)) <= 140);
    }
    function destacar(id) {
      if (id === aceso || !anel) return; aceso = id;
      if (id == null || !cel[id]) { anel.setAttribute("visibility", "hidden"); return; }
      anel.setAttribute("d", cel[id].getAttribute("d")); anel.setAttribute("visibility", "visible");
    }

    // ---------- zoom ----------
    let zoom = 1, canto = [-FOLGA, 0];
    function enquadra() {
      const w = m.largura + 2 * FOLGA, h = m.altura; zoom = Math.min(5, Math.max(1, zoom));
      canto = [Math.min(-FOLGA + w - w / zoom, Math.max(-FOLGA, canto[0])), Math.min(h - h / zoom, Math.max(0, canto[1]))];
      svg.setAttribute("viewBox", [...canto, w / zoom, h / zoom].map(n2).join(" ")); ev.aproximou(zoom > 1);
    }
    function inteiro() { zoom = 1; enquadra(); }
    // leva o ponto do mapa que estava sob (x0, y0) para (x, y), com a escala multiplicada por f
    function move(x0, y0, x, y, f) {
      const b = svg.getBoundingClientRect(), k = (m.largura + 2 * FOLGA) / b.width, p = [canto[0] + (x0 - b.left) * k / zoom, canto[1] + (y0 - b.top) * k / zoom];
      zoom = Math.min(5, Math.max(1, zoom * f)); canto = [p[0] - (x - b.left) * k / zoom, p[1] - (y - b.top) * k / zoom]; enquadra();
    }

    // ---------- gestos ----------
    let dedo = null, ultimo = null, antes = null; const toques = new Map(); let par2 = null;
    const pinca = () => { const [a, b] = [...toques.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
    const em = (x, y) => { const t = document.elementFromPoint(x, y); return t && t.classList.contains("ga-cel") && svg.contains(t) ? +t.dataset.id : null; };
    svg.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse" && e.button) return;
      toques.set(e.pointerId, [e.clientX, e.clientY]);
      if (toques.size === 2) { if (dedo !== null) { dedo = null; ultimo = null; ev.cancela(); } par2 = pinca(); }
      if (toques.size > 1 || dedo !== null) return;
      const id = em(e.clientX, e.clientY); if (id == null) return;
      dedo = e.pointerId; ultimo = foco = id; antes = [e.clientX, e.clientY]; ev.comeca(id);
    });
    addEventListener("pointermove", e => {
      if (toques.has(e.pointerId)) toques.set(e.pointerId, [e.clientX, e.clientY]);
      if (par2) { if (toques.size === 2 && toques.has(e.pointerId)) { const q = pinca(); move(par2.x, par2.y, q.x, q.y, q.d / par2.d); par2 = q; } return; }
      if (dedo === null) { if (e.pointerType === "mouse" && svg.contains(e.target)) ev.aponta(em(e.clientX, e.clientY)); return; }
      if (dedo !== e.pointerId) return;
      // arrasto rápido: passa por todos os pontos do caminho
      const dx = e.clientX - antes[0], dy = e.clientY - antes[1], passos = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
      for (let k = 1; k <= passos; k++) {
        const id = em(antes[0] + dx * k / passos, antes[1] + dy * k / passos);
        if (id != null && id !== ultimo) { ultimo = foco = id; ev.passa(id); }
      }
      antes = [e.clientX, e.clientY];
    });
    const fim = e => { toques.delete(e.pointerId); if (!toques.size) par2 = null; if (dedo === null || dedo !== e.pointerId) return; dedo = null; ultimo = null; ev.termina(); };
    addEventListener("pointerup", fim); addEventListener("pointercancel", fim);
    svg.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && dedo === null) ev.aponta(null); });

    // teclado: as setas andam pelos pontos, espaço ou Enter pinta
    svg.addEventListener("keydown", e => {
      const c = m.celulas[foco], carreira = r => m.celulas.filter(q => q.r === r); let id = null;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ev.comeca(foco); ev.termina(); return; }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") id = foco + (e.key === paraFrente ? 1 : -1);
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        const l = carreira(c.r + (e.key === "ArrowUp" ? 1 : -1)), n = carreira(c.r).length;
        if (l.length) id = l[Math.min(l.length - 1, Math.floor((c.i + .5) / n * l.length))].id;
      } else return;
      e.preventDefault(); if (id != null && m.celulas[id]) { foco = id; ev.aponta(id); }
    });
    svg.addEventListener("blur", () => ev.aponta(null));
    return { montar, pintar, destacar, inteiro };
  }

  raiz.GatinhosMapa = { criar };
})(globalThis);
