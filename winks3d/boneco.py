"""Boneco articulado dos winks clássicos: cabeção, braços e pernas com cotovelo e joelho (a mão e o pé vão aonde a cena manda)."""
from comum import *
V = Vector
def chao(z=-2.05, tam=14):
    """Chão invisível: só a sombra aparece por cima da tela de quem recebe."""
    P.primitive_plane_add(size=tam); o = C.object; o.location = (0, 0, z); o.is_shadow_catcher = True; o.visible_glossy = False; return o
def seguir(o, f):
    """Como anima(), mas o giro nunca dá pulo de volta inteira entre dois quadros."""
    ant = [None]
    def g(t):
        d = f(t); e = Euler(d['rot']) if not isinstance(d['rot'], Euler) else d['rot'].copy()
        if ant[0]: e.make_compatible(ant[0])
        ant[0] = e; d['rot'] = e[:]; return d
    return anima(o, g)
def mira(d): return V(d).to_track_quat('-Z', 'Y').to_euler()
def dobrar(a, h, la, lb, para):
    """Onde fica o cotovelo (ou joelho) entre a e h, dobrando para o lado `para`. Devolve (junta, ponta)."""
    a, h = V(a), V(h); d = h - a; l = max(1e-4, d.length); n = d / l; l = min(l, (la + lb) * .999); h = a + n * l; x = (la * la - lb * lb + l * l) / (2 * l); y = math.sqrt(max(0, la * la - x * x)); p = V(para) - n * V(para).dot(n)
    return a + n * x + (p.normalized() if p.length > 1e-4 else V((0, 1, 0))) * y, h
def membro(m1, m2, pai, la, lb, r, r2, a, h, para, ponta=None, giro=None):
    """Dois ossos de a(t) até h(t). `ponta` (mão, pé) acompanha o segundo osso, ou gira com giro(t)."""
    c, b = capsula(m1, (0, 0, 0), (0, 0, -la), r, (r + r2) / 2, pai=pai), capsula(m2, (0, 0, 0), (0, 0, -lb), (r + r2) / 2 * .955, r2, pai=pai) # um tiquinho menor: esferas iguais no mesmo lugar deixam manchas na junta
    pa = para if callable(para) else lambda t: para
    j = lambda t: dobrar(a(t), h(t), la, lb, pa(t))
    seguir(c, lambda t: {'pos': V(a(t)), 'rot': mira(j(t)[0] - V(a(t)))}); seguir(b, lambda t: (lambda k: {'pos': k[0], 'rot': mira(k[1] - k[0])})(j(t)))
    if ponta: ponta.parent = pai; seguir(ponta, lambda t: (lambda k: {'pos': k[1], 'rot': giro(t) if giro else mira(k[1] - k[0])})(j(t)))
def olhao(pai, pos, r=.24, iris='#3f7fd6', palp=None, rot=(0, 0, 0), alto=1.2):
    """Olho com branco, íris, pupila e pálpebra. Devolve (olhar(f), piscar(f)): f(t) = (x, z) de -1 a 1; e 0 aberto … 1 fechado."""
    n = nulo(pai, pos); n.rotation_euler = rot; e = nulo(n); e.scale = (1, .55, alto); bola(mat('#ffffff', rug=.1, verniz=1), r, pai=e); g = nulo(e)
    p = nulo(g, (0, -r * .87, 0)); bola(mat(iris, rug=.15, verniz=1, emite=.12), r * .56, esc=(1, .22, .88), pai=p); bola(mat('#0d0a12', rug=.06, verniz=1), r * .34, (0, -r * .07, 0), esc=(1, .24, .88), pai=p); w = luzente('#ffffff', 1.6); bola(w, r * .13, (-r * .2, -r * .125, r * .22), esc=(1, .35, 1), pai=p, seg=20); bola(w, r * .07, (r * .17, -r * .13, -r * .17), esc=(1, .35, 1), pai=p, seg=16)
    lid = None
    if palp:
        lid = nulo(e); me = bola(palp, r * 1.1, pai=lid, seg=64).data; import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True); bm.to_mesh(me); bm.free()
    def olhar(f): anima(g, lambda t: (lambda q: {'rot': (-q[1] * .5, 0, q[0] * .55)})(f(t)))
    def piscar(f): anima(lid, lambda t: {'rot': (mix(-.62, 1.5, sat(f(t))), 0, 0)}) if lid else None
    olhar(lambda t: (0, 0)); piscar(lambda t: pisca(t)); return olhar, piscar
def pisca(t, ts=(.9, 2.6), base=0): return max([base] + [math.sin(math.pi * fase(t, k, k + .16)) for k in ts])
def bocona(pai, pos, larg=.5, alt=.4, dentes=True, rot=(0, 0, 0)):
    """Boca aberta de gargalhada: reta em cima, redonda embaixo. Devolve o nó (escale z para abrir e fechar)."""
    n = nulo(pai, pos); n.rotation_euler = rot; massa(mat('#4a0a18', rug=.45), [((x * larg, .1 * larg * x * x * 2, -alt * .5 * (1 - x * x) ** .5), .06 * larg + alt * .5 * math.sqrt(max(0, 1 - x * x)), (1, .4, 1)) for x in np.linspace(-.94, .94, 21)], pai=n, voxel=.03 * max(.6, larg))
    if dentes: massa(mat('#ffffff', rug=.12, verniz=1), [((x * larg * .8, -.12 * alt + .16 * larg * x * x, -.07 * alt), .13 * alt, (1, .7, 1)) for x in np.linspace(-1, 1, 22)], pai=n, voxel=.022)
    bola(bala('#ff4f74', '#ff8aa4'), larg * .52, (0, -.1 * alt, -alt * .78), esc=(1, .45, .5), pai=n); return n
