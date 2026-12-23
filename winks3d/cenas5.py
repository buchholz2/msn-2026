"""Os clássicos: as piadas dos 15 winks que vinham no MSN, refeitas do zero em 3D, com personagens nossos."""
from boneco import *
CENAS = {}
def wink(f): CENAS[f.__name__] = f; return f
Z = -2.1   # chão
def cabelo(b, c, mechas, voxel=.035): return massa(massinha(*c), [q for m in mechas for q in dedo(*m)], pai=b.c, voxel=voxel, alisa=4)
def bone(b, c, frente=-1):
    """Boné: frente = -1 aba para a câmera, 1 para trás."""
    n = nulo(b.c, (0, .02, 1.02)); n.rotation_euler = (-.12 * -frente, 0, 0); m = massinha(*c); girar(m, [(.9, 0), (.9, .12), (.82, .4), (.55, .64), (.2, .74), (0, .75)], pai=n); bola(bala(c[1]), .08, (0, 0, .76), pai=n)
    massa(m, [((x, frente * (.95 + .32 * (1 - (x / .62) ** 2)), .02 - .12 * abs(x) ** 2), .07, (1.6, 2.2, .7)) for x in np.linspace(-.58, .58, 15)] + [((x, frente * .82, .04), .1, (1.4, 1.6, .7)) for x in np.linspace(-.6, .6, 13)], pai=n, voxel=.03); return n

@wink
def dancarino():
    dur = 4.6; B = .46; estudio(dur, contra=('#38e0ff', '#ff4fd0'), ceu=.45); chao(Z); b = Boneco(('#b0683c', '#e2a26c'), ('#6a35ff', '#a06bff'), ('#2a2350', '#4a3f8a'), '#ffffff', sola='#ff3b8a')
    bone(b, ('#ff2f55', '#ff6a7c'), 1); fo = mat('#20222e', rug=.25, verniz=.8); rosa = luzente('#ff4fd0', 2.2); tubo(fo, [(.98 * math.cos(a), .04, .6 + 1.12 * math.sin(a)) for a in np.linspace(.1, math.pi - .1, 17)], .065, pai=b.c)
    for s in (-1, 1): cilindro(fo, .3, .2, (s * .98, .02, .62), rot=(0, math.pi / 2, 0), pai=b.c, chanfro=.06); rosca(rosa, .2, .03, (s * 1.09, .02, .62), rot=(0, math.pi / 2, 0), pai=b.c)
    arco(b.c, mat('#5a1420', rug=.4), (0, -.76, .34), .24, .15, .035); b.sobrancelhas('#2a1712', lambda t: (.06 * abs(math.sin(TAU * t / B)), -.1)); rosca(ouro(), .36, .045, (0, -.05, .82), rot=(.35, 0, 0), pai=b.q); chapa(ouro(), pts_estrela(.17, .085, 5, .02), .08, .025, pai=b.q, pos=(0, -.47, .5))
    def p(t):
        f = TAU * t / (2 * B); s = math.sin(f); bt = abs(math.sin(f)); giro = TAU * suave(fase(t, 2.35, 2.95)); pose = suave(fase(t, 3.35, 3.55)) * (1 - fase(t, dur - .3, dur)); anda = 1 - pose; robo = suave(fase(t, 1.35, 1.5)) * (1 - fase(t, 2.2, 2.35))
        d = {'pos': (.75 * math.sin(f / 2) * anda, 0, Z), 'rot': (0, 0, giro + .25 * s * anda), 'esc': [1.24 * x * pop(t, 0, .4) * some(t, dur) for x in gel(.05 * (1 - bt) * anda)], 'q': (.14 * s * anda, 0, .74 + .1 * bt * anda), 'qr': (-.08, .16 * s * anda + .3 * pose, .2 * s * anda), 'cr': (.12 * math.cos(2 * f) * anda, -.22 * s * anda - .25 * pose, .15 * s)}
        d['pe'] = (-.34 - .1 * max(0, s), -.1, .2 + .3 * max(0, -s) * anda); d['pd'] = (.34 + .1 * max(0, -s) + .35 * pose, -.1 - .2 * pose, .2 + .3 * max(0, s) * anda)
        a = V((-.62, -.5, .75 + .35 * s)), V((.62, -.5, .75 - .35 * s)); r = V((-.95, -.2, .62 + .38 * math.sin(f * 2))), V((.95, -.2, .62 - .38 * math.sin(f * 2))); q = V((-.55, -.45, .35)), V((.85, .05, 1.35))
        d['me'], d['md'] = (a[i].lerp(r[i], robo).lerp(q[i], pose) for i in (0, 1)); return d
    b.posar(p); cs = ('#38e0ff', '#ff4fd0', '#ffd23f', '#7a5cff', '#3dff9e')
    for i in range(9):   # barras do som, no ritmo
        x = (i - 4) * .92; m = mat(cs[i % 5], rug=.25, verniz=.8, emite=.9); o = caixa(m, (.62, .3, 1), pai=(n := nulo(pos=(x, 1.9, Z))), chanfro=.1); o.location = (0, 0, .5); anima(n, lambda t, i=i, x=x: {'pos': (x * 1.12, 1.9, Z), 'esc': (1, 1, max(.02, (.5 + 2.3 * abs(math.sin(TAU * t / B * .5 + i * .9)) * (.6 + .4 * math.sin(t * 3.1 + i * 2.2))) * suave(fase(t, .1 + .03 * i, .5 + .03 * i)) * some(t, dur, .35)))})
    for i, (x, c) in enumerate(((-3.6, '#38e0ff'), (-1.6, '#ff4fd0'), (1.6, '#ffd23f'), (3.6, '#7a5cff'))): fx = feixe(c, .12, 1.0, 6, 1.1, pos=(x, 2.6, 3)); anima(fx, lambda t, i=i: {'rot': (0, .5 * math.sin(t * 2.7 + i * 1.7), 0), 'esc': suave(fase(t, .1, .4)) * some(t, dur, .35)})
    notas([.5 + i * .33 for i in range(11)], semente=4, z0=-.6, espalha=3.6)

@wink
def bexigada():
    dur = 4.4; solta = 1.62; hit = 1.86; estudio(dur, contra=('#8ad8ff', '#ffc08a')); chao(Z); b = Boneco(('#eb9a6c', '#ffd2ac'), ('#35b24a', '#7be07a'), ('#8a5a32', '#b98050'), '#ff4d3d', manga=False, iris='#6b4a2a')
    cabelo(b, ('#7a3f1a', '#a85e2a'), [((s * .8, y, .98), (s * .93, y - .08, .58), .16, .05) for s in (-1, 1) for y in (-.28, -.02, .25)] + [((x, -.74 + .2 * abs(x), 1.1), (x * 1.25 + .06, -.84 + .32 * abs(x), .98), .1, .04) for x in (-.55, -.3, .05, .35, .6)] + [((x, .4, .85), (x * 1.1, .66, .3), .38, .22) for x in (-.5, 0, .5)]); bone(b, ('#ff9a1f', '#ffc04a'), 1)
    ri = lambda t: suave(fase(t, 2.5, 2.7)) * (1 - fase(t, 4.0, 4.2)); ar = arco(b.c, mat('#6a1a24', rug=.4), (.06, -.77, .33), .22, .13, .034, (0, .18, 0)); anima(ar, lambda t: {'esc': 1 if ri(t) < .1 else 0}); bo = bocona(b.c, (0, -.72, .36), .3, .38); anima(bo, lambda t: {'esc': (1, 1, .7 + .4 * abs(math.sin(t * 17))) if ri(t) >= .1 else 0}); b.sobrancelhas('#5a2c12', lambda t: (.05 * ri(t), .28 * (1 - ri(t))))
    for ol, pi in b.olhos: ol(lambda t: (-.35 * (t < 1.1), .15 * math.sin(t * 6) * (t < 1.1))); pi(lambda t: pisca(t, (.55,), max(.28 * (t < hit), .82 * ri(t))))
    joga = lambda t: .28 * max(0, math.sin(t * TAU / .42)) if .25 < t < 1.09 else 0
    def p(t):
        arma = suave(fase(t, 1.1, 1.42)); lanca = suave(fase(t, 1.5, solta + .06)); volta = suave(fase(t, 2.2, 2.5)); r = ri(t); md = V((.98, -.5, .5)).lerp(V((.75, .55, 1.25)), arma).lerp(V((.1, -.85, .75)), lanca).lerp(V((.35, -.62, .42)), volta)
        return {'pos': (.15, 0, Z), 'rot': (0, 0, -.55 * arma * (1 - lanca) + .35 * lanca * (1 - volta)), 'esc': [1.24 * x * pop(t, 0, .4) * some(t, dur) for x in gel(.04 * r * math.sin(t * 34))], 'q': (0, .1 * arma * (1 - lanca) - .16 * lanca * (1 - volta), .8 - .05 * arma), 'qr': (.18 * arma * (1 - lanca) - .38 * lanca * (1 - volta) + .2 * r, 0, 0), 'cr': (.22 * r, .08 * math.sin(t * 5), 0),
                'md': md, 'me': V((-.7, -.15, .1)).lerp(V((-.55, -.8, .75)), arma * (1 - volta)).lerp(V((-.3, -.6, .28)), volta), 'pd': (.28, .12 * arma - .3 * lanca * (1 - volta), .2), 'pe': (-.28, -.25 * arma * (1 - volta), .2)}
    b.posar(p); mz = mat('#1f86ff', rug=.07, verniz=1, pele=.25, c2='#7cc6ff', emite=.05); bx = nulo(); girar(mz, [(0, -.98), (.3, -.93), (.68, -.68), (.9, -.2), (.86, .2), (.64, .56), (.3, .84), (.1, .98), (.12, 1.05), (.2, 1.12), (.2, 1.15), (0, 1.13)], pai=bx); rosca(mz, .11, .045, (0, 0, .99), pai=bx)
    def mao(t):   # mão direita no mundo
        q = p(t); M = lambda r: Euler(r).to_matrix(); return V(q['pos']) + M(q['rot']) @ (V(q['q']) + M(q['qr']) @ V(q['md'])) * 1.24
    def voa(t):
        if t < solta: g = mao(t); return {'pos': g + V((0, -.12, .55 + joga(t))), 'rot': (0, .3 * math.sin(t * 9), 0), 'esc': [.62 * pop(t, .1, .35) * x for x in gel(-.1 * math.sin(t * TAU / .42) if t < 1.1 else 0)]}
        k = fase(t, solta, hit); g = mao(solta) + V((0, -.12, .55)); return {'pos': g.lerp(V((0, -8.2, .05)), k) + V((0, 0, .5 * math.sin(math.pi * k))), 'rot': (t * 9, 0, t * 5), 'esc': (.62, .62, .62) if t < hit else 0}
    anima(bx, voa); splash(hit, dur, 0.0); camera_treme(lambda t: .45 * math.exp(-8 * (t - hit)) if t > hit else 0)
