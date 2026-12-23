"""Kit dos winks 3D do MSN 2026: materiais, formas, movimento, luz de estúdio e saída com transparência.

Cada wink é uma função em cenas*.py. Tudo é modelado em código (nenhum modelo de terceiros).
Saída: mp4 H.264 de 1440p a 60 quadros com DOIS andares — em cima a cor (já multiplicada pela transparência), embaixo a transparência.
O navegador junta os dois num <canvas> WebGL (telaWink, em public/app.js): vale para Windows, Mac e celular.
"""
import bpy, math, os, random, subprocess, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler, noise

FPS = int(os.environ.get('WINK_FPS', 60))
L, A = 2560, 1440
FINO = .72          # malha mais fina (o vídeo agora é 1440p)
TAU = math.tau
C = bpy.context
PASTA = os.path.dirname(os.path.abspath(__file__))

# ------------------------------------------------------------------ tempo e curvas
def sat(x): return max(0.0, min(1.0, x))
def fase(t, a, b): return sat((t - a) / (b - a)) if b > a else float(t >= a)
def mix(a, b, k): return a + (b - a) * k
def suave(x): x = sat(x); return x * x * (3 - 2 * x)
def sai(x, p=3): return 1 - (1 - sat(x)) ** p          # rápido e freia
def entra(x, p=3): return sat(x) ** p                    # devagar e acelera
def passa(x, s=1.7): x = sat(x) - 1; return 1 + (s + 1) * x ** 3 + s * x * x   # passa do ponto e volta
def mola(t, freq=3.2, freio=5.0): return 0.0 if t <= 0 else 1 - math.exp(-freio * t) * math.cos(TAU * freq * t)
def tremor(t, freq=9, freio=7): return 0.0 if t <= 0 else math.exp(-freio * t) * math.sin(TAU * freq * t)
def quica(x):
    x = sat(x)
    for a, b, c in ((1 / 2.75, 0, 0), (2 / 2.75, 1.5, .75), (2.5 / 2.75, 2.25, .9375), (9, 2.625, .984375)):
        if x < a: x -= b / 2.75; return 7.5625 * x * x + c
    return 1.0

# ------------------------------------------------------------------ materiais
def cor(h):
    h = h.lstrip('#'); v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v) + (1.0,)
def mat(c='#ffffff', rug=.35, metal=0, verniz=0, emite=0, vidro=0, pele=0, ior=1.45, alfa=1, brilho_tecido=0, relevo=0, escala=20, c2=None, cor_emite=None, aniso=0, borda=None):
    m = bpy.data.materials.new('m'); m.use_nodes = True
    n = m.node_tree.nodes; k = m.node_tree.links; b = n['Principled BSDF']; e = b.inputs
    e['Base Color'].default_value = cor(c); e['Roughness'].default_value = rug; e['Metallic'].default_value = metal
    e['Coat Weight'].default_value = verniz; e['Coat Roughness'].default_value = .04
    e['Transmission Weight'].default_value = vidro; e['IOR'].default_value = ior; e['Alpha'].default_value = alfa
    if pele: e['Subsurface Weight'].default_value = pele; e['Subsurface Radius'].default_value = (.5, .22, .14); e['Subsurface Scale'].default_value = .18
    if emite: e['Emission Color'].default_value = cor(cor_emite or c); e['Emission Strength'].default_value = emite
    if brilho_tecido: e['Sheen Weight'].default_value = brilho_tecido; e['Sheen Roughness'].default_value = .4
    if c2:  # degradê de baixo (c) para cima (c2), pelo tamanho do objeto
        g = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ'); r = n.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].color = cor(c); r.color_ramp.elements[1].color = cor(c2); r.color_ramp.interpolation = 'EASE'
        k.new(g.outputs['Generated'], s.inputs[0]); k.new(s.outputs['Z'], r.inputs[0]); k.new(r.outputs[0], e['Base Color'])
        if emite: k.new(r.outputs[0], e['Emission Color'])
    if relevo:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = escala; t.inputs['Detail'].default_value = 6
        p = n.new('ShaderNodeBump'); p.inputs['Strength'].default_value = relevo; p.inputs['Distance'].default_value = .05
        k.new(t.outputs[0], p.inputs['Height']); k.new(p.outputs[0], e['Normal'])
    if borda is not None:  # translúcido no meio, mais fechado onde a superfície vira de lado (água)
        w = n.new('ShaderNodeLayerWeight'); w.inputs['Blend'].default_value = .35; r = n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = alfa; r.inputs['To Max'].default_value = borda; k.new(w.outputs['Facing'], r.inputs['Value']); k.new(r.outputs[0], e['Alpha'])
    m.diffuse_color = cor(c)
    return m
