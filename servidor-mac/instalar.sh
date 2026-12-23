#!/bin/bash
# =============================================================================
#  MSN 2026 — instalação do SERVIDOR num Mac
#
#  Uso (no Terminal do Mac, dentro da pasta do projeto):
#      bash servidor-mac/instalar.sh
#
#  O que ele faz:
#   1. Confere/instala Rust e Caddy (pelo Homebrew) e compila o servidor.
#   2. Configura o .env (contato de privacidade, administradores, endereço público).
#   3. Cria serviços que ligam sozinhos com o Mac (launchd): o servidor do MSN,
#      o Caddy (HTTPS com certificado válido e gratuito) e um "não dormir".
#
#  Modos:
#   MODO=portas (padrão) → HTTPS válido via Caddy + domínio grátis sslip.io baseado no seu IP.
#                          Precisa abrir no roteador: TCP 80, TCP 443 e UDP 3478 → este Mac.
#   MODO=tunel           → Para quando a operadora não deixa abrir portas (CGNAT).
#                          Usa Cloudflare Tunnel (endereço https://xxxx.trycloudflare.com).
# =============================================================================
set -euo pipefail

cd "$(dirname "$0")/.."
PROJ="$(pwd)"
MODO="${MODO:-portas}"
LA="$HOME/Library/LaunchAgents"
LOGS="$PROJ/logs"
mkdir -p "$LA" "$LOGS"

azul()  { printf "\n\033[1;34m%s\033[0m\n" "$*"; }
ok()    { printf "  \033[32m✓\033[0m %s\n" "$*"; }
aviso() { printf "  \033[33m!\033[0m %s\n" "$*"; }

[ "$(uname)" = "Darwin" ] || { echo "Este script é para macOS."; exit 1; }

# ---------------------------------------------------------------- Homebrew
azul "1/5  Programas necessários"
if ! command -v brew >/dev/null 2>&1; then
  echo "  O Homebrew (gerenciador de programas do Mac) não está instalado."
  echo "  Instale com o comando abaixo, feche e abra o Terminal, e rode este script de novo:"
  echo '    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"'
  exit 1
fi
BREW_PREFIX="$(brew --prefix)"
export PATH="$HOME/.cargo/bin:$PATH"
command -v cargo >/dev/null 2>&1 || brew install rust
ok "Rust $(rustc --version | awk '{print $2}')"
if [ "$MODO" = "tunel" ]; then
  command -v cloudflared >/dev/null 2>&1 || brew install cloudflared
  ok "cloudflared $(cloudflared --version 2>&1 | head -1 | awk '{print $3}')"
else
  command -v caddy >/dev/null 2>&1 || brew install caddy
  ok "Caddy $(caddy version | awk '{print $1}')"
fi

azul "2/5  Compilando o servidor (alguns minutos na primeira vez)"
cargo build --release -p msn-servidor
ok "servidor compilado"

# ------------------------------------------------------------------- .env
azul "3/5  Configuração"
LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo '?')"
PUB_IP="$(curl -fsS --max-time 8 https://api.ipify.org 2>/dev/null || echo '')"

pergunta() { local var="$1" texto="$2" padrao="${3:-}"; local v; read -r -p "  $texto${padrao:+ [$padrao]}: " v; printf -v "$var" '%s' "${v:-$padrao}"; }

if [ -f .env ] && grep -q '^PUBLIC_HOST=' .env; then
  aviso ".env já existe — mantendo (apague o arquivo .env para configurar de novo)"
  DOMINIO="$(grep '^PUBLIC_HOST=' .env | cut -d= -f2)"
else
  if [ "$MODO" = "tunel" ]; then
    DOMINIO=""
  else
    PADRAO=""
    [ -n "$PUB_IP" ] && PADRAO="$(echo "$PUB_IP" | tr '.' '-').sslip.io"
    echo "  Endereço público do servidor. Sem domínio próprio, use o sslip.io (grátis, baseado no seu IP)."
    pergunta DOMINIO "Domínio" "$PADRAO"
  fi
  pergunta CONTATO "E-mail de contato para privacidade (LGPD — obrigatório publicar)" ""
  pergunta CONTROLADOR "Seu nome (responsável pelo serviço)" ""
  pergunta ADMINS "E-mail(s) de quem vai moderar denúncias (separados por vírgula)" "$CONTATO"
  GIPHY="$(grep '^GIPHY_API_KEY=' .env 2>/dev/null | cut -d= -f2 || true)"
  cat > .env <<ENV
