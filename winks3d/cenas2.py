import kit
from comum import *
CENAS = {}
def wink(f): CENAS[f.__name__] = f; return f

def globo(pai, r=1.35):
    """Globo de espelhos: cada ladrilho é um espelhinho solto, levemente torto."""
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=44, v_segments=24, radius=r); f = [x for x in bm.faces if len(x.verts) == 4]
    bmesh.ops.delete(bm, geom=[x for x in bm.faces if len(x.verts) != 4], context='FACES'); R = random.Random(1); rs = bmesh.ops.split_edges(bm, edges=bm.edges[:]); 
    for x in bm.faces:
        c = x.calc_center_median(); q = Euler([R.uniform(-.09, .09) for _ in range(3)]).to_matrix()
        for v in x.verts: v.co = c + q @ (v.co - c) * .9
    me = bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free(); o = kit_obj(me, mat('#eaf2ff', rug=.03, metal=1), pai); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .035
    bola(mat('#20242e', rug=.4, metal=.6), r * .975, pai=pai); cilindro(prata(), .2, .22, (0, 0, r + .06), pai=pai); return o

@wink
def danca():
    dur = 3.9; estudio(dur, contra=('#ff4fd0', '#3de0ff'), ceu=.7); no = nulo(); g = nulo(no); globo(g); tubo(prata(), [(0, 0, 1.4), (0, 0, 6)], .025, pai=no)
    anima(no, lambda t: {'pos': (0, 0, .62 + 4.2 * (1 - passa(fase(t, 0, .5), 1.2)) + 4.5 * entra(fase(t, dur - .35, dur)))}); anima(g, lambda t: {'rot': (0, 0, t * 1.5)})
    for i, c in enumerate(('#ff3d9a', '#3dd0ff', '#ffe14a', '#7cff6b', '#b46bff', '#ff8a3d', '#4a7dff', '#ff5ae0')):
        a0 = i * TAU / 8; f = feixe(c, .1, .95, 7.5, 1.7, pos=(0, .8, .62))
        anima(f, lambda t, a0=a0: (lambda a: {'rot': (0, 0, 0) if False else (.35 * math.sin(a * 2), a, 0), 'esc': suave(fase(t, .35, .8)) * some(t, dur) * (.8 + .2 * math.cos(TAU * (t - .3) / .4)), 'pos': (0, .8, .62)})(a0 + t * .55))
    for i in range(-5, 6):
        for j in range(3):
            c = ('#ff3d9a', '#3d8bff', '#ffd23f', '#33d17a', '#a45cff')[(i * 2 + j * 3) % 5]; m = mat(c, rug=.12, verniz=1, emite=.4); caixa(m, (.86, .86, .16), (i * .92, -1.2 + j * .92, -2.12), chanfro=.05); emissao(m, lambda t, k=(i + j * 2) % 4: (.15 + 2.2 * math.exp(-5 * ((t - .3) % .4)) * (int((t - .3) / .4) % 4 == k) if t > .3 else .1) * some(t, dur))
    ob = [o for o in bpy.context.scene.objects if o.type == 'MESH' and abs(o.location.z + 2.12) < 1e-3]
    for o in ob: p = o.location.copy(); anima(o, lambda t, p=p: {'pos': p + Vector((0, 0, -1.6 * (1 - passa(fase(t, .05 + abs(p.x) * .03, .4 + abs(p.x) * .03), 1.3)) - 1.6 * entra(fase(t, dur - .35, dur))))})
    notas([.3 + .4 * i for i in range(8)], semente=6, z0=-1.3, espalha=3.7); brilhos([(R * math.cos(a), -1.5, .62 + R * math.sin(a)) + (0,) and ((R * math.cos(a), -1.5, .62 + R * math.sin(a)), .4 + .27 * i, .3) for i, (R, a) in enumerate((random.uniform(.5, 1.3), random.uniform(0, TAU)) for _ in range(12))], '#ffffff', 8)

