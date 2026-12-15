"""REFERÊNCIA do Gerador de cílios (Nº 6). Este arquivo é a especificação da geometria: porte para JS mantendo o resultado.
Cílios 2D para olho de segurança — pálpebra em arco achatado ou redonda (estilo cartoon/amigurumi).
Olho DIREITO da imagem: canto de fora em +x. Medidas em mm, centro do olho em (0,0).
Peça = base escondida atrás do olho (com furo da haste) + ponte escondida + pálpebra + cílios."""
import math
import numpy as np
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from shapely import affinity

def ang(a):
    a = math.radians(a); return np.array([math.cos(a), math.sin(a)])

def pincel(pts, w):
    pts = np.asarray(pts, float); w = np.asarray(w, float) / 2
    tg = np.gradient(pts, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]
    nr = np.stack([-tg[:, 1], tg[:, 0]], 1)
    g = Polygon(np.vstack([pts + nr * w[:, None], (pts - nr * w[:, None])[::-1]])).buffer(0)
    return unary_union([g, Point(pts[0]).buffer(w[0], 16), Point(pts[-1]).buffer(max(w[-1], 0.01), 16)])

def caminho(p0, d0, comp, curva, n=30):
    d = d0; c = [np.array(p0, float)]
    for i in range(n):
        d += curva / n; c.append(c[-1] + comp / n * ang(d))
    return np.array(c)

PADRAO = dict(
    olho_d=12.0, haste_d=4.5, folga_furo=0.2, base_recuo=0.4,
    # pálpebra
    arco_raio=1.8,        # raio do arco em múltiplos do raio do olho (maior = mais reto)
    arco_ini=-0.95,       # começo do traço (x em raios do olho; negativo = lado de dentro)
    arco_fim=1.55,        # fim do traço (passa do olho no canto de fora)
    arco_inclina=8,       # graus: canto de fora mais alto
    arco_asa=0.0,         # quanto a ponta de fora sobe a mais (mm), como delineado
    arco_larg=1.7,        # largura máxima do traço
    arco_dentro=0.35,     # largura no começo
    arco_pico=0.72,       # onde fica a largura máxima (0..1)
    # cílios de cima: lista (posição 0..1 ao longo do traço, direção em graus, comprimento)
    cilios=((0.55, 70, 2.6), (0.75, 50, 3.0), (0.92, 30, 3.2)),
    cil_curva=-22,        # curva ao longo do cílio (negativo = ponta vai para fora)
    cil_base=1.5,         # largura na raiz
    cil_ponta=0.28,       # largura na ponta
    cil_forma="ponta",    # ponta | gota (ponta redonda e gorda)
    cil_par=False,        # cílios em pares (tufos)
    # cílios de baixo
    baixo=False, baixo_ini=-12, baixo_fim=-58, baixo_larg=0.9,
    baixo_cilios=((-22, 1.8), (-40, 1.4)),
    suaviza=0.3,
    cil_folga_fim=0.6,    # nenhum cílio passa da ponta do traço menos esta folga
    escala_auto=True,     # medidas de desenho acompanham o diâmetro do olho (base 12 mm)
    # versão redonda
    redondo=False, red_ini=150, red_fim=2, red_ponta=2.8, red_asa_dir=12, red_asa_curva=14,
)

def escalar(p):
    """modelos são desenhados para olho de 12 mm; para outro olho, medidas de desenho escalam juntas.
    Não escalam: haste, folga do furo, recuo da base. Larguras nunca ficam abaixo do mínimo imprimível."""
    k = p["olho_d"] / 12.0
    q = dict(p)
    if not p.get("escala_auto", True) or k == 1: return q
    for c in ("arco_larg", "arco_dentro", "cil_base", "red_ponta", "baixo_larg", "suaviza", "cil_folga_fim"):
        if c in q: q[c] = q[c] * k
    q["arco_larg"] = max(1.0, q["arco_larg"]); q["cil_base"] = max(0.9, q["cil_base"])
    q["cilios"] = tuple((f, d, L * k) for f, d, L in p["cilios"])
    q["baixo_cilios"] = tuple((a, L * k) for a, L in p["baixo_cilios"])
    return q

