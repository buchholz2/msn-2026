import sys, os; sys.path.insert(0, os.getcwd())
import numpy as np; from PIL import Image; from kit import ler, acabamento, COM_CHAO
ims = []
for x in sys.argv[2:]:
    w, q = x.split(':'); c, a = acabamento(ler(f'saida/{w}/{int(q):04d}.exr'), chao=w in COM_CHAO); ims.append(Image.fromarray(((c + (1 - a) * np.array((.94, .957, .98))) * 255).clip(0, 255).astype('u1')).resize((1000, 562), Image.LANCZOS))
col = 2; f = Image.new('RGB', (2000, 562 * -(-len(ims) // col)))
for i, m in enumerate(ims): f.paste(m, (i % col * 1000, i // col * 562))
f.save(sys.argv[1])
