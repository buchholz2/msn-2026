"""Peças que aparecem em mais de um wink."""
from kit import *
def coracao(m, e=1, pai=None, res=90): o = almofada(m, pts_coracao(1, 110), .5, pai=pai, res=res); o.scale = (e,) * 3; return o
def estrela(m, e=1, pai=None, res=90, macio=.16, r2=.56): o = almofada(m, pts_estrela(1, r2, 5, macio), .42, pai=pai, res=res); o.scale = (e,) * 3; return o
RAIO = [(-.1, 1), (.42, 1), (.16, .27), (.52, .27), (-.36, -1), (-.1, -.06), (-.46, -.06)]
def arredonda(p, k=.12, n=6):
    v = [Vector(q) for q in p]; s = []
    for i in range(len(v)):
        a, m, b = v[i - 1], v[i], v[(i + 1) % len(v)]; A_, B_ = m + (a - m) * min(.45, k / (a - m).length), m + (b - m) * min(.45, k / (b - m).length)
        for j in range(n + 1): u = j / n; s.append(tuple(A_.lerp(m, u).lerp(m.lerp(B_, u), u)))
    return s
def raio(m, e=1, pai=None): o = almofada(m, arredonda(RAIO, .1), .2, pai=pai, res=90); o.scale = (e,) * 3; return o
def dedo(a, b, r, r2=None, n=12): a, b = Vector(a), Vector(b); return [(a.lerp(b, i / n), mix(r, r if r2 is None else r2, i / n)) for i in range(n + 1)]
def some(t, dur, s=.3): return 1 - entra(fase(t, dur - s, dur - .04), 2)
def pop(t, a=0, d=.45): return max(0, passa(fase(t, a, a + d), 2.2)) if t > a else 0
def gel(k): return (1 + k, 1 + k, 1 - k)                    # amassa e estica sem perder volume
def olho(pai, pos, r=.2, preto='#15121c', alto=1.25, rot=(0, 0, 0)):
    """Olho brilhante de brinquedo, com dois reflexos."""
    n = nulo(pai, pos); n.rotation_euler = rot; bola(mat(preto, rug=.08, verniz=1), r, esc=(1, .55, alto), pai=n); w = luzente('#ffffff', 1.4)
    bola(w, r * .3, (-r * .32, -r * .5, r * .5), pai=n); bola(w, r * .14, (r * .34, -r * .5, -r * .42), pai=n); return n
def bochecha(pai, pos, r=.2, c='#ff6f91', rot=(0, 0, 0)): return bola(mat(c, rug=.6, pele=.3), r, pos, esc=(1.2, .3, .75), rot=rot, pai=pai)
def arco(pai, m, pos, larg, alt, r=.045, rot=(0, 0, 0)): o = tubo(m, [(larg * math.cos(a), 0, alt * math.sin(a)) for a in np.linspace(math.pi, TAU, 13)], r, pai=pai); o.location = pos; o.rotation_euler = rot; return o
def na_esfera(r, x, z, folga=0): return (x, -math.sqrt(max(0, r * r - x * x - z * z)) - folga, z)
def confetes(n, origem, t0, leque=None, forca=(6, 13), semente=1, dur=(2, 3), cores=('#ff3b6b', '#ffc42e', '#2fd27a', '#3d8bff', '#b45cff', '#ff8a2b'), **k):
    ms = []
    for i, c in enumerate(cores):
        m = mat(c, rug=.3, verniz=.6)
        if i % 3 == 2: o = tubo(m, [(.05 * math.cos(a), .05 * math.sin(a), .03 * a) for a in np.linspace(0, 9, 24)], .014); o.data.extrude = .03
        else: o = caixa(m, (.17, .1, .008) if i % 2 else (.12, .12, .008), chanfro=0)
        ms.append(o)
    return espirro(ms, n, origem, t0, forca, k.pop('grav', 4.5), dur, leque, (.8, 1.5), semente, k.pop('giro', 14), arrasto=k.pop('arrasto', 1.5), **k)
