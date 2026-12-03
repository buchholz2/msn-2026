#!/bin/bash
# Gera "MSN 2026.app" para Mac (universal: Apple Silicon + Intel, ~1 MB) e o zip para distribuir.
# Precisa só das Command Line Tools do Xcode (xcode-select --install). Rode num Mac:
#
#   bash mac/build.sh --servidor=https://seu-servidor.exemplo.com
#
# Sem --servidor, o app pergunta o endereço na primeira vez. Sai em dist/mac/.
set -euo pipefail
cd "$(dirname "$0")/.."
SERVIDOR=""
VERSAO_CURTA="1.1"
for a in "$@"; do
  case "$a" in
    --servidor=*) SERVIDOR="${a#--servidor=}" ;;
    --versao=*) VERSAO_CURTA="${a#--versao=}" ;;
  esac
done
if [[ "$SERVIDOR" == *'"'* || "$SERVIDOR" == *'\'* || "$SERVIDOR" == *' '* ]]; then echo "Endereço do servidor inválido"; exit 1; fi
SERVIDOR="${SERVIDOR%/}"
VERSAO=$(date +%Y%m%d%H%M)
OUT=dist/mac
APP="$OUT/MSN 2026.app"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
rm -rf "$OUT"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

printf '// Gerado por mac/build.sh — servidor e versão gravados no app.\nenum BuildMac { static let servidorPadrao = "%s"; static let versao = "%s" }\n' "$SERVIDOR" "$VERSAO" > "$TMP/BuildMac.swift"

echo "Compilando${SERVIDOR:+ para $SERVIDOR}…"
for arch in arm64 x86_64; do
  swiftc -O -swift-version 5 -target "$arch-apple-macos12.3" -runtime-compatibility-version none -o "$TMP/MSN2026-$arch" \
    mac/MSN2026.swift "$TMP/BuildMac.swift" \
    -framework Cocoa -framework WebKit -framework UserNotifications -framework Network
done
lipo -create -output "$APP/Contents/MacOS/MSN2026" "$TMP/MSN2026-arm64" "$TMP/MSN2026-x86_64"
sed -e "s/__VERSAO__/$VERSAO/" -e "s/__VERSAO_CURTA__/$VERSAO_CURTA/" mac/Info.plist > "$APP/Contents/Info.plist"

# Ícone (.icns) a partir do logo
ICS="$TMP/AppIcon.iconset"
mkdir -p "$ICS"
SRC=public/icons/icon-512.png
[ -f mac/icone-1024.png ] && SRC=mac/icone-1024.png
for s in 16 32 128 256 512; do
  sips -z $s $s "$SRC" --out "$ICS/icon_${s}x${s}.png" >/dev/null
  sips -z $((s * 2)) $((s * 2)) "$SRC" --out "$ICS/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICS" -o "$APP/Contents/Resources/AppIcon.icns"

# Assinatura "ad-hoc" (sem certificado pago da Apple): obrigatória para rodar no Apple Silicon.
codesign --force --deep -s - "$APP"
(cd "$OUT" && ditto -c -k --sequesterRsrc --keepParent "MSN 2026.app" "MSN2026-Mac.zip")
echo
echo "Pronto!  $APP  ($(du -sh "$APP" | cut -f1))"
echo "         $OUT/MSN2026-Mac.zip"