def cilio(p):
    p = escalar(p)
    R = p["olho_d"] / 2; W = p["arco_larg"]
    if p.get("redondo"):
        # pálpebra acompanha a borda do olho (borda de dentro sempre 0,3 mm atrás do olho)
        a_s = np.linspace(p["red_ini"], p["red_fim"], 140); ta = np.linspace(0, 1, len(a_s))
        wa = p["arco_dentro"] + (W - p["arco_dentro"]) * np.sin(np.clip(ta / 0.85, 0, 1) * math.pi / 2) ** 1.3
        pts = [(R - 0.3 + wi / 2) * ang(a) for a, wi in zip(a_s, wa)]
        # sem cauda: o traço termina afinando; a ponta de fora vira uma asa separada (abaixo)
        wa = np.where(ta < 0.8, wa, wa * (1 - (ta - 0.8) / 0.2 * 0.55))
        pts = np.array(pts); w_red = wa
    else:
        Rl = p["arco_raio"] * R; cy = R - 0.35 + W * 0.5 - Rl
        xs = np.linspace(p["arco_ini"] * R, p["arco_fim"] * R, 160)
        ys = cy + np.sqrt(np.maximum(Rl ** 2 - xs ** 2, 0))
        if p["arco_asa"]:
            ys = ys + p["arco_asa"] * np.clip((xs - R * 0.9) / (p["arco_fim"] * R - R * 0.9), 0, 1) ** 2
        pts = np.stack([xs, ys], 1)
        th = math.radians(p["arco_inclina"]); rot = np.array([[math.cos(th), -math.sin(th)], [math.sin(th), math.cos(th)]])
        pts = (pts - [0, R]) @ rot.T + [0, R]
    # reamostra por comprimento (posições dos cílios ficam uniformes)
    pts_orig = pts.copy()
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    u = np.linspace(0, seg[-1], 200)
    pts = np.stack([np.interp(u, seg, pts[:, 0]), np.interp(u, seg, pts[:, 1])], 1)
    if p.get("redondo"):
        seg0 = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(pts_orig), axis=0).T))]
        w_red = np.interp(u, seg0, w_red)
    t = np.linspace(0, 1, len(pts)); pk = p["arco_pico"]; w0 = p["arco_dentro"]
    w = np.where(t < pk, w0 + (W - w0) * np.sin(np.clip(t / pk, 0, 1) * math.pi / 2) ** 1.4,
                 0.25 + (W - 0.25) * np.cos(np.clip((t - pk) / (1 - pk), 0, 1) * math.pi / 2) ** 1.2)
    if p.get("redondo"): w = w_red
    partes = [pincel(pts, w)]
    if p.get("redondo") and p["red_ponta"] > 0:
        a0 = p["red_fim"] + 6
        root = (R - 0.3 + W / 2) * ang(a0)
        c = caminho(root - ang(p["red_asa_dir"]) * 0.8, p["red_asa_dir"], p["red_ponta"] + 0.8, p["red_asa_curva"])
        tt = np.linspace(0, 1, len(c))
        partes.append(pincel(c, 0.25 + (W * 1.05 - 0.25) * (1 - tt) ** 1.3))
    tg = np.gradient(pts, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]; nr = np.stack([-tg[:, 1], tg[:, 0]], 1)
    x_lim = max(q.bounds[2] for q in partes) - p.get("cil_folga_fim", 0.6)   # nenhum cílio passa da ponta do traço
    lista = []
    for f, d0, L in p["cilios"]:
        lista.append((f, d0, L))
        if p["cil_par"]: lista.append((max(0, f - 0.05), d0 + 14, L * 0.8))
    for f, d0, L in lista:
        if p.get("redondo"):      # f = ângulo na borda do olho
            i = int(np.argmin([abs(math.degrees(math.atan2(q[1], q[0])) - f) + (0 if np.hypot(*q) < R + W else 999) for q in pts]))
        else:
            i = int(f * (len(pts) - 1))
        root = pts[i] + nr[i] * w[i] * 0.15
        c = caminho(root, d0, L, p["cil_curva"])
        giro = 0
        while c[:, 0].max() > x_lim and giro < 40:          # gira o cílio para cima até caber
            giro += 2; c = caminho(root, d0 + giro, L, p["cil_curva"])
        LL = L
        while c[:, 0].max() > x_lim and LL > 0.8:            # se ainda passar, encurta
            LL -= 0.1; c = caminho(root, d0 + giro, LL, p["cil_curva"])
        tt = np.linspace(0, 1, len(c))
        if p["cil_forma"] == "gota":
            ww = 0.95 + (p["cil_base"] - 0.95) * (1 - tt) ** 0.7
        else:
            ww = p["cil_ponta"] + (p["cil_base"] - p["cil_ponta"]) * (1 - tt) ** 1.4
        partes.append(pincel(c, ww))
    if p["baixo"]:
        ab = np.linspace(p["baixo_ini"], p["baixo_fim"], 50); tb = np.linspace(0, 1, 50)
        rr = R + 0.15 + p["baixo_larg"] / 2 * np.sin(np.clip(1 - tb, 0, 1) * math.pi / 2) ** 0.8
        partes.append(pincel(np.array([(R + 0.1) * ang(a) for a in ab]),
                             0.3 + p["baixo_larg"] * np.sin((1 - tb) * math.pi / 2) ** 1.2))
        for a, L in p["baixo_cilios"]:
            c = caminho((R + 0.2) * ang(a), a + 8, L, 10); tt = np.linspace(0, 1, len(c))
            partes.append(pincel(c, 0.25 + 0.85 * (1 - tt) ** 1.5))
    vis = unary_union(partes)
    s = p["suaviza"]; vis = vis.buffer(s, 32).buffer(-s, 32)
    # garante que o traço encoste no olho (0,3 mm por trás da borda) para se ligar à base
    rmin = vis.distance(Point(0, 0)) if not vis.contains(Point(0, 0)) else 0
    up = [q for q in (vis.geoms if hasattr(vis, "geoms") else [vis])]
    lid = max(up, key=lambda q: q.bounds[3])
    r_lid = lid.exterior.distance(Point(0, 0))
    if r_lid > R - 0.3 and not p.get("redondo"):
        vis = affinity.translate(vis, 0, -(r_lid - (R - 0.3)))
    olho = Point(0, 0).buffer(R, 64)
    base = Point(0, 0).buffer(R - p["base_recuo"], 64)
    ponte = unary_union([vis, base]).convex_hull.intersection(Point(0, 0).buffer(R - 0.1, 64))   # escondida atrás do olho
    furo = Point(0, 0).buffer(p["haste_d"] / 2 + p["folga_furo"], 64)
    peca = unary_union([vis, base, ponte]).difference(furo)
    return {"peca": peca, "visivel": vis.difference(olho), "R": R}