def ouro(): return mat('#ffc23a', rug=.2, metal=1, emite=.16, cor_emite='#ff9408')
def prata(): return mat('#dfe6f2', rug=.14, metal=1)
def bala(c, c2=None): return mat(c, rug=.22, verniz=1, pele=.12, c2=c2)                  # plástico brilhante de brinquedo
def massinha(c, c2=None): return mat(c, rug=.5, verniz=.25, pele=.25, c2=c2, relevo=.04, escala=9)
def vidro(c='#ffffff', rug=.02): return mat(c, rug=rug, vidro=1, ior=1.4)
def luzente(c, f=6): return mat(c, emite=f)

# ------------------------------------------------------------------ formas
def _obj(nome, me, m=None, pai=None):
    o = bpy.data.objects.new(nome, me); C.scene.collection.objects.link(o)
    if m and me: me.materials.clear(); me.materials.append(m)
    if pai: o.parent = pai
    return o
def nulo(pai=None, pos=(0, 0, 0)): o = _obj('nulo', None, pai=pai); o.location = pos; return o
def liso(o): o.data.shade_smooth(); return o
def _op(f, m, pai, pos, rot, esc, **k):
    f(**k); o = C.object; o.data.materials.clear()
    if m: o.data.materials.append(m)
    o.location = pos; o.rotation_euler = rot; o.scale = (esc,) * 3 if isinstance(esc, (int, float)) else esc
    if pai: o.parent = pai
    return o
