"""python empacota.py <wink> [crf]: junta os EXR num .mp4 que toca em qualquer navegador, com transparência.
O H.264 não tem canal de transparência: a metade de cima leva a cor e a de baixo, a transparência. o app remonta (telaWink, em public/app.js)."""
import sys, os, subprocess, glob; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from kit import ler, acabamento, PASTA, FPS
nome = sys.argv[1]; crf = sys.argv[2] if len(sys.argv) > 2 else '26'; fs = sorted(glob.glob(f'{PASTA}/saida/{nome}/[0-9][0-9][0-9][0-9].exr')); os.makedirs(PASTA + '/saida/mp4', exist_ok=True); W, H = 1600, 896; s = f'{PASTA}/saida/mp4/{nome}.mp4'
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H * 2}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'slower', '-crf', crf, '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-g', '60', '-bf', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', s], stdin=subprocess.PIPE)
for f in fs:
    c, a = acabamento(ler(f)); y = (c.shape[0] - H) // 2; c, a = c[y:y + H], a[y:y + H]; ff.stdin.write((np.concatenate([c, np.repeat(a, 3, -1)]) * 255 + .5).astype('u1').tobytes())
ff.stdin.close(); assert ff.wait() == 0; print(nome, len(fs), 'quadros', os.path.getsize(s) // 1024, 'KB')
