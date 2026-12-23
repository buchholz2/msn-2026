"""Os porcalhões: pum, arroto, vômito, meleca, cocô, chulé e a manivela mal-educada."""
from cenas5 import *
import cenas5
CENAS = {}
def wink(f): CENAS[f.__name__] = f; return f
def gosma(**k): return mat(**{**dict(c='#5fa80f', rug=.07, verniz=1, pele=.2, c2='#bdf03c', emite=.1), **k})
def gas(): return mat('#7fc02a', rug=.9, pele=.5, c2='#c9ec6a', emite=.08)
def dir_(d): return V(d).normalized()
def giro(r): return Euler(r).to_matrix()
def muda_cor(m, de, para, f):
    """Degradê (c, c2) que vira outro conforme f(t) vai de 0 a 1."""
    el = next(n for n in m.node_tree.nodes if n.type == 'VALTORGB').color_ramp.elements; a, b = [cor(x) for x in de], [cor(x) for x in para]
    for q in range(-1, kit().n + 2):
        k = sat(f(q / FPS))
        for i in (0, 1): el[i].color = [mix(x, y, k) for x, y in zip(a[i], b[i])]; el[i].keyframe_insert('color', frame=q)
def kit(): import kit as k; return k.CENA
def fedor(lista, c='#9fd63a'):
    """Ondinhas de mau cheiro subindo: (x, y, z, instante, tamanho)."""
    m = mat(c, rug=.5, verniz=.4, emite=.25)
    for i, (x, y, z, t0, e) in enumerate(lista):
        o = tubo(m, [(.13 * math.sin(k * 1.25), 0, k * .11) for k in range(13)], .05, raios=[.35 + .65 * math.sin(math.pi * k / 12) for k in range(13)])
        anima(o, lambda t, x=x, y=y, z=z, t0=t0, e=e, i=i: {'pos': (x + .06 * math.sin(t * 7 + i), y, z + .75 * max(0, t - t0)), 'rot': (0, .12 * math.sin(t * 6 + i), 0), 'esc': (e * pop(t, t0, .3) * (1 - entra(fase(t, t0 + .75, t0 + 1.15))),) * 3})
def varejeira(f, e=1):
    """Mosca: f(t) → pos, rot, esc; bate asa enquanto f(t)['voa'] não for 0."""
    n = nulo(); m = nulo(n); m.scale = (e,) * 3; pt = mat('#22252f', rug=.2, verniz=1, c2='#3f5a4a'); bola(pt, .13, esc=(.9, 1.3, .9), pai=m, seg=28); bola(pt, .095, (0, -.18, .02), pai=m, seg=24)
    for s in (-1, 1):
        bola(mat('#d8242f', rug=.1, verniz=1), .058, (s * .06, -.235, .05), pai=m, seg=20); a = nulo(m, (s * .05, .0, .1)); bola(mat('#dff2ff', rug=.1, verniz=1, alfa=.55, borda=.95), .15, (s * .15, .06, .03), esc=(1, .55, .08), pai=a, seg=24); anima(a, lambda t, s=s: {'rot': (0, -s * (.35 + .6 * math.sin(t * 95)) * f(t).get('voa', 1), s * .3)})
    anima(n, lambda t: {k: v for k, v in f(t).items() if k != 'voa'}); return n