P = bpy.ops.mesh
def bola(m=None, r=1, pos=(0, 0, 0), esc=1, rot=(0, 0, 0), pai=None, seg=48): return liso(_op(P.primitive_uv_sphere_add, m, pai, pos, rot, esc, radius=r, segments=seg, ring_count=seg // 2))
def cilindro(m=None, r=1, h=2, pos=(0, 0, 0), esc=1, rot=(0, 0, 0), pai=None, chanfro=.05, seg=64):
    o = _op(P.primitive_cylinder_add, m, pai, pos, rot, esc, radius=r, depth=h, vertices=seg); return chanfrar(o, chanfro)
def cone(m=None, r1=1, r2=0, h=2, pos=(0, 0, 0), esc=1, rot=(0, 0, 0), pai=None, chanfro=.03, seg=64):
    o = _op(P.primitive_cone_add, m, pai, pos, rot, esc, radius1=r1, radius2=r2, depth=h, vertices=seg); return chanfrar(o, chanfro)
def rosca(m=None, r=1, f=.25, pos=(0, 0, 0), esc=1, rot=(0, 0, 0), pai=None): return liso(_op(P.primitive_torus_add, m, pai, pos, rot, esc, major_radius=r, minor_radius=f, major_segments=72, minor_segments=24))
def caixa(m=None, tam=(1, 1, 1), pos=(0, 0, 0), rot=(0, 0, 0), pai=None, chanfro=.08, seg=5):
    o = _op(P.primitive_cube_add, m, pai, pos, rot, 1, size=1); o.data.transform(Matrix.Diagonal((*tam, 1))); return chanfrar(o, chanfro, seg)
def chanfrar(o, l, seg=4):
    if l: b = o.modifiers.new('b', 'BEVEL'); b.width = l; b.segments = seg; b.limit_method = 'ANGLE'; b.harden_normals = False
    o.data.shade_smooth(); w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True
    return o
def capsula(m, a, b, r, r2=None, pai=None):
    """Cápsula (dedo, braço, perna) do ponto a ao b."""
    a, b = Vector(a), Vector(b); r2 = r if r2 is None else r2; n = 14
    pts = [(a.lerp(b, i / n), mix(r, r2, i / n)) for i in range(n + 1)]
    return massa(m, pts, pai=pai, voxel=min(r, r2) / 7)
def massa(m, bolas, pai=None, voxel=.05, alisa=6, sub=0):
    """Forma orgânica: junta esferas (pos, raio[, achatamento[, rotação]]) numa peça só, sem emendas."""
    vs, fs = [], []
    P.primitive_ico_sphere_add(subdivisions=4, radius=1); b = C.object; bv = np.array([v.co[:] for v in b.data.vertices]); bf = [tuple(p.vertices) for p in b.data.polygons]
    bpy.data.objects.remove(b)
    for it in bolas:
        p, r = Vector(it[0]), it[1]; e = it[2] if len(it) > 2 else (1, 1, 1); R = Euler(it[3]).to_matrix() if len(it) > 3 else Matrix.Identity(3)
        v = (bv * np.array(e) * r) @ np.array(R).T + np.array(p); q = sum(map(len, vs)); vs.append(v); fs += [tuple(i + q for i in f) for f in bf]
    me = bpy.data.meshes.new('massa'); me.from_pydata(np.concatenate(vs).tolist(), [], fs); o = _obj('massa', me, m, pai)
    d = o.modifiers.new('r', 'REMESH'); d.mode = 'VOXEL'; d.voxel_size = voxel * FINO; d.use_smooth_shade = True
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = int(alisa / FINO)
    if sub: o.modifiers.new('u', 'SUBSURF').render_levels = sub
    return aplicar(o)
def aplicar(o):
    dg = C.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); velho = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(velho); me.shade_smooth(); return o
def tubo(m, pts, r=.05, pai=None, fechado=False, raios=None, res=8, reto=False):
    cu = bpy.data.curves.new('tubo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6; cu.use_fill_caps = True; cu.resolution_u = res
    s = cu.splines.new('POLY' if reto else 'NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = not fechado; s.use_cyclic_u = fechado; s.order_u = min(4, len(pts))
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = raios[i] if raios else 1
    return _obj('tubo', cu, m, pai)
def chapa(m, contorno, esp=.3, chanfro=.08, pai=None, pos=(0, 0, 0), rot=(math.pi / 2, 0, 0), seg=6, buracos=()):
    """Desenho 2D (x, z) com espessura e borda arredondada, de frente para a câmera."""
    cu = bpy.data.curves.new('chapa', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(0, esp / 2 - chanfro); cu.bevel_depth = chanfro; cu.bevel_resolution = seg
    for c in (contorno, *buracos):
        s = cu.splines.new('POLY'); s.points.add(len(c) - 1); s.use_cyclic_u = True
        for i, p in enumerate(c): s.points[i].co = (p[0], p[1], 0, 1)
    o = _obj('chapa', cu, m, pai); o.location = pos; o.rotation_euler = rot; return o
def texto(m, t, tam=1, esp=.25, chanfro=.03, pai=None, pos=(0, 0, 0), rot=(math.pi / 2, 0, 0), fonte='Arial Black'):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = tam; cu.extrude = esp / 2; cu.bevel_depth = chanfro; cu.bevel_resolution = 4; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    for d in ('/System/Library/Fonts/Supplemental', 'C:/Windows/Fonts'):
        for a in (fonte + '.ttf', 'ariblk.ttf'):
            if os.path.exists(f'{d}/{a}'): cu.font = bpy.data.fonts.load(f'{d}/{a}', check_existing=True); break
    o = _obj('texto', cu, m, pai); o.location = pos; o.rotation_euler = rot; return o
def girar(m, perfil, pai=None, seg=72, pos=(0, 0, 0), esc=1, sub=1):
    """Sólido de revolução em volta do Z: perfil = [(raio, z), ...] de baixo para cima."""
    vs = [(r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), z) for r, z in perfil for i in range(seg)]
    fs = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(perfil) - 1) for i in range(seg)]
    me = bpy.data.meshes.new('giro'); me.from_pydata(vs, [], fs); o = _obj('giro', me, m, pai); o.location = pos; o.scale = (esc,) * 3 if isinstance(esc, (int, float)) else esc
    if sub: o.modifiers.new('u', 'SUBSURF').render_levels = sub
    return liso(o)
def copia(o, pai=None): n = o.copy(); C.scene.collection.objects.link(n); n.parent = pai; n.animation_data_clear(); return n

def pts_coracao(e=1, n=72):
    p = np.array([(e * .062 * 16 * math.sin(a) ** 3, e * .062 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))) for a in (TAU * i / n for i in range(n))])
    for _ in range(max(2, n // 18)): p[n // 4:-n // 4] = (np.roll(p, 1, 0) + np.roll(p, -1, 0))[n // 4:-n // 4] / 2
    return [tuple(x) for x in p]
def pts_estrela(r=1, r2=.5, pontas=5, macio=.14):
    b = [(r if i % 2 == 0 else r2, math.pi / 2 + math.pi * i / pontas) for i in range(pontas * 2)]; v = [Vector((q * math.cos(a), q * math.sin(a))) for q, a in b]; s = []
    for i in range(len(v)):
        a, m, d = v[i - 1], v[i], v[(i + 1) % len(v)]; p, q = m.lerp(a, macio * 1.6), m.lerp(d, macio * 1.6)
        for k in range(7): u = k / 6; s.append(tuple(p.lerp(m, u).lerp(m.lerp(q, u), u)))
    return s
def almofada(m, contorno, alt=.5, pai=None, res=150, **_):
    """Contorno 2D inflado como balão: resolve a equação de uma membrana sob pressão (sem calombos)."""
    from mathutils.geometry import delaunay_2d_cdt
    P2 = np.array(contorno, float); lo, hi = P2.min(0), P2.max(0); h = (hi - lo).max() / res
    lados = np.roll(P2, -1, 0) - P2; P2 = np.concatenate([a + d * np.linspace(0, 1, q, endpoint=False)[:, None] for a, d in zip(P2, lados) for q in [max(1, round(float(np.hypot(*d)) / (h * 1.1)))]])   # borda em passos iguais
    nx, ny = np.ceil((hi - lo) / h).astype(int) + 5
    X, Y = np.meshgrid(lo[0] + (np.arange(nx) - 2) * h, lo[1] + (np.arange(ny) - 2) * h); den = np.zeros(X.shape, bool); Q = np.roll(P2, 1, 0)
    for (ax, ay), (bx, by) in zip(P2, Q):
        c = (ay > Y) != (by > Y)
        if ay != by: den ^= c & (X < (bx - ax) * (Y - ay) / (by - ay) + ax)
    u = np.zeros(X.shape)
    for esc in (1.9,):  # sobre-relaxação em xadrez
        par = (np.add.outer(np.arange(ny), np.arange(nx)) % 2).astype(bool)
        for _ in range(res * 3):
            for cor_ in (den & par, den & ~par):
                v = np.zeros_like(u); v[1:-1, 1:-1] = (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:] + h * h) / 4; u[cor_] += esc * (v[cor_] - u[cor_])
    u = np.sqrt(np.maximum(u, 0)); u *= alt / u.max()
    def alto(p): fx, fy = (p[0] - lo[0]) / h + 2, (p[1] - lo[1]) / h + 2; i, j = int(fx), int(fy); a_, b_ = fx - i, fy - j; return max(.0, (u[j, i] * (1 - a_) + u[j, i + 1] * a_) * (1 - b_) + (u[j + 1, i] * (1 - a_) + u[j + 1, i + 1] * a_) * b_)
    n = len(P2); pts = [Vector(p) for p in P2]; k = 3
    miolo = [Vector((X[j, i], Y[j, i])) for j in range(2, ny - 2, k) for i in range(2, nx - 2, k) if den[max(0, j - 2):j + 3, max(0, i - 2):i + 3].all()]
    # Anéis colados na borda, onde a curva é mais forte. A altura ali cresce com a raiz da distância: medida mais para
    # dentro e calculada, porque a grade, perto da borda, é uma escadinha.
    A, B = P2, np.roll(P2, -1, 0); D = B - A; giro_ = 1 if (A[:, 0] * B[:, 1] - B[:, 0] * A[:, 1]).sum() > 0 else -1; anel = {}
    def longe(c): k_ = np.clip(((c - A) * D).sum(1) / np.maximum((D * D).sum(1), 1e-12), 0, 1); return float(np.hypot(*(A + D * k_[:, None] - c).T).min())
    miolo = [c for c in miolo if longe(np.array(c)) > 3.9 * h]
    for q in (.7, 1.7, 3.0):
        for i in range(n):
            tg = (pts[(i + 1) % n] - pts[i - 1]).normalized(); nn = Vector((-tg.y, tg.x)) * h * giro_; c = pts[i] + nn * q
            if longe(np.array(c)) < q * h * .93: continue   # canto: o anel cruzaria com o vizinho
            f_ = pts[i] + nn * 5; jj, ii = int((f_.y - lo[1]) / h + 2), int((f_.x - lo[0]) / h + 2); bom = 0 <= jj < ny and 0 <= ii < nx and den[jj, ii] and longe(np.array(f_)) > 4.5 * h
            if q > .7 and i % 2 and bom: continue
            anel[(round(c.x, 7), round(c.y, 7))] = alto(f_) * math.sqrt(q / 5) if bom else None; miolo.append(c)
    v, _, f, *_r = delaunay_2d_cdt(pts + miolo, [(i, (i + 1) % n) for i in range(n)], [list(range(n))], 1, h * .05)
    alto_ = alto
    def alto(c): a = anel.get((round(c.x, 7), round(c.y, 7))); return a if a else alto_(c)
    al = [alto(c) for c in v]; borda = set()
    from collections import Counter
    ar = Counter(tuple(sorted((g[i], g[i - 1]))) for g in f for i in range(len(g))); [borda.update(e) for e, c in ar.items() if c == 1]
    vs = [(c.x, 0 if i in borda else -al[i], c.y) for i, c in enumerate(v)]; tras = {}; 
    for i, c in enumerate(v):
        if i in borda: tras[i] = i
        else: tras[i] = len(vs); vs.append((c.x, al[i], c.y))
    me = bpy.data.meshes.new('almofada'); me.from_pydata(vs, [], [tuple(g) for g in f] + [tuple(tras[i] for i in reversed(g)) for g in f]); me.update(); o = _obj('almofada', me, m, pai)
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    vg = o.vertex_groups.new(name='miolo'); vg.add([i for i in range(len(vs)) if i not in borda], 1, 'REPLACE'); w = o.modifiers.new('s', 'SMOOTH'); w.factor = .5; w.iterations = 3; w.vertex_group = 'miolo'; return aplicar(o)

# ------------------------------------------------------------------ movimento
class Cena:
    def __init__(s, dur): s.dur = dur; s.n = int(dur * FPS); s.anim = []
CENA = None
def anima(o, f):
    """f(t) → dict com pos, rot, esc (o que faltar fica parado). Gravado quadro a quadro."""
    base = (o.location[:], o.rotation_euler[:], o.scale[:]); v = {'location': [], 'rotation_euler': [], 'scale': []}
    for q in range(-1, CENA.n + 2):
        d = f(q / FPS) or {}; e = d.get('esc', base[2]); e = (e,) * 3 if isinstance(e, (int, float)) else e
        v['location'].append(d.get('pos', base[0])); v['rotation_euler'].append(d.get('rot', base[1])); v['scale'].append([x if abs(x) > 1e-4 else 1e-4 for x in e])
    curvas(o, v); return o
_FEITO = set()   # o que já tem curva: animar de novo troca a antiga, mesmo que agora fique parado
def curvas(o, v):
    o.animation_data_create(); ac = o.animation_data.action or bpy.data.actions.new('a'); o.animation_data.action = ac
    for via, vals in v.items():
        arr = np.array(vals, dtype=float); arr = arr[:, None] if arr.ndim == 1 else arr
        for i in range(arr.shape[1]):
            if np.ptp(arr[:, i]) < 1e-7 and (o.name, via, i) not in _FEITO:
                if arr.shape[1] > 1: getattr(o, via)[i] = arr[0, i]
                continue
            _FEITO.add((o.name, via, i)); fc = ac.fcurve_ensure_for_datablock(o, via, index=i) if arr.shape[1] > 1 else ac.fcurve_ensure_for_datablock(o, via)
            fc.keyframe_points.clear(); fc.keyframe_points.add(len(arr)); co = np.empty(len(arr) * 2); co[::2] = np.arange(-1, len(arr) - 1); co[1::2] = arr[:, i]
            fc.keyframe_points.foreach_set('co', co); fc.keyframe_points.foreach_set('interpolation', [1] * len(arr)); fc.update()
def anima_valor(dono, via, f):
    """Anima um número solto: força de luz, emissão de material (dono = id, via = caminho)."""
    for q in range(-1, CENA.n + 2):
        alvo, _, nome = via.rpartition('.'); a = dono.path_resolve(alvo) if alvo else dono; setattr(a, nome, f(q / FPS)); a.keyframe_insert(nome, frame=q)
def emissao(m, f): e = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'];  [(setattr(e, 'default_value', f(q / FPS)), e.keyframe_insert('default_value', frame=q)) for q in range(-1, CENA.n + 2)]
def espirro(moldes, n, origem, t0, forca=(4, 9), grav=9.8, dur=(1.2, 2.2), leque=None, tam=(.6, 1.2), semente=1, giro=8, arrasto=.5, some=True, espalha=.2, atraso=.05):
    """Solta n cópias dos moldes a partir de um ponto: voam, giram, caem e somem."""
    R = random.Random(semente); saida = []
    for i in range(n):
        o = copia(moldes[i % len(moldes)]); a, z = R.uniform(0, TAU), R.uniform(-1, 1); s = math.sqrt(1 - z * z); d = Vector((s * math.cos(a), s * math.sin(a), z)) if leque is None else leque(R).normalized()
        v = d * R.uniform(*forca); p0 = Vector(origem) + d * R.uniform(0, espalha); ti = t0 + R.uniform(0, atraso); vida = R.uniform(*dur); e = R.uniform(*tam); r0 = [R.uniform(0, TAU) for _ in range(3)]; w = [R.uniform(-giro, giro) for _ in range(3)]
        def f(t, p0=p0, v=v, ti=ti, vida=vida, e=e, r0=r0, w=w):
            q = t - ti
            if q <= 0 or q > vida: return {'esc': 0, 'pos': p0}
            k = (1 - math.exp(-arrasto * q)) / arrasto if arrasto else q
            return {'pos': p0 + v * k + Vector((0, 0, -grav * q * q / 2)), 'rot': [a + b * q for a, b in zip(r0, w)], 'esc': e * sai(q / .12, 2) * (1 - entra((q / vida - .75) / .25, 2) if some else 1)}
        anima(o, f); saida.append(o)
    for m in moldes: m.hide_render = True
    return saida

# ------------------------------------------------------------------ estúdio
def area(pos, forca, tam=3, c='#ffffff', alvo=(0, 0, 0), alt=None):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = forca; l.color = cor(c)[:3]; l.size = tam
    l.shape = 'ELLIPSE' if alt else 'DISK'          # reflexo redondo: nada de "janelinhas" quadradas no brilho
    if alt: l.size_y = alt
    o = _obj('luz', l); o.visible_transmission = False; o.location = pos; o.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); return o