def splash(hit, dur, x0=0, y=-6.4, m=None):
    """Água espatifada no vidro da tela: mancha com braços, gotas que escorrem e respingos."""
    C.scene.cycles.use_adaptive_sampling = False
    R = random.Random(12); ag = m or agua(); no = nulo(pos=(x0, y, 0)); pecas = [((R.gauss(0, .3), 0, R.gauss(0, .2)), R.uniform(.35, .55), (1, .5, 1)) for _ in range(9)]
    for i in range(17):
        a = TAU * i / 17 + R.uniform(-.12, .12); l = R.uniform(.85, 1.75); pecas += [((u * math.cos(a) * 1.25, 0, u * math.sin(a) * .85), mix(.2, .075, u / l), (1, .7, 1)) for u in np.linspace(.3, l, 30)] + [((l * math.cos(a) * 1.27, 0, l * math.sin(a) * .87), R.uniform(.1, .17), (1, .8, 1))]
    m = massa(ag, pecas, pai=no, voxel=.02, alisa=9); anima(m, lambda t: {'pos': (0, 0, -.9 * fase(t, hit + .35, hit + 1.5) ** 2), 'esc': (lambda s, k: (s * (1 - .25 * k), 1, s * (1 + .15 * k)))(max(0, passa(fase(t, hit, hit + .2), 1.3)) * (1 - entra(fase(t, hit + .75, hit + 1.45), 2)), fase(t, hit + .3, hit + 1.4)) if t > hit else 0})
    for i in range(26):
        x, z = R.uniform(-1.9, 1.9), R.uniform(-.5, 1.0); v = R.uniform(.35, 1.1); e = R.uniform(.05, .12); t0 = hit + R.uniform(.05, .5); g = massa(ag, [((0, 0, 0), 1, (1, .4, 1.1)), *[((0, 0, .7 + .5 * k), .75 * (1 - k / 7), (1, .4, 1)) for k in range(6)]], pai=no, voxel=.14); anima(g, lambda t, x=x, z=z, v=v, e=e, t0=t0: {'pos': (x, .02, z - v * max(0, t - t0 - .15) ** 1.35), 'esc': [e * pop(t, t0, .2) * (1 - entra(fase(t, t0 + 1.0, t0 + 1.9))) * q for q in (1, 1, 1 + .8 * fase(t, t0, t0 + .8))]})
    ms = [bola(ag, .1, seg=28), bola(ag, .06, seg=20)]; espirro(ms, 60, (x0, y - .2, 0), hit, (2.5, 6.5), 9, (.5, .95), leque=lambda R: V((R.gauss(0, 1), R.uniform(-.2, .3), R.gauss(.25, .8))), semente=4, espalha=.5)

@wink
def casquinha():
    dur = 4.8; cai, bate = 1.55, 1.98; estudio(dur, contra=('#ffb0d8', '#8ad8ff')); chao(Z); b = Boneco(('#8d5230', '#c78a58'), ('#ffcf2e', '#ffe680'), ('#ff5fa0', '#ff9ac6'), '#6a4dff', manga=False, iris='#4a2c18', olho_r=.26); pr = ('#241512', '#4a2c22')
    cabelo(b, pr, [((x, .1, 1.35), (x * 1.2, -.55, 1.42 - .25 * abs(x)), .42, .2) for x in np.linspace(-.6, .6, 5)] + [((x, .3, 1.0), (x, .6, .4), .5, .3) for x in (-.45, 0, .45)]); [(massa(massinha(*pr), [((s * 1.12, .1, 1.3), .34), ((s * 1.3, .05, 1.12), .3), ((s * 1.22, .15, 1.48), .26)], pai=b.c, voxel=.035), rosca(bala('#6a4dff'), .14, .07, (s * .86, .1, 1.32), rot=(0, 1.2, 0), pai=b.c)) for s in (-1, 1)]
    chora = lambda t: suave(fase(t, 2.75, 3.0)) * (1 - fase(t, dur - .3, dur)); treme = lambda t: suave(fase(t, 2.3, 2.45)) * (1 - suave(fase(t, 2.7, 2.85))); feliz = arco(b.c, mat('#6a1a24', rug=.4), (0, -.78, .34), .2, .12, .034); anima(feliz, lambda t: {'esc': 1 if t < cai else 0}); tr = arco(b.c, mat('#6a1a24', rug=.4), (0, -.78, .24), .17, .1, .034, (0, math.pi, 0)); anima(tr, lambda t: {'pos': (.02 * math.sin(t * 60) * treme(t), -.78, .24), 'esc': 1 if cai <= t < 2.78 else 0}); bo = bocona(b.c, (0, -.7, .42), .34, .46); anima(bo, lambda t: {'esc': (1, 1, .8 + .25 * abs(math.sin(t * 9))) if t >= 2.78 else 0}); b.sobrancelhas('#1c100c', lambda t: (.1 * fase(t, cai, cai + .1) - .06 * chora(t), -.42 * suave(fase(t, cai, cai + .2))))
    for ol, pi in b.olhos: ol(lambda t: (.45, -.1) if t < cai else (.62, -.75) if t < 2.4 else (0, 0)); pi(lambda t: pisca(t, (.5, 2.35), .95 * chora(t)))
    def p(t):
        lambe = suave(fase(t, .55, .8)) * (1 - suave(fase(t, 1.2, 1.4))); ch = chora(t); return {'pos': (-.55, 0, Z), 'rot': (0, 0, .12 + .06 * math.sin(t * 3)), 'esc': 1.34 * pop(t, 0, .4) * some(t, dur), 'q': (0, 0, .36), 'qr': (.1 * ch, .06 * lambe, 0), 'cr': (.28 * ch - .1 * lambe + .1 * fase(t, cai, cai + .3) * (1 - ch), .16 * lambe + .1 * math.sin(t * 20) * ch, -.32 * lambe - .3 * fase(t, cai, cai + .2) * (1 - fase(t, 2.3, 2.5))),
                'md': V((.72, -.62, .5)).lerp(V((.5, -.95, .72)), lambe).lerp(V((.86, -.35, .22)), ch), 'me': V((-.62, -.4, -.05)).lerp(V((-.75, -.35, .95 + .12 * math.sin(t * 18))), ch), 'pe': (-.42, -.82, .22 + .2 * ch * max(0, math.sin(t * 16))), 'pd': (.42, -.82, .22 + .2 * ch * max(0, -math.sin(t * 16))), 'gpe': (-1.0, 0, -.2), 'gpd': (-1.0, 0, .2)}
    b.posar(p, (0, -.3, 1)); no = nulo(b.maos[1], (0, -.05, -.16)); c = nulo()
    def mao(t): q = p(t); M = lambda r: Euler(r).to_matrix(); return V(q['pos']) + M(q['rot']) @ (V(q['q']) + M(q['qr']) @ V(q['md'])) * 1.34
    girar(mat('#d98a3a', rug=.55, relevo=.5, escala=14, c2='#f0b060'), [(0, -.62), (.05, -.6), (.3, .12), (.33, .2), (.27, .22), (0, .16)], pai=c); tomba = lambda t: .1 + .55 * suave(fase(t, 1.25, 1.55)) * (1 - .3 * fase(t, 2, 2.4)); anima(c, lambda t: {'pos': mao(t) + V((.02, -.22, .16)), 'rot': (0, tomba(t), 0), 'esc': 1.05 * pop(t, .05, .4) * some(t, dur)})
    so = bala('#ff7fb8', '#ffc2de'); s = nulo(); massa(so, [((0, 0, 0), .42), *[((.4 * math.cos(a), .4 * math.sin(a), -.2), .12) for a in np.linspace(0, TAU, 11)[:-1]]], pai=s, voxel=.028); bola(bala('#e0102f'), .12, (.05, -.05, .47), pai=s); R = random.Random(2); [capsula(bala(('#ffd23f', '#3d8bff', '#2fd27a', '#ffffff')[i % 4]), V(d) * .415, V(d) * .415 + V((R.uniform(-.06, .06), R.uniform(-.06, .06), .05)), .02, pai=s) for i in range(20) for d in [V((R.gauss(0, 1), -abs(R.gauss(0, 1)), R.uniform(.1, 1.2))).normalized()]]
    topo = lambda t: mao(t) + V((.02, -.22, .16)) + Euler((0, tomba(t), 0)).to_matrix() @ V((0, 0, .47))
    def bola_s(t):
        if t < cai: return {'pos': topo(t), 'rot': (0, tomba(t), 0), 'esc': 1.05 * pop(t, .05, .4)}
        k = fase(t, cai, bate); g = topo(cai); am = suave(fase(t, bate, bate + .12)); return {'pos': (g.x + .5 * k, g.y - .15 * k, mix(g.z, Z + .3, k * k) - .1 * am), 'rot': (0, tomba(cai) + 1.1 * k - 1.65 * am, 0), 'esc': [1.05 * some(t, dur) * q for q in (1 + .32 * am, 1 + .32 * am, 1 - .42 * am)]}
    anima(s, bola_s); g = topo(cai); po = massa(so, [((0, 0, 0), .5, (1.2, 1, .12)), *[((.55 * math.cos(a) * 1.25, .5 * math.sin(a), 0), .17, (1, 1, .3)) for a in np.linspace(0, TAU, 9)[:-1]]], voxel=.035); anima(po, lambda t: {'pos': (g.x + .5, g.y - .15, Z + .03), 'esc': (lambda k: (k, k, 1 if k > 0 else 0))(1.2 * passa(fase(t, bate, bate + .25)) * some(t, dur) if t > bate else 0)}); espirro([bola(so, .07, seg=20)], 22, (g.x + .5, g.y - .15, Z + .1), bate, (1.5, 4), 9, (.5, .8), leque=lambda R: V((R.gauss(0, 1), R.gauss(0, .6), R.uniform(.5, 1.6))), semente=3)
    la = agua(); ms = [bola(la, .1, seg=24), bola(la, .07, seg=20)]; [espirro(ms if k < 0 else [bola(la, .1, seg=24), bola(la, .07, seg=20)], 60, (-.55 + k * .5, -1.45, .22), 2.9, (2.8, 4.4), 8, (.7, 1.0), leque=lambda R, k=k: V((k * R.uniform(.55, .95), R.uniform(-.35, .1), R.uniform(.7, 1.1))), semente=6 + k, atraso=1.4, espalha=.06) for k in (-1, 1)]