@wink
def unicornio():
    dur = 3.9; estudio(dur, contra=('#ffb3e6', '#a9c4ff'), ceu=.7); R0 = 2.5; cx, cz = 0, -2.35; ang = lambda t: mix(math.pi * 1.08, -.12, fase(t, .25, 2.75))
    for i, c in enumerate(('#ff3b5c', '#ff9a2b', '#ffdf3d', '#3ddc6b', '#38a8ff', '#9a5cff')):
        r = R0 - i * .19; o = tubo(mat(c, rug=.2, verniz=1, emite=.35), [(cx + r * 1.25 * math.cos(a), .5, cz + r * math.sin(a)) for a in np.linspace(math.pi * 1.08, -.12, 40)], .103)
        cresce(o, lambda t: fase(t, .33, 2.83)); anima(o, lambda t, i=i: {'esc': 1 if t < 3.3 else 1, 'pos': (0, 0, -6 * entra(fase(t, 3.45 + i * .02, dur)))})
    no = nulo(); w = bala('#ffffff', '#fff0fb'); pk = [bala(x) for x in ('#ff7ac8', '#b57bff', '#6fc3ff', '#ffd95a')]
    massa(w, [((-.55, 0, 0), .5, (1.05, .85, 1)), ((0, 0, .02), .47, (1.1, .85, 1)), ((.45, 0, .08), .47, (1, .85, 1)), *dedo((.62, 0, .3), (.95, 0, .95), .33, .25), ((1.05, 0, 1.15), .4, (1.05, .82, .95)), ((1.42, 0, .98), .27, (1.1, .9, .9)), *dedo((.9, -.2, 1.45), (.85, -.25, 1.72), .1, .04), *dedo((.9, .2, 1.45), (.85, .25, 1.72), .1, .04)], pai=no, voxel=.035)
    ch = nulo(no, (1.18, 0, 1.45)); ch.rotation_euler = (0, .5, 0); cone(ouro(), .11, .012, .75, (0, 0, .36), pai=ch, chanfro=0); o = tubo(ouro(), [((.115 - .1 * k / 40) * math.cos(k * .9), (.115 - .1 * k / 40) * math.sin(k * .9), .02 + .7 * k / 40) for k in range(41)], .022, pai=ch)
    olho(no, (1.2, -.31, 1.2), .1, rot=(0, 0, .25)); bochecha(no, (1.36, -.26, 1.0), .09, '#ff9ac0'); bola(mat('#e79ab8'), .03, (1.66, -.12, 1.04), pai=no)
    for k in range(6): a, b = Vector((.95 - k * .13, 0, 1.5 - k * .2)), Vector((.62 - k * .14, -.18, 1.35 - k * .24)); massa(pk[k % 4], [(a, .17), (a.lerp(b, .5) + Vector((-.05, 0, .05)), .17), (b, .12), (b + Vector((-.12, -.03, -.12)), .06)], pai=no, voxel=.03)
    cauda = nulo(no, (-1.0, 0, .12)); [tubo(pk[k], [(0, 0, 0), (-.35, .04 * k - .06, .25 - .1 * k), (-.75, .05 * k - .08, .05 - .16 * k), (-1.05, .05 * k - .08, -.25 - .1 * k)], .1, pai=cauda, raios=[.8, 1.3, 1.1, .3]) for k in range(4)]; anima(cauda, lambda t: {'rot': (0, .25 * math.sin(t * 13), .2 * math.sin(t * 9))})
    for i, (x, s) in enumerate(((.5, -1), (.42, 1), (-.62, -1), (-.7, 1))): q = nulo(no, (x, s * .2, -.2)); capsula(w, (0, 0, 0), (0, 0, -.62), .17, .13, pai=q); cilindro(pk[i], .16, .16, (0, 0, -.72), pai=q, chanfro=.04); anima(q, lambda t, i=i: {'rot': (0, .75 * math.sin(t * 13 + (0, .7, math.pi, math.pi + .7)[i]), 0)})
    def corre(t): a = ang(t); r = R0 + .86 + .12 * abs(math.sin(t * 13)); return {'pos': (cx + r * 1.25 * math.cos(a), 0, cz + r * math.sin(a)), 'rot': (0, -(a - math.pi / 2) + .1 * math.sin(t * 13), 0), 'esc': .78 * (1 if t < 2.9 else 0)}
    anima(no, corre); est = [estrela(mat(c, rug=.2, verniz=1, emite=1.2), 1, res=40) for c in ('#ffe14a', '#ff8ad0', '#8ad6ff')]
    for o in est: o.hide_render = True
    R = random.Random(4)
    for i in range(44):
        t0 = .4 + i * .052; a = ang(t0) + .13; p = Vector((cx + (R0 + .8) * 1.25 * math.cos(a), -.3, cz + (R0 + .8) * math.sin(a))); v = Vector((R.uniform(-1.4, .4), R.uniform(-1, .4), R.uniform(.2, 1.9))); o = copia(est[i % 3]); o.hide_render = False; s = R.uniform(.08, .22)
        anima(o, lambda t, t0=t0, p=p, v=v, s=s: {'pos': p + v * (t - t0) + Vector((0, 0, -1.8 * (t - t0) ** 2)), 'rot': (0, (t - t0) * 4, (t - t0) * 3), 'esc': s * sai((t - t0) / .15) * (1 - entra((t - t0) / 1.2, 2)) if 0 < t - t0 < 1.2 else 0})
    for s in (-1, 1): n = nuvem(mat('#ffffff', rug=.7, pele=.6), .62, semente=3); anima(n, lambda t, s=s: {'pos': (s * 3.55, -.4, -2.05 + .06 * math.sin(t * 3 + s)), 'esc': pop(t, .05 if s < 0 else .2) * some(t, dur), 'rot': (0, 0, .2 * s)})