def E(**kw):
    q = dict(PADRAO); q.update(kw); return q

# ---------- modelos aprovados ----------
comum = dict(arco_larg=1.6, arco_dentro=0.3, arco_pico=0.7, cil_base=1.35, cil_ponta=0.22, suaviza=0.42)
CL = dict(comum, cilios=((0.5, 80, 2.5), (0.65, 62, 2.8), (0.79, 44, 3.0)), cil_curva=-24)
DC = dict(comum, arco_raio=2.3, cilios=((0.6, 70, 2.8), (0.77, 50, 3.0)), cil_curva=-24)
LQ = dict(comum, arco_raio=1.6, cil_base=1.2, cilios=((0.22, 108, 1.7), (0.36, 94, 2.1), (0.5, 80, 2.5), (0.64, 64, 2.8), (0.78, 48, 3.0)), cil_curva=-20)
# versão redonda: pálpebra acompanha o olho; posições recalculadas no novo caminho
RCL = dict(comum, redondo=True, cilios=((68, 84, 2.5), (46, 62, 2.95), (26, 40, 3.2)), cil_curva=-22)
RDC = dict(comum, redondo=True, red_ini=135, cilios=((52, 68, 2.9), (30, 46, 3.3)), cil_curva=-22)
RLQ = dict(comum, redondo=True, red_ini=160, cil_base=1.2, cilios=((120, 116, 1.7), (98, 98, 2.15), (76, 80, 2.6), (54, 62, 2.95), (33, 44, 3.2)), cil_curva=-20)
MODELOS = [
    ("classico-arco", "Clássico · arco", E(**CL)),
    ("classico-redondo", "Clássico · redondo", E(**RCL)),
    ("dois-arco", "Dois cílios · arco", E(**DC)),
    ("dois-redondo", "Dois cílios · redondo", E(**RDC)),
    ("leque-arco", "Leque · arco", E(**LQ)),
    ("leque-redondo", "Leque · redondo", E(**RLQ)),
]

def par(p):
    d = cilio(p)
    e = {k: affinity.scale(v, -1, 1, origin=(0, 0)) if hasattr(v, "geom_type") else v for k, v in d.items()}
    return e, d
