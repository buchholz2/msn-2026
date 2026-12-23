import kit
from comum import *
CENAS = {}
def wink(f): CENAS[f.__name__] = f; return f
def notinhas(): pass

@wink
def coroa():
    dur = 3.8; cai = .64; estudio(dur, contra=('#ffd98a', '#c79bff'), ceu=.75); no = nulo(); no.rotation_mode = 'ZYX'; o = ouro(); S = 180; vs = []; N = 16
    for j in range(N + 1):
        for i in range(S):
            a = TAU * i / S; p = abs(((i / S * 8) % 1) - .5) * 2; h = .55 + .95 * (1 - p) ** 1.25 * 1.0; u = j / N; r = 1.25 + .22 * u * h; z = -.55 + u * (h + .1); vs.append((r * math.sin(a), -r * math.cos(a), z))
    me = bpy.data.meshes.new('c'); me.from_pydata(vs, [], [(j * S + i, j * S + (i + 1) % S, (j + 1) * S + (i + 1) % S, (j + 1) * S + i) for j in range(N) for i in range(S)]); c = kit_obj(me, o, no); s = c.modifiers.new('s', 'SOLIDIFY'); s.thickness = .1; b = c.modifiers.new('b', 'BEVEL'); b.width = .03; b.segments = 3; liso(c)
    for z, r in ((-.55, .1), (-.18, .055)): rosca(o, 1.28, r, (0, 0, z), pai=no)
    girar(mat('#b3123c', rug=.8, brilho_tecido=1), [(1.2, -.5), (1.22, -.1), (1.1, .3), (.7, .62), (.2, .72), (0, .72)], pai=no)
    pedra = lambda x: mat(x, rug=.03, vidro=.35, ior=1.7, verniz=1, emite=.35)
    for i in range(8):
        a = TAU * (i + .5) / 8; r = 1.25 + .22 * 1.5 + .0; bola(mat('#fff6ea', rug=.12, verniz=1, pele=.3), .12, (r * math.sin(a), -r * math.cos(a), 1.08), pai=no)
        g = nulo(no, (1.33 * math.sin(a), -1.33 * math.cos(a), -.36 + .02)); g.rotation_euler = (0, 0, a); x = ('#ff1f4a', '#1f8bff', '#1fd37a', '#b44bff')[i % 4]; q = bola(pedra(x), .16, esc=(1, .55, 1), pai=g, seg=10); q.data.shade_flat(); rosca(o, .165, .03, rot=(math.pi / 2, 0, 0), pai=g)
    al = nulo(pos=(0, 0, -1.35)); vel = mat('#7a1fd0', rug=.7, brilho_tecido=1, c2='#a040ff'); alm = massa(vel, [((x, y, 0), .55, (1, 1, .62)) for x in np.linspace(-1.45, 1.45, 17) for y in (-.6, 0, .6)], pai=al, voxel=.06); [bola(ouro(), .15, (s * 1.95, u * 1.05, -.05), pai=al) for s in (-1, 1) for u in (-1, 1)]
    anima(al, lambda t: {'pos': (0, 0, -1.55 - 3 * (1 - sai(fase(t, 0, .35)))), 'esc': [x * some(t, dur) for x in gel(.16 * math.exp(-5 * (t - cai)) * math.cos((t - cai) * 16) if t > cai else 0)]})
    anima(no, lambda t: {'pos': (0, 0, -.38 + (4.6 * (1 - fase(t, .1, cai) ** 2) if t < cai else .32 * abs(tremor(t - cai, 2, 4)) - .06 * math.exp(-6 * (t - cai)))), 'rot': (.13 + .1 * tremor(t - cai, 3, 4), .08 * tremor(t - cai, 2.5, 3), t * 1.1), 'esc': [1.05 * x * some(t, dur) for x in gel(.12 * tremor(t - cai, 4, 6))]})
    raios_luz('#ffd36b', 14, 6.5, cai, dur, 1.1, .3, y=2.5); R = random.Random(3); brilhos([((R.uniform(-1.9, 1.9), -1.9, R.uniform(-.8, 1.6)), 1.0 + i * .16, R.uniform(.2, .42)) for i in range(15)]); faiscas(60, (0, -.3, -.6), cai, forca=(3, 8), semente=4, leque=lambda R: Vector((R.gauss(0, 1), R.uniform(-.6, .3), R.uniform(0, .8))))
    letreiro('LENDA!', 1.15, dur, .82, (0, -2.6, -1.42))