@wink
def roqueiro():
    dur = 4.6; est = (.55, .8, 1.05, 1.42); hits = (2.32, 3.0); estudio(dur, contra=('#ff5a3c', '#7dff5a'), ceu=.45); chao(Z); b = Boneco(('#e6a07a', '#ffd6b8'), ('#1b1b24', '#3a3a48'), ('#39445e', '#5a6a8e'), '#d8232f', iris='#5a5a5a', sola='#f2f2f2')
    mo = ('#10c24a', '#b4ff3a'); m = bala(*mo); massa(m, [q for i, a in enumerate(np.linspace(.75, 2.6, 9)) for q in dedo((0, -.72 * math.cos(a), .82 + .72 * math.sin(a)), (0, -(1.2 + .1 * (i % 2)) * math.cos(a), .82 + (1.34 + .12 * (i % 2)) * math.sin(a)), .17, .05)], pai=b.c, voxel=.032, alisa=4)
    [chapa(luzente('#e8ff5a', .8), [(-.36 + .12 * i, .1 if i % 2 else -.02) for i in range(7)] + [(.36 - .12 * i, .0 if i % 2 else -.12) for i in range(7)], .03, .008, pai=b.q, pos=(0, -.45, .42))]; [cone(prata(), .045, .008, .1, (s * (.3 + .1 * k), -.02, .79 - .05 * k), rot=(0, s * .5, 0), pai=b.q, seg=16) for s in (-1, 1) for k in range(2)]; rosca(ouro(), .07, .018, (.98, 0, .45), rot=(math.pi / 2, 0, 0), pai=b.c)
    grita = lambda t: max(suave(fase(t, 1.75, 1.95)) * (1 - fase(t, dur - .3, dur)), .0); de = nulo(b.c, (0, -.74, .3)); caixa(mat('#ffffff', rug=.15, verniz=1), (.42, .08, .14), pai=de, chanfro=.03); [caixa(mat('#5a1420'), (.012, .09, .14), (x, -.002, 0), pai=de, chanfro=0) for x in (-.12, -.04, .04, .12)]; caixa(mat('#5a1420'), (.46, .06, .19), (0, .02, 0), pai=de, chanfro=.05); anima(de, lambda t: {'esc': 1 if grita(t) < .3 else 0}); bo = bocona(b.c, (0, -.7, .4), .34, .52); anima(bo, lambda t: {'esc': (1, 1, .85 + .2 * math.sin(t * 40)) if grita(t) >= .3 else 0}); b.sobrancelhas('#0c7a30', lambda t: (-.1, .55))
    for ol, pi in b.olhos: pi(lambda t: pisca(t, (1.3,), .3 * (1 - grita(t))))
    J = lambda t: sum(tremor(t - k, 5, 8) for k in est)
    def alto(t): return max(suave(fase(t, 1.72, 2.05)) * (1 - entra(fase(t, 2.14, hits[0]), 2)), suave(fase(t, 2.5, 2.78)) * (1 - entra(fase(t, 2.84, hits[1]), 2)))
    def baixo(t): return entra(fase(t, 2.14, hits[0]), 2) * (1 - suave(fase(t, 2.5, 2.78))) + entra(fase(t, 2.84, hits[1]), 2) * (1 - suave(fase(t, 3.35, 3.65)))
    fim = lambda t: suave(fase(t, 3.35, 3.65))
    # A guitarra manda; as mãos seguem os pontos dela.  (pos, giro no plano da tela) no espaço do tronco
    def gt(t):
        a, bx = alto(t), baixo(t); p0, r0 = V((.1, -.62, .12)), -.42 + .1 * J(t); pa, ra = V((-.1, -.35, 1.75)), -1.9; pb, rb = V((.2, -1.25, -.1)), 1.12
        if t < 1.72: return p0 + V((0, 0, .04 * J(t))), r0
        if t < 2.14 or 2.5 < t < 2.84: k = a; q0, s0 = (p0, r0) if t < 2.3 else (pb, rb); return q0.lerp(pa, k), mix(s0, ra, k)
        return pa.lerp(pb, bx if t < 3.35 else 1), mix(ra, rb, bx if t < 3.35 else 1)
    E = .5; pt = lambda t, x: gt(t)[0] + Euler((0, gt(t)[1], 0)).to_matrix() @ V((x * E, -.02, 0))
    def p(t):
        a, bx, f = alto(t), baixo(t), fim(t); seg = 1 - suave(fase(t, 3.3, 3.45)); hb = abs(math.sin(TAU * t / .5)) if t < 1.7 else 0
        return {'pos': (-.35, .25, Z + .35 * a * (1 - bx)), 'rot': (0, 0, .15 * math.sin(t * 2)), 'esc': [1.06 * x * pop(t, 0, .4) * some(t, dur) for x in gel(.07 * bx)], 'q': (0, .05, .8 - .14 * bx), 'qr': (.3 * a - .52 * bx - .05, .06 * math.sin(t * 6), 0), 'cr': (-.32 * hb + .18 * a + .1 * f, .12 * math.sin(t * 12) * (t < 1.7), 0),
                'me': pt(t, -.75).lerp(V((-.8, -.2, 1.35 + .06 * math.sin(t * 20))), f) + V((0, -.12, .16 * J(t))) * (t < 1.7), 'md': pt(t, 1.6).lerp(V((.8, -.2, 1.35 - .06 * math.sin(t * 20))), f), 'pe': (-.42, -.05, .2 + .1 * a), 'pd': (.42, -.05 + .1 * a, .2 + .1 * a)}
    b.posar(p); g = nulo(b.q); corpo = nulo(g); corpo.scale = (E,) * 3; guitarra(corpo); quebrou = hits[1]
    anima(g, lambda t: {'pos': gt(t)[0], 'rot': (0, gt(t)[1], .0), 'esc': 1 if t < quebrou else 0})
    # Depois da pancada: corpo e braço da guitarra voam cada um para um lado.
    for lado in (0, 1):
        n = nulo(); m_ = nulo(n); m_.scale = (E * 1.2,) * 3; guitarra(m_); filhos = [o for o in bpy.data.objects if o.parent == m_]
        for o in filhos:
            C.view_layer.update(); xs = [(o.matrix_basis @ V(c)).x for c in o.bound_box]; meio = sum(xs) / 8
            if (meio > .45) != bool(lado): o.hide_render = True
        m_.location = (-1.0 * lado, 0, 0); s = 1 if lado else -1
        anima(n, lambda t, s=s, lado=lado: (lambda q: {'pos': (.2 + s * (.7 + 2.6 * q), -1.2 - .4 * q, Z + .5 + 4.2 * q - 5.6 * q * q if Z + .5 + 4.2 * q - 5.6 * q * q > Z + .25 else Z + .25), 'rot': (0, s * 8.2 * min(q, .8), s * .4 * min(q, .8)), 'esc': some(t, dur) if t >= quebrou else 0})(max(0, t - quebrou)))
    for i, h in enumerate(hits): faiscas(50 + 50 * i, (.45, -1.3, Z + .15), h, forca=(3, 10), dur=(.4, 1.0), semente=3 + i, leque=lambda R: V((R.gauss(0, 1), R.gauss(0, .5), R.uniform(.2, 1.5)))); bolas_fumaca([((.45 + .3 * math.cos(a), -1.2, Z + .1), (2.4 * math.cos(a), -.5, .9 + .5 * math.sin(a * 3)), h, .3 + .1 * i, .8) for a in np.linspace(0, TAU, 9)[:-1]])
    es = [estrela(mat(c, rug=.2, verniz=1, emite=.6), 1, res=45) for c in ('#ffd21f', '#ff3b3b', '#ffffff')]; espirro(es, 24, (.45, -1.2, Z + .3), hits[1], (4, 9), 8, (.9, 1.3), tam=(.12, .3), semente=2); rm = [raio(mat(c, rug=.2, verniz=1, emite=1.1)) for c in ('#d8ff3a', '#ff7a1a')]
    for k, t0 in enumerate(est):
        for s in (-1, 1): o = copia(rm[k % 2]); x = s * (2.3 + .35 * k); z = (1.0, .1, .8, -.3)[k]; anima(o, lambda t, t0=t0, x=x, z=z, s=s: {'pos': (x, .8, z), 'rot': (0, s * -.35, .3 * s), 'esc': .8 * pop(t, t0, .12) * (1 - entra(fase(t, t0 + .18, t0 + .38)))})
    for o in rm: o.hide_render = True
    camera_treme(lambda t: sum((.7, 1.1)[i] * math.exp(-6 * (t - h)) for i, h in enumerate(hits) if t > h))