def ponto(pos, forca, c='#ffffff', r=.2, pai=None): l = bpy.data.lights.new('p', 'POINT'); l.energy = forca; l.color = cor(c)[:3]; l.shadow_soft_size = r; o = _obj('p', l, pai=pai); o.location = pos; return o
def estudio(dur, dist=12, lente=50, alt=0, alvo=(0, 0, 0), contra=('#7fb4ff', '#ff8fd0'), ceu=.55, forca=1.0):
    """Cena limpa, câmera de frente (−Y) e luz de estúdio: caixa de luz, enchimento e dois contornos coloridos."""
    global CENA
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(7); CENA = Cena(dur); s = C.scene
    s.render.fps = FPS; s.frame_start = 0; s.frame_end = CENA.n - 1; s.render.resolution_x = L; s.render.resolution_y = A; s.render.film_transparent = True
    cam = bpy.data.cameras.new('c'); cam.lens = lente; o = _obj('camera', cam); o.location = (0, -dist, alt); o.rotation_euler = (Vector(alvo) - o.location).to_track_quat('-Z', 'Y').to_euler(); s.camera = o
    f = forca * dist * dist / 144
    area((-6, -8, 8), 1500 * f, 5); area((8, -7, 1), 380 * f, 6, '#dfeaff').visible_glossy = False; area((-7, 6, 5), 800 * f, 3, contra[0], alt=6); area((7, 6, 3), 800 * f, 3, contra[1], alt=6); area((0, -3, -8), 160 * f, 6, '#ffe9d8').visible_glossy = False
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; n = w.node_tree.nodes; k = w.node_tree.links; bg = n['Background']; bg.inputs[1].default_value = ceu
    # Céu de estúdio: degradê claro em cima, com duas faixas de luz que desenham o reflexo no plástico e no metal.
    tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.05, .06, .1, 1); r.color_ramp.elements[1].color = (.95, .97, 1, 1)
    for p, c in ((.42, (.13, .15, .24, 1)), (.55, (.34, .38, .5, 1)), (.62, (1.6, 1.6, 1.6, 1)), (.7, (1.6, 1.6, 1.6, 1)), (.74, (.45, .5, .62, 1))): e = r.color_ramp.elements.new(p); e.color = c
    ma = n.new('ShaderNodeMapRange'); ma.inputs['From Min'].default_value = -1; k.new(tc.outputs['Generated'], sp.inputs[0]); k.new(sp.outputs['Z'], ma.inputs[0]); k.new(ma.outputs[0], r.inputs[0]); k.new(r.outputs[0], bg.inputs[0])
    return o
