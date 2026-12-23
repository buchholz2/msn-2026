from comum import *
CENAS = {}
def wink(f): CENAS[f.__name__] = f; return f

def mosquinha():
    n = nulo(); p = mat('#2c3350', rug=.2, verniz=1, metal=.3, c2='#4d6bd0'); massa(p, [((-.18, 0, 0), .2, (1.25, 1, 1)), ((.12, 0, .03), .15)], pai=n, voxel=.025); [bola(mat('#ff3040', rug=.08, verniz=1), .1, (.24, s * .085 - .02, .08), pai=n, seg=24) for s in (-1, 1)]
    a = mat('#dff3ff', rug=.05, verniz=1, alfa=.55, emite=.3)
    for s in (-1, 1): q = nulo(n, (0, 0, .14)); bola(a, .26, (-.12, s * .2, .12), esc=(.7, 1, .08), pai=q, seg=24); anima(q, lambda t, s=s: {'rot': (s * (.5 + .55 * math.sin(t * 150)), 0, 0)})
    for s in (-1, 1): [tubo(p, [(x, s * .1, -.1), (x + .03, s * .2, -.2), (x + .05, s * .17, -.3)], .012, pai=n) for x in (-.12, .02, .14)]
    return n

@wink
def mosca():
    dur = 4.0; pega = 2.42; volta = 2.62; estudio(dur, contra=('#b8ff7a', '#7ad0ff')); e = .98; base = Vector((-1.35, 0, -.75)); no = nulo(); d = sapo_corpo(no); alvo = Vector((2.35, -1.25, 1.05)); boca = base + Vector((0, -1.05, .38)) * e
    def voo(t):
        if t < pega: k = suave(fase(t, 0, .5)); q = suave(fase(t, 1.9, 2.3)); p = Vector((1.6 * math.sin(t * 2.7 + .4) + .8 + .18 * math.sin(t * 23), -1.25 + .6 * math.cos(t * 2.1), 1.0 + .65 * math.sin(t * 4.3) + .14 * math.sin(t * 31))); return (p + Vector((5, 0, 1.5)) * (1 - k)).lerp(alvo, q)
        return alvo.lerp(boca, entra(fase(t, pega, volta), 2))
    m = mosquinha(); anima(m, lambda t: (lambda p, q: {'pos': p, 'rot': (0, .3 * math.sin(t * 9), math.pi if q.x < p.x - .002 else 0), 'esc': 1.25 if t < volta else 0})(voo(t), voo(t + .04)))
    for i, o in enumerate(d['olhos']): anima(o, lambda t, i=i: (lambda p: {'rot': (max(-.55, min(.3, -(p.z - .4) * .32)), 0, max(-.7, min(.7, (p.x - base.x) * .22))) if t < volta + .1 else (0, 0, 0), 'esc': (1, 1, .12 if t % 1.7 < .1 or volta < t < volta + .35 or 3.08 < t < 3.4 else 1)})(voo(t)))
    li = bala('#ff4f7d', '#ff8aa8'); g = [boca.lerp(alvo, u) + Vector((0, 0, .35 * math.sin(math.pi * u))) for u in np.linspace(0, 1, 16)]; lg = lambda t: sai(fase(t, 2.3, pega), 2) if t < pega else 1 - entra(fase(t, pega, volta), 2)
    tg = tubo(li, g, .1, raios=[1.25 - .4 * u for u in np.linspace(0, 1, 16)]); cresce(tg, lg); anima(tg, lambda t: {'esc': 1 if 2.3 < t < volta else 0}); pt = bola(li, .22, esc=1); anima(pt, lambda t: (lambda u: {'pos': boca.lerp(alvo, u) + Vector((0, 0, .35 * math.sin(math.pi * u))), 'esc': (1, .8, .8) if 2.3 < t < volta else 0})(lg(t)))
    ab = lambda t: (sai(fase(t, 2.22, 2.32)) * (1 - fase(t, volta, volta + .06))) + sai(fase(t, 3.08, 3.14)) * (1 - fase(t, 3.42, 3.52)); bc = bola(mat('#4a1020', rug=.4), .3, (0, -1.0, .33), esc=(1.35, .3, .8), pai=no); anima(bc, lambda t: {'esc': (1.35 * max(.01, ab(t)), .3 * max(.01, ab(t)), .85 * max(.01, ab(t)))}); anima(d['boca'], lambda t: {'esc': 0 if ab(t) > .3 else 1})
    anima(no, lambda t: {'pos': base + Vector((0, 0, -4 * (1 - passa(fase(t, 0, .4), 1.2)))), 'rot': (.0, .05 * math.sin(t * 2.4), .1 * math.sin(t * 1.6)), 'esc': [x * e * some(t, dur) for x in gel(.03 * math.sin(t * 5) + .16 * tremor(t - volta, 4, 5) - .1 * suave(fase(t, 2.95, 3.06)) * (1 - fase(t, 3.06, 3.14)) + .2 * tremor(t - 3.08, 4, 5))]})
    fm = mat('#a8e84a', rug=.8, pele=.5); R = random.Random(4); bolas_fumaca([(boca, (R.uniform(.6, 3.2), R.uniform(-1.6, -.3), R.uniform(-.3, 1.4)), 3.1 + i * .014, R.uniform(.12, .3), .8) for i in range(18)], fm)
    ni = bala('#2f9e44', '#7de06a'); f = nulo(); girar(ni, [(0, -.12), (2.0, -.1), (2.15, .03), (2.0, .08), (0, .05)], pai=f); anima(f, lambda t: {'pos': (base.x, .1, -2.2 - 3 * (1 - passa(fase(t, 0, .4), 1.2))), 'rot': (.1, .02 * math.sin(t * 2.4), 0), 'esc': some(t, dur)})