@wink
def pum():
    """O tiozão se abaixa, faz força… e sai andando no empurrão."""
    dur = 4.6; t0, t1 = 1.4, 2.45; estudio(dur, contra=('#c8ff7a', '#ffd08a')); chao(Z); b = Boneco(('#eb9a6c', '#ffd2ac'), ('#eef2fa', '#ffffff'), ('#c8372b', '#ff7a55'), '#3d5bff', manga=False, iris='#5a4a2a'); cb = ('#5a3418', '#8a5428')
    cabelo(b, cb, [((s * .8, y, .95), (s * .88, y + .05, .55), .17, .1) for s in (-1, 1) for y in (0, .22, .42)] + [((x, .55, .95), (x * 1.05, .68, .45), .24, .16) for x in (-.55, -.2, .2, .55)]); massa(massinha(*cb), [((s * (.06 + .09 * k), -.86 + .02 * k, .4 - .035 * k * (k > 1)), .085 - .012 * k) for s in (-1, 1) for k in range(5)], pai=b.c, voxel=.022)
    forca = lambda t: suave(fase(t, .55, .85)) * (1 - suave(fase(t, t1, t1 + .2))); sol = lambda t: fase(t, t0, t0 + .06) * (1 - fase(t, t1 - .1, t1)); alivio = lambda t: suave(fase(t, t1, t1 + .25))
    tenso = tubo(mat('#6a1a24', rug=.4), [(-.17 + .034 * k, 0, .035 * (-1) ** k) for k in range(11)], .03, pai=b.c); tenso.location = (0, -.78, .24); anima(tenso, lambda t: {'pos': (.015 * math.sin(t * 50), -.78, .24), 'esc': 1 if t < t1 else 0}); bo = bocona(b.c, (0, -.74, .3), .27, .28); anima(bo, lambda t: {'esc': (1, 1, .8 + .2 * abs(math.sin(t * 9))) if t >= t1 else 0})
    b.sobrancelhas('#4a2a12', lambda t: (-.03 * forca(t) + .1 * alivio(t), .3 * forca(t) - .15 * alivio(t)))
    for ol, pi in b.olhos: ol(lambda t: (.4 * (t < .5) - .5 * (t > 3.1), -.1)); pi(lambda t: pisca(t, (.35,), .92 * forca(t) + .35 * alivio(t)))
    A = .95; E = 1.24
    def p(t):
        f, s, a = forca(t), sol(t), alivio(t); lev = suave(fase(t, t0 - .3, t0 - .05)) * (1 - suave(fase(t, t1, t1 + .15))); ab = suave(fase(t, 3.0, 3.2))
        return {'pos': (.35 + 1.0 * suave(fase(t, t0, t1)) + .025 * math.sin(t * 74) * f, 0, Z + .1 * abs(math.sin((t - t0) * 21)) * s), 'rot': (0, 0, A - .55 * ab), 'esc': [E * x * pop(t, 0, .4) * some(t, dur) for x in gel(.05 * f + .05 * math.sin(t * 60) * s)], 'q': (0, .12 * f, .8 - .2 * f), 'qr': (.5 * f - .1 * a, .1 * lev, 0), 'cr': (-.4 * f - .12 * a + .1 * ab, .06 * math.sin(t * 45) * s + .08 * math.sin(t * 4) * a, 0),
                'me': V((-.7, -.15, .05)).lerp(V((-.5, -.62, .0)), f), 'md': V((.7, -.15, .05)).lerp(V((.5, -.62, .0)), f).lerp(V((.35 + .28 * math.sin(t * 21), -.82, .95)), ab), 'pe': (-.3, 0, .2), 'pd': (.3 + .12 * lev, .3 * lev, .2 + .42 * lev), 'gpe': (0, 0, 0), 'gpd': (-.3 * lev, 0, 0)}
    b.posar(p); tras = giro((0, 0, A)) @ V((0, 1, 0)); R = random.Random(6)
    def bunda(t): q = p(t); return V(q['pos']) + giro(q['rot']) @ (V(q['q']) + V((0, .42, -.12))) * E
    ls = []
    for i in range(24): k = i / 23; ti = mix(t0, t1 - .1, k); ls.append((bunda(ti) + tras * .1, tras * R.uniform(3.2, 6.0) + V((R.uniform(-.8, .3), R.uniform(-.5, .3), R.uniform(-.5, 1.7))), ti, R.uniform(.26, .5) * (1.25 if k > .85 else 1), R.uniform(1.5, 2.3)))
    bolas_fumaca(ls, gas()); fedor([(-2.4, .4, -.9, 2.3, 1.1), (-1.5, .2, -.6, 2.5, .9), (-3.1, .3, -.7, 2.65, 1.0), (-2.0, 0, -.8, 2.95, 1.0)])
    for i, (s, x) in enumerate((('P', -3.15), ('U', -2.3), ('M', -1.35), ('!', -.6))): n = nulo(pos=(x, .6, 1.35)); texto(bala('#4f9a12', '#b6ee3c'), s, 1.25, .34, .06, pai=n); anima(n, lambda t, i=i, x=x: {'pos': (x + .04 * math.sin(t * 60 + i) * sol(t), .6, 1.3 + .12 * math.sin(t * 5 + i)), 'rot': (0, .1 * math.sin(t * 4 + i), 0), 'esc': pop(t, t0 + .05 + i * .07, .3) * some(t - .35, dur - .7)})
    def mo(t):
        k = fase(t, 1.75, 2.75); c = fase(t, 2.8, 3.25); return {'pos': (mix(-4.8, -2.3, k), -1.2, mix(1.0, .1, k) + .22 * math.sin(t * 13) * (1 - fase(t, 2.7, 2.8)) - 1.95 * entra(c, 2)), 'rot': (3.1 * suave(fase(t, 2.78, 3.0)), 0, .9 + .3 * math.sin(t * 9) * (1 - c)), 'voa': 1 - fase(t, 2.75, 2.8), 'esc': 1 * (t > 1.7) * some(t, dur)}
    varejeira(mo, 1.5); camera_treme(lambda t: .16 * sol(t))

@wink
def arroto():
    """A carinha enche, segura… e solta o maior arroto da internet."""
    dur = 4.4; t0, t1 = 1.45, 2.75; estudio(dur, contra=('#c8ff7a', '#ffb07a')); no = nulo(); r = 1.42; carinha(no, r); pr = mat('#3a1a06', rug=.2, verniz=.8)
    enche = lambda t: suave(fase(t, .5, 1.25)) * (1 - fase(t, t0 - .04, t0 + .04)); ar = lambda t: fase(t, t0, t0 + .08) * (1 - suave(fase(t, t1 - .12, t1 + .06))); ops = lambda t: suave(fase(t, t1 + .15, t1 + .4))
    for s in (-1, 1):
        o = nulo(no, na_esfera(r, s * .46, .42, -.02)); olho(o, (0, 0, 0), .2, alto=1.55); anima(o, lambda t, s=s: {'pos': V(na_esfera(r, s * .46, .42, -.02)) + V((.09 * ops(t), 0, 0)), 'esc': (1, 1, max(.08, 1 - pisca(t, (.35, 3.5)))) if ar(t) < .3 and enche(t) < .75 else 0})
        fe = tubo(pr, [(-.2, .05, -.09 * 1), (0, -.03, .09), (.2, .05, -.09)], .05, pai=nulo(no, na_esfera(r, s * .46, .42, .03))); anima(fe, lambda t: {'esc': 1 if ar(t) >= .3 or enche(t) >= .75 else 0})
        so = nulo(no, na_esfera(r, s * .5, .92, .02)); tubo(pr, [(-.17, .04, -.03), (0, 0, .04), (.17, .04, -.03)], .046, pai=so); anima(so, lambda t, s=s: {'pos': V(na_esfera(r, s * .5, .92, .02)) + V((0, 0, .12 * ops(t) + .06 * enche(t))), 'rot': (0, s * (.35 * ar(t) - .3 * ops(t)), 0)})
        bc = bola(bala(*AMARELO), .52, pai=no); anima(bc, lambda t, s=s: {'pos': (s * (.6 + .3 * enche(t)), -.72, -.42), 'esc': (.55 + .72 * enche(t) + .04 * math.sin(t * 40) * enche(t),) * 3}); bx = bochecha(no, na_esfera(r, s * .92, -.1, -.02), .24, '#ff4a3c', (0, 0, s * .7)); anima(bx, lambda t: {'esc': [q * (.8 + .8 * ops(t)) for q in (1.2, .3, .75)] if enche(t) < .15 else 0})
    bi = rosca(pr, .1, .05, (0, -1.4, -.42), rot=(math.pi / 2, 0, 0), pai=no); anima(bi, lambda t: {'esc': 1 if t < t0 or t > t1 else 0, 'pos': (.02 * math.sin(t * 60) * enche(t), -1.36, -.42)}); bk = bocona(no, (0, -1.1, -.32), .72, .85); anima(bk, lambda t: {'esc': (.75 + .3 * ar(t) + .05 * math.sin(t * 52), 1, .9 * ar(t) + .14 * math.sin(t * 47) * ar(t)) if t0 <= t <= t1 else 0})
    anima(no, lambda t: {'pos': (.05 * math.sin(t * 66) * ar(t), -.12 * ar(t), .42 + .06 * math.sin(t * 3)), 'rot': (-.22 * enche(t) + .2 * ar(t), .05 * math.sin(t * 58) * ar(t) + .08 * math.sin(t * 9) * (1 - ar(t)), .22 * ops(t)), 'esc': [1.0 * q * pop(t, 0, .45) * some(t, dur) for q in gel(.09 * enche(t) + .06 * math.sin(t * 50) * ar(t) - .2 * tremor(t - t0, 4, 6))]})
    lv = bala('#ffffff', '#eef2ff'); m = nulo(no); massa(lv, [((0, 0, 0), .26, (1.1, .6, 1.0)), *[q for k in range(4) for q in dedo((.12, -.06, -.17 + .115 * k), (.52 - .04 * abs(k - 1.5), .0, -.2 + .135 * k), .075, .07, 6)], *dedo((-.05, 0, .15), (.05, -.02, .42), .08, .07, 6)], pai=m, voxel=.026); anima(m, lambda t: {'pos': (mix(-2.2, -.22, ops(t)), -1.52, mix(-1.6, -.45, ops(t))), 'rot': (0, .1 * math.sin(t * 8), -.1), 'esc': 1.1 * min(1, ops(t) * 2) })
    for i, ch in enumerate('BUUURP!'):
        ti = t0 + .05 + i * .1; n = nulo(); texto(bala('#4f9a12', '#c2f048'), ch, 1.12, .32, .06, pai=n); x = (i - 3) * .92; anima(n, lambda t, i=i, ti=ti, x=x: (lambda k: {'pos': V((0, -1.5, 0)).lerp(V((x, -2.1, -1.42 + .13 * math.cos(i * 1.4))), k) + V((.05 * math.sin(t * 55 + i) * ar(t), 0, .06 * math.sin(t * 5 + i))), 'rot': (0, (1 - k) * 1.5 + .09 * math.sin(t * 5 + i), 0), 'esc': (.15 + .85 * k) * (t > ti) * some(t - .3, dur - .6)})(passa(fase(t, ti, ti + .32), 1.4)))
    R = random.Random(9); bolas_fumaca([((R.uniform(-.3, .3), -1.6, -.05), ((-1) ** i * R.uniform(3.2, 6.5), -.6, R.uniform(-.6, 2.6)), t0 + .08 + i * .06, R.uniform(.16, .32), R.uniform(.9, 1.5)) for i in range(19)], gas())
    for i in range(4): m = mat('#c9ff5a', emite=1.6); o = rosca(m, 1, .03, rot=(math.pi / 2, 0, 0)); ti = t0 + .05 + i * .28; anima(o, lambda t, ti=ti: {'pos': (0, -.9, .1), 'esc': (lambda k: (.4 + 6.5 * k, .4 + 6.5 * k, 1.5 * (1 - k)))(fase(t, ti, ti + .75)) if ti < t < ti + .75 else 0})
    camera_treme(lambda t: .55 * ar(t))

