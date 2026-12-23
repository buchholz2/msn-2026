"""python render.py <wink> [--previa=N] [--saida=pasta] [--de=q --ate=q] [--eevee]
--previa=N: só N quadros espalhados, pequenos, numa folha de contato. Sem isso, renderiza os EXR de todos os quadros."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import warnings; warnings.filterwarnings("ignore")
import kit, bpy, importlib, glob
from kit import *
arg = lambda n, d=None: next((a.split('=', 1)[1] if '=' in a else True for a in sys.argv if a.split('=')[0] == '--' + n), d)
cenas = {}
for f in sorted(glob.glob(kit.PASTA + '/cenas*.py')): m = importlib.import_module(os.path.basename(f)[:-3]); cenas.update({k: v for k, v in m.CENAS.items()})
nome = sys.argv[1]; saida = arg('saida', kit.PASTA + '/saida'); os.makedirs(f'{saida}/{nome}', exist_ok=True)
t0 = time.time(); cenas[nome](); n = kit.CENA.n; s = bpy.context.scene
prev = arg('previa')
if prev:
    from PIL import Image
    prev = int(prev); s.render.resolution_percentage = int(arg('pct', 40)); motor(int(arg('amostras', 24)), eevee=bool(arg('eevee'))); ims = []
    qs = [int(float(x) * FPS) for x in arg('t').split(',')] if arg('t') else [int(n * (i + .5) / prev) for i in range(prev)]
    print('montou em %.1fs' % (time.time() - t0)); t0 = time.time()
    for q in qs: f = f'{saida}/{nome}/p{q:04d}.exr'; quadro(q, f); g = f[:-4] + '.png'; salvar_png(ler(f), g, (.93, .95, .98) if arg('claro') else None); ims.append(Image.open(g)); os.remove(f)
    w, h = ims[0].size; col = min(4, len(ims)) if len(ims) > 3 else len(ims); fol = Image.new('RGB', (w * col, h * -(-len(ims) // col)))
    for i, im in enumerate(ims): fol.paste(im, (i % col * w, i // col * h))
    fol.save(f'{saida}/{nome}.png'); print('%.2fs por quadro' % ((time.time() - t0) / len(qs)))
else:
    motor(int(arg('amostras', 40)), eevee=bool(arg('eevee')))
    for q in range(int(arg('de', 0)), int(arg('ate', n))):
        f = f'{saida}/{nome}/{q:04d}.exr'
        if not os.path.exists(f): quadro(q, f + '.tmp.exr'); os.replace(f + '.tmp.exr', f)
    print(nome, n, 'quadros em %.0fs' % (time.time() - t0))
