from comum import *
CENAS = {}
def wink(f): CENAS[f.__name__] = f; return f

@wink
def flechada():
    dur = 3.6; hit = 1.3; estudio(dur, contra=('#ff9ad5', '#ffb37a')); no = nulo(); coracao(bala('#e00038', '#ff4f86'), 2.2, pai=no, res=170)
    anima(no, lambda t: {'esc': [x * pop(t, .05) * some(t, dur) * (1 + .05 * max(0, math.sin(t * TAU * 1.4)) ** 3) for x in gel(.2 * tremor(t - hit, 4.2, 3.6))], 'rot': (0, .08 * math.sin(t * 2.1) + .24 * tremor(t - hit, 2.4, 3), .35 * math.sin(t * 1.4 - .6)), 'pos': (.6 * tremor(t - hit, 1.8, 4), 0, .1 * math.sin(t * 3))})
    f = nulo(); cilindro(mat('#a8602a', rug=.3, verniz=1), .085, 6.2, rot=(0, math.pi / 2, 0), pai=f, chanfro=.02); p = coracao(ouro(), .5, pai=f); p.location = (3.25, 0, 0); p.rotation_euler = (0, -math.pi / 2 + math.pi, 0)
    for k in range(3):
        for i, c in enumerate(('#ff2f6d', '#fff1f5', '#ff2f6d', '#fff1f5')): g = chapa(bala(c), [(0, .06), (.3, .06), (.05, .72), (-.25, .72)], .05, .02, pai=nulo(f, (-2.95 + i * .27, 0, 0)), rot=(math.pi / 2, 0, 0)); g.parent.rotation_euler = (k * TAU / 3 + .5, 0, 0)
    anima(f, lambda t: {'pos': (mix(-13, 0, entra(fase(t, .9, hit), 1.5)) if t < hit else .3 * tremor(t - hit, 5, 5), 0, -.05), 'rot': (min(t, hit) * 9, -.34 + .12 * tremor(t - hit, 6, 4), .14), 'esc': some(t, dur)})
    espirro([coracao(bala(c), 1, res=45) for c in ('#ff1f5a', '#ff7ab0', '#ff3d7f', '#ffd0e2')], 44, (0, -.8, 0), hit, (4, 11), 7, (1.2, 2.1), tam=(.12, .4), semente=4)
    camera_treme(lambda t: math.exp(-6 * (t - hit)) if t > hit else 0)

@wink
def toc():
    dur = 3.0; b = (.44, .97, 1.5); estudio(dur, contra=('#ffd27a', '#7fb4ff')); no = nulo(); m = bala('#ff9d1f', '#ffd050')
    massa(m, [((0, .35, 0), 1.0, (1.12, .8, 1)), ((0, 1.2, -.15), .72), ((0, 2.0, -.3), .62)], pai=no, voxel=.06)
    for i in range(4): x = -.78 + i * .52; e = (.93, 1, .98, .86)[i]; capsula(m, (x, -.38, .52 * e), (x, -.5, -.38 * e), .3, .27, pai=no)
    capsula(m, (-1.0, -.3, -.35), (.2, -.78, -.62), .27, .25, pai=no)
    rosca(bala('#ff3b5c'), .74, .2, (0, 2.0, -.3), rot=(math.pi / 2 + .1, 0, 0), pai=no); cilindro(bala('#e02348'), .7, 4, (0, 4.1, -.6), rot=(math.pi / 2 + .12, 0, 0), pai=no)
    def soco(t):
        y = 2.6
        for k in b: y = min(y, 2.6 - 3.9 * math.exp(-((t - k) / (.1 if t < k else .13)) ** 2))
        return {'pos': (.08 * math.sin(t * 9), mix(9, y, sai(fase(t, 0, .3))) + 6 * entra(fase(t, 1.75, 2.25)), -.15), 'rot': (.12 * math.sin(t * 6), .1, .05), 'esc': 1.35 * pop(t, 0, .25) * (1 - entra(fase(t, 1.9, 2.25)))}
    anima(no, soco)
    # Vidro: trinca nas duas primeiras batidas e explode na terceira.
    R = random.Random(3); y0 = -2.6; lin = mat('#ffffff', rug=.1, emite=.7)
    for k, (n, alc) in enumerate(((9, 1.1), (13, 2.3))):
        for i in range(n):
            a = TAU * i / n + R.uniform(-.25, .25); r = .05; p = [(0, y0, 0)]
            while r < alc * R.uniform(.7, 1.1): r += R.uniform(.12, .3); a += R.uniform(-.16, .16); p.append((r * math.cos(a), y0, r * math.sin(a)))
            if len(p) > 1: o = tubo(lin, p, .02, reto=True, raios=[1 - .8 * j / len(p) for j in range(len(p))]); cresce(o, lambda t, k=k: sai(fase(t, b[k], b[k] + .12))); anima(o, lambda t, k=k: {'esc': 1 if b[k] <= t < b[2] else 0})
    v = mat('#dff2ff', rug=.03, vidro=.95, ior=1.3, emite=.12, cor_emite='#9fd4ff'); av = [0, .32, .75, 1.35, 2.2, 3.4]; setores = 15
    for j in range(5):
        for i in range(setores):
            a0, a1 = TAU * (i + .5 * (j % 2)) / setores, TAU * (i + 1 + .5 * (j % 2)) / setores; pts = [(av[j] * math.cos(a0) + R.uniform(-.05, .05), av[j] * math.sin(a0)), (av[j + 1] * math.cos(a0), av[j + 1] * math.sin(a0) + R.uniform(-.06, .06)), (av[j + 1] * math.cos(a1), av[j + 1] * math.sin(a1)), (av[j] * math.cos(a1), av[j] * math.sin(a1))]
            if j == 0: pts = pts[1:]
            c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)); o = chapa(v, [(p[0] - c[0], p[1] - c[1]) for p in pts], .07, .015, seg=2); d = Vector((c[0], R.uniform(-1.1, .5), c[1] + .5)); f = R.uniform(1.6, 3.4); w = [R.uniform(-7, 7) for _ in range(3)]
            anima(o, lambda t, c=c, d=d, f=f, w=w: {'pos': Vector((c[0], y0, c[1])) + d * f * max(0, t - b[2]) + Vector((0, 0, -6 * max(0, t - b[2]) ** 2)), 'rot': [q + x * max(0, t - b[2]) for q, x in zip((math.pi / 2, 0, 0), w)], 'esc': 1 if t >= b[2] else 0})
    camera_treme(lambda t: sum((.35, .5, 1)[i] * math.exp(-9 * (t - k)) for i, k in enumerate(b) if t > k))