@wink
def vomito():
    """Ficou verde, segurou, segurou… e saiu arco-íris."""
    dur = 5.0; t0, t1 = 1.75, 3.45; estudio(dur, contra=('#8ad8ff', '#ff9fd0')); chao(Z); no = nulo(); r = 1.36; m = bala(*AMARELO); bola(m, r, pai=no, seg=96); pr = mat('#3a1a06', rug=.2, verniz=.8); G = ('#5a9a1c', '#b4dd4a')
    enjoo = lambda t: suave(fase(t, .55, 1.25)) * (1 - suave(fase(t, t1 - .1, t1 + .45))); muda_cor(m, AMARELO, G, enjoo); segura = lambda t: suave(fase(t, 1.15, 1.45)) * (1 - fase(t, t0 - .03, t0 + .04)); sai_ = lambda t: fase(t, t0, t0 + .08) * (1 - suave(fase(t, t1 - .15, t1 + .02))); bem = lambda t: suave(fase(t, t1 + .2, t1 + .45)); BZ = .85; mb = bala(*AMARELO); muda_cor(mb, AMARELO, G, enjoo)
    for s in (-1, 1):
        o = nulo(no, na_esfera(r, s * .45, .4, -.02)); olho(o, (0, 0, 0), .2, alto=1.5); anima(o, lambda t: {'esc': (1, 1, max(.08, 1 - pisca(t, (.35, 4.3), .45 * enjoo(t)))) if sai_(t) < .3 else 0})
        fe = tubo(pr, [(-.17, .03, .1 * 1), (.12, -.02, 0), (-.17, .03, -.1)] if s < 0 else [(.17, .03, .1), (-.12, -.02, 0), (.17, .03, -.1)], .05, pai=nulo(no, na_esfera(r, s * .45, .4, .03))); anima(fe, lambda t: {'esc': 1 if sai_(t) >= .3 else 0})
        so = nulo(no, na_esfera(r, s * .5, .9, .02)); tubo(pr, [(-.16, .04, -.03), (0, 0, .03), (.16, .04, -.03)], .045, pai=so); anima(so, lambda t, s=s: {'rot': (0, s * (.45 * enjoo(t) - .15 * bem(t)), 0)}); bc = bola(mb, .48, pai=no); anima(bc, lambda t, s=s: {'pos': (s * (.58 + .28 * segura(t)), -.7, -.4), 'esc': .5 + .8 * segura(t) + .05 * math.sin(t * 45) * segura(t)}); bx = bochecha(no, na_esfera(r, s * .9, -.08, -.02), .22, '#ff5a3c', (0, 0, s * .7)); anima(bx, lambda t: {'esc': [q * bem(t) for q in (1.2, .3, .75)]})
    on = tubo(pr, [(-.34 + .068 * k, 0, .05 * math.sin(k * 1.7)) for k in range(11)], .045, pai=no); anima(on, lambda t: {'pos': (.02 * math.sin(t * 55) * segura(t), -1.33, -.42), 'esc': (1 - .5 * segura(t), 1, 1 + .5 * segura(t)) if t < t0 else 0}); bk = bocona(no, (0, -1.05, -.3), .62, .8, dentes=False); anima(bk, lambda t: {'esc': (1 + .04 * math.sin(t * 40), 1, .3 + .75 * sai_(t)) if t0 <= t <= t1 else 0}); rs = arco(no, pr, (0, -1.3, -.3), .38, .24, .05); anima(rs, lambda t: {'esc': max(0, bem(t)) if t > t1 else 0})
    ex = lambda t: .05 * math.sin(t * 38) * sai_(t); inc = lambda t: .32 * sai_(t) - .12 * segura(t) + .12 * enjoo(t)
    anima(no, lambda t: {'pos': (ex(t) + .1 * math.sin(t * 5) * enjoo(t) * (1 - sai_(t)), 1.5 + .1 * sai_(t), BZ + .05 * math.sin(t * 4)), 'rot': (inc(t), .13 * math.sin(t * 5) * enjoo(t) * (1 - sai_(t)), 0), 'esc': [1.12 * q * pop(t, 0, .45) * some(t, dur) for q in gel(.1 * segura(t) - .1 * tremor(t - t0, 4, 6) + .03 * math.sin(t * 40) * sai_(t))]})
    cs = ('#ff2f3f', '#ff8a1f', '#ffd91f', '#2fcf5a', '#2f8dff', '#9a4dff'); mats = [mat(c, rug=.12, verniz=1, pele=.15, emite=.16) for c in cs]; jato = nulo()
    for i, c in enumerate(mats):
        x = (i - 2.5) * .2; o = tubo(c, [(x * .8, .75, -.3), (x * .82, .35, -.36), (x * .88, -.05, -.42), (x * .98, -.4, -.66), (x * 1.08, -.56, -1.1), (x * 1.18, -.62, -1.6), (x * 1.25, -.64, Z + .02)], .135, pai=jato, res=14); curvas(o.data, {'bevel_factor_end': [fase(q / FPS, t0 + .01 * i, t0 + .24) for q in range(-1, kit().n + 2)], 'bevel_factor_start': [min(.999, entra(fase(q / FPS, t1 - .12, t1 + .16), 1.5)) for q in range(-1, kit().n + 2)]}); anima(o, lambda t, i=i: {'pos': (.025 * math.sin(t * 31 + i * 2), .03 * math.sin(t * 27 + i), 0), 'esc': 1 if t0 <= t < t1 + .17 else 0})
        rr = 2.75 - i * .42; po = massa(c, [((rr * math.cos(a) * (1 + .07 * math.sin(a * 5 + i)), rr * .36 * math.sin(a) * (1 + .1 * math.sin(a * 3 + i)), 0), .2 + .03 * math.sin(a * 7 + i), (1.3, 1, .42)) for a in np.linspace(0, TAU, 60)[:-1]] + [((u * rr * math.cos(a), u * rr * .36 * math.sin(a), 0), .26, (1.4, 1.1, .32)) for u in (.25, .5, .75) for a in np.linspace(0, TAU, 25)[:-1]] + [((0, 0, 0), .35, (1, 1, .3))], voxel=.04, alisa=4); anima(po, lambda t, i=i: {'pos': (0, -.35, Z + .03 + .035 * i), 'esc': (lambda k: (k, k, 1))(max(1e-3, sai(fase(t, t0 + .2 + .04 * i, t1 + .2), 2)) * (1 - entra(fase(t, dur - .45 + .03 * i, dur - .06))) * (1 + .02 * math.sin(t * 13 + i) * sai_(t))) if t > t0 + .2 else 0})
    go = [bola(c, .085, seg=24) for c in mats]; [espirro(go, 12, (0, -.6, Z + .15), t0 + .25 + k * .2, (2, 5), 9, (.6, 1.1), leque=lambda R: V((R.gauss(0, 1), R.uniform(-.25, .5), R.uniform(.6, 1.6))), semente=40 + k, espalha=.7) for k in range(6)]; brilhos([((x, -.2, z), ti, .36) for x, z, ti in ((-1.5, 1.9, 3.85), (1.6, 1.6, 4.0), (1.3, .1, 4.15))]); camera_treme(lambda t: .22 * sai_(t))