def moeda(r=.5):
    n = nulo(); o = ouro(); m2 = mat('#ff9d0a', rug=.25, metal=1); a = girar(o, [(0, -.045), (r * .82, -.045), (r * .84, -.075), (r * .96, -.075), (r, -.04), (r, .04), (r * .96, .075), (r * .84, .075), (r * .82, .045), (0, .045)], seg=56, sub=1); b = [texto(m2, '$', r * 1.25, .13, .012, rot=(0 if s > 0 else math.pi, 0, 0)) for s in (1,)]
    return juntar([a, *b])
def juntar(obs):
    dg = C.evaluated_depsgraph_get(); me = bpy.data.meshes.new('j'); import bmesh; bm = bmesh.new(); ms = []
    for o in obs:
        e = o.evaluated_get(dg); x = bpy.data.meshes.new_from_object(e); x.transform(o.matrix_world); k = len(ms); ms += list(x.materials) or [None]
        for p in x.polygons: p.material_index += k
        bm.from_mesh(x)
    bm.to_mesh(me); [me.materials.append(m) for m in ms]
    for o in obs: bpy.data.objects.remove(o)
    o = bpy.data.objects.new('junto', me); C.scene.collection.objects.link(o); return o

@wink
def dinheiro():
    dur = 3.8; estudio(dur, contra=('#8dffb8', '#ffe08a')); C.view_layer.update(); mo = moeda(); mo.hide_render = True; R = random.Random(21); verde = mat('#1fae5a', rug=.45, verniz=.2)
    # Saco de dinheiro no meio: cai, amassa e estoura moedas.
    no = nulo(); pano = mat('#b97a3a', rug=.75, brilho_tecido=.4, relevo=.12, escala=30, c2='#d79a55'); girar(pano, [(0, -1.35), (.7, -1.33), (1.2, -1.05), (1.42, -.45), (1.25, .2), (.8, .68), (.42, .92), (.36, 1.02), (.5, 1.2), (.72, 1.42), (.66, 1.44), (.3, 1.15), (0, 1.1)], pai=no); rosca(mat('#ffcf4a', rug=.4, relevo=.2, escala=40), .4, .085, (0, 0, .98), pai=no); texto(mat('#fff4d6', rug=.4), '$', 1.35, .1, .03, pai=no, pos=(0, -1.38, -.42), rot=(math.pi / 2 - .1, 0, 0))
    bat = .42; anima(no, lambda t: {'pos': (0, 0, -.35 + 5.5 * (1 - fase(t, 0, bat) ** 2) if t < bat else -.35 + .35 * abs(tremor(t - bat, 2.2, 4))), 'esc': [x * some(t, dur) for x in gel(.22 * tremor(t - bat, 3, 4.5) + .07 * max(0, math.sin((t - .7) * TAU * 1.8)) * (t > .8))], 'rot': (0, .06 * math.sin(t * 5), .2 * math.sin(t * 1.5))})
    espirro([mo], 46, (0, -.2, .9), bat, (5.5, 9.5), 9, (1.8, 2.6), tam=(.5, .95), semente=3, leque=lambda R: Vector((R.gauss(0, .55), R.uniform(-.7, .3), 1)), arrasto=.15, giro=9, espalha=.1, atraso=1.9)
    nota = caixa(verde, (1.15, .52, .02), chanfro=0); cl = mat('#d9ffe6', rug=.5); fc = [nota, caixa(cl, (1.02, .4, .026), chanfro=0), caixa(verde, (.96, .34, .03), chanfro=0), cilindro(cl, .13, .036, chanfro=0), texto(verde, '$', .22, .045, 0, rot=(0, 0, 0))]; C.view_layer.update(); nt = juntar(fc)
    import bmesh; bm = bmesh.new(); bm.from_mesh(nt.data); bmesh.ops.bisect_plane; [bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0)) for x in np.linspace(-.5, .5, 15)]; [setattr(v.co, 'z', v.co.z + .09 * math.sin(v.co.x * 5.5)) for v in bm.verts]; bm.to_mesh(nt.data); bm.free(); nt.hide_render = True
    for i in range(34):
        o = copia(nt if i % 5 < 3 else mo); o.hide_render = False; x = R.uniform(-4.3, 4.3); y = R.uniform(-3.5, 2.5); t0 = R.uniform(.1, 2.0); v = R.uniform(1.8, 2.7) * (1 if i % 5 < 3 else 1.9); a = [R.uniform(0, 6) for _ in range(3)]
        anima(o, lambda t, x=x, y=y, t0=t0, v=v, a=a: {'pos': (x + .5 * math.sin((t - t0) * 2.6 + a[0]), y, 3.4 - v * (t - t0)), 'rot': (a[0] + (t - t0) * 2.2, a[1] + math.sin((t - t0) * 3) * .8, a[2] + (t - t0) * 1.7), 'esc': .85 if t > t0 else 0})
    brilhos([((R.uniform(-3, 3), -2, R.uniform(-1.6, 1.8)), R.uniform(.5, 3), R.uniform(.15, .3)) for _ in range(14)])