@wink
def balao():
    dur = 3.2; hit = .74; estudio(dur, contra=('#7fd0ff', '#b79bff')); no = nulo(); m = mat('#1f7bff', rug=.08, verniz=1, vidro=.55, pele=.2, c2='#5db4ff')
    girar(m, [(0, -1.35), (.35, -1.3), (.85, -1.0), (1.2, -.4), (1.25, .15), (1.0, .7), (.55, 1.08), (.2, 1.3), (.13, 1.42), (.24, 1.56), (.27, 1.62)], pai=no); rosca(m, .15, .07, (0, 0, 1.44), pai=no)
    def voo(t): k = fase(t, 0, hit); return {'pos': (mix(-5.5, 0, k), mix(7, -3.2, k), mix(-1.5, 0, k) + 2.3 * math.sin(math.pi * k)), 'rot': (t * 5, t * 7, t * 3), 'esc': [x * (1 if t < hit else 0) for x in gel(.12 * math.sin(t * 26))]}
    anima(no, voo); ag = mat('#8fd6ff', rug=.02, vidro=.9, ior=1.33, verniz=1, emite=.3, cor_emite='#4db4ff'); R = random.Random(8); y = -3.0
    # A mancha d'água na "tela": cresce, escorre e some.
    def borda(fs, r0, seme):
        Q = random.Random(seme); pt = [(Q.uniform(1.0, 1.55), Q.uniform(.15, .27)) for _ in range(fs)]; s_ = []
        for i, (r, l) in enumerate(pt):
            a = TAU * (i + Q.uniform(-.25, .25)) / fs
            for r_, d in ((.78, -.6 * l - .1), (r * .82, -l * .55), (r * .97, -l * .75), (r * 1.08, 0), (r * .97, l * .75), (r * .82, l * .55), (.78, .6 * l + .1)): s_.append((r0 * r_ * math.cos(a + d / max(r_, .8)), r0 * r_ * math.sin(a + d / max(r_, .8))))
        return arredonda(s_, .2, 4)
    mancha = almofada(ag, borda(11, 1.2, 4), .2, res=190)
    anima(mancha, lambda t: {'pos': (0, y, -1.1 * fase(t, hit + .4, dur) ** 2), 'esc': (lambda s: (s, s, s * (1 + .22 * fase(t, hit + .3, dur))))(max(0, passa(fase(t, hit, hit + .22), 1.4)) * (1 - entra(fase(t, 2.6, 3.15)))) if t > hit else 0})
    for i in range(9):
        x = -1.5 + i * .37 + R.uniform(-.1, .1); z = R.uniform(-1.0, .2); q = R.uniform(1.0, 1.7); v = R.uniform(.5, 1.3); g = massa(ag, [((0, 0, 0), .13, (1, .5, 1.1)), *[((0, 0, .1 + .11 * k), .1 * (1 - k / 9), (1, .5, 1)) for k in range(8)]], voxel=.025)
        anima(g, lambda t, x=x, z=z, q=q, v=v: {'pos': (x, y - .05, z - v * max(0, t - q) - .5 * max(0, t - q) ** 2), 'esc': (1, 1, 1 + .8 * fase(t, q, dur)) if t > q else 0})
    espirro([bola(ag, .16, seg=24), bola(ag, .1, seg=20), massa(ag, [((0, 0, 0), .15), ((0, 0, .15), .1), ((0, 0, .26), .05)], voxel=.03)], 70, (0, y + .3, 0), hit, (3, 11), 9, (.8, 1.7), tam=(.5, 1.5), semente=5, leque=lambda R: Vector((R.gauss(0, 1), R.uniform(-.5, .5), R.gauss(.35, .9))))
    peda = chapa(bala('#1f7bff'), pts_estrela(.3, .13, 4, .1), .03, .01); espirro([peda], 12, (0, y, 0), hit, (3, 8), 7, (.8, 1.3), semente=9)
    camera_treme(lambda t: .8 * math.exp(-8 * (t - hit)) if t > hit else 0)