@wink
def et():
    dur = 5.0; abre, fecha = 1.05, 3.55; estudio(dur, contra=('#7dffb0', '#8a7bff'), ceu=.45); chao(Z); n = nulo(); cz = mat('#c8d2ea', rug=.16, metal=.85, c2='#f4f7ff'); rx = bala('#6a3cff', '#a98bff')
    girar(cz, [(0, -.5), (.7, -.48), (1.5, -.2), (2.05, .02), (2.1, .1), (2.0, .17), (1.35, .36), (1.1, .4), (1.05, .3), (0, .26)], pai=n); rosca(rx, 1.2, .1, (0, 0, .38), pai=n); rosca(rx, 2.04, .075, (0, 0, .09), pai=n)
    for i in range(14):
        a = TAU * i / 14; m = mat(('#ffe14a', '#ff5fa8', '#4affc0')[i % 3], emite=3); bola(m, .11, (1.72 * math.cos(a), 1.72 * math.sin(a), .245), esc=(1, 1, .7), pai=n, seg=24); emissao(m, lambda t, i=i: 1.2 + 5 * max(0, math.sin(t * 9 - i * TAU / 7)))
    for a in (.5, 2.6, 4.2, 5.7): p = nulo(n, (.95 * math.cos(a), .95 * math.sin(a), -.42)); tubo(cz, [(0, 0, .1), (.22 * math.cos(a), .22 * math.sin(a), -.3), (.3 * math.cos(a), .3 * math.sin(a), -.62)], .06, pai=p); bola(rx, .13, (.3 * math.cos(a), .3 * math.sin(a), -.68), esc=(1.2, 1.2, .6), pai=p); anima(p, lambda t: {'esc': (1, 1, max(.01, passa(fase(t, .5, .8)) * (1 - fase(t, 4.05, 4.2))))})
    tampa = nulo(n, (0, 1.12, .4)); do = mat('#d8f2ff', rug=.02, verniz=1, alfa=.16, borda=.9); girar(do, [(1.12, 0), (1.12, .1), (1.02, .62), (.72, 1.05), (.3, 1.26), (0, 1.3)], pai=tampa, pos=(0, -1.12, 0)); rosca(cz, 1.12, .06, (0, -1.12, .0), pai=tampa); anima(tampa, lambda t: {'rot': (-1.75 * passa(fase(t, abre, abre + .4), 1.2) * (1 - suave(fase(t, fecha, fecha + .3))), 0, 0)})
    pl = bala('#35c23c', '#b0f04a'); al = nulo(n, (0, 0, .3)); h = nulo(al, (0, 0, .72)); massa(pl, [((0, 0, .02 + .09 * k), mix(.34, .2, k / 6)) for k in range(7)], pai=al, voxel=.03)
    massa(pl, [((0, 0, .5), .72, (1.12, .92, .9)), ((0, -.05, .22), .5, (1.15, .95, .8)), *dedo((0, 0, 1.05), (.06, 0, 1.45), .07, .05), ((.07, 0, 1.55), .13)], pai=h, voxel=.032, alisa=8); olhar, piscar = olhao(h, (0, -.52, .66), .37, '#ff7a1f', pl, alto=1.08); [bochecha(h, (s * .56, -.52, .24), .13, '#ff9a6a', (0, 0, s * .6)) for s in (-1, 1)]
    boca = bocona(h, (0, -.6, .19), .27, .32); fala = lambda t: abs(math.sin(t * 13)) * abs(math.sin(t * 5.3 + 1)) if 1.5 < t < 3.4 else 0; anima(boca, lambda t: {'esc': (1.0, 1, .35 + .85 * fala(t))}); olhar(lambda t: (.7 * math.sin(t * 2.6), -.1)); piscar(lambda t: pisca(t, (1.75, 2.7, 3.2)))
    G = lambda t: suave(fase(t, 1.35, 1.6)) * (1 - suave(fase(t, 3.3, 3.5)))
    for s in (-1, 1):
        mao = nulo(); massa(pl, [((0, 0, -.06), .12), *[q for x in (-.13, 0, .13) for q in dedo((x * .5, 0, -.1), (x * 1.25, -.02, -.29), .05, .065, 6)]], pai=mao, voxel=.022); membro(pl, pl, al, .46, .46, .085, .075, lambda t, s=s: V((s * .27, -.02, .45)), lambda t, s=s: V((s * .42, -.42, .3)).lerp(V((s * (1.12 + .1 * math.sin(t * 7)), -.35, .85 + .35 * math.sin(t * 6.5 + (s > 0) * 2.4))), G(t)), (0, .3, -1), mao)
    anima(al, lambda t: {'pos': (0, 0, -.2 + .75 * passa(fase(t, abre + .2, abre + .5)) * (1 - suave(fase(t, 3.35, 3.6)))), 'esc': [.92 * q for q in gel(.05 * math.sin(t * 13) * G(t))]}); anima(h, lambda t: {'pos': (0, 0, .72), 'rot': (.08 * math.sin(t * 6), .14 * math.sin(t * 3.1) * G(t), .3 * math.sin(t * 2.6) * G(t))})
    def voa(t):
        ch = quica(fase(t, .02, .95)); vai = entra(fase(t, 4.1, dur), 2.4); return {'pos': (mix(-3.4, 0, sai(fase(t, .02, .8))) + 4.2 * vai, 0, mix(4.2, Z + 1.12, ch) + 6.5 * vai - .18 * suave(fase(t, 3.95, 4.12)) * (1 - fase(t, 4.12, 4.2))), 'rot': (-.2 + .1 * vai, (.32 * (1 - sai(fase(t, .1, .9)))) - .5 * vai + .05 * math.sin(t * 5) * G(t), .16 * math.sin(t * 1.5)), 'esc': [1.0 * q for q in gel(.12 * math.exp(-9 * abs(t - .4)) if t > .36 else 0)]}
    anima(n, voa); bolas_fumaca([((1.2 * math.cos(a), .9 * math.sin(a), Z + .1), (3.2 * math.cos(a), 1.6 * math.sin(a), .5), t0, .3 + .08 * math.sin(a * 5), .8) for t0 in (.36, 4.12) for a in np.linspace(0, TAU, 15)[:-1]]); camera_treme(lambda t: .45 * math.exp(-9 * (t - .36)) if t > .36 else 0); brilhos([((x, 1.5, z), t0, .3) for x, z, t0 in ((-2.9, 1.3, 1.3), (2.8, 1.0, 1.7), (-2.4, -.3, 2.3), (3.0, -.6, 2.8), (2.2, 1.9, 3.1))], '#b8ffd8')