@wink
def foguete():
    dur = 3.2; sai_ = 1.3; estudio(dur, contra=('#ffb27a', '#7fb4ff')); no = nulo(); b = bala('#ffffff', '#f3f6ff'); v = bala('#ff2f3f', '#ff6a4a')
    girar(b, [(0, -1.0), (.5, -1.0), (.62, -.75), (.72, -.2), (.7, .35), (.55, .85)], pai=no); girar(v, [(.555, .83), (.44, 1.12), (.24, 1.42), (.06, 1.62), (0, 1.66)], pai=no); girar(prata(), [(.3, -1.0), (.38, -1.02), (.46, -1.28), (.4, -1.28), (.3, -1.05)], pai=no); rosca(v, .7, .055, (0, 0, -.35), pai=no)
    rosca(ouro(), .28, .065, (0, -.68, .28), rot=(math.pi / 2, 0, 0), pai=no); bola(mat('#39b6ff', rug=.05, verniz=1, c2='#b7ecff'), .27, (0, -.64, .28), esc=(1, .3, 1), pai=no)
    for k in range(3): q = nulo(no); q.rotation_euler = (0, 0, k * TAU / 3 - math.pi / 6 - 1.0); chapa(v, arredonda([(.5, -.3), (.85, -.55), (1.18, -1.1), (1.15, -1.5), (.95, -1.3), (.5, -1.0)], .12), .16, .06, pai=q)
    fogo = nulo(no, (0, 0, -1.25)); ch = [girar(mat(c, emite=e), [(0, .05), (.3 * s, 0), (.36 * s, -.3 * s), (.22 * s, -.9 * s), (.08 * s, -1.4 * s), (0, -1.6 * s)], pai=fogo) for c, e, s in (('#ff4a00', .95, 1.05), ('#ff9a0a', 1.9, .74), ('#ffe27a', 4, .45))]
    anima(fogo, lambda t: {'esc': (lambda q: (q * (1 + .12 * math.sin(t * 61)), q * (1 + .12 * math.sin(t * 61)), q * (1 + .28 * math.sin(t * 47) + (.7 if t > sai_ else 0))))(mix(.25, 1.05, suave(fase(t, .35, sai_))) if t > .3 else 0)})
    def sobe(t): k = fase(t, sai_ - .18, sai_); tr = .035 * fase(t, .3, sai_); q = max(0, t - sai_); return {'pos': (tr * math.sin(t * 83), 0, -.05 - .28 * math.sin(math.pi * k) + 6.5 * q * q + tr * math.sin(t * 97)), 'rot': (0, .025 * math.sin(t * 40) * (t < sai_) + .1 * q, t * .9), 'esc': [x * 1.12 * pop(t, .0, .4) for x in gel(.12 * math.sin(math.pi * k) - .13 * min(1, q * 5))]}
    anima(no, sobe); R = random.Random(5); l = []
    for i in range(85):
        t0 = R.uniform(.35, 1.75); a = R.uniform(0, TAU); f = R.uniform(1.6, 5) * (.55 if t0 < 1.1 else 1.25); l.append(((R.uniform(-.2, .2), R.uniform(-.2, .3), -1.75), (math.cos(a) * f, math.sin(a) * f * .5 - .4, R.uniform(-.25, 1.1)), t0, R.uniform(.25, .6) * (.75 if t0 < 1.1 else 1.25), R.uniform(.9, 1.45)))
    for i in range(26): t0 = sai_ + i * .025; l.append(((R.uniform(-.2, .2), 0, -1.4 + 6.5 * (t0 - sai_) ** 2 - .4), (R.uniform(-.7, .7), R.uniform(-.5, .5), -.8), t0, R.uniform(.25, .48), 1.1))
    bolas_fumaca(l, mat('#ffffff', rug=.85, pele=.6)); luz = ponto((0, -1.2, -1.6), 0, '#ff8a2b', .4); anima_valor(luz.data, 'energy', lambda t: 420 * suave(fase(t, .3, 1.3)) * (1 - fase(t, 1.5, 2.2))); faiscas(60, (0, -.4, -1.7), sai_, forca=(3, 9), semente=8); camera_treme(lambda t: .22 * fase(t, .4, sai_) + (.75 * math.exp(-3 * (t - sai_)) if t > sai_ else 0) if t < 2.9 else 0)