@wink
def meleca():
    """Cavuca, puxa, admira… e dá um peteleco na sua tela."""
    dur = 5.0; larga, tiro, hit = 2.35, 3.02, 3.2; estudio(dur, contra=('#8ad8ff', '#ffc08a')); b = Boneco(('#f0a57c', '#ffd9bc'), ('#ff7a1f', '#ffb23f'), ('#2f56c8', '#4f7cf0'), manga=False, iris='#3f8f4a', olho_r=.26); b.braco = .62; E = 1.5; ch = ('#c98a1f', '#ffd35a'); g = gosma()
    cabelo(b, ch, [((x, -.1, 1.4), (x * 1.35 + .1 * (-1) ** i, -.62 + .2 * abs(x), 1.62 - .25 * abs(x)), .28, .06) for i, x in enumerate(np.linspace(-.65, .65, 7))] + [((x, .3, 1.05), (x, .64, .5), .5, .3) for x in (-.45, 0, .45)] + [((x, .2, 1.45), (x * 1.2, .25, 1.95), .22, .05) for x in (-.4, -.05, .35)])
    cava = lambda t: suave(fase(t, .55, .85)) * (1 - fase(t, 1.55, 1.7)); puxa = lambda t: suave(fase(t, 1.65, larga)); ri = lambda t: suave(fase(t, hit, hit + .15)); olha = lambda t: suave(fase(t, larga, larga + .2)) * (1 - suave(fase(t, tiro - .05, tiro + .05)))
    li = nulo(b.c, (.13, -.8, .27)); bola(bala('#ff4f74', '#ff8aa4'), .1, esc=(1, .7, .8), pai=li); anima(li, lambda t: {'pos': (.12 + .05 * math.sin(t * 9), -.8, .27), 'esc': cava(t)}); bc = arco(b.c, mat('#6a1a24', rug=.4), (0, -.78, .32), .2, .1, .034); anima(bc, lambda t: {'esc': 1 if t < hit else 0}); bo = bocona(b.c, (0, -.72, .34), .36, .42); anima(bo, lambda t: {'esc': (1, 1, .75 + .3 * abs(math.sin(t * 16))) if t >= hit else 0})
    b.sobrancelhas('#8a5a12', lambda t: (.09 * puxa(t) + .05 * ri(t), .18 * cava(t)))
    for s, (ol, pi) in zip((-1, 1), b.olhos): ol(lambda t, s=s: (-.75 * s * cava(t) + (.75 * puxa(t) * (1 - fase(t, tiro, tiro + .1))), -.55 * cava(t) - .1 * puxa(t))); pi(lambda t: pisca(t, (.4, 2.55), .8 * ri(t) + .12 * cava(t)))
    s_ = -1; f = nulo(b.maos[1]); massa(b.pl, dedo((.03, -.05, -.12), (.03, -.05, -.52), .075, .068, 10), pai=f, voxel=.022)
    NA = V((.05, -.9, 1.40)); DD = dir_((-.42, .3, .85)); PONTA = V((.03, -.05, -.56))
    def p(t):
        c, u, o, tr = cava(t), puxa(t), olha(t), suave(fase(t, tiro - .16, tiro - .02)); d = V((-.1, -.2, .97)).lerp(DD, 1 - u if t > .5 else suave(fase(t, .5, .8))).lerp(V((-.25, -.75, .6)), u * fase(t, tiro - .02, tiro + .06)); r = mira(d); mex = V((.02 * math.sin(t * 24), 0, .03 * math.sin(t * 17))) * c
        dentro = NA + mex - giro(r) @ PONTA; longe = V((1.12, -.72, .82)) + V((0, 0, .05 * math.sin(t * 5))) + V((-.12, .28, .1)) * tr * (1 - fase(t, tiro - .02, tiro + .06)) + V((-.2, -.45, .05)) * fase(t, tiro - .02, tiro + .06) * (1 - fase(t, tiro + .3, tiro + .7)); md = V((.75, -.2, .0)).lerp(dentro, suave(fase(t, .45, .8))).lerp(longe, u)
        return {'pos': (-.35 * u, 0, -2.95), 'rot': (0, 0, .1 * u), 'esc': [E * q * pop(t, 0, .4) * some(t, dur) for q in gel(.035 * math.sin(t * 32) * ri(t))], 'q': (0, 0, .82), 'cr': (0, 0, 0) if t < 1.6 else (.14 * ri(t), 0, .22 * u * (1 - ri(t))), 'md': md, 'gmd': r, 'me': V((-.75, -.15, -.1)).lerp(V((-.45, -.6, .1)), ri(t)), 'cmd': (1, -.1, -.5)}
    pt = b.posar; pt(p)
    def q2m(t, v): q = p(t); return V(q['pos']) + giro(q['rot']) @ (V(q['q']) + v) * E
    def ponta(t): q = p(t); return q2m(t, V(q['md']) + giro(q['gmd']) @ PONTA)
    def nariz(t): q = p(t); return q2m(t, V((0, 0, .86)) + giro(q['cr']) @ V((.05, -.93, .52)))
    fio = cilindro(g, 1, 1, chanfro=0, seg=32); fio.visible_shadow = True
    def estica(t):
        a, z = nariz(t), ponta(t); d = z - a; volta = fase(t, larga, larga + .1); z = a + d * (1 - volta); l = max(.02, (z - a).length); e = max(.03, .13 / math.sqrt(1 + 5 * l)) * (1 - .4 * volta); return {'pos': (a + z) / 2, 'rot': (z - a).to_track_quat('Z', 'Y').to_euler(), 'esc': (e, e, l) if 1.6 < t < larga + .1 else 0}
    seguir(fio, lambda t: estica(t)); gt = massa(g, [((0, 0, 0), .16), ((0, 0, -.13), .11), ((0, 0, -.22), .07)], voxel=.022); anima(gt, lambda t: {'pos': nariz(t) + V((0, 0, .02)), 'esc': (1, 1, 1 + .35 * math.sin(t * 6)) if 1.6 < t < 4.6 else 0})
    bl = massa(g, [((0, 0, 0), .2), ((.12, 0, .06), .13), ((-.1, .02, -.08), .13), ((.02, -.03, -.17), .09)], voxel=.022)
    def voa(t):
        if t < tiro: return {'pos': ponta(t) + V((0, -.03, .06)), 'rot': (0, .3 * math.sin(t * 8), t), 'esc': [1.1 * x * sai(fase(t, 1.75, larga), 2) for x in gel(.1 * math.sin(t * 13))]}
        k = fase(t, tiro, hit); return {'pos': ponta(tiro).lerp(V((.35, -8.2, .1)), k), 'rot': (t * 14, 0, t * 9), 'esc': 1.1 if t < hit else 0}
    anima(bl, voa); splash(hit, dur + .6, .15, m=gosma(alfa=1)); camera_treme(lambda t: .45 * math.exp(-8 * (t - hit)) if t > hit else 0)