# Gerado por servidor-mac/instalar.sh em $(date '+%d/%m/%Y %H:%M')
PORT=3000
HTTPS_PORT=0
TRUST_PROXY=1
# Só no modo túnel o IP real vem no cabeçalho da Cloudflare (CF-Connecting-IP).
CONFIAR_CLOUDFLARE=$( [ "$MODO" = "tunel" ] && echo 1 || echo 0 )
PUBLIC_HOST=${DOMINIO}
# No modo túnel a porta UDP não chega até aqui: usa STUN público (o Google vê os IPs só para isso).
STUN_PORT=$( [ "$MODO" = "tunel" ] && echo 0 || echo 3478 )
STUN_PUBLICO=$( [ "$MODO" = "tunel" ] && echo 1 || echo 0 )
CONTROLADOR_NOME=${CONTROLADOR}
CONTATO_PRIVACIDADE=${CONTATO}
ADMIN_EMAILS=${ADMINS}
GIPHY_API_KEY=${GIPHY}
# Retenção (dias) — veja a Política de Privacidade
RETENCAO_MENSAGENS_DIAS=180
RETENCAO_ARQUIVOS_DIAS=180
RETENCAO_ACESSOS_DIAS=183
INATIVIDADE_DIAS=730
ENV
  chmod 600 .env
  ok ".env criado"
fi

# --------------------------------------------------------------- serviços
azul "4/5  Serviços (ligam sozinhos com o Mac)"

plist() { # nome, programa..., (usa $LOGS)
  local nome="$1"; shift
  local args=""; for a in "$@"; do args+="<string>${a}</string>"; done
  cat > "$LA/br.msn2026.${nome}.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>br.msn2026.${nome}</string>
  <key>ProgramArguments</key><array>${args}</array>
  <key>WorkingDirectory</key><string>${PROJ}</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>5</integer>
  <key>StandardOutPath</key><string>${LOGS}/${nome}.log</string>
  <key>StandardErrorPath</key><string>${LOGS}/${nome}.log</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${BREW_PREFIX}/bin:/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
</dict></plist>
PLIST
  launchctl bootout "gui/$(id -u)/br.msn2026.${nome}" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$LA/br.msn2026.${nome}.plist"
  ok "br.msn2026.${nome}"
}

plist servidor "$PROJ/target/release/msn-servidor" --no-open
plist acordado /usr/bin/caffeinate -i -s   # não deixa o Mac dormir enquanto estiver na tomada

if [ "$MODO" = "tunel" ]; then
  plist tunel "$(command -v cloudflared)" tunnel --no-autoupdate --url http://127.0.0.1:3000
  sleep 8
  URL="$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$LOGS/tunel.log" | tail -1 || true)"
else
  cat > "$PROJ/servidor-mac/Caddyfile" <<CADDY
# Gerado pelo instalar.sh — HTTPS automático (Let's Encrypt) na frente do MSN 2026
${DOMINIO} {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000
	header Strict-Transport-Security "max-age=31536000"
}
CADDY
  plist caddy "$(command -v caddy)" run --config "$PROJ/servidor-mac/Caddyfile" --adapter caddyfile
  URL="https://${DOMINIO}"
fi

# --------------------------------------------------------------- resumo
azul "5/5  Pronto!"
sleep 3
if curl -fsS --max-time 5 http://127.0.0.1:3000/api/info >/dev/null; then ok "servidor respondendo em http://127.0.0.1:3000"; else aviso "o servidor ainda não respondeu — veja $LOGS/servidor.log"; fi
echo
echo "  Endereço do MSN 2026:  ${URL:-(veja logs/tunel.log)}"
echo
if [ "$MODO" != "tunel" ]; then
  echo "  ➜ No roteador, encaminhe estas portas para este Mac (IP na rede: ${LAN_IP}):"
  echo "      TCP 80   (certificado HTTPS)"
  echo "      TCP 443  (o MSN em si)"
  echo "      UDP 3478 (STUN: ajuda as chamadas e arquivos a irem direto entre as pessoas)"
  echo "    Depois teste abrindo ${URL} no celular, FORA do Wi-Fi (no 4G/5G)."
  echo "    Se não abrir, sua operadora pode usar CGNAT; rode:  MODO=tunel bash servidor-mac/instalar.sh"
  echo
fi
echo "  ➜ Gere o app de Windows já apontando para cá (num PC com o projeto):"
echo "      npm run build:app -- --servidor=${URL:-https://SEU-ENDERECO}"
echo
echo "  Logs: $LOGS  ·  Parar tudo: bash servidor-mac/desinstalar.sh"
echo "  Se o macOS perguntar se o 'msn-servidor' ou o 'caddy' podem aceitar conexões, clique em Permitir."