def bola_futebol(r=1):
    f = (1 + 5 ** .5) / 2; pe = [Vector(p).normalized() for a, b in ((1, f),) for s in (-1, 1) for u in (-1, 1) for p in ((0, s * a, u * b), (s * a, u * b, 0), (u * b, 0, s * a))]
    he = [Vector(p).normalized() for p in [(s, u, w) for s in (-1, 1) for u in (-1, 1) for w in (-1, 1)] + [p for s in (-1, 1) for u in (-1, 1) for p in ((0, s / f, u * f), (s / f, u * f, 0), (u * f, 0, s / f))]]
    P.primitive_ico_sphere_add(subdivisions=7, radius=1); o = C.object; me = o.data; co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); ce = np.array([p[:] for p in pe + he]); d = np.degrees(np.arccos(np.clip(co @ ce.T, -1, 1))) - np.array([20.9] * 12 + [23.8] * 20); q = np.sort(d, 1); g = q[:, 1] - q[:, 0]
    co *= (r * (1 - .045 * np.exp(-(g / 1.7) ** 2)))[:, None]; me.vertices.foreach_set('co', co.ravel()); preto = d.argmin(1) < 12; ct = np.ones((len(co), 4)); ct[preto, :3] = (.012, .012, .02); ct[g < .9, :3] *= .5
    at = me.color_attributes.new('cor', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', ct.ravel()); m = mat('#ffffff', rug=.28, verniz=.8); n = m.node_tree; a = n.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'cor'; n.links.new(a.outputs[0], n.nodes['Principled BSDF'].inputs['Base Color']); me.materials.append(m); return liso(o)

@wink
def gol():
    dur = 3.8; hit = .85; estudio(dur, contra=('#8dffb0', '#ffe08a')); y0 = 3.4; br = bala('#ffffff'); no = nulo()
    for a, b in (((-4.1, y0 - 1.6, -2.5), (-4.1, y0 - 1.6, 2.15)), ((4.1, y0 - 1.6, -2.5), (4.1, y0 - 1.6, 2.15)), ((-4.1, y0 - 1.6, 2.15), (4.1, y0 - 1.6, 2.15))): (lambda d: cilindro(br, .11, d.length + .2, (Vector(a) + Vector(b)) / 2, rot=d.to_track_quat('Z', 'Y').to_euler(), pai=no))(Vector(b) - Vector(a))
    # Rede de verdade: malha com chaves de forma (repouso e estufada).
    nx, nz = 27, 17; xs = np.linspace(-4.1, 4.1, nx); zs = np.linspace(-2.5, 2.15, nz); fund = lambda z: y0 - 1.6 + 2.0 * (1 - ((z + 2.5) / 4.65) ** 3 * .75); vs = [(x, fund(z), z) for z in zs for x in xs]; es = [(j * nx + i, j * nx + i + 1) for j in range(nz) for i in range(nx - 1)] + [(j * nx + i, (j + 1) * nx + i) for j in range(nz - 1) for i in range(nx)]
    cu = bpy.data.curves.new('rede', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .016; al = Vector((.55, 0, .45))
    lin = [[j * nx + i for i in range(nx)] for j in range(nz)] + [[j * nx + i for j in range(nz)] for i in range(nx)]
    for l in lin: s = cu.splines.new('POLY'); s.points.add(len(l) - 1); [setattr(s.points[k], 'co', (*vs[v], 1)) for k, v in enumerate(l)]
    rede = bpy.data.objects.new('rede', cu); C.scene.collection.objects.link(rede); cu.materials.append(mat('#ffffff', rug=.5)); rede.parent = no; rede.shape_key_add(name='b'); k1 = rede.shape_key_add(name='cheia'); q = 0
    for s in cu.splines:
        for p in s.points: d = math.hypot(p.co.x - al.x, p.co.z - al.z); k1.data[q].co = Vector(p.co[:3]) + Vector(((al.x - p.co.x) * .16 * math.exp(-d * d / 2.5), 2.0 * math.exp(-d * d / 2.2), (al.z - p.co.z) * .16 * math.exp(-d * d / 2.5))); q += 1
    k1.slider_min = -1; [(setattr(k1, 'value', (sai(fase(t, hit, hit + .12)) * (.35 + .75 * math.exp(-3 * max(0, t - hit)) * math.cos((t - hit) * 11)) * (1 - .8 * suave(fase(t, 1.5, 2.2))) if t > hit else 0)), k1.keyframe_insert('value', frame=f_)) for f_ in range(-1, kit.CENA.n + 2) for t in (f_ / FPS,)]
    anima(no, lambda t: {'esc': (1, 1, 1), 'pos': (0, 9 * (1 - sai(fase(t, 0, .35))), -6 * entra(fase(t, dur - .35, dur)))}); b = bola_futebol(.62); yr = fund(al.z)
    def chute(t):
        if t < hit: k = fase(t, .08, hit); return {'pos': (mix(-3.4, al.x, k), mix(-9.6, yr, sai(k, 1.4)), mix(-1.9, al.z, k) + 1.5 * math.sin(math.pi * k)), 'rot': (-t * 14, t * 3, t * 5)}
        q_ = t - hit; fz = .45 - 4.9 * q_ * q_; ch = -1.88; z = max(ch, fz) if fz > ch else ch + .5 * abs(math.sin((q_ - .69) * 5)) * math.exp(-2.5 * (q_ - .69)); volta = suave(fase(t, 1.55, 2.35)); return {'pos': (mix(al.x, 0, volta), mix(yr + 1.3 * math.exp(-4 * q_), -3.4, volta), mix(z, .55 + .1 * math.sin(t * 4), volta)), 'rot': (-hit * 14 - 7 * (1 - math.exp(-2 * q_)) - volta * 5, t * 3 * (t < hit) + volta * 2, t * 1.2), 'esc': mix(1, 1.55, volta) * some(t, dur)}
    anima(b, chute); letreiro('GOOOL!', 1.55, dur, 1.0, (0, -3.3, -1.25), bala('#ffb300', '#ffe14a'), .34)
    for s in (-1, 1): confetes(60, (s * 4.4, -1.5, -2.6), 1.1, lambda R, s=s: Vector((-s * R.uniform(.2, .9), R.uniform(-.4, .3), 1.1)), (7, 13), 4 + s)
    camera_treme(lambda t: .5 * math.exp(-6 * (t - hit)) if t > hit else 0)
