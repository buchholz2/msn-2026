#!/bin/bash
# No Mac: renderiza e empacota os winks pedidos, 2 de cada vez (se a GPU recusar um quadro, retoma de onde parou). ./tudo.sh "wink1 wink2 ..."
cd "$(dirname "$0")"; export PATH=/opt/homebrew/bin:$PATH; mkdir -p saida
echo $1 | xargs -n1 -P2 sh -c 'for t in 1 2 3; do nice .venv/bin/python render.py $0 --amostras=12 > saida/$0.log 2>&1 && break; done; .venv/bin/python empacota.py $0 >> saida/feito.log 2>&1; tail -1 saida/$0.log'
