#!/bin/bash
# Para e remove os serviços do MSN 2026 do Mac. Os dados (pasta data/) e o .env ficam,
# a não ser que você rode com APAGAR_DADOS=1.
set -uo pipefail
cd "$(dirname "$0")/.."
for nome in servidor caddy tunel acordado; do
  launchctl bootout "gui/$(id -u)/br.msn2026.${nome}" 2>/dev/null && echo "  parado: ${nome}"
  rm -f "$HOME/Library/LaunchAgents/br.msn2026.${nome}.plist"
done
if [ "${APAGAR_DADOS:-0}" = "1" ]; then
  rm -rf data logs
  echo "  dados apagados (data/ e logs/)"
fi
echo "Pronto. Para instalar de novo: bash servidor-mac/instalar.sh"
