#!/usr/bin/env bash
# Restaure à la demande les documentations tierces dans docs/stack-tech-docs/ (gitigné,
# hors du dépôt cloné). Usage : ./scripts/fetch-vendor-docs.sh [nom ...] (défaut : tout).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEST="$ROOT/docs/stack-tech-docs"

# nom|url git|sparse-checkout (vide = clone superficiel complet)
MANIFEST=(
  "drizzle-docs|https://github.com/drizzle-team/drizzle-orm.git|docs"
  "expo|https://github.com/expo/expo.git|docs/pages"
  "hono|https://github.com/honojs/hono.git|docs"
  "podman|https://github.com/containers/podman.git|docs"
  "react-native|https://github.com/facebook/react-native.git|docs"
  "harvester-docs|https://github.com/harvester/harvester.git|docs"
)

mkdir -p "$DEST"
printf '# Documentations tierces (NON versionnees)\nRestaurer via ./scripts/fetch-vendor-docs.sh\nATTENTION : harvester-docs = SUSE Harvester HCI, PAS notre worker harvester/.\n' > "$DEST/README.md"

fetch_one() {
  local name="$1" url="$2" sparse="$3" dir="$DEST/$name"
  if [ -d "$dir/.git" ]; then echo "== $name : déjà présent"; return 0; fi
  echo "== clone superficiel de $name"
  if [ -n "$sparse" ]; then
    git clone --depth 1 --filter=blob:none --sparse "$url" "$dir"
    git -C "$dir" sparse-checkout set "$sparse"
  else
    git clone --depth 1 "$url" "$dir"
  fi
}

if [ "$#" -gt 0 ]; then
  for wanted in "$@"; do
    found=0
    for entry in "${MANIFEST[@]}"; do
      IFS='|' read -r name url sparse <<< "$entry"
      if [ "$name" = "$wanted" ]; then fetch_one "$name" "$url" "$sparse"; found=1; break; fi
    done
    if [ "$found" -ne 1 ]; then echo "Nom inconnu : $wanted (voir MANIFEST)" >&2; exit 1; fi
  done
else
  for entry in "${MANIFEST[@]}"; do
    IFS='|' read -r name url sparse <<< "$entry"
    fetch_one "$name" "$url" "$sparse"
  done
fi
echo "OK -> $DEST"
