"""python empacota.py <wink> [crf]: junta os EXR em dois .mp4 que tocam em qualquer navegador, com transparência.
O H.264 não tem canal de transparência: a metade de cima leva a cor e a de baixo, a transparência. O app remonta (telaWink, em public/app.js).
  <wink>.mp4       2560x1440 a 60 quadros (computador)
  <wink>.leve.mp4  1280x720 a 30 quadros (celular, internet lenta, placa de vídeo fraca)"""
import sys, os, subprocess, glob; from concurrent.futures import ThreadPoolExecutor; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from kit import ler, acabamento, COM_CHAO, PASTA, FPS, L, A
nome = sys.argv[1]; crf = sys.argv[2] if len(sys.argv) > 2 else '23'; fs = sorted(glob.glob(f'{PASTA}/saida/{nome}/[0-9][0-9][0-9][0-9].exr')); os.makedirs(PASTA + '/saida/mp4', exist_ok=True); s = f'{PASTA}/saida/mp4/{nome}'
cor = ['-pix_fmt', 'yuv420p', '-profile:v', 'high', '-bf', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an']; x264 = ['-c:v', 'libx264', '-preset', 'slow', '-threads', '4']
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{A * 2}', '-r', str(FPS), '-i', '-',
    '-filter_complex', '[0]scale=out_color_matrix=bt709:out_range=tv,split[a][b];[b]select=not(mod(n\\,2)),scale=1280:1440:flags=lanczos[c]',
    '-map', '[a]', *x264, '-crf', crf, '-level', '5.2', '-g', '120', *cor, s + '.mp4', '-map', '[c]', '-r', str(FPS // 2), *x264, '-crf', '25', '-g', '60', *cor, s + '.leve.mp4'], stdin=subprocess.PIPE)
def quadro(px): c, a = acabamento(px, chao=nome in COM_CHAO); return (np.concatenate([c, np.repeat(a, 3, -1)]) * 255 + .5).astype('u1').tobytes()
with ThreadPoolExecutor(6) as ts:
    fila = []
    for f in fs:
        fila.append(ts.submit(quadro, ler(f))) # ler usa o bpy: só na linha principal
        if len(fila) > 8: ff.stdin.write(fila.pop(0).result())
    for q in fila: ff.stdin.write(q.result())
ff.stdin.close(); assert ff.wait() == 0; print(nome, len(fs), 'quadros', *(os.path.getsize(s + x) // 1024 for x in ('.mp4', '.leve.mp4')), 'KB')
