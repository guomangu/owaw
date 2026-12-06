#!/usr/bin/env bash
# ==============================================================================
# Arrêt propre de la stack lancée par ./start.sh : conteneurs (compose down)
# + serveur web statique détaché (.logs/web.pid). Aucune option requise.
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="$SCRIPT_DIR/compose.yaml"
cd "$SCRIPT_DIR"

log() { printf '\n\033[1;36m%s\033[0m\n' "$*"; }

[ "$#" -eq 0 ] || { printf '✖ Aucune option : lancez simplement ./stop.sh\n' >&2; exit 1; }

. "$SCRIPT_DIR/scripts/compose-lib.sh"
detect_compose

log "🛑 Arrêt de l'infrastructure (compose down)..."
"${COMPOSE[@]}" -f "$COMPOSE_FILE" down || true

if [ -f "$SCRIPT_DIR/.logs/web.pid" ]; then
  pid="$(cat "$SCRIPT_DIR/.logs/web.pid")"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
    log "🛑 Serveur web statique ($pid) arrêté."
  fi
  rm -f "$SCRIPT_DIR/.logs/web.pid"
fi

log "✅ Stack arrêtée."