@wink
def rock():
    dur = 3.6; est = (.94, 1.15, 1.37, 1.58); hit = 2.23; estudio(dur, contra=('#ff5a3c', '#ffb02e'), ceu=.4); no = nulo(); g = nulo(no); g.location = (-.35, 0, 0)
    corpo = [(-1.55, -.75), (-1.75, -.1), (-1.5, .45), (-1.05, .5), (-.75, .32), (-.35, .5), (.25, 1.05), (.45, .95), (.2, .5), (.1, .18), (.12, -.2), (.35, -.55), (.55, -.95), (.3, -1.08), (-.3, -.62), (-.75, -.52), (-1.1, -.85)]
    def macio(p, n=6): N = len(p); return [tuple(.5 * ((2 * p[i][d]) + (-p[i - 1][d] + p[(i + 1) % N][d]) * u + (2 * p[i - 1][d] - 5 * p[i][d] + 4 * p[(i + 1) % N][d] - p[(i + 2) % N][d]) * u * u + (-p[i - 1][d] + 3 * p[i][d] - 3 * p[(i + 1) % N][d] + p[(i + 2) % N][d]) * u ** 3) for d in (0, 1)) for i in range(N) for u in np.linspace(0, 1, n, endpoint=False)]
    chapa(mat('#d90b1f', rug=.08, verniz=1, c2='#ff3b1f'), macio(corpo), .36, .1, pai=g); chapa(mat('#fdfdfd', rug=.12, verniz=1), macio([(-1.0, -.42), (-1.15, .1), (-.7, .2), (-.2, .3), (.12, .5), (-.02, .1), (0, -.2), (.15, -.55), (-.35, -.45)]), .05, .02, pai=g, pos=(0, -.2, 0))
    caixa(mat('#8a4a22', rug=.3, verniz=1), (3.0, .16, .3), (1.6, -.12, .02), pai=g, chanfro=.05); caixa(mat('#2a1710', rug=.35, verniz=.5), (2.95, .05, .28), (1.55, -.22, .02), pai=g, chanfro=.015); cr = prata()
    for i in range(12): caixa(cr, (.025, .03, .28), (.3 + 2.7 * (1 - .9 ** i) / (1 - .9 ** 12), -.25, .02), pai=g, chanfro=.008)
    chapa(mat('#d90b1f', rug=.08, verniz=1), macio([(3.0, -.14), (3.0, .2), (3.35, .28), (4.0, .5), (4.1, .3), (3.9, .02), (3.95, -.2), (3.4, -.2)]), .14, .04, pai=g, pos=(0, -.1, 0))
    for i in range(6): cilindro(cr, .05, .12, (3.35 + i * .11, -.1, .42 + i * .025), pai=g, chanfro=.01); bola(cr, .06, (3.35 + i * .11, -.1, .53 + i * .025), esc=(1, .6, 1), pai=g, seg=16); capsula(cr, (-.95, -.28, -.09 + i * .042), (3.3, -.27, -.05 + i * .03), .008, pai=g) if False else tubo(cr, [(-.95, -.29, -.09 + i * .042), (1, -.28, -.07 + i * .036), (3.3 + i * .1, -.26, -.05 + i * .03)], .009, pai=g)
    for x in (-.72, -.42, -.12): caixa(mat('#161616', rug=.25, verniz=.6), (.14, .08, .42), (x, -.24, .02), pai=g, chanfro=.03)
    caixa(cr, (.2, .1, .4), (-1.0, -.26, .02), pai=g, chanfro=.03); [cilindro(ouro(), .07, .1, p, rot=(math.pi / 2, 0, 0), pai=g, chanfro=.02) for p in ((-.75, -.26, -.42), (-1.05, -.26, -.55), (-1.3, -.26, -.4))]
    def toca(t):
        j = sum(tremor(t - k, 7, 9) for k in est); sobe = suave(fase(t, 1.72, 2.02)); bate = entra(fase(t, 2.04, hit), 2); q = tremor(t - hit, 6, 5)
        return {'pos': (.2 * j, -.4 * j, mix(-5, 0, passa(fase(t, .1, .6), 1.4)) + .9 * sobe - 1.55 * bate + .3 * q), 'rot': (0, -.55 + .13 * j - .75 * sobe + 1.35 * bate + .12 * q, .25 * math.sin(t * 2) * (1 - bate)), 'esc': (1.05 + .06 * abs(j)) * some(t, dur)}
    anima(no, toca)
    rm = [raio(mat(c, rug=.2, verniz=1, emite=1.1)) for c in ('#ffc81a', '#ff7a1a')]
    for k, t0 in enumerate(est):
        for s in (-1, 1): o = copia(rm[k % 2]); x = s * (2.4 + .5 * k); z = (1.2, -.2, .9, -.5)[k] * s; anima(o, lambda t, t0=t0, x=x, z=z, s=s: {'pos': (x, .6, z), 'rot': (0, s * -.35, .3 * s), 'esc': .95 * pop(t, t0, .12) * (1 - entra(fase(t, t0 + .2, t0 + .42)))})
    for o in rm: o.hide_render = True
    espirro([estrela(mat(c, rug=.2, verniz=1, emite=.6), 1, res=45) for c in ('#ffd21f', '#ff3b3b', '#ffffff')], 26, (0, -.8, -.9), hit, (4, 10), 8, (.9, 1.3), tam=(.12, .34), semente=2); faiscas(90, (0, -.6, -1.0), hit, forca=(4, 13), dur=(.4, 1.1))
    camera_treme(lambda t: sum(.25 * math.exp(-12 * (t - k)) for k in est if t > k) + (1.1 * math.exp(-5 * (t - hit)) if t > hit else 0))

