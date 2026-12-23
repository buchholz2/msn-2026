# refaz.sh wink:quadros…  (refaz um por vez, com novas tentativas se a GPU falhar)
cd ~/compilar/winks3d; export PATH=/opt/homebrew/bin:$PATH
for par in "$@"; do w=${par%:*}; n=${par#*:}
  for t in 1 2 3 4 5 6; do nice .venv/bin/python render.py $w --amostras=12 > saida/$w.log 2>&1 && break; sleep 5; done
  [ $(ls saida/$w | grep -c '^0[0-9]*\.exr$') -eq $n ] && .venv/bin/python empacota.py $w >> saida/feito.log 2>&1
done