@wink
def ideia():
    dur = 3.5; liga = 1.55; estudio(dur, contra=('#ffe08a', '#8ab8ff'), ceu=.6); no = nulo(pos=(0, 0, 5)); b = nulo(no, (0, 0, -5)); tubo(mat('#23252e', rug=.4, verniz=.5), [(0, 0, 1.7), (0, 0, 4), (0, 0, 7)], .05, pai=b)
    vid = mat('#fff3d0', rug=.02, vidro=.96, ior=1.2, verniz=1); perfil = [(.36, 1.0), (.42, .72), (.7, .32), (1.0, -.18), (1.08, -.62), (.92, -1.1), (.55, -1.42), (.2, -1.54), (0, -1.55)]; girar(vid, perfil[::-1], pai=b)
    girar(prata(), [(.0, 1.72), (.2, 1.7), (.36, 1.58), (.41, 1.5), (.36, 1.44), (.41, 1.36), (.36, 1.3), (.41, 1.22), (.36, 1.16), (.42, 1.06), (.4, .92), (.0, .92)][::-1], pai=b); girar(mat('#1b1d24', rug=.3, verniz=1), [(0, 1.9), (.16, 1.88), (.2, 1.7), (0, 1.7)][::-1], pai=b)
    q = lambda t: 0 if t < .95 else ((.55 if int((t - .95) / .065) % 2 == 0 else .04) if t < 1.36 else (0 if t < liga else 1 + 1.2 * math.exp(-7 * (t - liga)))) * some(t, dur, .2)
    fi = mat('#ffb84a', rug=.4, emite=.1); emissao(fi, lambda t: .15 + 14 * q(t)); tubo(fi, [(-.24, 0, .5), (-.3, 0, -.25), (-.2, 0, -.62), (-.1, 0, -.3), (0, 0, -.72), (.1, 0, -.3), (.2, 0, -.62), (.3, 0, -.25), (.24, 0, .5)], .032, pai=b); [tubo(prata(), [(s * .24, 0, .5), (s * .16, 0, .95)], .02, pai=b) for s in (-1, 1)]
    halo = mat('#ffd34a', emite=0, alfa=.0); miolo = bola(mat('#ffdf7a', emite=1.6), .8, (0, 0, -.55), pai=b); mm = miolo.data.materials[0]; mm.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .3; anima(miolo, lambda t: {'esc': 1.05 * q(t) ** .4 if q(t) > .5 else 0})
    l = ponto((0, -.2, -.6), 0, '#ffc85a', .5, pai=b); anima_valor(l.data, 'energy', lambda t: 300 * q(t))
    anima(no, lambda t: {'pos': (0, 0, 5 + .2 + 5.5 * (1 - passa(fase(t, 0, .6), 1.1)) + 5.5 * entra(fase(t, dur - .3, dur), 2)), 'rot': (0, .2 * math.exp(-.9 * t) * math.sin(t * 5.2) + .02 * math.sin(t * 3), 0)}); r = bala('#ffb700', '#ffe45c')
    for i in range(11):
        a = -math.pi * .5 + (i - 5) * .485; n = nulo(pos=(0, 0, -.35)); n.rotation_euler = (0, -a, 0); k = capsula(r, (0, 0, 0), (.62 if i % 2 else .42, 0, 0), .085, .06, pai=n); anima(k, lambda t, i=i: {'pos': (1.55 + .28 * passa(fase(t, liga, liga + .3)) + .1 * math.sin(t * 9 + i * 2), 0, 0), 'esc': pop(t, liga + .012 * i, .28) * some(t, dur)})
    raios_luz('#ffd34a', 16, 6, liga, dur, .8, .35, y=2.5, pos=(0, -.3)); letreiro('IDEIA!', liga + .15, dur, .62, (0, -4.0, -1.2), bala('#ffb300', '#ffe45c')); faiscas(40, (0, -.5, -.5), liga, forca=(3, 8))

def vaca():
    n = nulo(); w = massinha('#ffffff'); p = mat('#22222a', rug=.45, verniz=.4); r = massinha('#ff9fb4')
    massa(w, [((-.4, 0, 0), .5), ((0, 0, .03), .52), ((.35, 0, .02), .48), *dedo((.5, 0, .25), (.75, 0, .5), .28), ((.95, 0, .6), .33, (1.1, .95, 1))], pai=n, voxel=.04); massa(r, [((1.2, 0, .48), .23, (.9, 1.25, .85))], pai=n, voxel=.04); bola(r, .22, (-.1, 0, -.42), pai=n)
    for x, y, z, s in ((-.45, -.42, .15, .24), (.2, -.46, .05, .2), (-.05, -.35, .38, .17), (-.75, -.25, -.05, .18), (.1, .42, .2, .25), (-.5, .4, 0, .2)): bola(p, s, (x, y, z), esc=(1, .35, .85), rot=(z, 0, x), pai=n)
    for x in (-.55, .4):
        for y in (-.24, .24): capsula(w, (x, y, -.3), (x, y, -.75), .13, .11, pai=n); cilindro(p, .13, .12, (x, y, -.84), pai=n, chanfro=.03)
    [olho(n, (1.05, s * .28, .76), .085, rot=(0, 0, .5 if s < 0 else 2.6)) for s in (-1, 1)]; [massa(w if s < 0 else p, dedo((.8, s * .28, .75), (.72, s * .58, .7), .1, .07), pai=n, voxel=.03) for s in (-1, 1)]; [capsula(mat('#e8d9b0', rug=.3), (.9, s * .15, .88), (.94, s * .2, 1.08), .05, .025, pai=n) for s in (-1, 1)]; [bola(mat('#a04560'), .035, (1.4, s * .1, .52), pai=n) for s in (-1, 1)]
    tubo(w, [(-.85, 0, .1), (-1.1, 0, .2), (-1.2, .05, -.1), (-1.25, 0, -.35)], .035, pai=n); bola(p, .08, (-1.25, 0, -.4), pai=n); return n