@wink
def sorriso():
    dur = 4.4; estudio(dur, contra=('#ffd08a', '#ff9fd0')); no = nulo(); R_ = 1.55; carinha(no, R_); pr = mat('#3a1a06', rug=.2, verniz=.8); ol = []
    for s in (-1, 1): e = nulo(no, na_esfera(R_, s * .5, .45, -.03)); e.rotation_euler = (-.28, 0, s * .32); olho(e, (0, 0, 0), .22, alto=1.75); ol.append(e); bochecha(no, na_esfera(R_, s * .98, -.12, -.02), .27, '#ff6a3c', (0, 0, s * .68))
    fz = [tubo(pr, [(-.3, .06, 0), (-.16, -.03, .17), (0, -.06, .22), (.16, -.03, .17), (.3, .06, 0)], .07, pai=nulo(no, na_esfera(R_, s * .52, .4, .02))) for s in (-1, 1)]; ri = lambda t: suave(fase(t, 1.3, 1.45)) * (1 - fase(t, 2.95, 3.05)) + suave(fase(t, 3.65, 3.75)); pk = lambda t: sai(fase(t, 3.02, 3.12)) * (1 - fase(t, 3.48, 3.6))
    for i, (s, e) in enumerate(zip((-1, 1), ol)): r0 = e.rotation_euler[:]; anima(e, lambda t, r0=r0, i=i: {'rot': r0, 'esc': 0 if ri(t) > .5 or (i and pk(t) > .5) else (1, 1, max(.08, 1 - pisca(t, (.95,))))}); anima(fz[i], lambda t, i=i: {'esc': 1 if ri(t) > .5 or (i and pk(t) > .5) else 0})
    bo = nulo(no, (0, -1.49, -.36)); bo.rotation_euler = (.25, 0, 0); b = bocona(bo, (0, 0, 0), .74, .78); anima(b, lambda t: {'esc': (mix(.72, 1.08, max(ri(t), .5)), 1, mix(.75, 1.05, max(ri(t), .4)) + .06 * math.sin(t * 30) * ri(t))}); lb = lambda t: suave(fase(t, 1.75, 1.95)) * (1 - suave(fase(t, 2.65, 2.85)))
    li = nulo(no); massa(bala('#ff3d68', '#ff8fa8'), [((0, y, z), r, (1, .6, 1)) for y, z, r in ((.1, -.02, .17), (0, .03, .2), (-.08, .1, .21), (-.1, .19, .2), (-.08, .27, .17))], pai=li, voxel=.022)
    def ling(t): u = fase(t, 1.9, 2.7); a = mix(math.pi * 1.06, -.06 * math.pi, suave(u)); x, z = .72 * math.cos(a), -.42 + .34 * max(0, math.sin(a)); return {'pos': (x, -math.sqrt(max(.2, R_ * R_ - x * x - z * z)) - .1, z), 'rot': (0, -math.cos(a) * -.9, x * .5), 'esc': 1.1 * lb(t)}
    anima(li, ling); so = tubo(pr, [(-.22, 0, 0), (0, -.05, .07), (.22, 0, 0)], .055, pai=(sb := nulo(no, na_esfera(R_, .5, .95, .02)))); anima(sb, lambda t: {'pos': V(na_esfera(R_, .5, .95, .02)) + V((0, 0, .1 * pk(t))), 'esc': pk(t)})
    pulos = ((.0, .62), (.62, 1.18), (1.18, 1.55))
    def p(t):
        z, k = 0, 0
        if t < .62: u = fase(t, 0, .62); z = -4.4 + 4.4 * passa(u, 1.6); k = -.16 * (1 - u)
        elif t < 1.3: u = fase(t, .72, 1.22); z = .62 * math.sin(math.pi * u); k = .17 * math.sin(math.pi * fase(t, .58, .76)) + .14 * math.sin(math.pi * fase(t, 1.2, 1.36)) - .08 * math.sin(math.pi * u)
        else: k = .14 * math.sin(math.pi * fase(t, 1.2, 1.36)) + .025 * math.sin(t * 28) * ri(t)
        q = fase(t, 3.62, 3.85); z += .28 * math.sin(math.pi * q) - 5 * entra(fase(t, 3.88, dur), 2); return {'pos': (0, 0, z), 'rot': (-.12 * pk(t) + .06 * math.sin(t * 14) * ri(t), .14 * math.sin(t * 3) * (t > 1.3) + .2 * pk(t), .12 * math.sin(t * 2)), 'esc': [q_ * 1.12 for q_ in gel(k)]}
    anima(no, p); brilhos([((x, -.5, z), t0, .32) for x, z, t0 in ((1.75, .9, 3.1), (2.3, .45, 3.2), (1.95, 1.5, 3.28))]); es = [estrela(mat(c, rug=.2, verniz=1, emite=.5), 1, res=45) for c in ('#ffd21f', '#ffffff', '#ff8a5a')]; espirro(es, 12, (1.1, -1.4, .5), 3.08, (3, 6), 6, (.6, 1.0), tam=(.09, .2), leque=lambda R: V((R.uniform(.3, 1.4), -.3, R.uniform(-.2, 1))), semente=9)

@wink
def gargalhada():
    dur = 4.6; estudio(dur, contra=('#ffb0d8', '#ffd98a')); chao(Z); b = Boneco(('#f0a57c', '#ffd9bc'), ('#19b8a6', '#6ae6d2'), ('#ff5b4a', '#ff8f7a'), '#ffffff', sola='#19b8a6', iris='#3f7fd6'); rv = ('#c2401a', '#f07a2e')
    cabelo(b, rv, [((x, -.1, 1.38), (x * 1.35, -.72 + .25 * abs(x), 1.2 - .2 * abs(x)), .36, .12) for x in np.linspace(-.6, .6, 6)] + [((x, .3, 1.05), (x, .62, .45), .52, .34) for x in (-.42, 0, .42)]); rb = nulo(b.c, (.34, .2, 1.42)); massa(massinha(*rv), [((.02 + .1 * k, 0, .1 + .13 * k - .017 * k * k), .12 + .17 * math.sin(math.pi * min(1, k / 12) ** .8)) for k in range(12)], pai=rb, voxel=.035); rosca(bala('#19b8a6'), .15, .075, (.05, 0, .12), rot=(0, .6, 0), pai=rb); anima(rb, lambda t: {'rot': (.5 * math.sin(t * 17), .25 * math.sin(t * 12), 0)})
    bo = bocona(b.c, (0, -.68, .46), .46, .62); B = 5.2; ha = lambda t: abs(math.sin(t * math.pi * B)); anima(bo, lambda t: {'esc': (1 + .06 * ha(t), 1, .72 + .4 * ha(t))}); pr = mat('#5a2410', rug=.4); b.sobrancelhas('#8a2e10', lambda t: (.07 + .05 * ha(t), -.15))
    for k, (o, pi) in enumerate(b.olhos): pi(lambda t: 1)
    [tubo(pr, [(-.2, .05, -.06), (-.1, -.04, .05), (0, -.07, .09), (.1, -.04, .05), (.2, .05, -.06)], .042, pai=nulo(b.c, (s * .33, -.99, .74))) for s in (-1, 1)]
    rola = lambda t: suave(fase(t, .55, .95)) * (1 - suave(fase(t, 3.75, 4.05)))
    def p(t):
        r, h = rola(t), ha(t); ch = math.sin(t * 15); return {'pos': (mix(0, .95, r), 0, Z + .32 * r + .05 * h * r), 'rot': (.0, mix(0, -1.36, r) + .06 * ch * r, .32 * r + .1 * math.sin(t * 3) * r), 'esc': [1.18 * q * pop(t, 0, .4) * some(t, dur) for q in gel(.05 * (h - .5))], 'q': (0, 0, .8), 'qr': (mix(.3 * h + .1, -.05 + .16 * h, r), 0, 0), 'cr': (mix(-.35 * h, -.3 - .2 * h, r), .08 * ch, .1 * ch),
                'me': V((-.26, -.5, .22 + .05 * h)), 'md': V((.26, -.5, .3 - .05 * h)).lerp(V((.75, -.3, .62 + .4 * max(0, ch))), r), 'pe': V((-.24, 0, .2)).lerp(V((-.3 - .1 * ch, -.55 - .35 * ch, .42 + .25 * ch)), r), 'pd': V((.24, 0, .2)).lerp(V((.3 - .1 * ch, -.55 + .35 * ch, .42 - .25 * ch)), r)}
    b.posar(p, (0, -1, .5)); la = agua(); [espirro([bola(la, .09, seg=24), bola(la, .06, seg=20)], 24, (-.55 + k * .3, -1.0, -.65), 1.05, (2.5, 4), 9, (.6, .9), leque=lambda R, k=k: V((R.uniform(-.8, .3), -.3, R.uniform(.7, 1.2) * (1 if k > 0 else -.1))), semente=8 + k, atraso=2.4, espalha=.05) for k in (-1, 1)]
    R = random.Random(6)
    for i in range(12):   # HA HA HA
        t0 = .35 + i * .3; s = -1 if i % 2 else 1; x, z = s * R.uniform(1.9, 3.4), R.uniform(-.1, 1.3); o = nulo(); texto(bala(('#ff4f8a', '#ffb31f', '#19b8a6', '#6a5cff')[i % 4]), 'HA', 1.05, .3, .07, pai=o); g = R.uniform(-.35, .35); anima(o, lambda t, t0=t0, x=x, z=z, g=g: {'pos': (x, .7, z + .55 * (t - t0)), 'rot': (0, g + .12 * math.sin(t * 16), -.2 * (x > 0) + .2 * (x < 0)), 'esc': (.85 + .4 * abs(g)) * pop(t, t0, .22) * (1 - entra(fase(t, t0 + .75, t0 + 1.05)))})