@wink
def sapo():
    dur = 3.0; estudio(dur, contra=('#b8ff7a', '#7ad0ff')); no = nulo(); d = sapo_corpo(no); px = (-2.75, 0, 2.75); ni = bala('#2f9e44', '#7de06a'); hops = ((.02, .28, -6.2, px[0]), (.5, .86, px[0], px[1]), (1.12, 1.48, px[1], px[2]), (2.15, 2.6, px[2], 6.4)); C_ = (.3, .9, 1.5)
    papo = bola(mat('#f6ffd8', rug=.18, verniz=1, pele=.4), .5, (0, -.85, -.12), pai=no); cr = lambda t: max((math.sin(math.pi * fase(t, c, c + .24)) ** .7 if c < t < c + .24 else 0) for c in C_)
    anima(papo, lambda t: {'esc': .55 + .85 * cr(t), 'pos': (0, -.72 - .3 * cr(t), -.12)}); [anima(o, lambda t: {'esc': (1, 1, .1 if cr(t) > .25 else 1)}) for o in d['olhos']]
    def f(t):
        x = -9; z = 0; k = 0; r = 0
        for a, b, x0, x1 in hops:
            if t >= b: x = x1; k = .28 * tremor(t - b, 4, 7)
            elif t >= a: u = (t - a) / (b - a); x = mix(x0, x1, u); z = 1.75 * 4 * u * (1 - u); k = -.16 * math.cos(math.pi * (u - .5)); r = .35 * (u - .5); break
            elif t > a - .1: k = .16 * fase(t, a - .1, a); break
        return {'pos': (x, 0, -1.05 + z), 'rot': (0, r, -.35 if z else -.12), 'esc': [.72 * v for v in gel(k)]}
    anima(no, f); fl = bala('#ff7ac0', '#ffd0ea')
    for i, x in enumerate(px):
        q = nulo(); q.rotation_mode = 'ZYX'; girar(ni, [(0, -.1), (1.05, -.09), (1.16, .02), (1.06, .08), (.9, .02), (0, .02)], pai=q); [tubo(mat('#c4f59a', rug=.5), [(0, -.02, .035), (.95 * math.cos(a), .95 * math.sin(a), .035)], .014, pai=q) for a in np.linspace(0, TAU, 9)[:-1]]; ch = hops[i][1]; v = nulo(q, (.98 * (1 if i != 2 else -1), -.25, .12)); v.rotation_euler = (.5, 0, -.0); [bola(fl, .17, (.17 * math.cos(a) * (.6 if w else 1), .17 * math.sin(a) * (.6 if w else 1), .05 + .09 * w), esc=(1, .55, 1.15), rot=(0, -.8 + .4 * w, a), pai=v, seg=20) for w in (0, 1) for a in np.linspace(0, TAU, 8)[:-1] + w * .4]; bola(bala('#ffcf3a'), .08, (0, 0, .15), pai=v)
        anima(q, lambda t, x=x, i=i, ch=ch: {'pos': (x, 0, -1.93 - 2.4 * (1 - passa(fase(t, i * .05, .3 + i * .05), 1.3)) - .22 * abs(tremor(t - ch, 2.2, 5)) + .03 * math.sin(t * 3 + i) - 2 * entra(fase(t, dur - .35, dur))), 'rot': (.24 + .1 * tremor(t - ch, 2, 4), .06 * tremor(t - ch, 2.4, 4), .08 * i)})
        ag = mat('#8fd6ff', rug=.02, vidro=.9, ior=1.33, verniz=1, emite=.25, cor_emite='#59b8ff'); espirro([bola(ag, .1, seg=20), bola(ag, .06, seg=20)], 22, (x, -.2, -2.0), ch, (3, 6.5), 11, (.6, 1), leque=lambda R: Vector((R.gauss(0, .7), R.uniform(-.8, .2), 1)), semente=i + 1, espalha=.8)

@wink
def beijo():
    dur = 3.3; sm = .92; estudio(dur, contra=('#ff9ad0', '#ffb88a')); no = nulo(); lab = mat('#e0103c', rug=.12, verniz=1, pele=.25, c2='#ff3f66', relevo=.05, escala=5); par = [(-1.45, .12, .0, .1), (-1.0, -.08, .24, .27), (-.42, -.25, .4, .37), (0, -.26, .29, .33), (.42, -.25, .4, .37), (1.0, -.08, .24, .27), (1.45, .12, 0, .1)]; bx = [(-1.4, .12, -.04, .1), (-1.0, -.1, -.36, .3), (-.45, -.3, -.48, .41), (0, -.34, -.53, .44), (.45, -.3, -.48, .41), (1.0, -.1, -.36, .3), (1.4, .12, -.04, .1)]
    def cadeia(l):   # curva suave pelos pontos: ligada por retas, o contorno do lábio saía cheio de quinas
        q = np.array([l[0], *l, l[-1]], float); u = np.linspace(0, 1, 14, endpoint=False)[:, None]; r = []
        for a, b, c_, d in zip(q, q[1:], q[2:], q[3:]): r += list(.5 * (2 * b + (c_ - a) * u + (2 * a - 5 * b + 4 * c_ - d) * u ** 2 + (3 * b - a - 3 * c_ + d) * u ** 3))
        return [(tuple(v[:3]), max(.06, v[3])) for v in r + [q[-1]]]
    c, b = nulo(no), nulo(no); massa(lab, cadeia(par), pai=c, voxel=.024, alisa=10); massa(lab, cadeia(bx), pai=b, voxel=.024, alisa=10); dt = nulo(no); fu = nulo(no); massa(mat('#3a0612', rug=.5), [((1.42 * u, .16 + .1 * u * u, -.05 + .03 * abs(u)), .13 + .31 * (1 - abs(u) ** 2.2), (.6, .4, 1)) for u in np.linspace(-1, 1, 41)], pai=fu, voxel=.03); [caixa(mat('#ffffff', rug=.12, verniz=1), (.3, .16, .26), (-.63 + k * .315, -.02, .12), pai=dt, chanfro=.07) for k in range(5)]
    ap = lambda t: suave(fase(t, .5, sm - .06)) * (1 - passa(fase(t, sm, sm + .22), 1.6)); sr = lambda t: suave(fase(t, 1.1, 1.4))
    anima(c, lambda t: {'pos': (0, 0, .05 - .1 * ap(t) + .1 * sr(t))}); anima(b, lambda t: {'pos': (0, 0, -.05 + .14 * ap(t) - .12 * sr(t))}); anima(dt, lambda t: {'esc': (.95, 1, sr(t)) if sr(t) > .03 else 0}); anima(fu, lambda t: {'esc': (1, 1, max(.6, sr(t)))})
    anima(no, lambda t: {'pos': (0, -5.4 * entra(fase(t, .45, sm), 2) * (1 - passa(fase(t, sm, sm + .4), 1.2)), .1 + .06 * math.sin(t * 4)), 'rot': (.12 * ap(t), .1 * math.sin(t * 3), .25 * math.sin(t * 2.2) * (1 - ap(t))), 'esc': (lambda s, a: (s * (1 - .42 * a), s * (1 + .5 * a), s * (1 - .1 * a)))(1.35 * pop(t, 0, .4) * some(t, dur), ap(t))})
    cs = [coracao(bala(*x), 1, res=45) for x in (('#ff1f55', '#ff6a8a'), ('#ff6ab0', '#ffb0d8'), ('#ff9ac4', '#ffe0ee'))]; espirro(cs, 40, (0, -2.6, 0), sm, (3, 8.5), -.8, (1.5, 2.3), leque=lambda R: Vector((R.gauss(0, 1), R.uniform(-.25, .35), R.gauss(.25, .8))), tam=(.12, .42), semente=7, giro=2.5, arrasto=1.6); faiscas(40, (0, -2.6, 0), sm, c=('#ffd0e4', '#fff0c0', '#ff8ab8'), forca=(4, 9)); camera_treme(lambda t: .35 * math.exp(-8 * (t - sm)) if t > sm else 0)
    for h in cs: h.hide_render = True