@wink
def ovni():
    dur = 4.0; estudio(dur, contra=('#4dffb0', '#a07bff'), ceu=.6); no = nulo(); no.rotation_mode = 'ZYX'; cas = girar(mat('#c9d3e6', rug=.16, metal=1), [(0, -.42), (.5, -.42), (1.1, -.28), (1.95, -.04), (2.05, .05), (1.9, .14), (1.2, .32), (.75, .42), (0, .45)], pai=no); girar(mat('#6b5cff', rug=.2, verniz=1), [(0, -.5), (.42, -.5), (.6, -.42), (.55, -.36), (0, -.36)], pai=no); rosca(bala('#7a4dff'), .82, .08, (0, 0, .42), pai=no)
    girar(mat('#d8fff0', rug=.01, vidro=1, ior=1.12, verniz=1), [(.8, .42), (.78, .75), (.6, 1.1), (.3, 1.3), (0, 1.35)], pai=no); v = mat('#3fdc5a', rug=.25, verniz=1, emite=.35, c2='#a8ff8a', cor_emite='#3fdc5a'); et = nulo(no, (0, 0, .45)); massa(v, [((0, 0, .1), .22), ((0, 0, .46), .33, (1.15, 1, .95))], pai=et, voxel=.035); [olho(et, (s * .15, -.29, .48), .1, alto=1.4, rot=(0, s * -.25, 0)) for s in (-1, 1)]; [(tubo(v, [(s * .1, 0, .72), (s * .16, 0, .86), (s * .26, 0, .92)], .022, pai=et), bola(luzente('#c8ff5a', 3), .045, (s * .27, 0, .93), pai=et)) for s in (-1, 1)]; arco(et, mat('#0c4a1c'), (0, -.33, .3), .09, .05, .014)
    anima(et, lambda t: {'rot': (0, .15 * math.sin(t * 7), 0)}); lu = nulo(no)
    for i in range(12): a = TAU * i / 12; m = luzente(('#ffe14a', '#ff4d8a', '#4affc0')[i % 3], 3); bola(m, .1, (1.62 * math.cos(a), 1.62 * math.sin(a), .22), pai=lu, seg=20); emissao(m, lambda t, i=i: .6 + 4.5 * max(0, math.sin(t * 9 - i * TAU / 6)) ** 4)
    def voo(t):
        ch = passa(fase(t, 0, .75), 1.1); f = entra(fase(t, 2.95, 3.35), 2); rec = .35 * suave(fase(t, 2.8, 2.95)) * (1 - fase(t, 2.95, 3.0)); return {'pos': (mix(-7, 0, ch) - rec + 9 * f + .05 * math.sin(t * 5), 0, 1.05 + .07 * math.sin(t * 3.7) + 3.2 * f), 'rot': (.16, .32 * (1 - ch) * -1 + .05 * math.sin(t * 4) + .45 * f + rec * -.5, t * .5), 'esc': (.92 * (1 + .5 * f), .92, .92)}
    anima(no, voo); fx = feixe('#4dffb0', .5, 1.75, 3.9, 1.1, pos=(0, 1.2, .75)); anima(fx, lambda t: {'esc': (lambda k: (k, k, 1 if k > 0 else 0))(sai(fase(t, .9, 1.15)) * (1 - entra(fase(t, 2.72, 2.88))) * (1 + .05 * math.sin(t * 38)))})
    anel = [rosca(luzente('#7dffd0', 2.2), 1, .02) for _ in range(5)]; [anima(o, lambda t, i=i: (lambda u: {'pos': (0, 0, mix(-2.2, .55, u)), 'esc': (mix(1.4, .45, u),) * 2 + (1,) if 1.0 < t < 2.75 else 0})(((t * 1.1 + i / 5) % 1))) for i, o in enumerate(anel)]
    c = vaca(); anima(c, lambda t: (lambda u: {'pos': (.12 * math.sin(t * 6) * u, -.7 * (1 - u), mix(-1.55, .55, entra(u, 1.6)) + .25 * abs(math.sin(t * 8)) * (t < 1.3) * (t > .95)), 'rot': (.5 * math.sin(t * 5) * u, 1.0 * u * math.sin(t * 3.2), .4 + 6 * entra(u, 1.5)), 'esc': .82 * pop(t, .1, .35) * (1 - entra(fase(t, 2.45, 2.8)))})(fase(t, 1.35, 2.8)))
    g = bala('#2fae4a', '#7be05a'); [(lambda x, h, o: anima(o, lambda t: {'esc': (1, 1, 1) if t < 3.4 else 1 - fase(t, 3.4, 3.7), 'pos': (x, .3, -2.5 - 1 * (1 - passa(fase(t, 0, .3))) - 1.2 * entra(fase(t, 3.4, 3.8))), 'rot': (0, .15 * math.sin(t * 6 + x * 3), 0)}))(x, h, capsula(g, (0, 0, 0), (.08, 0, h), .07, .02)) for x, h in ((-1.6, .4), (-1.45, .6), (-1.25, .35), (1.3, .5), (1.5, .38), (-.9, .3), (.95, .32), (1.7, .55))]