@wink
def paixao():
    dur = 4.6; fim = 1.75; estudio(dur, contra=('#ff9fd8', '#ffb0a0'), ceu=.5); E = 1.55; pc = [V((x * E, 0, y * E)) for x, y in pts_coracao(1, 120)]; topo = max(range(120), key=lambda i: (-abs(pc[i].x) * 4 + pc[i].z)); N = 60; dirs = [[pc[(topo + s * i) % 120] for i in range(N + 1)] for s in (1, -1)]
    ex = sum(p.z for p in pc) / 120; dirs = [[p - V((0, 0, ex)) for p in d] for d in dirs]; pt = lambda d, u: (lambda k: d[min(N, int(k))].lerp(d[min(N, int(k) + 1)], k % 1))(sat(u) * N); an = lambda t: suave(fase(t, .15, fim)); some_l = lambda t: 1 - suave(fase(t, fim + .25, fim + .6))
    no = nulo(); lin = mat('#ff5fae', emite=5, cor_emite='#ff3f98')
    for d in dirs: o = tubo(lin, [tuple(p) for p in d], .07, pai=no, res=6); cresce(o, an)
    emissao(lin, lambda t: 5 * some_l(t)); luz = luzente('#fff0fa', 14)
    for j, d in enumerate(dirs):
        c = nulo(no); bola(luz, .11, pai=c, seg=24); k = bola(luz, .05, esc=(.35, .35, 6), pai=c, seg=16); k2 = copia(k, c); k2.rotation_euler = (0, math.pi / 2, 0); anima(c, lambda t, d=d: {'pos': pt(d, an(t)) + V((0, -.12, 0)), 'rot': (0, t * 5, 0), 'esc': pop(t, .02, .2) * (1 - fase(t, fim, fim + .15)) * (1 + .25 * math.sin(t * 40))})
        R = random.Random(j); ms = bola(luzente('#ffc4e4', 7), .04, seg=10); ms.hide_render = True
        for i in range(46): t0 = .2 + 1.5 * i / 46; o = copia(ms); o.hide_render = False; p0 = pt(d, an(t0)); v = V((R.gauss(0, .55), -.2, R.gauss(-.1, .5))); e = R.uniform(.5, 1.5); anima(o, lambda t, p0=p0, v=v, t0=t0, e=e: {'pos': p0 + v * (t - t0) - V((0, 0, .5 * (t - t0) ** 2)), 'esc': e * (1 - fase(t, t0 + .3, t0 + .95)) if t > t0 else 0})
    he = coracao(mat('#ff2f7d', rug=.12, verniz=1, pele=.25, c2='#ff8ac0', emite=.12), E, pai=no, res=170); cz = sum(p[1] for p in pts_coracao(1, 120)) / 120
    bat = lambda t: sum(tremor(t - k, 2.6, 7) + .7 * tremor(t - k - .2, 2.6, 8) for k in (2.05, 2.75, 3.4)); anima(he, lambda t: {'pos': (0, .02, -ex), 'esc': (lambda s, y: (s, y, s))(E * (1 if t > fim - .05 else 0) * mix(.96, 1, fase(t, fim, fim + .2)), E * max(.02, passa(fase(t, fim, fim + .4), 2)))})
    tremula = lambda t: 1 + .17 * bat(t) + .05 * fase(t, 2, 4); anima(no, lambda t: {'pos': (0, 0, .05), 'rot': (0, 0, .28 * math.sin((t - fim) * 2.2) * fase(t, fim, fim + .5)), 'esc': tremula(t) * (1 + 2.2 * entra(fase(t, 3.95, dur), 2)) * (1 - fase(t, dur - .1, dur - .02))})
    for k in (2.05, 2.75, 3.4): m = mat('#ff6fb4', emite=2.4); o = tubo(m, [tuple(p) for p in dirs[0][:-1]] + [tuple(p) for p in dirs[1][::-1][:-1]], .035, fechado=True, res=6); anima(o, lambda t, k=k: {'pos': (0, 1.2, 0), 'esc': (1 + 1.25 * sai(fase(t, k, k + .75))) if k < t < k + .75 else 0}); emissao(m, lambda t, k=k: 3 * (1 - fase(t, k + .1, k + .72)))
    mi = [coracao(bala(c), 1, res=40) for c in ('#ff4f98', '#ff9ccb', '#ff2f5f')]; [espirro(mi, 13, (0, .6, 0), k, (2.5, 6), 2.5, (1.0, 1.6), tam=(.1, .24), semente=20 + i, espalha=.9) for i, k in enumerate((2.05, 2.75, 3.4))]

@wink
def espiada():
    """Alguém espia atrás da beirada da tela, some e põe o cabeção para dentro."""
    dur = 4.6; estudio(dur, contra=('#9fd0ff', '#ffd08a')); b = Boneco(('#f0ac84', '#ffdcc2'), ('#ffd21f', '#ffe97a'), ('#2f56c8', '#4f7cf0'), iris='#2f9a5a', olho_r=.27); cb = ('#1f1a33', '#4a3f7a')
    cabelo(b, cb, [((x, -.2, 1.42), (x * 1.3 + .14, -.8 + .28 * abs(x), 1.16 - .1 * (i % 2)), .3, .07) for i, x in enumerate(np.linspace(-.6, .6, 7))] + [((x, .3, 1.05), (x, .64, .5), .5, .3) for x in (-.45, 0, .45)] + [((0, .05, 1.5), (.25, .0, 1.95), .16, .04), ((-.1, .1, 1.5), (-.22, .1, 1.88), .15, .04)]); so = arco(b.c, mat('#6a1a24', rug=.4), (0, -.78, .34), .2, .13, .034); gr = lambda t: sai(fase(t, 2.42, 2.55)); anima(so, lambda t: {'esc': 1 if gr(t) < .3 else 0}); bo = bocona(b.c, (0, -.7, .38), .42, .5); anima(bo, lambda t: {'esc': (1, 1, .9 + .12 * math.sin(t * 20)) if gr(t) >= .3 else 0}); b.sobrancelhas('#1f1a33', lambda t: (.12 * max(gr(t), fase(t, .7, .9) * (1 - fase(t, 1.75, 1.9))), -.1))
    for ol, pi in b.olhos: ol(lambda t: (-.75 + 1.1 * suave(fase(t, 1.05, 1.25)) - 1.1 * suave(fase(t, 1.5, 1.65)) if t < 2.2 else -.35 * (1 - fase(t, 2.6, 2.8)), -.05)); pi(lambda t: pisca(t, (.95, 1.4, 3.0, 3.5)))
    X = 4.32; e1 = lambda t: suave(fase(t, .5, .8)) * (1 - suave(fase(t, 1.75, 1.95))); e2 = lambda t: passa(fase(t, 2.3, 2.62), 1.6) * (1 - suave(fase(t, 3.95, 4.3)))
    x_ = lambda t: X + 2.3 - 1.35 * e1(t) - 2.55 * e2(t); rot = lambda t: -.32 * e1(t) - .62 * e2(t) + .05 * math.sin(t * 9) * e2(t)
    b.posar(lambda t: {'pos': (x_(t), 0, -2.75), 'rot': (0, rot(t), -.25 * e2(t)), 'esc': [1.5 * q for q in gel(.04 * math.sin(t * 20) * gr(t))], 'cr': (0, .0, .1 * math.sin(t * 3)), 'me': (-.3, .3, .2), 'md': (.6, .2, .2)})
    pl = b.pl
    for i, z in enumerate((-.95, 1.2)):   # as mãos agarram a beirada
        m = nulo(); massa(pl, [((.32, 0, 0), .3, (1.1, .7, 1.1)), *[q for k in range(4) for q in dedo((.18, -.1, -.24 + k * .16), (-.2, -.16, -.25 + k * .165), .095, .085, 7)]], pai=m, voxel=.03); f = nulo(m); massa(b.ca, [q for q in dedo((.55, .05, 0), (1.4, .1, -.1), .22, .25, 6)], pai=f, voxel=.04); anima(m, lambda t, i=i, z=z: {'pos': (X + .62 - .92 * passa(fase(t, .08 + .16 * i, .3 + .16 * i), 1.4) * (1 - suave(fase(t, 4.2 + .08 * i, 4.42 + .08 * i))) + .02 * math.sin(t * 9 + i), -.9, z + .06 * math.sin(t * 5 + i) * e2(t)), 'rot': (0, .1 * (1 if i else -1), 0)})
    R = random.Random(3); [(lambda o, t0, x, z: anima(o, lambda t: {'pos': (x, .5, z + .4 * (t - t0)), 'rot': (0, .3 * math.sin(t * 6 + x), 0), 'esc': .9 * pop(t, t0, .22) * (1 - entra(fase(t, t0 + .7, t0 + 1.0)))}))((lambda n: (texto(bala(c), s, 1.3, .32, .07, pai=n), n)[1])(nulo()), t0, x, z) for s, c, t0, x, z in (('?', '#3d8bff', 1.0, 1.7, 1.1), ('!', '#ff4f7a', 2.55, -.9, 1.2), ('!', '#ffb31f', 2.7, -.35, 1.45))]

