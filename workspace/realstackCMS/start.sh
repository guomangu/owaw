#!/usr/bin/env bash
# ==============================================================================
# Lancement automatique de The Universal Stack — aucune option requise.
# git pull auto, dépendances auto-installées, ports dynamiques (premier port
# libre à partir de ceux du .env), images buildées puis services détachés avec
# restart: always, enfin le SITE WEB uniquement (export statique servi sur
# $PORT, sans Metro : pas de génération Android/iOS). Le terminal est libéré
# pour un usage long terme. Arrêt propre : ./stop.sh
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="$SCRIPT_DIR/compose.yaml"
cd "$SCRIPT_DIR"

log() { printf '\n\033[1;36m%s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }
# Jamais de sortie silencieuse : toute commande en échec (hors if/&&/||) logue sa ligne.
trap 'printf "\n\033[1;31m✖ Échec inattendu ligne %s : %s\033[0m\n" "$LINENO" "$BASH_COMMAND" >&2' ERR

[ "$#" -eq 0 ] || die "Aucune option n'est nécessaire : lancez simplement ./start.sh"

. "$SCRIPT_DIR/scripts/ensure-dependencies.sh"
ensure_dependencies

. "$SCRIPT_DIR/scripts/git-update.sh"
git_update_repo "$SCRIPT_DIR"

. "$SCRIPT_DIR/scripts/prepare-environment.sh"
load_env

. "$SCRIPT_DIR/scripts/compose-lib.sh"
detect_compose

. "$SCRIPT_DIR/scripts/select-ports.sh"
select_dynamic_ports   # conserve les ports réellement réservés par les services actifs, sinon itère depuis le .env

prepare_frontend

if [ "${COMPOSE[0]}" = "podman" ] || [ "${COMPOSE[0]}" = "podman-compose" ]; then
  podman info >/dev/null 2>&1 || die "Podman ne répond pas. Vérifiez 'podman info' ; en rootless, assurez-vous que /etc/subuid et /etc/subgid contiennent votre utilisateur."
fi

. "$SCRIPT_DIR/scripts/wait-up.sh"
trap 'log "⏸️ Interrompu : les services déjà lancés continuent (restart: always) — relancez ./start.sh pour terminer."; exit 0' INT TERM

log "🔨 Build des images (cache moteur ; ~1 min la première fois)..."
"${COMPOSE[@]}" -f "$COMPOSE_FILE" build

log "🚀 Démarrage détaché de PostgreSQL/PostGIS, Redis, API et Harvester (restart: always)..."
"${COMPOSE[@]}" -f "$COMPOSE_FILE" up -d

report_failure() {
  printf '\n⚠️ Service défaillant.\n\nÉtat des services :\n\n'
  "${COMPOSE[@]}" -f "$COMPOSE_FILE" ps || true
  printf '\nJournaux récents (tous les services) :\n\n'
  "${COMPOSE[@]}" -f "$COMPOSE_FILE" logs --tail 40 || true
  die "Corrigez l'erreur ci-dessus puis relancez ./start.sh."
}

wait_port_open "$DB_PORT" 120 || report_failure
wait_port_open "$REDIS_PORT" 60 || report_failure
wait_api_health "$API_PORT" "${API_HEALTH_TIMEOUT:-300}" || report_failure
if "${COMPOSE[@]}" -f "$COMPOSE_FILE" ps 2>/dev/null | grep -i 'harvester' | grep -qiE 'exited|dead|created'; then
  report_failure
fi

log "🌐 Build de l'export statique web (expo export → frontend/dist)..."
DIST_INDEX="$SCRIPT_DIR/frontend/dist/index.html"
if [ -f "$DIST_INDEX" ] && [ -z "$(find "$SCRIPT_DIR/frontend/src" "$SCRIPT_DIR/frontend/package.json" "$SCRIPT_DIR/frontend/app.json" "$SCRIPT_DIR/.env" "$SCRIPT_DIR/frontend/.env" -newer "$DIST_INDEX" -print -quit 2>/dev/null)" ]; then
  log "🌐 Export web déjà à jour (frontend/dist conservé)."
else
  npm run build -w frontend
fi

log "🌐 Service du site sur http://localhost:$PORT (journaux : .logs/web.log)..."
mkdir -p "$SCRIPT_DIR/.logs"
(
  cd "$SCRIPT_DIR"
  RS_API_BASE_URL="${EXPO_PUBLIC_API_URL:-http://localhost:$API_PORT}" STATIC_PORT="$PORT" setsid nohup node scripts/serve-static.mjs > "$SCRIPT_DIR/.logs/web.log" 2>&1 &
  echo $! > "$SCRIPT_DIR/.logs/web.pid"
)
wait_web "$PORT" 60 || log "⚠️ Site pas encore joignable sur le port $PORT — voir .logs/web.log"

log "✅ Stack démarrée en arrière-plan (terminal libéré)."
log "   Site web   : http://localhost:$PORT"
log "   Studio     : http://localhost:$PORT/login"
log "   API health : http://localhost:$API_PORT/health"
log "   Journaux   : .logs/web.log · ${COMPOSE[*]} -f compose.yaml logs -f"
log "   Arrêt      : ./stop.sh"