@wink
def sorvete():
    dur = 4.0; cai = 1.6; estudio(dur, contra=('#ffb0d8', '#8ed0ff')); chao = -1.75; cas = mat('#e09a45', rug=.55, c2='#f2b866'); mo = nulo(); cone(cas, .1, .72, 1.75, (0, 0, -.2), pai=mo, chanfro=.03)
    for s in (-1, 1):
        for k in range(9): a0 = k * TAU / 9; tubo(mat('#b8702a', rug=.6), [((.1 + .62 * u) * 1.012 * math.cos(a0 + s * u * 2.2), (.1 + .62 * u) * 1.012 * math.sin(a0 + s * u * 2.2), -1.07 + 1.74 * u) for u in np.linspace(.03, .97, 14)], .021, pai=mo)
    rosca(cas, .72, .075, (0, 0, .66), pai=mo); sab = bala('#ff7fb0', '#ffb3d0'); bo = nulo(); R = random.Random(2)
    massa(sab, [((0, 0, .1), .86, (1, 1, .95)), *[((.74 * math.cos(a), .74 * math.sin(a), -.32 - .08 * (i % 3)), .24) for i, a in enumerate(np.linspace(0, TAU, 13, endpoint=False))], *dedo((.45, -.68, -.3), (.48, -.74, -.72), .13, .11)], pai=bo, voxel=.045, alisa=7); cald = bala('#5a2412', '#7a3a1c'); massa(cald, [((0, 0, .42), .72, (1, 1, .84)), *[q for i in range(9) for q in dedo((.55 * math.cos(i * .7), .55 * math.sin(i * .7), .55), (.8 * math.cos(i * .7), .8 * math.sin(i * .7), .28 - .16 * (i % 3)), .15, .12, 5)]], pai=bo, voxel=.04)
    [capsula(bala(R.choice(('#ffe14a', '#4ad6ff', '#ff5a8a', '#7dff8a', '#ffffff'))), (0, 0, -.07), (0, 0, .07), .03, pai=(lambda n, a, h: (setattr(n, 'rotation_euler', (R.uniform(0, 3), R.uniform(0, 3), 0)), n)[1])(nulo(bo, (.74 * math.sin(h) * math.cos(a), .74 * math.sin(h) * math.sin(a), .42 + .63 * math.cos(h))), a, h)) for a, h in ((R.uniform(0, TAU), R.uniform(.2, 1.15)) for _ in range(26))]
    ch = nulo(bo, (0, 0, 1.02)); bola(bala('#d80f2a'), .2, (0, 0, .12), pai=ch); tubo(mat('#3a7a2a'), [(0, 0, .3), (.05, 0, .5), (.16, 0, .62)], .02, pai=ch)
    ol = [olho(bo, (s * .3, -.82, .02), .12) for s in (-1, 1)]; tri = [nulo(bo, (s * .3, -.9, .02)) for s in (-1, 1)]; pr = mat('#15121c', rug=.2)
    for n in tri: [capsula(pr, (-.11, 0, -s * .11), (.11, 0, s * .11), .03, pai=n) for s in (-1, 1)]
    [anima(o, lambda t: {'esc': 1 if t < cai else 0}) for o in ol]; [anima(o, lambda t: {'esc': 1 if t >= cai else 0}) for o in tri]; fe = arco(bo, pr, (0, -.9, -.12), .13, .1, .025); tr = arco(bo, pr, (0, -.9, -.24), .13, .1, .025, rot=(0, math.pi, 0)); anima(fe, lambda t: {'esc': 1 if t < .95 else 0}); anima(tr, lambda t: {'esc': 1 if t >= .95 else 0}); [bochecha(bo, (s * .5, -.74, -.12), .1) for s in (-1, 1)]
    k = lambda t: fase(t, 1.0, cai)
    anima(bo, lambda t: {'pos': (.35 * k(t), 0, mix(.75, chao + .62, entra(k(t), 2)) + (1 - passa(fase(t, 0, .45))) * -4), 'rot': (0, (.18 * math.sin(t * 6) if t < 1 else 0) + .9 * k(t) * (t < cai) + (.1 * tremor(t - cai, 3, 4) + .06 if t >= cai else 0), 0), 'esc': [x * some(t, dur) for x in ((1, 1, 1) if t < cai else (lambda a: (1 + .28 * a, 1 + .28 * a, 1 - .24 * a))(sai((t - cai) / .12) + .35 * tremor(t - cai, 4, 5) + .28 * fase(t, 2.0, 3.6)))]})
    def casca(t): j = t - 1.0; return {'pos': (0, 0, -.15 + (1 - passa(fase(t, 0, .45))) * -4), 'rot': (0, .18 * math.sin(t * 6), 0)} if t < 1 else {'pos': (-.9 * sai(j / 1.0, 2), .3, -.15 + 1.6 * j - 4.6 * j * j if -.15 + 1.6 * j - 4.6 * j * j > chao + .62 or j < .3 else chao + .62 + .25 * abs(tremor(j - .72, 2.5, 5))), 'rot': (0, .1 - 1.85 * sai(j / .8, 2), 0), 'esc': some(t, dur)}
    anima(mo, casca); poca = massa(sab, [((0, 0, 0), .8, (1, .8, .12)), *[((r * math.cos(a), r * .7 * math.sin(a), 0), .26 + .08 * (i % 3), (1, .8, .28)) for i, (a, r) in enumerate((TAU * i / 13, .85 + .3 * (i * 7 % 5) / 5) for i in range(13))]], voxel=.04); anima(poca, lambda t: {'pos': (.35, 0, chao), 'esc': (lambda s: (s, s, 1 if s > 0 else 0))(1.55 * (.6 * sai(fase(t, cai, cai + .15)) + .4 * fase(t, cai, 3.6)) * some(t, dur)) if t > cai else 0})
    espirro([bola(sab, .14), bola(cald, .1), bola(sab, .08)], 34, (.35, -.3, chao + .2), cai, (2.5, 6.5), 10, (.7, 1.2), tam=(.5, 1.3), leque=lambda R: Vector((R.gauss(0, 1), R.uniform(-1, .2), R.uniform(.4, 1.3))), semente=6)
    ag = mat('#7fd0ff', rug=.02, vidro=.8, ior=1.33, verniz=1, emite=.25)
    for i in range(14): s = 1 if i % 2 else -1; t0 = 1.95 + i * .12; o = massa(ag, [((0, 0, 0), .09), ((0, 0, .09), .055), ((0, 0, .16), .025)], voxel=.02); anima(o, lambda t, s=s, t0=t0: (lambda q: {'pos': (.35 + s * (.5 + 1.1 * q), -1.15 - .3 * q, chao + .5 + 2.6 * q - 5.5 * q * q), 'rot': (0, -s * math.atan2(1.1, 2.6 - 11 * q), 0), 'esc': 1.2 * sai(q / .1) if 0 < q < .85 and t < dur - .15 else 0})(t - t0))
    camera_treme(lambda t: .45 * math.exp(-7 * (t - cai)) if t > cai else 0)