def camera_treme(f): c = C.scene.camera; b = Vector(c.location); r = Vector(c.rotation_euler); anima(c, lambda t: {'pos': b + Vector((f(t) * .22 * math.sin(t * 71), 0, f(t) * .22 * math.sin(t * 93 + 1))), 'rot': (r.x, r.y + f(t) * .02 * math.sin(t * 57), r.z)})

# ------------------------------------------------------------------ render e saída
def motor(amostras=40, borrao=.5, eevee=False):
    s = C.scene; s.render.use_persistent_data = True
    if eevee: s.render.engine = 'BLENDER_EEVEE'; s.eevee.taa_render_samples = amostras; s.eevee.use_raytracing = True
    else:
        s.render.engine = 'CYCLES'; c = s.cycles; c.samples = amostras; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_use_gpu = True; c.denoising_quality = 'HIGH'; c.denoising_prefilter = 'FAST'
        c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 5; c.transparent_max_bounces = 12; c.film_transparent_glass = True; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False; c.blur_glossy = 1
        p = C.preferences.addons['cycles'].preferences
        for t in ('OPTIX', 'METAL', 'CUDA'):
            try: p.compute_device_type = t; p.get_devices()
            except Exception: continue
            for d in p.devices: d.use = d.type == t
            c.device = 'GPU'; break
    s.render.use_motion_blur = borrao > 0; s.render.motion_blur_shutter = borrao
    i = s.render.image_settings; i.file_format = 'OPEN_EXR'; i.color_mode = 'RGBA'; i.color_depth = '16'; i.exr_codec = 'ZIP'