@wink
def coco():
    """Cai do céu, espatifa, e ainda se acha."""
    dur = 4.6; cai = .5; estudio(dur, contra=('#ffd08a', '#c8ff7a')); chao(Z); m = mat('#4f260a', rug=.2, verniz=1, pele=.12, c2='#b8722f'); b = nulo(); c = nulo(b)
    esp = [((1.02 * (1 - u) ** .8 * min(1, .72 + 1.8 * u) * math.cos(TAU * (3.3 * u + .2)), 1.02 * (1 - u) ** .8 * min(1, .72 + 1.8 * u) * math.sin(TAU * (3.3 * u + .2)), .42 + 1.95 * u ** .92), mix(.46, .13, u ** .8) * min(1, .5 + 3.2 * u), (1, 1, .92)) for u in np.linspace(0, 1, 120)]; massa(m, esp + [((0, 0, .35 + .18 * k), .85 - .1 * k) for k in range(7)] + [((.07, 0, 2.42), .1), ((.15, -.02, 2.5), .06)], pai=c, voxel=.036, alisa=5)
    pisca1 = lambda t: suave(fase(t, 3.05, 3.15)) * (1 - suave(fase(t, 3.6, 3.7)))
    for s in (-1, 1):
        o = nulo(c, (s * .42, -1.16, 1.02)); olho(o, (0, 0, 0), .23, alto=1.35); anima(o, lambda t, s=s: {'esc': (1, 1, max(.07, 1 - pisca(t, (1.1, 2.6)))) if s < 0 or pisca1(t) < .5 else 0}); bochecha(c, (s * .74, -1.0, .8), .17, '#ff5a5a', (0, 0, s * .62))
    pr = mat('#1c0c04', rug=.25, verniz=.8); fe = tubo(pr, [(-.2, .04, -.05), (0, -.03, .08), (.2, .04, -.05)], .05, pai=nulo(c, (.42, -1.22, 1.02))); anima(fe, lambda t: {'esc': 1 if pisca1(t) >= .5 else 0}); bo = bocona(c, (0, -1.28, .66), .32, .34); anima(bo, lambda t: {'esc': (1, 1, .75 + .25 * math.sin(t * 7))})
    am = lambda t: .4 * math.sin(math.pi * fase(t, cai, cai + .28)) - .16 * math.sin(math.pi * fase(t, cai + .28, cai + .5)); P1, P2 = (1.5, 1.95), (2.05, 2.5)
    pulo = lambda t: sum(math.sin(math.pi * fase(t, *k)) for k in (P1, P2)); ate = lambda t: sum(.16 * math.sin(math.pi * fase(t, k[1], k[1] + .16)) + .1 * math.sin(math.pi * fase(t, k[0] - .12, k[0])) for k in (P1, P2))
    anima(b, lambda t: {'pos': (.7 * (suave(fase(t, *P1)) - suave(fase(t, *P2))), 0, Z + mix(6, 0, entra(fase(t, .1, cai), 2)) + .85 * pulo(t)), 'rot': (0, .08 * math.sin(t * 6) + .14 * pisca1(t), TAU * suave(fase(t, *P2)) + .12 * math.sin(t * 3)), 'esc': [1.12 * k * some(t, dur) for k in gel(am(t) + ate(t) - .1 * pulo(t))]}); anima(c, lambda t: {'rot': (.06 * math.sin(t * 9), .05 * math.sin(t * 8), 0)})
    po = massa(m, [((r * math.cos(a) * 1.0, r * .75 * math.sin(a), 0), .3 + .1 * math.sin(a * 5), (1.2, 1, .3)) for r in (.5, 1.2) for a in np.linspace(0, TAU, 27)[:-1]] + [((1.75 * math.cos(a), 1.25 * math.sin(a), 0), .16, (1.2, 1, .45)) for a in (.3, 1.2, 2.5, 3.5, 4.3, 5.6)], voxel=.04, alisa=5); anima(po, lambda t: {'pos': (0, 0, Z + .02), 'esc': (lambda k: (k, k, 1))(max(1e-3, passa(fase(t, cai, cai + .25), 1.2)) * some(t, dur)) if t > cai else 0})
    espirro([bola(m, .12, seg=28), bola(m, .07, seg=20)], 34, (0, -.2, Z + .2), cai, (3, 7), 9.8, (.7, 1.2), leque=lambda R: V((R.gauss(0, 1), R.uniform(-.5, .4), R.uniform(.3, 1.3))), semente=5, espalha=.8); fedor([(-1.7, .3, -.9, 1.0, 1.1), (1.8, .3, -.8, 1.25, 1.2), (-2.1, .2, -.5, 2.0, 1.2), (2.2, .2, -.6, 2.35, 1.1), (-1.6, .2, -.4, 3.0, 1.1), (1.9, .3, -.5, 3.2, 1.2)])
    for i in range(4): varejeira(lambda t, i=i: (lambda a: {'pos': (.35 * suave(fase(t, 1.5, 2)) * (t < 2.3) + (1.75 + .2 * math.sin(t * 5 + i)) * math.cos(a), 1.2 * math.sin(a) - .1, .55 + .45 * math.sin(t * 4.3 + i * 2) + .25 * i - .3), 'rot': (0, 0, a + math.pi), 'esc': pop(t, .95 + .14 * i, .3) * some(t - .15 * i, dur - .5)})(t * (3.6 + .4 * i) + i * 1.7), 1.35)
    camera_treme(lambda t: .9 * math.exp(-8 * (t - cai)) if t > cai else 0); brilhos([((1.15, -1.7, .55), 3.12, .5), ((-1.6, -.8, 1.4), 3.35, .35)], '#fff2b0')