@wink
def coracoes():
    dur = 3.5; estudio(dur, contra=('#ff9ad8', '#ffd0a0')); R = random.Random(12); ms = [bala('#ff1f4f', '#ff5a7d'), bala('#ff5fae', '#ffa0d0'), bala('#ff8fc0', '#ffe0ee'), mat('#ff2f62', rug=.12, metal=.85, verniz=1, emite=.12, cor_emite='#ff2050'), mat('#ffc23a', rug=.16, metal=1, emite=.2, cor_emite='#ff9408'), bala('#a04dff', '#d09aff')]; mo = [coracao(m, 1, res=70) for m in ms]; fi = mat('#fff4f8', rug=.4)
    for o in mo: o.hide_render = True
    vaga = [(-3.4, .2), (-2.1, 1.1), (-.7, -.6), (.75, .9), (2.0, -.4), (3.3, .6), (-2.8, 2.0), (1.3, 2.2), (-1.4, 2.6), (2.9, 2.5), (0, 3.4), (-3.7, 3.7), (3.8, 4.1), (-2.2, 4.4), (1.9, 4.6), (.1, 5.6)]
    for i, (x, atr) in enumerate(vaga):
        n = nulo(); s = R.uniform(.62, 1.12); o = copia(mo[(i * 5 + i // 6) % 6], n); o.hide_render = False; cone(ms[i % 6], .09, .03, .12, (0, 0, -1.03), pai=n, seg=20); tubo(fi, [(.07 * math.sin(k * .9 + i), .05 * math.cos(k * 1.1), -1.08 - k * .2) for k in range(9)], .013, pai=n); y = R.uniform(-2.4, 1.8); w = R.uniform(0, 6); v = 3.3 + R.uniform(0, .6)
        anima(n, lambda t, x=x, atr=atr, y=y, w=w, s=s, v=v: {'pos': (x + .28 * math.sin(t * 1.9 + w), y, -3.55 - atr * 1.05 + (v - .7) * t + .3 * t * t), 'rot': (0, .16 * math.sin(t * 2.3 + w), .45 * math.sin(t * 1.4 + w)), 'esc': s})
    brilhos([((R.uniform(-3.6, 3.6), -2.5, R.uniform(-1.8, 1.9)), R.uniform(.5, 3.2), R.uniform(.12, .28)) for _ in range(18)], '#ffe6f0', 6)

@wink
def risada():
    dur = 3.4; T = .16; estudio(dur, contra=('#ff9fd0', '#8ad0ff')); no = nulo(); carinha(no, 1.6); pr = mat('#4a2208', rug=.3, verniz=.6); rir = lambda t: suave(fase(t, .3, .45)) * (1 - fase(t, dur - .5, dur - .3))
    for s in (-1, 1): q = nulo(no, (s * .56, -1.44, .42)); tubo(pr, [(.33 * math.cos(a), -.03 * math.sin(a) + .06 * abs(math.cos(a)), .27 * math.sin(a) - .1) for a in np.linspace(.1, math.pi - .1, 11)], .078, pai=q); tubo(pr, [(-.26, .1, .58), (0, .05, .68), (.26, .12, .58 + .03)], .05, pai=q); bochecha(no, na_esfera(1.6, s * 1.08, -.05), .26, '#ff5a4a', (0, 0, s * .75))
    bc = nulo(no, (0, -1.36, -.28)); massa(mat('#5a0f1c', rug=.4), [((x, 1.36 - math.sqrt(2.56 - x * x - (.28 - z) ** 2), z), .1 + .3 * math.sqrt(max(0, 1 - (x / .92) ** 2)), (1, .45, 1), (math.asin((.28 - z) / 1.6), 0, 0)) for x in np.linspace(-.85, .85, 41) for z in [-.02 - .28 * (1 - (x / .85) ** 2)]], pai=bc, voxel=.03); massa(mat('#ffffff', rug=.12, verniz=1), [((x, -.27 + .32 * x * x, .04), .125, (1, .6, 1)) for x in np.linspace(-.66, .66, 30)], pai=bc, voxel=.03); bola(bala('#ff4f74', '#ff86a0'), .34, (0, -.19, -.47), esc=(1.15, .45, .55), pai=bc); anima(bc, lambda t: {'esc': (1, 1, .82 + .26 * rir(t) * abs(math.sin(math.pi * (t - .4) / T)))})
    ag = mat('#7fd4ff', rug=.02, vidro=.75, ior=1.33, verniz=1, emite=.35, cor_emite='#4db4ff')
    for s in (-1, 1): l = nulo(no, (s * 1.0, -1.28, .3)); massa(ag, [((0, 0, 0), .22, (1, .7, 1)), ((s * .14, .05, .1), .15), ((s * .26, .1, .17), .08)], pai=l, voxel=.03); anima(l, lambda t, s=s: {'esc': suave(fase(t, .5, .8)) * (1 + .2 * math.sin(t * 20 + s))}); espirro([bola(ag, .12, seg=24), bola(ag, .08, seg=24)], 30, (s * 1.35, -1.2, .45), .7, (3, 5.5), 9, (.8, 1.2), leque=lambda R, s=s: Vector((s * R.uniform(.7, 1.1), R.uniform(-.4, .2), R.uniform(.5, 1))), semente=5 + s, atraso=1.8, espalha=.08)
    anima(no, lambda t: {'pos': (0, 0, .1 * rir(t) * abs(math.sin(math.pi * (t - .4) / T)) - .05), 'rot': (-.28 * rir(t) * suave(fase(t, 1.2, 1.7)) + .04 * rir(t) * math.sin(TAU * (t - .4) / T), .16 * math.sin(t * 4.2) * rir(t), .1 * math.sin(t * 3)), 'esc': [1.05 * x * pop(t, 0, .4) * some(t, dur) for x in gel(.05 * rir(t) * math.cos(TAU * (t - .4) / T))]})
    cs = [bala(*c) for c in (('#ff3b6b', '#ff86a4'), ('#3d8bff', '#86c0ff'), ('#ff9a1f', '#ffd64a'), ('#2fc46a', '#8df0a8'))]
    for i, (x, z, e) in enumerate(((-2.9, .9, .75), (2.8, 1.2, .85), (-3.1, -1.1, .95), (3.0, -.7, .7), (-2.2, 1.75, .6), (2.3, -1.75, .85), (-2.4, -1.9, .6), (3.4, .3, .6))): o = texto(cs[i % 4], 'HA!', e, .22, .04); t0 = .4 + i * .32; anima(o, lambda t, x=x, z=z, t0=t0: {'pos': (x * (1 + .07 * (t - t0)), -.8, z + .25 * (t - t0)), 'rot': (math.pi / 2, (.25 if x < 0 else -.25) * (-1) + .12 * math.sin(t * 14), 0), 'esc': pop(t, t0, .3) * (1 - entra(fase(t, t0 + .75, t0 + 1.05))) * some(t, dur)})

@wink
def chuva():
    dur = 4.0; estudio(dur, contra=('#8fc4ff', '#c7a0ff'), ceu=.6); no = nulo(); nuvem(mat('#8fa6cf', rug=.75, pele=.6, c2='#dfeaff'), .98, pai=no); [olho(no, (s * .42, -1.02, .12), .12) for s in (-1, 1)]; [bochecha(no, (s * .74, -.98, -.12), .13, '#ff8fb0') for s in (-1, 1)]; arco(no, mat('#28324e', rug=.3), (0, -1.08, -.16), .14, .1, .028, rot=(0, math.pi, 0))
    ch = lambda t: suave(fase(t, .3, .6)) * some(t, dur, .5); anima(no, lambda t: {'pos': (.12 * math.sin(t * 1.7), 0, 1.25 + .06 * math.sin(t * 4) + 3 * (1 - passa(fase(t, 0, .5), 1.2)) + 3.2 * entra(fase(t, dur - .35, dur))), 'esc': gel(.03 * math.sin(t * 8))})
    pa = nulo(); am = bala('#ffc21f', '#ffe45c'); massa(am, [((0, 0, 0), .62, (1.25, .95, .8)), ((-.55, 0, .16), .3), ((-.82, 0, .32), .16), ((.42, 0, .3), .3), ((.5, 0, .72), .42)], pai=pa, voxel=.04, alisa=7); massa(bala('#ff7a1a'), [((.95, 0, .66), .16, (1.2, 1.2, .5)), ((.95, 0, .57), .13, (1.1, 1.1, .45))], pai=pa, voxel=.025); [olho(pa, (.68, s * .33, .84), .085, rot=(0, 0, .55 if s < 0 else 2.6)) for s in (-1, 1)]; [massa(am, [((-.05, s * .55, .05), .3, (1.2, .4, .75)), ((-.35, s * .6, .16), .17, (1.2, .4, .75))], pai=pa, voxel=.035) for s in (-1, 1)]
    gc = nulo(pa, (.1, -.5, .2)); gc.rotation_euler = (0, .12, 0); cv = bala('#ff3b5c'); S = 48; bm = []
    vs = [((1.32 * u) * math.cos(a) * (1 - .07 * u * abs(math.sin(a * 4))), (1.32 * u) * math.sin(a) * (1 - .07 * u * abs(math.sin(a * 4))), 1.98 - .62 * u ** 2.2 - .0 * u) for u in np.linspace(.02, 1, 14) for a in np.linspace(0, TAU, S, endpoint=False)]; me = bpy.data.meshes.new('g'); me.from_pydata(vs, [], [(j * S + i, j * S + (i + 1) % S, (j + 1) * S + (i + 1) % S, (j + 1) * S + i) for j in range(13) for i in range(S)]); u = kit_obj(me, cv, gc); me.materials.append(bala('#ffffff'))
    for p in me.polygons: p.material_index = (p.index % S) // 6 % 2
    m = u.modifiers.new('s', 'SOLIDIFY'); m.thickness = .04; liso(u); tubo(prata(), [(0, 0, 0), (0, 0, 2.15)], .03, pai=gc); tubo(cv, [(0, 0, .05), (0, 0, -.12), (.08, 0, -.2), (.16, 0, -.12)], .045, pai=gc)
    anima(pa, lambda t: {'pos': (mix(-6.4, .1, sai(fase(t, .1, 1.1), 2)) + 6.6 * entra(fase(t, 3.2, dur), 2), -.6, -1.78 + .07 * math.sin(t * 5)), 'rot': (0, .07 * math.sin(t * 5 + 1), .12 * math.sin(t * 2)), 'esc': .86})
    ag = mat('#8fd6ff', rug=.02, vidro=.85, ior=1.33, verniz=1, emite=.4, cor_emite='#59b8ff'); go = massa(ag, [((0, 0, 0), .075), ((0, 0, .08), .05), ((0, 0, .16), .025), ((0, 0, .21), .012)], voxel=.016); go.hide_render = True; R = random.Random(3); an = rosca(ag, 1, .06); an.hide_render = True
    for i in range(110):
        x = R.uniform(-4.2, 4.2); y = R.uniform(-2.2, 1.6); t0 = R.uniform(.35, 3.4); v = 6.5; perto = abs(x - .1) < 1.3 and -1.7 < y < .5 and 1.1 < t0 < 3.1; fim = -2.2 if not perto else .0; z0 = .7 if abs(x) < 1.8 else 3.2; tb = t0 + (z0 - fim) / v; o = copia(go); o.hide_render = False
        anima(o, lambda t, x=x, y=y, t0=t0, z0=z0, tb=tb: {'pos': (x, y, z0 - v * (t - t0)), 'esc': (1.15, 1.15, 1.5) if t0 < t < tb else 0})
        if i % 2 == 0 and not perto: r = copia(an); r.hide_render = False; anima(r, lambda t, x=x, y=y, tb=tb: {'pos': (x, y, -2.2), 'esc': (lambda k: (.08 + .42 * k, .08 + .42 * k, .5 * (1 - k)))(fase(t, tb, tb + .4)) if tb < t < tb + .4 else 0})
        if perto: espirro([bola(ag, .035, seg=12)], 5, (x, y, .02), tb, (1.5, 3), 9, (.3, .5), semente=i)

@wink
def festa():
    dur = 4.0; est = .55; estudio(dur, contra=('#ff8ad0', '#8ad0ff')); C_ = (('#ff3b6b', '#ffd23f'), ('#3d8bff', '#7dffc0'))
    for k, s in enumerate((-1, 1)):
        n = nulo(); a, b = bala(C_[k][0]), bala(C_[k][1]); q = nulo(n); q.rotation_euler = (0, 0, 0); L = 9
        for i in range(L): u0, u1 = i / L, (i + 1) / L; girar(a if i % 2 else b, [(.06 + .56 * u0, -.9 + 1.8 * u0), (.06 + .56 * u1, -.9 + 1.8 * u1), (.02 + .5 * u1, -.9 + 1.8 * u1), (.02 + .5 * u0, -.9 + 1.8 * u0)], pai=q, sub=0)
        rosca(ouro(), .62, .055, (0, 0, .9), pai=q); bola(b, .13, (0, 0, -.95), pai=q)
        anima(n, lambda t, s=s: {'pos': (s * (3.2 + .28 * math.exp(-7 * max(0, t - est)) * (t > est)) + s * 3 * (1 - passa(fase(t, 0, .4), 1.3)), -.4, -1.45 - .25 * math.exp(-7 * max(0, t - est)) * (t > est)), 'rot': (.12, -s * .72 + s * .05 * math.sin(t * 40) * (.25 < t < est), 0), 'esc': [x * 1.15 * some(t, dur) for x in gel(.18 * fase(t, .3, est) * (t < est) - .2 * tremor(t - est, 3, 5))]})
        o = (s * 2.55, -.4, -.65); lq = lambda R, s=s: Vector((-s * (.72 + R.gauss(0, .3)), R.uniform(-.35, .25), 1 + R.gauss(0, .25))); confetes(95, o, est, lq, (6, 14), 4 + k, (2.2, 3.2)); faiscas(45, o, est, forca=(6, 13), semente=9 + k, leque=lq)
        for i, c in enumerate(('#ff3b6b', '#ffd23f', '#3d8bff', '#2fd27a')):   # serpentinas
            fi = tubo(mat(c, rug=.3, verniz=.7), [((-s) * (.25 * j * (.6 + .13 * i)) + .17 * math.cos(j * 1.15), .17 * math.sin(j * 1.15), .3 * j * (1.15 - .16 * i) - .021 * j * j) for j in range(19)], .013); fi.data.extrude = .045; cresce(fi, lambda t, i=i: sai(fase(t, est + .02 * i, est + .5 + .05 * i), 2)); anima(fi, lambda t, o=o, i=i: {'pos': Vector(o) + Vector((0, -.2 * i, -1.3 * max(0, t - 1.15) ** 2)), 'esc': 1 if t > est else 0, 'rot': (0, .1 * math.sin(t * 2 + i), 0)})
    ba = lambda c: girar(mat(c, rug=.08, verniz=1, pele=.2, emite=.06), [(0, -.98), (.1, -.96), (.42, -.7), (.74, -.2), (.8, .2), (.62, .62), (.3, .82), (0, .87)]); R = random.Random(5); bs = []
    for i, (c, x, y, a) in enumerate((('#ff3b6b', -1.5, 1.5, .9), ('#3d8bff', .1, 2.0, .65), ('#ffc42e', 1.6, 1.4, 1.0), ('#2fd27a', -2.7, 2.2, 1.35), ('#b45cff', 2.8, 2.1, 1.25), ('#ff8a2b', -.6, 2.4, 1.6), ('#ff6ac0', .9, 2.4, 1.75))): n = nulo(); b = ba(c); b.parent = n; cone(mat(c, rug=.1, verniz=1), .09, .04, .1, (0, 0, -1.0), pai=n, seg=20); tubo(mat('#ffffff'), [(.06 * math.sin(j), .05 * math.cos(j * 1.2), -1.05 - j * .2) for j in range(9)], .012, pai=n); anima(n, lambda t, x=x, y=y, a=a, i=i: {'pos': (x + .15 * math.sin(t * 2 + i), y, -4.2 + 2.35 * max(0, t - a + .4) + .2 * max(0, t - a) ** 2), 'rot': (0, .1 * math.sin(t * 2.4 + i), 0)})
    letreiro('FESTA!', .8, dur, 1.15, (0, -1.4, -.35), bala('#ff2f7d', '#ffb03a')); brilhos([((R.uniform(-2.6, 2.6), -2.2, R.uniform(-.7, .9)), 1.2 + i * .17, R.uniform(.15, .32)) for i in range(14)]); camera_treme(lambda t: .4 * math.exp(-7 * (t - est)) if t > est else 0)

def chama(c, e, larg, alt, pai, fase0, y=0, vel=2.6, pt=None):
    """Labareda que ondula de baixo para cima (deslocamento por ruído que sobe)."""
    p = pt or [(-.62, .1), (-.78, .55), (-.62, 1.05), (-.46, 1.5), (-.52, 1.95), (-.22, 1.65), (-.05, 2.2), (-.02, 2.85), (.26, 2.25), (.36, 1.8), (.55, 1.95), (.58, 1.4), (.76, .9), (.76, .45), (.58, .08), (.3, -.12), (0, -.18), (-.34, -.1)]
    o = almofada(mat(c, rug=.35, verniz=.5, emite=e), arredonda([(x * larg, z * alt) for x, z in p], .3, 5), .42 * larg, pai=pai, res=120); o.location.y = y; g = o.vertex_groups.new(name='h'); zs = [v.co.z for v in o.data.vertices]; a, b = min(zs), max(zs); [g.add([v.index], entra((v.co.z - a) / (b - a), 1.1), 'REPLACE') for v in o.data.vertices]
    for eixo, f, esc in (('X', .8, .75), ('Z', .55, .5)): tx = bpy.data.textures.new('f', 'CLOUDS'); tx.noise_scale = esc; tx.noise_depth = 1; m = o.modifiers.new('d', 'DISPLACE'); m.texture = tx; m.direction = eixo; m.strength = f * larg; m.mid_level = .5; m.vertex_group = 'h'; n = nulo(); m.texture_coords = 'OBJECT'; m.texture_coords_object = n; anima(n, lambda t: {'pos': (fase0, fase0 * 2, vel * t)})
    return o

@wink
def fogo():
    dur = 3.6; estudio(dur, contra=('#ff7a2b', '#ff3d2b'), ceu=.5); no = nulo(); vv = lambda t: passa(fase(t, .02, .5), 1.4) * (1 - entra(fase(t, dur - .45, dur - .03), 2))
    for i, (c, e, s, y) in enumerate((('#e81a00', .75, 1.0, .35), ('#ff5a00', .95, .84, .1), ('#ff9a0a', 1.15, .66, -.16), ('#ffd23a', 1.35, .46, -.42))): q = nulo(no, (0, 0, .06 * i)); chama(c, e, s * 1.35, s * 1.22, q, i * 3.1, y, 2.4 + .35 * i); anima(q, lambda t, i=i: {'esc': (1 + .035 * math.sin(t * 13 + i * 2), 1, 1 + .06 * math.sin(t * 17 + i * 1.4))})
    [olho(no, (s * .26, -.78, .52), .115) for s in (-1, 1)]; [bochecha(no, (s * .47, -.72, .3), .1, '#ff5a3a') for s in (-1, 1)]; bola(mat('#5a0f0a', rug=.4), .15, (0, -.78, .28), esc=(1.15, .35, .85), pai=no); bola(mat('#ff6a5a', rug=.3), .08, (0, -.83, .22), esc=(1.1, .35, .6), pai=no)
    anima(no, lambda t: {'pos': (.12 * math.sin(t * 3), -.3, -2.05), 'rot': (0, .05 * math.sin(t * 5), .12 * math.sin(t * 2.2)), 'esc': (lambda v: (1.3 * v, 1.3 * v, 1.3 * v * (1 + .05 * math.sin(t * 9))))(max(0, vv(t)))})
    for i in range(10):
        x = -4.1 + i * .91; k = .5 + .22 * ((i * 7) % 4) / 3 + .05 * abs(i - 4.5); q = nulo()
        for j, (c, e, s, y) in enumerate((('#e81a00', .75, 1, .9), ('#ff7a00', 1.0, .72, .6), ('#ffc42e', 1.3, .44, .3))): chama(c, e, k * s * 1.05, k * s * .9, q, i * 1.7 + j, y, 3)
        anima(q, lambda t, x=x, i=i: {'pos': (x, .4, -2.62), 'esc': (lambda v: (v, v, v * (1 + .1 * math.sin(t * 12 + i * 2))))(max(0, vv(t - .03 * abs(i - 4.5))))})
    R = random.Random(6); br = [bola(luzente(c, 7), .045, seg=12) for c in ('#ff7a1a', '#ffc04a', '#ff4a1a')]; [setattr(b, 'hide_render', True) for b in br]
    for i in range(75): x = R.uniform(-4, 4); t0 = R.uniform(.25, 2.8); v = R.uniform(2, 3.8); o = copia(br[i % 3]); o.hide_render = False; y = R.uniform(-2, .5); w = R.uniform(0, 6); e = R.uniform(.5, 1.25); anima(o, lambda t, x=x, t0=t0, v=v, y=y, w=w, e=e: {'pos': (x + .3 * math.sin((t - t0) * 5 + w), y, -2.1 + v * (t - t0)), 'esc': e * (1 - fase(t, t0 + .7, t0 + 1.3)) if t > t0 else 0})
    l = ponto((0, -2, -1.2), 0, '#ff7a2b', .6); anima_valor(l.data, 'energy', lambda t: 120 * max(0, vv(t)) * (1 + .25 * math.sin(t * 19)))

@wink
def tchau():
    dur = 3.4; estudio(dur, contra=('#ffb0d0', '#8ad0ff')); no = nulo(); pl = nulo(no); pe = bala('#ffa82b', '#ffd95c')
    massa(pe, [((0, 0, .75), .62, (1.05, .5, 1.05)), ((0, 0, .35), .48, (1, .55, 1)), *dedo((0, 0, 0), (0, 0, .3), .36), *dedo((.35, -.02, .5), (1.02, -.08, 1.0), .23, .19)], pai=pl, voxel=.035, alisa=7); ded = []
    for i, (x, l, a) in enumerate(((-.5, .72, -.24), (-.17, .92, -.08), (.17, .95, .07), (.48, .82, .2))): q = nulo(pl, (x, 0, 1.12)); massa(pe, dedo((0, 0, -.25), (0, 0, l), .2, .175, 14), pai=q, voxel=.03); anima(q, lambda t, i=i, a=a: {'rot': (.12 + .16 * max(0, math.sin(t * 11 - i * .55)), a * (1 + .2 * math.sin(t * 11)), 0)})
    mg = nulo(no); girar(bala('#3d6bff', '#6fa0ff'), [(0, -2.4), (.62, -2.4), (.6, -1.0), (.56, -.25), (0, -.25)], pai=mg); rosca(bala('#ffffff'), .53, .13, (0, 0, -.18), pai=mg); [bola(ouro(), .07, (.15 * s, -.63, -.5), pai=mg) for s in (0,)]
    w = lambda t: suave(fase(t, .35, .55)) * (1 - suave(fase(t, 2.55, 2.8))); anima(pl, lambda t: {'rot': (0, .42 * math.sin((t - .35) * 11) * w(t), .25 * math.sin((t - .35) * 11 + .6) * w(t))}); anima(mg, lambda t: {'rot': (0, .1 * math.sin((t - .35) * 11 - .3) * w(t), 0)})
    anima(no, lambda t: {'pos': (0, -.3, -.65 - 4.5 * (1 - passa(fase(t, 0, .4), 1.4)) - 5 * entra(fase(t, dur - .5, dur - .05), 2)), 'rot': (0, .06 * math.sin(t * 5.5), .1), 'esc': gel(-.1 * tremor(t - .3, 3, 5))})
    ln = bala('#ffffff')
    for s in (-1, 1):
        for k in range(3): r = nulo(no, (0, .2, .2)); o = tubo(ln, [(1.9 * math.sin(a), 0, 1.9 * math.cos(a)) for a in np.linspace(.62, .98, 9)], .055, pai=r); r.scale = (s * (1 + .17 * k), 1, 1 + .17 * k); anima(o, lambda t, s=s, k=k: {'esc': (1, 1, 1) if w(t) > .5 and math.sin((t - .35) * 11 - .5 * k) * s > .1 else 0})
    letreiro('TCHAU!', .7, dur, .95, (0, -2.4, -1.55), bala('#ff2f7d', '#ff8a5a'))

@wink
def flores():
    dur = 4.0; estudio(dur, contra=('#ffd0f0', '#c8ffb0'), ceu=.65); R = random.Random(8); cau = bala('#2f9e44', '#6fd65a'); pet = [(.0, -.05), (.13, .08), (.3, .38), (.33, .66), (.2, .9), (0, .97), (-.2, .9), (-.33, .66), (-.3, .38), (-.13, .08)]
    L = (('#ff3f7d', '#ffb0cc', -.05, -.6, .35, 1.0, .25), ('#ffb300', '#ffe88a', -2.1, .2, .05, .82, .38), ('#8a4dff', '#d0b0ff', 2.05, .1, .12, .84, .45), ('#ff6a2b', '#ffc08a', -3.55, .5, -.55, .66, .55), ('#ff5fc0', '#ffd0ee', 3.5, .5, -.5, .68, .6), ('#3d9bff', '#b8e0ff', -1.1, .9, 1.2, .6, .7), ('#ffffff', '#ffe8f4', 1.15, .9, 1.3, .62, .78))
    for i, (c, c2, x, y, z, e, t0) in enumerate(L):
        mt = mat(c, rug=.32, verniz=.55, pele=.35, c2=c2); x0 = x * .72; pts = [(x0, y + .3, -3.0), (x0 - .1 * (1 if x > 0 else -1), y + .3, mix(-3, z, .45)), (x, y + .22, z)]; h = tubo(cau, pts, .065 * e + .02); cresce(h, lambda t, t0=t0: sai(fase(t, t0 - .25, t0 + .35), 2)); anima(h, lambda t: {'pos': (0, 0, -5 * entra(fase(t, dur - .4, dur)))})
        n = nulo(); base = almofada(mt, arredonda(pet, .15, 3), .09, res=60); base.hide_render = True
        for w, (np_, es, ab) in enumerate(((9, 1.0, .12), (7, .7, .55))):
            for k in range(np_): g = nulo(n); g.rotation_euler = (0, TAU * k / np_ + w * .3, 0); g2 = nulo(g, (0, -.05 - .06 * w, .1)); o = copia(base, g2); o.hide_render = False; anima(g2, lambda t, es=es, ab=ab, t0=t0, k=k: {'rot': (mix(1.45, ab + .05 * math.sin(t * 3 + k), passa(fase(t, t0 + .1 + .015 * k, t0 + .75 + .015 * k), 1.5)), 0, 0), 'esc': es * (.35 + .65 * sai(fase(t, t0, t0 + .6)))})
        bola(mat('#ffb81f', rug=.6, relevo=.6, escala=16, c2='#ff8a1f'), .27, (0, -.1, 0), esc=(1, .65, 1), pai=n); [bola(bala('#ffd95c'), .035, (.19 * math.cos(a), -.26, .19 * math.sin(a)), pai=n, seg=12) for a in np.linspace(0, TAU, 9)[:-1]]
        anima(n, lambda t, x=x, y=y, z=z, e=e, t0=t0, i=i: {'pos': (mix(x0, x, .9) if t < t0 else x, y, mix(-3, z, sai(fase(t, t0 - .25, t0 + .35), 2)) - 5 * entra(fase(t, dur - .4, dur))), 'rot': (.1, .12 * math.sin(t * 1.8 + i), -x * .06 + .08 * math.sin(t * 2 + i)), 'esc': e * 1.12 * pop(t, t0 - .15, .5)})
    fo = [(0, 0), (.22, .16), (.32, .42), (.2, .72), (0, .95), (-.2, .72), (-.32, .42), (-.22, .16)]
    for i in range(17): x = -4.2 + i * .53; o = almofada(cau, arredonda(fo, .1, 3), .07, res=50); s = .8 + .5 * R.random(); a = R.uniform(-.5, .5); anima(o, lambda t, x=x, s=s, a=a, i=i: {'pos': (x, .1, -2.75 - 1.5 * (1 - passa(fase(t, .02 * i, .02 * i + .4), 1.3)) - 2 * entra(fase(t, dur - .4, dur))), 'rot': (.15, a + .07 * math.sin(t * 2.2 + i), 0), 'esc': s})
    pp = [almofada(mat(c, rug=.35, verniz=.4, pele=.3), arredonda(pet, .15, 3), .07, res=45) for c in ('#ff8ab4', '#ffd0e0', '#ffc46a')]; [setattr(o, 'hide_render', True) for o in pp]
    for i in range(26): o = copia(pp[i % 3]); o.hide_render = False; x = R.uniform(-4.4, 4); y = R.uniform(-2.5, -.6); t0 = R.uniform(.5, 2.4); w = [R.uniform(0, 6) for _ in range(3)]; s = R.uniform(.16, .3); anima(o, lambda t, x=x, y=y, t0=t0, w=w, s=s: {'pos': (x + .5 * (t - t0) + .3 * math.sin((t - t0) * 3 + w[0]), y, 2.9 - 1.55 * (t - t0)), 'rot': (w[0] + 2 * t, w[1] + 1.4 * math.sin(t * 2), w[2] + t), 'esc': s * some(t, dur) if t > t0 else 0})
    bo = nulo(); [massa(bala('#ff9a1f', '#ffd64a') if q else bala('#ff7a1a', '#ffc04a'), [((s * .22, 0, .16), .2, (1, .18, 1)), ((s * .17, 0, -.12), .14, (1, .18, 1))], pai=(g := nulo(bo)), voxel=.022) and anima(g, lambda t, s=s: {'rot': (0, 0, s * (.75 * math.sin(t * 26) - .3))}) for q, s in enumerate((-1, 1))]; capsula(mat('#3a2418', rug=.3), (0, -.03, -.17), (0, -.03, .17), .035, pai=bo)
    anima(bo, lambda t: {'pos': (mix(4.8, -4.9, fase(t, 1.1, 3.8)) + .3 * math.sin(t * 5), -1.6, 1.7 + .22 * math.sin(t * 2.8) + .06 * math.sin(t * 13)), 'rot': (-.25, -.45, .35 * math.sin(t * 3)), 'esc': .95})

@wink
def estrelas():
    dur = 3.8; estudio(dur, contra=('#ffd98a', '#a08aff')); am = mat('#ffb000', rug=.16, verniz=1, pele=.1, c2='#ffe45c', emite=.12, cor_emite='#ff9a00'); no = nulo(); estrela(am, 1.75, pai=no, res=150, macio=.3, r2=.6); [olho(no, (s * .36, -.74, .1), .14) for s in (-1, 1)]; [bochecha(no, (s * .66, -.62, -.14), .14, '#ff6a4a') for s in (-1, 1)]; massa(mat('#7a1f1a', rug=.4), [((x, 0, -.09 * (1 - (x / .2) ** 2)), .035 + .09 * math.sqrt(max(0, 1 - (x / .22) ** 2)), (1, .4, 1)) for x in np.linspace(-.2, .2, 9)], pai=no, voxel=.02).location = (0, -.79, -.16)
    anima(no, lambda t: {'pos': (0, 0, .02 + .08 * math.sin(t * 4)), 'rot': (0, .1 * math.sin(t * 3.1) + 3.2 * TAU * 0, (1 - sai(fase(t, 0, .75))) * TAU * 1.5 + .22 * math.sin(t * 2.4)), 'esc': [x * pop(t, 0, .55) * some(t, dur) for x in gel(.04 * math.sin(t * 8))]})
    cs = [am, mat('#ff5fa8', rug=.16, verniz=1, c2='#ffb0d8', emite=.08), mat('#4d9bff', rug=.16, verniz=1, c2='#a8dcff', emite=.08), mat('#8a5cff', rug=.16, verniz=1, c2='#d0b0ff', emite=.08), mat('#2fc97a', rug=.16, verniz=1, c2='#a8ffc8', emite=.08)]; mo = [estrela(m, 1, res=60, macio=.3, r2=.6) for m in cs]; [setattr(o, 'hide_render', True) for o in mo]; L = [(-2.6, 1.25, .62), (2.6, 1.35, .6), (-3.5, -.2, .5), (3.5, -.15, .52), (-2.4, -1.5, .66), (2.4, -1.45, .62), (-1.35, 2.0, .38), (1.45, 2.0, .4), (-3.7, 1.95, .36), (3.75, 1.95, .34), (-3.75, -1.8, .4), (3.75, -1.75, .42), (0, -2.05, .4)]; R = random.Random(2)
    for i, (x, z, s) in enumerate(L): t0 = .3 + .12 * i; o = copia(mo[(i * 2) % 5]); o.hide_render = False; anima(o, lambda t, x=x, z=z, s=s, t0=t0, i=i: {'pos': (x * mix(.35, 1, sai(fase(t, t0, t0 + .4))), .2, z * mix(.35, 1, sai(fase(t, t0, t0 + .4))) + .07 * math.sin(t * 4 + i)), 'rot': (0, .25 * math.sin(t * 2.5 + i), (1 - sai(fase(t, t0, t0 + .7))) * TAU + .4 * math.sin(t * 2 + i)), 'esc': s * pop(t, t0, .4) * some(t, dur)}); faiscas(9, (x, 0, z), t0 + .15, forca=(1.5, 4), semente=i + 1, tam=(.4, .8))
    raios_luz('#ffcf5a', 12, 6, .3, dur, .7, .35, y=2.5); brilhos([((R.uniform(-3.8, 3.8), -1.8, R.uniform(-2, 2)), R.uniform(.6, 3.1), R.uniform(.14, .34)) for _ in range(22)])

@wink
def raio_():
    dur = 3.3; G = (.45, 1.35); estudio(dur, contra=('#8a7bff', '#5ab0ff'), ceu=.4); no = nulo(); lz = mat('#4a5578', rug=.75, pele=.5, c2='#7f8fb8'); nuvem(lz, 1.12, pai=no); [olho(no, (s * .44, -1.17, .22), .14) for s in (-1, 1)]; [capsula(mat('#161b2e', rug=.3), (s * .22, -1.26, .36), (s * .7, -1.2, .56), .05, pai=no) for s in (-1, 1)]; massa(mat('#3a0a18', rug=.4), [((x, 0, 0), .1, (1, .4, 1)) for x in np.linspace(-.2, .2, 7)], pai=no, voxel=.025).location = (0, -1.2, -.16); caixa(mat('#ffffff', verniz=1, rug=.1), (.34, .08, .07), (0, -1.25, -.11), pai=no, chanfro=.03)
    cl = lambda t: max([math.exp(-7 * (t - g)) * (1 if (t - g) < .05 or (t - g) > .1 else .35) if t >= g else 0 for g in G]); anima(no, lambda t: {'pos': (.06 * math.sin(t * 60) * (max(fase(t, g - .28, g) if t < g else 0 for g in G)), 0, 1.12 + .05 * math.sin(t * 4) + 3.4 * (1 - passa(fase(t, 0, .32), 1.2)) + 3.4 * entra(fase(t, dur - .35, dur))), 'esc': [x * 1.05 for x in gel(.1 * max(fase(t, g - .25, g) if t < g else 0 for g in G) - .16 * max(tremor(t - g, 3, 6) if t > g else 0 for g in G))]})
    l = ponto((0, -3, 1), 0, '#bcd4ff', .5); anima_valor(l.data, 'energy', lambda t: 2600 * cl(t)); l2 = ponto((0, .6, .8), 0, '#ffe08a', .5); anima_valor(l2.data, 'energy', lambda t: 1500 * cl(t))
    for k, g in enumerate(G):
        for j, (x, e, r) in enumerate(((0, 1.5, 0), (-1.75 if k == 0 else 1.75, 1.05, .28 if k == 0 else -.28), (1.6 if k == 0 else -1.7, .8, -.3 if k == 0 else .3))):
            tg = g + .05 * j; m = mat('#ffc400', rug=.2, verniz=1, c2='#fff08a', emite=1); emissao(m, lambda t, tg=tg: .25 + 5 * math.exp(-8 * (t - tg)) if t > tg else 1); o = raio(m, e); fim = .62 if k == 0 else 1.1
            anima(o, lambda t, x=x, e=e, r=r, tg=tg, fim=fim: (lambda s: {'pos': (x + .04 * math.sin(t * 50) * (t < tg + .25), -.5, mix(.9, -.78 * e + .35, s)), 'rot': (0, r + .05 * math.sin(t * 9), .15 * math.sin(t * 5)), 'esc': (e * (1 + .25 * math.exp(-9 * (t - tg))) * (1 - entra(fase(t, tg + fim - .15, tg + fim))), e * (1 - entra(fase(t, tg + fim - .15, tg + fim))), e * s * (1 - entra(fase(t, tg + fim - .15, tg + fim))))})(passa(fase(t, tg, tg + .11), 1.2)) if t > tg else {'pos': (x, 0, 0), 'esc': 0})
        faiscas(75, (0, -.5, -2.0), g + .08, c=('#ffe14a', '#ffffff', '#8ab8ff'), forca=(4, 10), semente=3 + k, leque=lambda R: Vector((R.gauss(0, 1), R.uniform(-.7, .3), R.uniform(.2, 1.3)))); R = random.Random(k); bolas_fumaca([((R.uniform(-.3, .3), 0, -2.2), (R.uniform(-3, 3), R.uniform(-1, .4), R.uniform(.1, 1.2)), g + .1 + i * .01, R.uniform(.16, .36), .85) for i in range(16)], mat('#c8d0ea', rug=.85, pele=.5))
    camera_treme(lambda t: 1.0 * max(math.exp(-6 * (t - g)) if t > g else 0 for g in G))
CENAS['raio'] = CENAS.pop('raio_')

@wink
def bolo():
    dur = 4.4; cai = .5; estudio(dur, contra=('#ffb0d8', '#ffe08a')); no = nulo(); no.rotation_mode = 'ZYX'; cr = bala('#ff8fc0', '#ffc8e0'); br = bala('#fffaf0', '#fff0f6'); cho = bala('#6a3018', '#8a4526'); girar(prata(), [(0, -1.38), (1.75, -1.38), (1.95, -1.28), (1.9, -1.24), (0, -1.24)], pai=no)
    girar(br, [(0, -1.24), (1.5, -1.24), (1.54, -1.18), (1.54, -.42), (1.46, -.3), (0, -.3)], pai=no); girar(cr, [(0, -.3), (1.0, -.3), (1.04, -.24), (1.04, .42), (.96, .53), (0, .53)], pai=no)
    for r, z, m, k, f in ((1.52, -.34, cr, 17, .3), (1.02, .49, cho, 12, .26)): massa(m, [*[((r * .93 * math.cos(a), r * .93 * math.sin(a), z), .15, (1, 1, .7)) for a in np.linspace(0, TAU, 64)[:-1]], *[q for i in range(k) for a in (TAU * i / k,) for q in dedo((r * math.cos(a), r * math.sin(a), z), (r * 1.01 * math.cos(a), r * 1.01 * math.sin(a), z - f * (.65 + .6 * ((i * 5) % 4) / 3)), .11, .1, 6)]], pai=no, voxel=.04, alisa=5)
    girar(cr, [(0, -.32), (1.44, -.3), (1.48, -.24), (1.4, -.2), (0, -.2)], pai=no); girar(cho, [(0, .5), (.95, .52), (.98, .58), (.9, .62), (0, .62)], pai=no); R = random.Random(9)
    for i in range(20): a = TAU * i / 20; massa(br, [((0, 0, 0), .13, (1, 1, .8)), ((0, 0, .09), .09), ((0, 0, .17), .045)], pai=nulo(no, (1.27 * math.cos(a), 1.27 * math.sin(a), -.14)), voxel=.025); bola(bala('#ff3355'), .075, (1.27 * math.cos(a), 1.27 * math.sin(a), .07), pai=no, seg=20) if i % 2 == 0 else None
    [bola(bala(('#ff3b6b', '#3d8bff', '#ffc42e', '#2fd27a', '#b45cff')[i % 5]), .06, (1.55 * math.cos(a), 1.55 * math.sin(a), -1.0 + .13 * math.sin(i * 1.3)), pai=no, seg=16) for i, a in enumerate(np.linspace(0, TAU, 40)[:-1])]; [rosca(bala('#ffd23f'), .05, .02, (1.05 * math.cos(a), 1.05 * math.sin(a), -.06), rot=(math.pi / 2, 0, a + math.pi / 2), pai=no) for a in np.linspace(0, TAU, 26)[:-1]]
    for i, (x, y, c) in enumerate(((-.55, -.35, '#ff5a8a'), (0, -.62, '#4aa8ff'), (.55, -.35, '#ffc42e'), (-.38, .35, '#2fd27a'), (.38, .35, '#b45cff'))):
        v = nulo(no, (x, y, .6)); girar(mat(c, rug=.25, verniz=1), [(0, 0), (.075, 0), (.075, .56), (.05, .6), (0, .6)], pai=v, seg=24); tubo(bala('#ffffff'), [(.08 * math.cos(a * 2.2), .08 * math.sin(a * 2.2), .02 + a * .095) for a in np.linspace(0, 5.8, 44)], .016, pai=v); tubo(mat('#2a2020'), [(0, 0, .6), (.01, 0, .69)], .012, pai=v); f = nulo(v, (0, 0, .68)); girar(mat('#ff8a0a', emite=2), [(0, -.03), (.07, .03), (.085, .1), (.04, .24), (0, .34)], pai=f, seg=24); girar(mat('#fff0a0', emite=5), [(0, -.045), (.045, .02), (.05, .07), (.02, .15), (0, .2)], pai=f, seg=24).scale = (1.7, 1.7, 1.05)
        ac = .95 + .13 * i; anima(f, lambda t, i=i, ac=ac: {'rot': (.1 * math.sin(t * 11 + i), .14 * math.sin(t * 9 + i * 2), 0), 'esc': (lambda p: (p, p, p * (1.1 + .14 * math.sin(t * 23 + i * 3))))(1.15 * pop(t, ac, .3))})
    l = ponto((0, -.3, 1.7), 0, '#ffb04a', .4, pai=no); anima_valor(l.data, 'energy', lambda t: 60 * suave(fase(t, .95, 1.5)) * (1 + .12 * math.sin(t * 21)))
    anima(no, lambda t: {'pos': (0, 0, -.12 + (4.8 * (1 - fase(t, 0, cai) ** 2) if t < cai else .2 * abs(tremor(t - cai, 2.4, 5)))), 'rot': (.16, 0, t * .5), 'esc': [x * .92 * some(t, dur) for x in gel(.16 * tremor(t - cai, 3.2, 4.5))]})
    for i, (c, x, z, s) in enumerate((('#ff3b6b', -3.0, .75, .85), ('#3d8bff', -3.75, -.35, .7), ('#ffc42e', -2.35, -.5, .62), ('#2fd27a', 3.0, .8, .85), ('#b45cff', 3.75, -.3, .7), ('#ff8a2b', 2.4, -.55, .62))):
        n = nulo(); girar(mat(c, rug=.08, verniz=1, pele=.2, emite=.06), [(0, -.98), (.1, -.96), (.42, -.7), (.74, -.2), (.8, .2), (.62, .62), (.3, .82), (0, .87)], pai=n); cone(mat(c, verniz=1), .09, .04, .1, (0, 0, -1.0), pai=n, seg=20); tubo(mat('#ffffff'), [(.05 * math.sin(j), .04 * math.cos(j * 1.2), -1.05 - j * .25) for j in range(11)], .013, pai=n); t0 = .55 + .07 * i; anima(n, lambda t, x=x, z=z, s=s, t0=t0, i=i: {'pos': (x + .07 * math.sin(t * 1.9 + i), .9, z - 4.5 * (1 - passa(fase(t, t0, t0 + .7), 1.1)) + .08 * math.sin(t * 2.6 + i) + 5 * entra(fase(t, dur - .5, dur), 2)), 'rot': (0, .08 * math.sin(t * 2 + i), 0), 'esc': s})
    letreiro('PARABÉNS!', 1.35, dur, .78, (0, -2.9, -1.4), bala('#ff2f7d', '#ffb03a'), .24); [confetes(50, (s * 4.3, -1, -2.3), 1.4, lambda R, s=s: Vector((-s * R.uniform(.25, .9), R.uniform(-.4, .3), 1.2)), (7, 12), 6 + s) for s in (-1, 1)]; brilhos([((R.uniform(-2, 2), -2, R.uniform(-1, 1.6)), 1.4 + i * .19, R.uniform(.14, .28)) for i in range(13)])