def tom(x):
    """Khronos PBR Neutral: segura os brancos sem desbotar as cores."""
    p, d = .8 - .04, .15; m = x.min(-1, keepdims=True); x = x - np.where(m < .08, m - 6.25 * m * m, .04); pk = x.max(-1, keepdims=True); np_ = 1 - (1 - p) ** 2 / (pk + 1 - 2 * p); y = x * np_ / np.maximum(pk, 1e-6); g = 1 - 1 / (d * (pk - np_) + 1)
    return np.where(pk < p, x, y * (1 - g) + np_ * g)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def _borra(a, k):
    for _ in range(3):
        for ax in (0, 1):
            c = np.cumsum(np.pad(a, [(k + 1, k) if i == ax else (0, 0) for i in range(3)], mode='edge'), axis=ax); n = a.shape[ax]; a = (np.take(c, np.arange(2 * k + 1, 2 * k + 1 + n), ax) - np.take(c, np.arange(0, n), ax)) / (2 * k + 1)
    return a
def _alisa(a):
    """O Blender não tira o chuvisco da transparência: alisa só o miolo do que é translúcido (água, luz, sombra), sem mexer nas bordas."""
    miolo = ((_borra((a < .02).astype('f'), 3) < .06) & (_borra((a > .995).astype('f'), 3) < .4)).astype('f')
    if miolo.mean() < .002: return a
    m = _borra(miolo, 3); return a * (1 - m) + _borra(a, 4) * m
