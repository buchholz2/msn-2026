#!/bin/bash
# Reinicia o servidor do MSN 2026 depois de copiar uma versão nova dos arquivos.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:$PATH"
cargo build --release -p msn-servidor
launchctl kickstart -k "gui/$(id -u)/br.msn2026.servidor"
sleep 2
curl -fsS --max-time 5 http://127.0.0.1:3000/api/info >/dev/null && echo "Servidor atualizado e respondendo." || echo "Veja logs/servidor.log"