@wink
def bu():
    dur = 3.5; hit = 2.24; estudio(dur, contra=('#7a5cff', '#36e0ff'), ceu=.5); no = nulo(); f = mat('#eef2ff', rug=.35, vidro=.25, pele=.6, emite=.25, cor_emite='#8fa8ff', verniz=.4); S = 96; vs, fs = [], []; N = 34
    for j in range(N + 1):
        u = j / N
        for i in range(S):
            a = TAU * i / S; z = 1.45 * math.cos(u * math.pi / 2 / .55) if u < .55 else -(u - .55) / .45 * 1.75; r = 1.12 * math.sin(min(1, u / .55) * math.pi / 2) * (1 + .22 * max(0, u - .55) / .45); k = max(0, (u - .6) / .4)
            r *= 1 + .13 * k * math.sin(a * 7); z -= .22 * k * math.cos(a * 7) + 0; vs.append((r * math.cos(a), r * .85 * math.sin(a), z))
    fs = [(j * S + i, j * S + (i + 1) % S, (j + 1) * S + (i + 1) % S, (j + 1) * S + i) for j in range(N) for i in range(S)]; me = bpy.data.meshes.new('f'); me.from_pydata(vs, [], fs); me.validate(); c = kit_obj(me, f, no); liso(c); c.modifiers.new('s', 'SOLIDIFY').thickness = .06
    for s in (-1, 1): b = nulo(no, (s * 1.02, -.25, .1)); capsula(f, (0, 0, 0), (s * .55, -.25, .25), .27, .2, pai=b); anima(b, lambda t, s=s: {'rot': (0, -s * (.5 * math.sin(t * 5) + 1.0 * suave(fase(t, 2.0, hit))), 0)})
    ol = [olho(no, (s * .4, -.79, .55), .2, alto=1.45) for s in (-1, 1)]; [bochecha(no, (s * .68, -.74, .15), .15, '#b8a2ff') for s in (-1, 1)]
    boca = bola(mat('#1a1030', rug=.5), .3, (0, -.95, .02), esc=(1, .3, .35), pai=no); lin = bola(bala('#ff5f8a'), .2, (0, -1.0, -.12), esc=0, pai=no)
    anima(boca, lambda t: {'esc': (mix(.55, 1.55, sai(fase(t, hit - .12, hit + .05))), .35, mix(.3, 2.0, sai(fase(t, hit - .12, hit + .05))))}); anima(lin, lambda t: {'esc': (1.5, .4, .8) if t > hit - .02 else 0, 'pos': (0, -1.02, -.38)}); [anima(o, lambda t: {'esc': 1 + .55 * sai(fase(t, hit - .1, hit + .06))}) for o in ol]
    def voa(t):
        k = sai(fase(t, hit - .13, hit + .1), 2); x = 3.2 * math.sin(t * 2.3 + 2.4) * (1 - suave(fase(t, 1.5, 2.05))); return {'pos': (x, mix(1.5, -4.6, k) + .12 * tremor(t - hit, 8, 3), mix(.2 + .4 * math.sin(t * 3.1), .05, k)), 'rot': (-.1 * k, .22 * math.cos(t * 2.3 + 2.4) * (1 - k), .4 * math.cos(t * 2.3 + 2.4) * (1 - k)), 'esc': suave(fase(t, 0, .4)) * (1 - .25 * entra(fase(t, 1.9, 2.1)) * (1 - k)) * some(t, dur)}
    anima(no, voa); letreiro('BU!', hit + .22, dur, .62, (0, -6.6, -.84), bala('#8b4dff', '#c89bff'), .2)
    camera_treme(lambda t: 1.0 * math.exp(-4 * (t - hit)) if t > hit else 0)