@wink
def chule():
    """Cheirou o tênis que não devia."""
    dur = 5.0; nocaute = 2.15; estudio(dur, contra=('#c8ff7a', '#8ad8ff')); chao(Z); b = Boneco(('#eb9a6c', '#ffd2ac'), ('#8a4dff', '#b98aff'), ('#2a3a6a', '#4a5f9a'), '#ffffff', iris='#3f7fd6', olho_r=.26, sola='#ff5a3c'); b.braco = .5; E = 1.24; cb = ('#d0481a', '#ff8a3f')
    cabelo(b, cb, [((x, -.15, 1.4), (x * 1.3, -.7 + .25 * abs(x), 1.3 + .1 * (-1) ** i), .32, .09) for i, x in enumerate(np.linspace(-.62, .62, 6))] + [((x, .3, 1.05), (x, .64, .5), .5, .3) for x in (-.45, 0, .45)] + [((s * .75, .05, 1.05), (s * .92, -.05, .7), .2, .08) for s in (-1, 1)])
    cheira = lambda t: suave(fase(t, .75, 1.0)) * (1 - fase(t, 1.5, 1.6)); choque = lambda t: fase(t, 1.5, 1.62) * (1 - fase(t, nocaute + .1, nocaute + .2)); caiu = lambda t: entra(fase(t, nocaute, nocaute + .42), 2); fora = lambda t: suave(fase(t, nocaute + .1, nocaute + .2))
    ar = arco(b.c, mat('#6a1a24', rug=.4), (0, -.78, .33), .18, .1, .034); anima(ar, lambda t: {'esc': 1 if t < 1.5 else 0}); on = tubo(mat('#6a1a24', rug=.4), [(-.2 + .04 * k, 0, .045 * math.sin(k * 1.8)) for k in range(11)], .034, pai=b.c); anima(on, lambda t: {'pos': (.02 * math.sin(t * 60), -.79, .27), 'esc': 1 if 1.5 <= t < nocaute + .1 else 0}); bo = bocona(b.c, (0, -.72, .34), .3, .36); anima(bo, lambda t: {'esc': 1 if t >= nocaute + .1 else 0}); b.sobrancelhas('#8a2f0c', lambda t: (.16 * choque(t), -.35 * choque(t)))
    for s, (ol, pi) in zip((-1, 1), b.olhos): ol(lambda t, s=s: (-.5 * s * choque(t) - (.0 if t > 1.5 else .15), -.6 * (t < 1.5) - .3 * choque(t))); pi(lambda t: pisca(t, (.5,), .85 * cheira(t) + .95 * fora(t)))
    def p(t):
        c, k, f = cheira(t), choque(t), caiu(t); tr = .03 * math.sin(t * 66) * k; ch = math.sin(t * 24) * c; pe = lambda s: V((s * .3, 0, .2)).lerp(V((s * .3, -.98 + .05 * s, .55 + .12 * math.sin(t * 17 + s * 1.5) * math.exp(-1.2 * max(0, t - nocaute - .4)))), f)
        return {'pos': (tr + .95 * f, -.35 - .25 * f, Z + .42 * f + .22 * math.sin(math.pi * fase(t, nocaute + .4, nocaute + .62))), 'rot': (-1.38 * f + .12 * math.sin(math.pi * fase(t, 1.95, nocaute + .05)) * (1 - f), 0, .16 * (1 - f) + 1.12 * f), 'esc': [E * q * pop(t, 0, .4) * some(t, dur) for q in gel(-.06 * k + .02 * ch)], 'q': (0, 0, .8), 'qr': (.16 * c - .12 * k, 0, 0), 'cr': (.14 * c + .05 * ch - .25 * k, .07 * math.sin(t * 40) * k, 0),
                'md': V((.42, -.86, .62)).lerp(V((.3, -.98, .82)), c).lerp(V((.85, -.45, .75)), k).lerp(V((1.1, .1, .62)), f), 'me': V((-.42, -.86, .62)).lerp(V((-.3, -.98, .82)), c).lerp(V((-.85, -.45, .75)), k).lerp(V((-1.1, .1, .62)), f), 'pe': pe(-1), 'pd': pe(1), 'gpe': (-1.1 * f, 0, 0), 'gpd': (-1.1 * f, 0, 0)}
    b.posar(p); fundo = bola(b.cl, .4, (0, 0, -.2), esc=(1.0, .9, .85), pai=b.q); anima(fundo, lambda t: {'esc': (1.0, .9, .85) if t > nocaute + .08 else 0})   # deitado, a calça cobre a barra da camisa
    def mundo(t, v): q = p(t); return V(q['pos']) + giro(q['rot']) @ (V(q['q']) + giro(q['qr']) @ v) * E
    n = nulo(); a = bala('#e8362f', '#ff7a5a'); w = bala('#ffffff', '#f2f4fa'); massa(a, [((0, .32, .02), .3, (.95, 1, 1)), ((0, .36, .3), .25, (1, 1, 1.1)), ((0, .05, -.02), .29, (.95, 1.1, .85)), ((0, -.3, -.08), .29, (1.02, 1.2, .68))], pai=n, voxel=.028); massa(w, [((0, y, -.24), .29, (1.05, 1, .32)) for y in np.linspace(.36, -.42, 12)], pai=n, voxel=.028); massa(w, [((0, -.52, -.1), .2, (1.15, .8, .7))], pai=n, voxel=.026); bola(mat('#2a1a12', rug=.9), .2, (0, .37, .5), esc=(1, 1, .25), pai=n); [tubo(w, [(-.2, .08 - .15 * k, .16 - .07 * k), (0, .06 - .15 * k, .25 - .08 * k), (.2, .08 - .15 * k, .16 - .07 * k)], .028, pai=n) for k in range(3)]; [bola(mat('#5a7a1a', rug=.8), .06, (x, y, z), esc=(1, 1, .5), pai=n, seg=20) for x, y, z in ((.24, -.2, .02), (-.22, .1, .1), (.12, -.45, .06))]
    T = 1.62; ini = mundo(T - .01, (V(p(T)['md']) + V(p(T)['me'])) / 2 + V((0, -.12, .02)))
    def tenis(t):
        if t < T: q = p(t); c = cheira(t); return {'pos': mundo(t, (V(q['md']) + V(q['me'])) / 2 + V((0, -.12, .02))), 'rot': (.5 * c + .15, 0, .16), 'esc': 1.35 * pop(t, .05, .4)}
        k = t - T; z = ini.z + 2.2 * k - 7 * k * k; ch = Z + .42; tq = (2.2 + math.sqrt(2.2 ** 2 + 28 * (ini.z - ch))) / 14; j = max(0, t - T - tq); return {'pos': (ini.x + 2.15 * min(k, tq + .3), ini.y - .25 * min(k, tq), max(ch, z) + .3 * max(0, math.sin(math.pi * sat(j / .32))) * (j > 0)), 'rot': (.65 + (TAU - .65) * suave(fase(t, T, T + tq)), .5 * math.sin(math.pi * sat(k / tq)), .16 + .7 * suave(fase(t, T, T + tq + .3))), 'esc': 1.35 * some(t, dur)}
    anima(n, tenis); R = random.Random(3); o0 = tenis(1.0)['pos']; bolas_fumaca([(V(o0) + V((R.uniform(-.25, .25), -.1, .45)), (R.uniform(-.7, .7), R.uniform(-.3, .3), R.uniform(1.0, 2.2)), .35 + .11 * i, R.uniform(.12, .22), R.uniform(.7, 1.1)) for i in range(12)], gas()); fedor([(o0[0] - .75, -1.6, o0[2] - .1, .35, .9), (o0[0] + .8, -1.6, o0[2], .55, .9), (o0[0] - .9, -1.6, o0[2], 1.0, 1.0), (o0[0] + .9, -1.6, o0[2] - .1, 1.15, 1.0), (2.0, -.9, -1.15, 3.0, 1.1), (2.6, -.8, -1.2, 3.3, 1.1), (2.2, -.9, -1.15, 3.75, 1.0)])
    es = [estrela(mat('#ffd21f', rug=.15, verniz=1, emite=.4, c2='#fff0a0'), .2, res=60) for _ in range(5)]
    for i, o in enumerate(es): anima(o, lambda t, i=i: (lambda a: {'pos': (-.95 + 1.0 * math.cos(a), .35 + .75 * math.sin(a), .5 + .1 * math.sin(t * 6 + i)), 'rot': (0, 0, t * 4), 'esc': .24 * pop(t, nocaute + .55 + .06 * i, .25) * some(t, dur)})(t * 3.4 + i * TAU / 5))
    bate = nocaute + .4; bolas_fumaca([((-.5 + 1.1 * math.cos(a), .2 + .5 * math.sin(a), Z + .15), (3.4 * math.cos(a), 1.4 * math.sin(a), .8), bate, .26, .8) for a in np.linspace(0, TAU, 12)[:-1]]); camera_treme(lambda t: .6 * math.exp(-8 * (t - bate)) if t > bate else .0)