def faiscas(n, origem, t0, c=('#ffd23f', '#fff3c4', '#ff9a2b'), forca=(3, 9), semente=3, dur=(.5, 1.1), tam=(.5, 1.2), forca_luz=9, **k): return espirro([bola(luzente(x, forca_luz), .05, seg=12) for x in c], n, origem, t0, forca, k.pop('grav', 5), dur, k.pop('leque', None), tam, semente, 0, arrasto=k.pop('arrasto', 2), **k)
def brilhos(lista, c='#fff2b0', f=7):
    """Cintilar: estrelinha de quatro pontas que acende e apaga em (pos, instante, tamanho)."""
    base = chapa(luzente(c, f), pts_estrela(1, .16, 4, .05), .06, .02)
    for p, t0, s in lista: o = copia(base); o.location = p; anima(o, lambda t, t0=t0, s=s: {'esc': s * max(0, math.sin(math.pi * fase(t, t0, t0 + .5))), 'rot': (math.pi / 2, (t - t0) * 1.6, 0)})
    base.hide_render = True
def raios_luz(c, n=14, r=7, t0=0, dur=4, f=.9, vel=.25, y=3, pos=(0, 0)):
    """Raios girando atrás do herói."""
    no = nulo(pos=(pos[0], y, pos[1])); m = bpy.data.materials.new('raio'); m.use_nodes = True; nt = m.node_tree; n_ = nt.nodes; k = nt.links; n_.clear(); o = n_.new('ShaderNodeOutputMaterial'); mx = n_.new('ShaderNodeMixShader'); tr = n_.new('ShaderNodeBsdfTransparent'); e = n_.new('ShaderNodeEmission'); e.inputs[0].default_value = cor(c); e.inputs[1].default_value = f
    tc = n_.new('ShaderNodeTexCoord'); le = n_.new('ShaderNodeVectorMath'); le.operation = 'LENGTH'; mr = n_.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .6; mr.inputs['From Max'].default_value = r; mr.inputs['To Min'].default_value = .62; mr.inputs['To Max'].default_value = 0
    k.new(tc.outputs['Object'], le.inputs[0]); k.new(le.outputs['Value'], mr.inputs[0]); k.new(mr.outputs[0], mx.inputs[0]); k.new(tr.outputs[0], mx.inputs[1]); k.new(e.outputs[0], mx.inputs[2]); k.new(mx.outputs[0], o.inputs[0])
    vs = [(0, 0, 0)]; fs = []
    for i in range(n): a = TAU * i / n; d = TAU / n * .24; q = len(vs); vs += [(r * math.cos(a + x), 0, r * math.sin(a + x)) for x in (-d, d)]; fs.append((0, q, q + 1))
    me = bpy.data.meshes.new('raios'); me.from_pydata(vs, [], fs); x = kit_obj(me, m, no); x.visible_diffuse = x.visible_glossy = x.visible_shadow = False
    anima(no, lambda t: {'rot': (0, t * vel, 0), 'esc': max(0, sai(fase(t, t0, t0 + .5)) * some(t, dur, .4))}); return no
def kit_obj(me, m, pai): o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); o.parent = pai; return o
def nuvem(m, e=1, pai=None, semente=2, voxel=.06): return massa(m, [((x * e, y * e, z * e), r * e) for x, y, z, r in ((-1.5, 0, -.1, .62), (-.85, .1, .3, .8), (.05, 0, .55, 1.0), (.95, .1, .25, .82), (1.6, 0, -.12, .6), (0, -.25, -.1, .85), (-.8, -.2, -.25, .62), (.8, -.2, -.25, .62))], pai=pai, voxel=voxel * e, alisa=5)
def notas(ts, c=('#ff3b6b', '#3d8bff', '#ffc42e', '#2fd27a'), semente=5, z0=-.4, espalha=3.2, sobe=2.6):
    R = random.Random(semente); ms = []
    for x in c: o = massa(bala(x), [((0, 0, 0), .2, (1.25, .8, .9), (0, .4, 0)), *dedo((.2, 0, .05), (.2, 0, .85), .05), *dedo((.2, 0, .85), (.5, 0, .55), .07, .04)], voxel=.028); o.hide_render = True; ms.append(o)
    for i, t0 in enumerate(ts):
        o = copia(ms[i % len(ms)]); o.hide_render = False; x = R.choice((-1, 1)) * R.uniform(1.7, espalha); w = R.uniform(-.4, .4); e = R.uniform(.7, 1.25); y = R.uniform(-1.5, 1)
        anima(o, lambda t, t0=t0, x=x, w=w, e=e, y=y: {'pos': (x + .25 * math.sin((t - t0) * 4 + x), y, z0 + sobe * sai((t - t0) / 1.6, 2)), 'rot': (0, w + .3 * math.sin((t - t0) * 5), .3 * math.sin(t * 3 + x)), 'esc': e * pop(t, t0, .3) * (1 - entra(fase(t, t0 + 1.1, t0 + 1.6)))})