COM_CHAO = {'dancarino', 'bexigada', 'casquinha', 'roqueiro', 'et', 'gargalhada', 'porco', 'reverencia', 'pum', 'vomito', 'coco', 'chule'} # cenas que usam chao()
def _some_sombra(a, c):
    """A sombra no chão invisível acaba numa linha reta (o fim do chão, a 76% da altura): some aos poucos até lá."""
    H = a.shape[0]; s = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); y = s((np.arange(H, dtype='f') / H - .775) / .165)[:, None, None]
    so = (1 - s(c.max(-1, keepdims=True) / np.maximum(a, 1e-3) / .06)) * (1 - s((a - .6) / .25)) # sem cor e translúcido = só sombra
    return a * (1 - so * (1 - y))
def acabamento(px, glow=1.0, chao=False):
    """EXR → (cor pré-multiplicada, transparência), 0..255, com brilho em volta do que é muito claro."""
    a = _alisa(np.clip(px[..., 3:4], 0, 1)); c = np.maximum(px[..., :3], 0); H, W = a.shape[:2]
    if chao: a = _some_sombra(a, c)
    base = srgb(tom(c / np.maximum(a, 1e-4))) * a
    if glow:
        q = np.minimum(np.maximum(c - 1.9, 0), 12)[:H // 4 * 4, :W // 4 * 4].reshape(H // 4, 4, W // 4, 4, 3).mean((1, 3)); g = _borra(q, 2) * .55 + _borra(q, 7) * .35 + _borra(q, 22) * .22
        if g.max() > .004:
            from PIL import Image
            g = np.stack([np.asarray(Image.fromarray(g[..., i].astype('f')).resize((W, H), Image.BICUBIC)) for i in range(3)], -1); g = srgb(1 - np.exp(-np.maximum(g, 0) * glow)); h = g.max(-1, keepdims=True); base = base + g * (1 - base); a = a + (1 - a) * h
    d = (np.random.default_rng(1).random((H, W, 1)) - .5) / 255
    return np.clip(base + d, 0, 1), np.clip(a, 0, 1)
def ler(f): i = bpy.data.images.load(f); w, h = i.size; v = np.empty(w * h * 4, 'f'); i.pixels.foreach_get(v); bpy.data.images.remove(i); return v.reshape(h, w, 4)[::-1]
def salvar_png(px, arq, fundo=None):
    from PIL import Image
    c, a = acabamento(px); f = np.array(fundo if fundo is not None else (.16, .2, .3)); Image.fromarray(((c + (1 - a) * f) * 255).astype('u1')).save(arq)
def feixe(c, r1, r2, h, f=2.2, pai=None, pos=(0, 0, 0), rot=(0, 0, 0)):
    """Feixe de luz: um cone que nasce forte (em cima, z=0) e some no fim (z=-h)."""
    vs = [((r1 if k == 0 else mix(r1, r2, k / 12)) * math.cos(TAU * i / 48), (r1 if k == 0 else mix(r1, r2, k / 12)) * math.sin(TAU * i / 48), -h * k / 12) for k in range(13) for i in range(48)]
    fs = [(k * 48 + i, k * 48 + (i + 1) % 48, (k + 1) * 48 + (i + 1) % 48, (k + 1) * 48 + i) for k in range(12) for i in range(48)]
    m = bpy.data.materials.new('feixe'); m.use_nodes = True; n = m.node_tree.nodes; k = m.node_tree.links; n.clear()
    o = n.new('ShaderNodeOutputMaterial'); mx = n.new('ShaderNodeMixShader'); tr = n.new('ShaderNodeBsdfTransparent'); em = n.new('ShaderNodeEmission'); em.inputs[0].default_value = cor(c); em.inputs[1].default_value = f
    tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; a = n.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; b = n.new('ShaderNodeMath'); b.operation = 'SUBTRACT'; b.inputs[0].default_value = 1; z = n.new('ShaderNodeMath'); z.operation = 'MULTIPLY'; z.inputs[1].default_value = .55; pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.6
    k.new(tc.outputs['Generated'], sp.inputs[0]); k.new(sp.outputs['Z'], pw.inputs[0]); k.new(lw.outputs['Facing'], b.inputs[1]); k.new(pw.outputs[0], a.inputs[0]); k.new(b.outputs[0], a.inputs[1]); k.new(a.outputs[0], z.inputs[0]); k.new(z.outputs[0], mx.inputs[0]); k.new(tr.outputs[0], mx.inputs[1]); k.new(em.outputs[0], mx.inputs[2]); k.new(mx.outputs[0], o.inputs[0])
    me = bpy.data.meshes.new('feixe'); me.from_pydata(vs, [], fs); x = _obj('feixe', me, m, pai); x.location = pos; x.rotation_euler = rot; x.visible_shadow = False; x.visible_glossy = False; x.visible_diffuse = False; return liso(x)
def cresce(o, f): curvas(o.data, {'bevel_factor_end': [sat(f(q / FPS)) for q in range(-1, CENA.n + 2)]})
def quadro(q, arq): s = C.scene; s.frame_set(q); s.render.filepath = arq; bpy.ops.render.render(write_still=True)