@wink
def fogos():
    dur = 4.6; estudio(dur, ceu=.3); R = random.Random(12); pal = (('#ff2f5f', '#ffb0c4'), ('#ffc42e', '#fff1b8'), ('#2fe08a', '#c8ffe2'), ('#3da0ff', '#cfe6ff'), ('#c05cff', '#ecd0ff'), ('#ff8a2b', '#ffe0a8')); pos = ((-2.3, .9), (1.9, 1.15), (-.3, .2), (2.7, -.3), (-2.9, -.4), (.3, .9))
    for k in range(6):
        t0 = .75 + k * .52; p = Vector((pos[k][0], R.uniform(-1, 1.5), pos[k][1])); m = [mat(c, emite=e) for c, e in ((pal[k][0], 9), (pal[k][1], 12))]; foguete = capsula(m[1], (0, 0, 0), (0, 0, -.5), .05, .01)
        anima(foguete, lambda t, t0=t0, p=p: {'pos': Vector((p.x * .75, p.y, -3.2)).lerp(p, sai(fase(t, t0 - .6, t0), 1.8)), 'esc': 1 if t0 - .6 < t < t0 else 0})
        n = 70; base = [capsula(x, (0, 0, .11), (0, 0, -.11), .03, .012) for x in m]
        for b in base: b.hide_render = True
        for i in range(n):
            z = 1 - 2 * (i + .5) / n; a = i * 2.39996; r = math.sqrt(1 - z * z); d = Vector((r * math.cos(a), r * math.sin(a), z)); v = R.uniform(4.6, 5.6) * (1 if i % 3 else .55); o = copia(base[i % 2]); o.hide_render = False; vida = R.uniform(1.1, 1.55)
            def f(t, d=d, v=v, t0=t0, p=p, vida=vida):
                q = t - t0
                if q < 0 or q > vida: return {'esc': 0, 'pos': p}
                ve = d * v * math.exp(-2.6 * q) + Vector((0, 0, -1.7 * q)); e = ve.to_track_quat('Z', 'Y').to_euler(); s = 1 - entra(q / vida, 3); return {'pos': p + d * v * (1 - math.exp(-2.6 * q)) / 2.6 + Vector((0, 0, -.85 * q * q)), 'rot': e, 'esc': (s, s, s * (.5 + ve.length * .55))}
            anima(o, f)
        cl = bola(mat(pal[k][1], emite=30), .3, p); anima(cl, lambda t, t0=t0: {'esc': 2.2 * math.exp(-14 * (t - t0)) if t0 <= t < t0 + .4 else 0})
    camera_treme(lambda t: sum(.18 * math.exp(-8 * (t - .75 - k * .52)) for k in range(6) if t > .75 + k * .52))