@wink
def manivela():
    """Caixinha de surpresa mal-educada: gira a manivela e sobe… o recado."""
    dur = 4.6; pula = 2.62; estudio(dur, contra=('#8ad8ff', '#ff9fd0')); b = nulo(); pl = bala('#f0a06a', '#ffd9b0'); K = [(-.46, .23, .56), (-.15, .24, .66), (.16, .23, .62), (.45, .2, .5)]
    massa(pl, [((0, 0, 0), .58, (1.12, .62, 1.0)), ((0, 0, .28), .5, (1.2, .68, .8)), ((0, 0, -.45), .46, (1, .7, 1))] + [q for x, r, z in K for q in dedo((x * .92, .0, z - .35), (x, -.02, z), r * .95, r, 6)] + [q for x, r, z in K for q in dedo((x, .02, z), (x, .38, z - .12), r, r * .9, 5)] + dedo((-.58, -.02, -.25), (-.82, .0, .12), .2, .19, 7) + dedo((-.82, 0, .12), (-.66, .2, .42), .19, .16, 6) + dedo((0, 0, -.6), (0, 0, -1.35), .4, .37, 8), pai=b, voxel=.034, alisa=8)
    pu = bala('#2f56c8', '#6a93ff'); girar(pu, [(.46, -2.6), (.62, -2.6), (.6, -1.5), (.62, -1.2), (.5, -1.15), (.42, -1.2), (.42, -2.6)], pai=b); rosca(bala('#ffffff'), .6, .075, (0, 0, -1.2), pai=b); [bola(ouro(), .08, (.25 * s, -.57, -1.65), pai=b) for s in (-1, 1)]
    d = nulo(b); massa(pl, dedo((-.15, 0, -.3), (-.15, 0, 1.0), .225, .212, 16) + dedo((-.15, 0, 1.0), (-.15, -.04, 1.72), .212, .185, 12) + [((-.15, 0, z), r, (1.06, 1, .8)) for z, r in ((.98, .232), (1.42, .216))], pai=d, voxel=.026, alisa=4); un = nulo(d, (-.15, -.196, 1.66)); un.rotation_euler = (.06, 0, 0); massa(mat('#ffe2d8', rug=.1, verniz=1), [((x, .05 * (x / .09) ** 2, z), .042, (1, .55, 1)) for x in np.linspace(-.085, .085, 7) for z in np.linspace(-.1, .09, 7)], pai=un, voxel=.014); [tubo(mat('#c9743f', rug=.5), [(-.15 - w, -.17 - .02 * (z < 1.2), z), (-.15, -.232 + .02 * (z > 1.2), z + .02), (-.15 + w, -.17 - .02 * (z < 1.2), z)], .013, pai=d) for z, w in ((.93, .13), (.98, .15), (1.03, .13), (1.39, .11), (1.44, .11))]
    V_ = lambda t: 4.0 * suave(fase(t, .5, 2.3)) ; sobe = lambda t: .42 * (V_(t) / 4) + .05 * math.sin(V_(t) * TAU) * (t < 2.3); est = lambda t: passa(fase(t, pula, pula + .26), 2.4)
    anima(d, lambda t: {'pos': (0, 0, -1.55 + (sobe(t) - .16 * suave(fase(t, 2.36, 2.58))) * (1 - fase(t, pula, pula + .05)) + 1.55 * est(t))})
    eixo = nulo(b, (.62, 0, -.18)); pr = prata(); cilindro(pr, .2, .16, (.06, 0, 0), rot=(0, math.pi / 2, 0), pai=eixo, chanfro=.04); gi = nulo(eixo); cilindro(pr, .075, .5, (.3, 0, 0), rot=(0, math.pi / 2, 0), pai=gi, chanfro=.02); capsula(pr, (.52, 0, 0), (.52, 0, .62), .085, pai=gi); cilindro(pr, .06, .45, (.72, 0, .62), rot=(0, math.pi / 2, 0), pai=gi, chanfro=.02); bola(bala('#e8252f', '#ff6a5a'), .2, (.98, 0, .62), pai=gi); anima(gi, lambda t: {'rot': (TAU * V_(t) + .15 * math.sin(t * 60) * fase(t, 2.3, 2.4) * (1 - fase(t, pula, pula + .02)) - 9 * TAU * .12 * sai(fase(t, pula, pula + .8)), 0, 0)})
    treme = lambda t: fase(t, 2.34, 2.45) * (1 - fase(t, pula, pula + .02)); anima(b, lambda t: {'pos': (.03 * math.sin(t * 75) * treme(t), 0, -.35 - 3.6 * (1 - sai(fase(t, 0, .45))) - 5 * entra(fase(t, dur - .42, dur - .04), 2)), 'rot': (0, .05 * math.sin(V_(t) * TAU) * (t < 2.3) + .13 * math.sin((t - pula) * 7) * math.exp(-.8 * max(0, t - pula)) * (t > pula), .28 * math.sin((t - pula) * 2.6) * (t > pula) * .6), 'esc': [1.12 * k for k in gel(.09 * treme(t) - .16 * tremor(t - pula, 4, 5))]})
    raios_luz('#ffd86a', 16, 6.5, pula, dur - .3, .8, .3, 2.5, (-.17, 1.0)); confetes(46, (-.17, .3, .9), pula, semente=9); brilhos([((x, -.8, z), t0, .42) for x, z, t0 in ((-.95, 1.95, 2.8), (.75, 2.0, 2.95), (.6, .9, 3.3), (-1.1, 1.0, 3.5))]); camera_treme(lambda t: .6 * math.exp(-8 * (t - pula)) if t > pula else 0)