@wink
def beijoca():
    """Marca de batom que carimba a tela inteira."""
    dur = 3.8; hit = .92; estudio(dur, contra=('#ff9fd0', '#ffd0e8')); bt = mat('#d4002f', rug=.1, verniz=1, pele=.2, c2='#ff2f5a', relevo=.25, escala=5)
    def labio(cima, n=46):
        p = []
        for i in range(n):
            u = -1 + 2 * i / (n - 1); arcoc = (1 - abs(u) ** 2.2); cup = .16 * math.exp(-(u / .16) ** 2) if cima else 0; z = (.12 + .34 * arcoc - cup) if cima else -(.1 + .42 * arcoc); r = (.05 + (.25 if cima else .3) * (1 - abs(u) ** 1.8) ** .75 - .4 * cup); p.append(((u * 1.55, .28 * u * u, z), r, (1, .75, 1)))
        return p
    no = nulo(); [massa(bt, labio(c), pai=no, voxel=.024, alisa=5) for c in (True, False)]
    vem = lambda t: sai(fase(t, 0, .55), 2); apr = lambda t: entra(fase(t, .6, hit), 2); vai = lambda t: suave(fase(t, hit + .1, hit + .5))
    anima(no, lambda t: {'pos': (0, mix(6, 1, vem(t)) - 5.2 * apr(t) + 9 * vai(t), .1 * math.sin(t * 5)), 'rot': (0, .1 * math.sin(t * 6), 0), 'esc': (lambda s, f: (s * (1 - .22 * f), s, s * (1 + .12 * f)))(.72 * pop(t, 0, .4) * (1 - fase(t, hit + .1, hit + .42)), suave(fase(t, .35, .8)))})
    # A marca: os mesmos lábios achatados, com as ranhurinhas do batom.
    R = random.Random(8); mk = nulo(pos=(0, -.2, 0)); mm = mat('#e0103f', rug=.45, verniz=.3, emite=.22, cor_emite='#ff1f55')
    for cima in (True, False):
        o = massa(mm, [((x, 0, z), r, (1, .22, 1)) for (x, y, z), r, _ in labio(cima, 60)], pai=mk, voxel=.018, alisa=2); cor_ = []
        for k in range(25): u = -1 + 2 * (k + .5) / 25 + R.uniform(-.02, .02); xx = u * 1.62; h = R.uniform(.35, 1.0); w = R.uniform(.008, .022); z0 = (.02 if cima else -.0); z1 = z0 + (1 if cima else -1) * .62 * h * (1 - u * u * .6); cor_.append(cone(mm, w * 1.7, .001, abs(z1 - z0) + .1, (xx, 0, (z0 + z1) / 2), esc=(1, 40, 1), rot=(0 if cima else math.pi, u * (.5 if cima else -.5), 0), pai=mk, chanfro=0, seg=16))
        C.view_layer.update(); C.view_layer.objects.active = cor_[0]; bpy.ops.object.select_all(action='DESELECT'); [c.select_set(True) for c in cor_]; bpy.ops.object.join(); q = C.object; q.hide_render = True; q.hide_viewport = False; md = o.modifiers.new('r', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = q; md.solver = 'EXACT'; md.use_self = True; C.view_layer.update(); aplicar(o); bpy.data.objects.remove(q)
    anima(mk, lambda t: {'pos': (0, -.2, 0), 'rot': (0, -.16, 0), 'esc': (mix(.8, 2.05, passa(fase(t, hit, hit + .32), 1.8)) + .12 * fase(t, hit + .3, dur) + .04 * tremor(t - hit - .1, 5, 5)) * some(t, dur, .35) if t >= hit - .02 else 0}); camera_treme(lambda t: .5 * math.exp(-9 * (t - hit)) if t > hit else 0)
    mi = [coracao(bala(c), 1, res=45) for c in ('#ff2f62', '#ff8ab4', '#ffffff')]; espirro(mi, 34, (0, .8, 0), hit, (3, 8), 2.2, (1.3, 2.3), tam=(.12, .3), semente=5, espalha=1.1); brilhos([((x, -.8, z), t0, .4) for x, z, t0 in ((-1.9, 1.2, 1.3), (2.1, .9, 1.55), (1.5, -1.3, 1.85), (-2.3, -.8, 2.1), (.3, 1.6, 2.4))], '#ffe0ee')

@wink
def porco():
    """O porco bailarino: despenca, dança, faz pose e agradece."""
    dur = 5.0; cai = .42; estudio(dur, contra=('#ffd0ea', '#a8d8ff')); chao(Z); rs = ('#ff7fa6', '#ffc0d4'); r = bala(*rs); re = bala('#ff6a96'); b = nulo(); q = nulo(b); c = nulo(q, (0, 0, 1.05))
    massa(r, [((0, 0, .1), .72, (1.08, .98, .95)), ((0, -.06, .5), .56, (1.05, .95, 1)), ((0, -.1, -.05), .68, (1.05, 1, .8))], pai=q, voxel=.04, alisa=8); bola(mat('#ffdbe6', rug=.5, pele=.3), .58, (0, -.23, .06), esc=(1, .95, 1.05), pai=q); massa(r, [((0, 0, .3), .7, (1.12, .94, .92)), ((0, -.08, .12), .6, (1.18, .95, .8))], pai=c, voxel=.036, alisa=8)
    fo = nulo(c, (0, -.72, .2)); cilindro(re, .25, .24, rot=(math.pi / 2, 0, 0), pai=fo, chanfro=.08); [bola(mat('#8a2145'), .055, (s * .09, -.125, 0), esc=(.8, .4, 1.3), pai=fo) for s in (-1, 1)]; ar = arco(c, mat('#7a1c3c'), (0, -.7, -.05), .19, .13, .028); feliz = lambda t: suave(fase(t, 3.55, 3.7))
    for s in (-1, 1):
        e = nulo(c, (s * .3, -.66, .5)); olho(e, (0, 0, 0), .11, alto=1.4); anima(e, lambda t: {'esc': (1, 1, max(.08, 1 - pisca(t, (1.1, 2.4)))) if feliz(t) < .5 else 0}); fe = tubo(mat('#5a1a30', rug=.3), [(-.12, .02, -.05), (-.06, -.03, .02), (0, -.04, .045), (.06, -.03, .02), (.12, .02, -.05)], .026, pai=nulo(c, (s * .3, -.7, .5))); anima(fe, lambda t: {'esc': 1 if feliz(t) >= .5 else 0}); [tubo(mat('#5a1a30'), [(s * (.05 + .05 * k), -.04, .13 + .02 * k), (s * (.12 + .06 * k), -.09, .22 - .02 * k)], .016, pai=nulo(c, (s * .3, -.66, .5))) for k in range(2)]; bochecha(c, (s * .52, -.56, .16), .14, '#ff4f7d', (0, 0, s * .5)); o = nulo(c, (s * .46, -.05, .82)); massa(r, [((0, 0, 0), .21, (1, .5, 1)), ((s * .08, -.04, .16), .15, (1, .5, 1)), ((s * .17, -.13, .24), .075)], pai=o, voxel=.026); anima(o, lambda t, s=s: {'rot': (.3 * math.sin(t * 13 + s), s * .15, 0)})
    la = nulo(c, (.3, -.3, .98)); la.rotation_euler = (-.2, .35, 0); ro = bala('#8a4dff', '#c09bff'); [massa(ro, [((s * .2, 0, 0), .15, (1.2, .6, 1)), ((s * .32, 0, .02), .15, (.8, .6, 1.2)), ((s * .08, 0, 0), .07)], pai=la, voxel=.022) for s in (-1, 1)]; bola(ro, .09, pai=la)
    saia = nulo(q, (0, 0, -.02)); tule = massinha('#b98aff', '#efe0ff'); [girar(tule, [(.6, .06), (.9, .05 - .04 * k), (1.2 - .08 * k, .02 - .11 * k), (1.21 - .08 * k, .05 - .11 * k), (.9, .1 - .04 * k), (.62, .12)], pai=saia) for k in range(3)]; massa(tule, [((1.19 * math.cos(a), 1.19 * math.sin(a), .03 + .03 * (i % 2)), .075) for i, a in enumerate(np.linspace(0, TAU, 45)[:-1])], pai=saia, voxel=.028); anima(saia, lambda t: {'rot': (.08 * math.sin(t * 9), .08 * math.cos(t * 9), 0), 'esc': (1, 1, 1 + .5 * math.sin(t * 12.6))})
    rb = nulo(q, (0, .68, .1)); tubo(r, [(.11 * math.sin(a) * (1 - a / 30), .025 * a, .11 * math.cos(a) * (1 - a / 30)) for a in np.linspace(0, 11, 44)], .038, pai=rb); anima(rb, lambda t: {'rot': (.2 * math.sin(t * 19), .5 * math.sin(t * 14), 0)})
    B = .5; G = lambda t: suave(fase(t, 1.0, 1.15)) * (1 - suave(fase(t, 4.3, 4.5))); pir = lambda t: suave(fase(t, 2.45, 2.65)) * (1 - suave(fase(t, 3.35, 3.5))); vira = lambda t: TAU * 3 * suave(fase(t, 2.5, 3.45)); pose = lambda t: suave(fase(t, 3.45, 3.6)) * (1 - suave(fase(t, 4.1, 4.25)))
    f = lambda t: math.sin(TAU * t / (2 * B)); amassa = lambda t: .42 * math.sin(math.pi * fase(t, cai, cai + .3)) - .14 * math.sin(math.pi * fase(t, cai + .3, cai + .5)); dn = lambda t: G(t) * (1 - pir(t)) * (1 - pose(t))
    def Q(t): u = .85 - .55 * max(0, amassa(t)) + .1 * abs(f(t)) * dn(t) + .16 * pir(t); return (.1 * f(t) * dn(t), 0, u)
    anima(b, lambda t: {'pos': (.8 * math.sin(TAU * t / (4 * B)) * dn(t), 0, Z + mix(5.5, 0, entra(fase(t, 0, cai), 2)) + 6.5 * entra(fase(t, 4.6, dur), 2)), 'rot': (0, 0, vira(t) + .3 * f(t) * dn(t)), 'esc': [1.1 * k for k in gel(.5 * amassa(t) - .1 * fase(t, 4.55, 4.7))]}); anima(q, lambda t: {'pos': Q(t), 'rot': (.42 * suave(fase(t, 3.75, 3.95)) * pose(t), .18 * f(t) * dn(t), 0)}); anima(c, lambda t: {'pos': (0, 0, 1.0), 'rot': (0, -.25 * f(t) * dn(t) + .2 * pose(t), 0)})
    for s in (-1, 1):
        m = nulo(); massa(r, [((0, 0, -.05), .15), ], pai=m, voxel=.03); cilindro(mat('#8a2a4a', rug=.3, verniz=.5), .13, .11, (0, 0, -.17), pai=m, chanfro=.04); membro(r, r, q, .38, .36, .15, .13, lambda t, s=s: V((s * .5, -.02, .62)), lambda t, s=s: V((s * 1.0, -.35, .75 + .3 * s * f(t))).lerp(V((s * .1, -.3, 1.95)), pir(t)).lerp(V((s * .95, -.2, 1.0)) if s > 0 else V((-.25, -.75, .3)), pose(t)).lerp(V((s * 1.15, 0, 1.15 + .1 * math.sin(t * 30))), 1 - fase(t, .5, .9)), (s * .6, .3, -.6), m)
        pe = nulo(); cilindro(bala('#8a4dff', '#c09bff'), .17, .2, (0, 0, -.1), pai=pe, chanfro=.06); bola(r, .16, (0, 0, .03), pai=pe); membro(r, r, b, .33, .33, .19, .15, lambda t, s=s: V(Q(t)) + V((s * .28, 0, -.25)), lambda t, s=s: V((s * .3, -.02 - .25 * max(0, s * f(t)) * dn(t), .2 + .4 * max(0, s * f(t)) * dn(t))).lerp(V((.02, 0, .2)) if s < 0 else V((.5, -.1, .78)), pir(t)).lerp(V((s * (.3 + .3 * (s > 0)), -.1 * (s > 0), .2)), pose(t)), (s * .8, -1, .2), pe, lambda t: (0, 0, 0))
    bolas_fumaca([((.7 * math.cos(a), .5 * math.sin(a), Z + .1), (4 * math.cos(a), 2 * math.sin(a), .8), cai, .28, .85) for a in np.linspace(0, TAU, 13)[:-1]]); camera_treme(lambda t: .9 * math.exp(-8 * (t - cai)) if t > cai else 0); notas([1.0 + i * .3 for i in range(8)], semente=11, z0=-.8, espalha=3.4); pt = [chapa(bala(k), pts_estrela(.16, .07, 5, .02), .05, .015) for k in ('#ffd23f', '#ff7fb0', '#8ad8ff')]; espirro(pt, 40, (0, .3, .9), 3.5, (3, 7), 5, (.9, 1.5), semente=7)

@wink
def reverencia():
    """"Nós não somos dignos!": duas carinhas de joelhos, reverência atrás de reverência."""
    dur = 4.6; B = .92; estudio(dur, contra=('#ffd98a', '#ff9fd0'), ceu=.5); chao(Z); raios_luz('#ffe08a', 16, 7.5, .1, dur, .7, .2, 4, (0, .2), Z); pr = mat('#3a1a06', rug=.2, verniz=.8)
    def bai(t, j=0): w = t - .55 - .1 * j; return 0 if w < 0 or t > 4.3 else (lambda u: suave(u / .38) if u < .38 else 1 - suave((u - .55) / .45) if u > .55 else 1)((w / B) % 1) if w < 4 * B else 0
    for j, (x, y, e, tz) in enumerate(((-1.75, 0, 1.0, 0), (1.75, 0, 1.0, .12))):
        rt = nulo(); cp = nulo(rt); rr = 1.12; g = bala(*(AMARELO if j == 0 else ('#ff7a2a', '#ffc04a'))); bola(g, rr, pai=cp, seg=80)
        for s in (-1, 1): bochecha(cp, na_esfera(rr, s * .72, -.12, -.02), .19, '#ff5a3c', (0, 0, s * .7)); o_ = nulo(cp, na_esfera(rr, s * .36, .32, -.02)); olho(o_, (0, 0, 0), .16, alto=1.6); anima(o_, lambda t, j=j: {'esc': (1, 1, 1 - bai(t, j)) if bai(t, j) < .6 else 0})
        bo = nulo(cp, (0, -1.0, -.26)); bo.rotation_euler = (.2, 0, 0); bk = bocona(bo, (0, 0, 0), .34, .42); anima(bk, lambda t, j=j: {'esc': (1 - .3 * (1 - bai(t, j)), 1, .55 + .6 * bai(t, j))}); [tubo(pr, [(-.15, .03, -.03 * s), (0, -.03, .05), (.15, .03, .03 * s)], .04, pai=nulo(cp, na_esfera(rr, s * .37, .74, .02))) for s in (-1, 1)]
        anima(cp, lambda t, j=j: (lambda k: {'pos': (0, -.55 * k, 1.12 - .22 * k), 'rot': (1.05 * k - .22 * (1 - k), 0, 0), 'esc': gel(.08 * k)})(bai(t, j)))
        lv = bala('#ffffff', '#eef2ff')
        for s in (-1, 1):
            m = nulo(rt); massa(lv, [((0, 0, 0), .21, (1, .6, 1.05)), *[q for k in range(4) for q in dedo((-.15 + .1 * k, 0, .12), (-.21 + .14 * k, 0, .44 - .05 * abs(k - 1.5)), .062, .058, 6)], *dedo((s * -.14, 0, 0), (s * -.34, -.02, .12), .07, .06, 6)], pai=m, voxel=.024); anima(m, lambda t, s=s, j=j: (lambda k: {'pos': (s * mix(1.05, .85, k), mix(.0, -1.75, k), mix(2.35, .22, k)), 'rot': (mix(-.25, 1.5, k), s * mix(.2, 0, k), 0), 'esc': 1})(bai(t, j)))
        anima(rt, lambda t, x=x, y=y, e=e, tz=tz: {'pos': (x, y, Z), 'rot': (0, 0, -.32 * (1 if x < 0 else -1)), 'esc': [q * .98 * pop(t, tz, .45) * some(t, dur) for q in (1, 1, 1)]})
    co = nulo(); estrela(mat('#ffc21f', rug=.14, metal=.6, verniz=1, emite=.5, cor_emite='#ff9a1f', c2='#ffe98a'), .62, pai=co, res=120); anima(co, lambda t: {'pos': (0, .6, 1.05 + .1 * math.sin(t * 2.6)), 'rot': (0, .12 * math.sin(t * 2), 1.0 * math.sin(t * 1.6)), 'esc': pop(t, .25, .5) * some(t, dur) * (1 + .05 * math.sin(t * 13.7))}); brilhos([((x, -.4, z), t0, .34) for x, z, t0 in ((-.6, 1.6, .9), (.65, .7, 1.5), (.5, 1.7, 2.2), (-.7, .6, 2.9), (.0, 1.9, 3.6))])