def letreiro(t, t0, dur, tam=1.1, pos=(0, -1, -1.75), m=None, esp=.3):
    """Palavra em 3D: cada letra pula no seu tempo."""
    m = m or bala('#ffa800', '#ffe14a'); n = len(t); b = m.node_tree.nodes['Principled BSDF']; q = b.inputs['Base Color'].default_value[:]; b.inputs['Emission Color'].default_value = q; b.inputs['Emission Strength'].default_value = .32; larg = [texto(m, c, tam, esp, .045) for c in t]; C.view_layer.update(); w = [max(.34 * tam, o.dimensions.x) + .07 * tam for o in larg]; x = -sum(w) / 2
    for i, o in enumerate(larg):
        p = Vector((x + w[i] / 2, pos[1], pos[2])); x += w[i]
        anima(o, lambda q, i=i, p=p: {'pos': p + Vector((0, 0, .5 * max(0, math.sin(math.pi * fase(q, t0 + i * .06, t0 + i * .06 + .35))) + .05 * math.sin(q * 5 + i))), 'esc': pop(q, t0 + i * .06, .35) * some(q, dur), 'rot': (math.pi / 2, .05 * math.sin(q * 4 + i), (1 - sai(fase(q, t0 + i * .06, t0 + i * .06 + .45))) * 2.2)})
def bolas_fumaca(lista, m=None, voxel=None):
    """Fumacinha de massinha: (origem, velocidade, instante, tamanho, vida)."""
    b = bola(m or mat('#ffffff', rug=.8, pele=.5), 1); b.hide_render = True
    for p, v, t0, s, vida in lista: o = copia(b); o.hide_render = False; anima(o, lambda t, p=Vector(p), v=Vector(v), t0=t0, s=s, vida=vida: {'pos': p + v * ((1 - math.exp(-1.8 * max(0, t - t0))) / 1.8), 'esc': s * sai((t - t0) / .35) * (1 - entra(fase(t, t0 + vida * .45, t0 + vida), 1.5)) if t > t0 else 0})
AMARELO = ('#ff9d1f', '#ffd64a')
def carinha(pai=None, r=1.55): return bola(bala(*AMARELO), r, pai=pai, seg=96)
def sapo_corpo(pai):
    """Sapinho: devolve as peças que se mexem."""
    v, v2 = '#23a83e', '#6fe05a'; pele = bala(v, v2); d = {}
    d['corpo'] = massa(pele, [((0, 0, -.35), 1.12, (1.12, .92, .85)), ((0, -.1, .4), .95, (1.2, .95, .78)), ((-.62, -.15, 1.02), .4), ((.62, -.15, 1.02), .4)], pai=pai, voxel=.05, alisa=10)
    bola(mat('#f2ffd0', rug=.35, verniz=.6, pele=.3), .92, (0, -.32, -.5), esc=(.98, .82, .8), pai=pai)
    d['olhos'] = [nulo(pai, (s * .62, -.36, 1.08)) for s in (-1, 1)]
    for o in d['olhos']: bola(mat('#ffffff', rug=.1, verniz=1), .3, esc=(1, .75, 1), pai=o); olho(o, (0, -.2, 0), .17, alto=1.05)
    bochecha(pai, (-.86, -.68, .32), .17, '#ff8a7a', (0, 0, -.6)); bochecha(pai, (.86, -.68, .32), .17, '#ff8a7a', (0, 0, .6))
    d['boca'] = arco(pai, mat('#0e4d22', rug=.4), (0, -1.02, .4), .5, .2, .035); d['boca'].data.splines[0]
    for s in (-1, 1): massa(pele, [((s * 1.05, .15, -.85), .5, (1, 1.05, .8)), *dedo((s * 1.1, -.3, -1.1), (s * 1.45, -.75, -1.2), .15, .12), *dedo((s * 1.05, -.3, -1.1), (s * 1.1, -.85, -1.2), .15, .12), *dedo((s * 1.1, -.2, -1.1), (s * 1.6, -.4, -1.2), .14, .1)], pai=pai, voxel=.05); massa(pele, [*dedo((s * .62, -.7, -.5), (s * .5, -1.0, -1.05), .15), ((s * .5, -1.08, -1.14), .17, (1.2, 1.2, .6))], pai=pai, voxel=.045)
    return d