class Boneco:
    """Medidas: pé no z=0, quadril em .82, pescoço em 1.7, cabeça até uns 3.1."""
    def __init__(s, pele=('#e98f62', '#ffc79c'), camisa=('#ff7a1f', '#ffb23f'), calca=('#2f56c8', '#4f7cf0'), tenis='#ffffff', manga=True, iris='#4a8a3f', sola='#ffffff', olho_r=.235):
        s.r = nulo(); s.q = nulo(s.r); s.c = nulo(s.q, (0, 0, .86)); s.pl = bala(*pele); s.ca = massinha(*camisa); s.cl = massinha(*calca); s.pele, s.manga = pele, manga; s.braco = .4
        massa(s.ca, [((0, 0, .02 + .1 * k), mix(.43, .33, k / 7), (1.02, .82, 1)) for k in range(8)], pai=s.q, voxel=.035); massa(s.cl, [((0, 0, -.1), .42, (1.04, .86, .68)), ((-.2, 0, -.2), .24), ((.2, 0, -.2), .24)], pai=s.q, voxel=.035)
        massa(s.pl, [((0, 0, .78), .84, (1.03, .93, .96)), ((0, -.05, .5), .66, (1.1, .95, .8)), ((-.88, .02, .62), .17, (.7, .6, 1)), ((.88, .02, .62), .17, (.7, .6, 1)), ((0, 0, -.02), .2)], pai=s.c, voxel=.04, alisa=8)
        bola(bala(pele[0], pele[1]), .115, (0, -.86, .58), esc=(1.1, .9, .9), pai=s.c); s.olhos = [olhao(s.c, (k * .33, -.7, .8), olho_r, iris, s.pl, (0, 0, k * .22)) for k in (-1, 1)]; [bochecha(s.c, (k * .58, -.63, .46), .16, '#ff6a6a', (0, 0, k * .55)) for k in (-1, 1)]
        s.maos = []; s.pes = []
        for k in (-1, 1):
            m = nulo(); massa(s.pl, [((0, 0, -.1), .165, (1, .85, 1.05)), *dedo((-k * .1, -.05, -.02), (-k * .2, -.12, -.12), .065, .055, 5), *[((x, -.03, -.22), .068, (1, 1, 1.1)) for x in (-.1, 0, .1)]], pai=m, voxel=.026); s.maos.append(m)
            p = nulo(); massa(bala(tenis), [((0, .02, -.02), .19, (1, 1.05, .9)), ((0, -.16, -.06), .19, (1.02, 1.25, .72)), ((0, -.02, .1), .15)], pai=p, voxel=.03); massa(bala(sola), [((0, y, -.17), .185, (1.04, 1, .3)) for y in np.linspace(.07, -.26, 9)], pai=p, voxel=.03); s.pes.append(p)
    def sobrancelhas(s, c='#3a2216', f=None):
        """f(t) → (altura, brava): brava > 0 desce no meio."""
        m = mat(c, rug=.5)
        for k in (-1, 1): n = nulo(s.c, (k * .34, -.86, 1.17)); tubo(m, [(-.19, .05, 0), (0, -.01, .05), (.19, .05, 0)], .052, pai=n); anima(n, (lambda t, k=k: (lambda q: {'pos': (k * .34, -.86, 1.17 + q[0]), 'rot': (0, k * -q[1], k * .25)})(f(t) if f else (0, 0))))
    def posar(s, f, joelho=(0, -1, .1)):
        """f(t) → pos, rot, esc do corpo todo; q, qr: quadril e tronco; cr: cabeça; me, md: mãos (no tronco); pe, pd: pés; gme, gmd, gpe, gpd: giros."""
        cache = {}
        def d(t):
            if t not in cache: cache[t] = {'pos': (0, 0, 0), 'rot': (0, 0, 0), 'esc': 1, 'q': (0, 0, .82), 'qr': (0, 0, 0), 'cr': (0, 0, 0), 'me': (-.72, -.12, .0), 'md': (.72, -.12, .0), 'pe': (-.24, 0, .2), 'pd': (.24, 0, .2), **f(t)}
            return cache[t]
        anima(s.r, lambda t: {k: d(t)[k] for k in ('pos', 'rot', 'esc')}); anima(s.q, lambda t: {'pos': d(t)['q'], 'rot': d(t)['qr']}); anima(s.c, lambda t: {'pos': (0, 0, .86), 'rot': d(t)['cr']})
        for i, (k, mm, pp) in enumerate(((-1, 'me', 'pe'), (1, 'md', 'pd'))):
            gm, gp = 'g' + mm, 'g' + pp
            membro(s.ca, s.ca if s.manga else s.pl, s.q, s.braco, s.braco, .135, .115, lambda t, k=k: V((k * .34, 0, .6)), lambda t, mm=mm: d(t)[mm], lambda t, k=k, mm=mm: d(t).get('c' + mm, (k * .7, .5, -.5)), s.maos[i], (lambda t, gm=gm: d(t)[gm]) if gm in d(0) else None)
            membro(s.cl, s.cl, s.r, .4, .4, .175, .14, lambda t, k=k: V(d(t)['q']) + Euler(d(t)['qr']).to_matrix() @ V((k * .2, 0, -.18)), lambda t, pp=pp: d(t)[pp], joelho, s.pes[i], lambda t, gp=gp: d(t).get(gp, (0, 0, 0)))
        return s