@wink
def porquinho():
    dur = 4.0; estudio(dur, contra=('#ffd08a', '#ff9fd0')); no = nulo(); r = bala('#ff86ab', '#ffb6cc'); re = bala('#ff6a96')
    massa(r, [((0, 0, -.55), .98, (1.02, .92, 1)), ((0, -.08, .72), .86, (1.1, .95, .95))], pai=no, voxel=.05, alisa=9); fo = nulo(no, (0, -.92, .58)); cilindro(re, .3, .26, rot=(math.pi / 2, 0, 0), pai=fo, chanfro=.09); [bola(mat('#8a2145'), .065, (s * .11, -.14, 0), esc=(.8, .4, 1.3), pai=fo) for s in (-1, 1)]
    [olho(no, (s * .36, -.83, .95), .12) for s in (-1, 1)]; [bochecha(no, (s * .62, -.68, .55), .16, '#ff4f7d') for s in (-1, 1)]; arco(no, mat('#7a1c3c'), (0, -.86, .28), .2, .13, .028)
    for s in (-1, 1): o = nulo(no, (s * .58, -.12, 1.32)); massa(r, [((0, 0, 0), .26, (1, .5, 1)), ((s * .1, -.05, .2), .18, (1, .5, 1)), ((s * .2, -.16, .3), .09)], pai=o, voxel=.03); anima(o, lambda t, s=s: {'rot': (.25 * math.sin(t * 25 + s), s * .1, 0)}); pe = nulo(no, (s * .45, -.1, -1.35)); capsula(r, (0, 0, .1), (0, 0, -.2), .24, .2, pai=pe); cilindro(mat('#7a2a44', rug=.3), .2, .13, (0, 0, -.36), pai=pe, chanfro=.04); anima(pe, lambda t, s=s: {'pos': (s * .45, -.1 - .15 * max(0, s * math.sin(t * TAU * 2)), -1.35 + .32 * max(0, s * math.sin(t * TAU * 2)))})
    pal = mat('#e8b85a', rug=.7, relevo=.3, escala=45); cp = nulo(no, (0, 0, 1.5)); cp.rotation_euler = (-.12, .1, 0); girar(pal, [(0, 0), (1.05, .04), (1.1, .1), (1.0, .1), (.55, .06), (.5, .42), (.3, .55), (0, .56)], pai=cp); rosca(bala('#d61f3a'), .53, .06, (0, 0, .15), pai=cp)
    s1, s2 = nulo(no, (0, -1.25, -.45)), nulo(no, (0, -1.25, -.45)); cx = mat('#d3122e', rug=.12, verniz=1)
    for n, s in ((s1, -1), (s2, 1)):
        caixa(cx, (.32, .5, 1.0), pai=n, chanfro=.07); [caixa(ouro(), (.34, .52, .07), (0, 0, z), pai=n, chanfro=.02) for z in (-.38, .38)]; capsula(r, (s * .12, .05, 0), (s * .3, .75, .35), .19, .21, pai=n); bola(r, .21, (s * .2, -.05, 0), pai=n)
        for k in range(5): (caixa(mat('#fffdf5', rug=.15, verniz=1), (.13, .06, .14), (0, -.27, -.3 + k * .15), pai=n, chanfro=.015) if s > 0 else bola(mat('#ffffff', rug=.15, verniz=1), .045, (0, -.26, -.28 + k * .14), pai=n))
    ab = lambda t: .5 + .3 * math.sin((t - .45) * TAU / .75 * .5 * 2) * suave(fase(t, .3, .6)); fol = [caixa(mat('#2a2030' if k % 2 else '#ffcf4a', rug=.4), (.1, .46 - .06 * (k % 2), .94 - .08 * (k % 2)), pai=no, chanfro=.02) for k in range(9)]
    anima(s1, lambda t: {'pos': (-ab(t) - .18, -1.25, -.45), 'rot': (0, .16 * math.sin(t * 8.4), 0)}); anima(s2, lambda t: {'pos': (ab(t) + .18, -1.25, -.45), 'rot': (0, -.16 * math.sin(t * 8.4), 0)}); [anima(o, lambda t, k=k: {'pos': (ab(t) * (k - 4) / 4, -1.25, -.45 + .05 * math.sin(t * 8.4) * (1 - ((k - 4) / 4) ** 2)), 'esc': (1.9 * ab(t), 1, 1), 'rot': (0, -.16 * math.sin(t * 8.4) * (k - 4) / 4, 0)}) for k, o in enumerate(fol)]
    bt = lambda t: abs(math.sin((t - .45) * TAU))
    anima(no, lambda t: {'pos': (1.05 * math.sin(t * TAU / 2) * suave(fase(t, .4, .9)), 0, .05 + .32 * bt(t) * (t > .3)), 'rot': (0, .17 * math.sin(t * TAU), .28 * math.sin(t * TAU / 2)), 'esc': [x * .98 * pop(t, 0, .4) * some(t, dur) for x in gel(.09 * (1 - bt(t)) ** 3)]}); notas([.45 + i * .25 for i in range(11)], semente=8, z0=-.9, espalha=3.7)

