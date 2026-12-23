"""python miniaturas.py [wink...]: miniatura .webp transparente de cada wink, para a lista de winks do app."""
import sys, os, glob; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from PIL import Image; from kit import ler, acabamento, COM_CHAO, PASTA, FPS
# O instante que melhor resume cada cena.
T = dict(toc=.36, balao=.4, flechada=2.6, rock=1.0, danca=2.0, bu=3.0, fogos=1.95, unicornio=1.5, dinheiro=1.5, foguete=1.0, gol=2.9, coroa=1.05, ideia=2.6, ovni=1.45, sorvete=.7, porquinho=1.7, careta=1.7, balada=1.7, mosca=1.4, beijo=.45, coracoes=1.6, risada=1.0, chuva=1.9, festa=1.3, sapo=1.05, fogo=1.7, tchau=1.0, flores=2.2, estrelas=.62, raio=.62, bolo=2.6,
    dancarino=2.1, bexigada=.8, casquinha=3.1, roqueiro=1.05, et=2.4, sorriso=2.3, gargalhada=2.2, paixao=2.05, espiada=2.9, beijoca=1.6, porco=3.5, reverencia=1.0,
    pum=2.6, arroto=2.35, vomito=2.7, meleca=2.2, coco=2.65, chule=1.1, manivela=3.3)
# Recorte (centro x, centro y, altura) em fração do quadro; o resto aparece inteiro.
Z = dict(flechada=(.5, .5, 1), rock=(.5, .5, 1.1), bu=(.5, .5, 1.1), coroa=(.5, .45, .9), ideia=(.5, .45, 1), porquinho=(.52, .45, 1), careta=(.5, .45, 1), sorvete=(.5, .35, .85), mosca=(.36, .55, .95), risada=(.5, .5, .85), estrelas=(.5, .5, .95), beijo=(.5, .5, 1), tchau=(.5, .45, 1.05), balao=(.23, .22, .62), sapo=(.5, .74, .62), foguete=(.5, .45, 1), bolo=(.5, .45, .95), gol=(.52, .42, .95), fogo=(.5, .5, 1.05), toc=(.5, .52, .8), balada=(.5, .5, 1.05), danca=(.5, .4, 1.05), flores=(.5, .45, 1.05),
    dancarino=(.5, .5, 1.05), casquinha=(.5, .5, 1.05), roqueiro=(.5, .5, 1.05), et=(.5, .5, 1.05), sorriso=(.5, .5, 1), gargalhada=(.5, .5, 1), paixao=(.5, .5, 1), beijoca=(.5, .5, 1), porco=(.5, .5, 1.05), reverencia=(.5, .5, 1.05), pum=(.445, .5, 1.12), arroto=(.48, .5, 1.3), vomito=(.5, .5, 1.02), meleca=(.5, .4, .85), coco=(.52, .55, .95), chule=(.5, .5, 1.02), manivela=(.5, .5, 1.05))
os.makedirs(PASTA + '/saida/mp4', exist_ok=True)
for w in sys.argv[1:] or T:
    f = f'{PASTA}/saida/{w}/{int(T[w] * FPS):04d}.exr'
    if not os.path.exists(f): print('falta', w); continue
    c, a = acabamento(ler(f), .5, w in COM_CHAO); a = np.clip((a - .02) / .98, 0, 1); px = np.concatenate([np.where(a > 0, np.clip(c / np.maximum(a, 1e-3), 0, 1), 0), a], -1); i = Image.fromarray((px * 255 + .5).astype('u1'), 'RGBA')
    x, y, h = Z.get(w, (.5, .5, 1.25)); h *= i.height; l = h * 1.13; i = i.crop((int(i.width * x - l / 2), int(i.height * y - h / 2), int(i.width * x + l / 2), int(i.height * y + h / 2))).resize((272, 240), Image.LANCZOS); i.save(f'{PASTA}/saida/mp4/{w}.webp', quality=86, method=6)