@wink
def careta():
    dur = 3.3; estudio(dur, contra=('#ff9fd0', '#8ad0ff')); no = nulo(); carinha(no, 1.6); pr = mat('#4a2208', rug=.3, verniz=.6)
    ol = nulo(no, (-.55, -1.4, .42)); bola(mat('#ffffff', rug=.08, verniz=1), .42, esc=(1, .5, 1.1), pai=ol); pu = nulo(ol, (.0, -.17, 0)); olho(pu, (0, 0, 0), .21, alto=1.05); anima(ol, lambda t: {'esc': 1 + .22 * sai(fase(t, 1.15, 1.25)) * (1 - fase(t, 2.1, 2.3))}); anima(pu, lambda t: {'pos': (.1 * math.cos(t * 9) if 1.2 < t < 2.1 else -.12 * math.sin(t * 3), -.17, .1 * math.sin(t * 9) if 1.2 < t < 2.1 else 0)})
    pi = nulo(no, (.58, -1.46, .4)); tubo(pr, [(-.34, .02, .16), (0, -.08, .02), (.3, .08, .02)], .075, pai=pi); tubo(pr, [(-.34, .02, -.16), (0, -.08, -.02), (.3, .08, -.02)], .075, pai=pi); [bochecha(no, na_esfera(1.6, s * 1.02, -.18), .28, '#ff5a4a', (0, 0, s * .7)) for s in (-1, 1)]; [tubo(pr, [(s * .85, -1.22, .98), (s * .55, -1.32, 1.12 + .05 * s), (s * .25, -1.45, 1.02)], .065, pai=no) for s in (-1, 1)]
    bola(mat('#5a0f1c', rug=.4), .62, (0, -1.38, -.5), esc=(1, .42, .55), pai=no); caixa(mat('#ffffff', rug=.15, verniz=1), (.8, .16, .17), (0, -1.6, -.27), pai=no, chanfro=.05); li = nulo(no, (0, -1.5, -.55)); massa(bala('#ff3d6e', '#ff6f92'), [*[((0, -.12 - .5 * u, .05 - .8 * u * u), .3 - .02 * u, (1, .55, .8)) for u in np.linspace(0, 1, 12)]], pai=li, voxel=.035); tubo(mat('#d61f50', rug=.3), [(0, -.3, .16), (0, -.62, -.1), (0, -.86, -.55)], .018, pai=li)
    lg = lambda t: sai(fase(t, 1.15, 1.28)) * (1 - entra(fase(t, 2.2, 2.4))); anima(li, lambda t: {'esc': (max(.02, lg(t)),) * 2 + (max(.02, lg(t) * (1 + .1 * math.sin(t * 70))),), 'rot': (0, .4 * math.sin(t * 32) * lg(t) * (t < 1.95), .2 * math.sin(t * 32) * lg(t) * (t < 1.95))})
    luva = bala('#ffffff', '#f0f4ff')
    for s in (-1, 1): m = nulo(no, (s * 1.75, -.15, .55)); massa(luva, [((0, 0, 0), .34, (1, .6, 1.05)), *dedo((-s * .1, 0, -.05), (-s * .5, -.05, .02), .14, .125), *[q for a, l in ((-.42, .82), (.04, .95), (.5, .92), (.98, .78)) for q in dedo((.2 * math.sin(s * a), 0, .2 * math.cos(a)), (l * math.sin(s * a), 0, l * math.cos(a)), .135, .125)]], pai=m, voxel=.026, alisa=4); anima(m, lambda t, s=s: {'esc': pop(t, 1.05, .25) * (1 - entra(fase(t, 2.3, 2.5))), 'rot': (0, s * .5 * math.sin(t * 24), 0)})
    anima(no, lambda t: {'pos': (0, 0, -4.4 + 1.75 * passa(fase(t, .1, .45), 1.2) + 2.65 * passa(fase(t, .85, 1.18), 1.5) - 5 * entra(fase(t, 2.6, 2.95), 2)), 'rot': (0, .12 * math.sin(t * 3) * (t < .85) + .16 * math.sin(t * 16) * (1.2 < t < 2.2), .35 * math.sin(t * 6) * (t < .85)), 'esc': gel(-.12 * tremor(t - .95, 3, 5))}); espirro([bola(mat('#9fdcff', rug=.02, vidro=.85, ior=1.33, verniz=1, emite=.2), .09)], 30, (0, -2.2, -.7), 1.2, (2, 6), 8, (.6, 1), leque=lambda R: Vector((R.gauss(0, 1), -.6, R.uniform(-.1, .8))), semente=2, atraso=.7)

@wink
def balada():
    dur = 3.9; T = 60 / 128; estudio(dur, contra=('#ff3dc0', '#3dd8ff'), ceu=.45); no = nulo(); pt = bala('#1c2233', '#39435f'); br = mat('#ffffff', rug=.35, verniz=.6, pele=.3); la = bala('#ff9a1f')
    massa(pt, [((0, 0, -.45), .95, (1, .92, 1.1)), ((0, 0, .62), .74, (1.05, .98, 1))], pai=no, voxel=.05, alisa=10); massa(br, [((0, -.3, -.5), .76, (.95, .85, 1.12)), ((-.24, -.42, .6), .37, (1, .82, 1.1)), ((.24, -.42, .6), .37, (1, .82, 1.1))], pai=no, voxel=.045, alisa=8); [bochecha(no, (s * .47, -.68, .38), .12) for s in (-1, 1)]
    cone(la, .17, .03, .3, (0, -.88, .45), rot=(math.pi / 2, 0, 0), esc=(1.2, .75, 1), pai=no); oc = nulo(no, (0, -.74, .72)); vi = mat('#141018', rug=.04, verniz=1, c2='#6a2bd0'); [chapa(vi, arredonda([(-.27, .15), (.27, .17), (.22, -.16), (-.18, -.17)], .12), .09, .03, pai=nulo(oc, (s * .29, 0, 0)), rot=(math.pi / 2, 0, 0)) for s in (-1, 1)]; caixa(vi, (.16, .07, .06), (0, 0, .08), pai=oc, chanfro=.02); anima(oc, lambda t: {'pos': (0, -.76, .74 + 1.6 * (1 - sai(fase(t, .5, .75)))), 'esc': 1 if t > .5 else 0})
    ar = [(.86 * math.cos(a), .0, .68 + .88 * math.sin(a)) for a in np.linspace(.15, math.pi - .15, 15)]; tubo(bala('#ff2f7d'), ar, .075, pai=no); [(cilindro(bala('#ff2f7d'), .28, .2, (s * .85, 0, .66), rot=(0, math.pi / 2, 0), pai=no, chanfro=.06), cilindro(luzente('#4affe0', 2.2), .14, .05, (s * .97, 0, .66), rot=(0, math.pi / 2, 0), pai=no, chanfro=.02)) for s in (-1, 1)]
    ph = lambda t: (t - .2) / T; g = lambda t: math.sin(ph(t) * math.pi)
    for s in (-1, 1): a = nulo(no, (s * .82, -.05, -.02)); massa(pt, dedo((0, 0, 0), (s * .28, -.05, -.85), .2, .12), pai=a, voxel=.04); anima(a, lambda t, s=s: {'rot': (0, -s * (1.5 + .95 * s * g(t)) * suave(fase(t, .4, .7)), 0)}); p = nulo(no, (s * .42, -.3, -1.5)); massa(la, [((0, 0, 0), .24, (1, 1.2, .45)), *[((x, -.25, 0), .12, (1, 1.2, .6)) for x in (-.14, 0, .14)]], pai=p, voxel=.035); anima(p, lambda t, s=s: {'pos': (s * .42, -.3, -1.5 + .3 * max(0, s * g(t))), 'rot': (-.4 * max(0, s * g(t)), 0, 0)})
    anima(no, lambda t: {'pos': (.4 * g(t) * suave(fase(t, .4, .8)), -.6, .12 + .16 * abs(math.cos(ph(t) * math.pi))), 'rot': (0, .16 * g(t), .3 * math.sin(ph(t) * math.pi / 2) + (TAU * suave(fase(t, 2.05, 2.55)))), 'esc': [x * 1.05 * pop(t, .1, .4) * some(t, dur) for x in gel(.07 * math.exp(-7 * ((t - .2) % T)))]})
    cs = ('#ff2fa8', '#2fd0ff', '#ffe02f', '#6bff4a', '#a84aff', '#ff7a2f')
    for i in range(6): s = -1 if i < 3 else 1; j = i % 3; f = feixe(cs[i], .05, .62, 8.5, 2.6, pos=(s * (3.9 - j * .5), 1.4, 2.7)); anima(f, lambda t, s=s, j=j, i=i: {'rot': (.15, s * (.25 + .38 * j + .42 * math.sin(ph(t) * math.pi / 2 + i)), 0), 'esc': (1, 1, 1) if t > .15 and int(ph(t) * 2 + i) % 3 and t < dur - .15 else 0})
    for s in (-1, 1):
        cx = nulo(); caixa(mat('#23242e', rug=.45), (1.15, .8, 2.2), pai=cx, chanfro=.09)
        for z, r_ in ((-.45, .43), (.55, .26)): rosca(luzente('#ff3dc0' if s < 0 else '#3dd8ff', 1.8), r_, .035, (0, -.42, z), rot=(math.pi / 2, 0, 0), pai=cx); q = nulo(cx, (0, -.4, z)); girar(mat('#4a4d5e', rug=.3, metal=.5), [(0, -.1), (r_ * .35, -.1), (r_ * .4, -.02), (r_ * .95, .1)], pai=q).rotation_euler = (-math.pi / 2, 0, 0); anima(q, lambda t: {'pos': (0, -.4 - .13 * math.exp(-9 * ((t - .2) % T)), z) if False else None or (0, -.42 - .12 * math.exp(-9 * ((t - .2) % T)), q.location.z)}) if False else None
        anima(cx, lambda t, s=s: {'pos': (s * 3.3, .4, -1.35 - 3 * (1 - passa(fase(t, 0, .4)))), 'rot': (0, 0, -s * .25), 'esc': [x * some(t, dur) for x in gel(.1 * math.exp(-8 * ((t - .2) % T)) * (t > .2))]})
    for i in range(-4, 5): m = mat(cs[i % 6], rug=.12, verniz=1, emite=.4); o = caixa(m, (.94, 1.7, .14), chanfro=.05); emissao(m, lambda t, i=i: .2 + 2.2 * math.exp(-5 * ((t - .2) % T)) * (int(ph(t)) % 3 == i % 3)); anima(o, lambda t, i=i: {'pos': (i * 1.0, -.5, -2.32 - 1.4 * (1 - passa(fase(t, abs(i) * .04, .35 + abs(i) * .04))) - 1.4 * entra(fase(t, dur - .3, dur)))})
    notas([.67 + i * T for i in range(6)], semente=3, z0=-.6, espalha=2.7)
