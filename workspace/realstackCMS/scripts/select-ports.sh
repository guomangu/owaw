#!/usr/bin/env bash
# Ports dynamiques : port du service actif conservé (`compose port`), sinon itération depuis le .env (hors ports retenus).
set -euo pipefail
declare -F log >/dev/null 2>&1 || log() { printf '\n\033[1;36m%s\033[0m\n' "$*"; }
declare -F die >/dev/null 2>&1 || die() { printf '\n\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }
PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
ENV_FILE="$PROJECT_DIR/.env"
PORT_RANGE=100
declare -A USED_PORTS=()
. "$PROJECT_DIR/scripts/sync-urls.sh"

# exit 0 si le port est libre (bind test toutes interfaces, comme rootlessport) et non retenu.
unpriv_min_port() {
  if [ "$(id -u 2>/dev/null || echo 1)" -eq 0 ]; then
    echo 1
    return 0
  fi
  if [ -r /proc/sys/net/ipv4/ip_unprivileged_port_start ]; then
    cat /proc/sys/net/ipv4/ip_unprivileged_port_start 2>/dev/null || echo 1024
    return 0
  fi
  echo 1024
}
port_free_for_us() {
  [ -z "${USED_PORTS[$1]:-}" ] || return 1
  local min_p
  min_p="$(unpriv_min_port)"
  [ "$1" -ge "$min_p" ] 2>/dev/null || return 1
  node -e 'const n=require("net"),s=n.createServer();s.once("error",()=>process.exit(1));s.once("listening",()=>s.close(()=>process.exit(0)));s.listen(Number(process.argv[1]))' "$1" >/dev/null 2>&1
}
find_free_port() {
  local start=$1 min_p p
  min_p="$(unpriv_min_port)"
  if [ "$start" -lt "$min_p" ] 2>/dev/null; then
    if [ "$start" -eq 443 ]; then
      start=8443
    else
      start=8080
    fi
    if [ "$start" -lt "$min_p" ] 2>/dev/null; then
      start="$min_p"
    fi
  fi
  for ((p = start; p < start + PORT_RANGE; p++)); do
    if port_free_for_us "$p"; then echo "$p"; return 0; fi
  done
  return 1
}
set_env_var() {
  local key=$1 value=$2
  if grep -q "^${key}=" "$ENV_FILE"; then sed -i "s|^${key}=.*|${key}=${value}|" "$ENV_FILE"
  else printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"; fi
}
# Port hôte mappé par un service compose (vide si inactif). Jamais de statut non nul :
# sous set -euo pipefail, un `compose port` en échec ne doit pas quitter le script.
compose_host_port() {
  [ -n "${COMPOSE_FILE:-}" ] || return 0
  declare -p COMPOSE >/dev/null 2>&1 && [ "${#COMPOSE[@]}" -gt 0 ] || return 0
  local out ln first=""
  out="$("${COMPOSE[@]}" -f "$COMPOSE_FILE" port "$1" "$2" 2>/dev/null || true)"
  # Bash pur (jamais `| head`) ; podman-compose peut renvoyer `3001` ou `0.0.0.0:3001`.
  while IFS= read -r ln; do case "$ln" in *:[0-9]*) first="${ln##*:}"; break ;; [0-9]*) first="$ln"; break ;; esac; done <<< "$out"
  printf '%s' "$first"
  return 0
}

# Choisit $1 (var) : port mappé du service actif, sinon premier port libre depuis la valeur courante.
pick_port() {
  local var=$1 svc=$2 internal=$3 current mapped chosen
  current="${!var}"
  mapped="$(compose_host_port "$svc" "$internal" || true)"
  if [ -n "$mapped" ]; then
    if [ "$mapped" != "$current" ]; then
      set_env_var "$var" "$mapped"
      log "🔌 $var=$mapped (réservé par le service $svc actif)"
    fi
    USED_PORTS[$mapped]=1
    export "$var=$mapped"
    return 0
  fi
  if port_free_for_us "$current"; then USED_PORTS[$current]=1; export "$var=$current"; return 0; fi
  chosen="$(find_free_port "$current")" || die "Aucun port libre pour $var entre $current et $((current + PORT_RANGE - 1))."
  log "🔌 Port $current occupé → $var=$chosen"
  set_env_var "$var" "$chosen"
  USED_PORTS[$chosen]=1
  export "$var=$chosen"
}

select_dynamic_ports() {
  : "${PORT:=8081}" "${API_PORT:=3000}" "${DB_PORT:=5432}" "${REDIS_PORT:=6379}" "${HARVESTER_PORT:=3001}" "${CADDY_HTTP_PORT:=80}" "${CADDY_HTTPS_PORT:=443}"
  export PORT API_PORT DB_PORT REDIS_PORT HARVESTER_PORT CADDY_HTTP_PORT CADDY_HTTPS_PORT
  local old_port=$PORT old_api=$API_PORT
  local old="$PORT $API_PORT $DB_PORT $REDIS_PORT $HARVESTER_PORT $CADDY_HTTP_PORT $CADDY_HTTPS_PORT"
  local entry var svc int
  for entry in "DB_PORT database 5432" "REDIS_PORT redis 6379" "API_PORT backend self" "CADDY_HTTP_PORT caddy 80" "CADDY_HTTPS_PORT caddy 443" "HARVESTER_PORT __harv 0"; do
    set -- $entry; var=$1; svc=$2; int=$3
    if [ "$int" = self ]; then int="${!var}"; fi
    pick_port "$var" "$svc" "$int"
  done
  if [ -f "$PROJECT_DIR/.logs/web.pid" ] && kill -0 "$(cat "$PROJECT_DIR/.logs/web.pid")" 2>/dev/null; then
    log "🔌 PORT=$PORT conservé (serveur web actif)"
    USED_PORTS[$PORT]=1
  else
    pick_port PORT __web 0
  fi
  ensure_cors_localhost   # idempotent : ajoute localhost:$PORT / 127.0.0.1:$PORT s'il manque (jamais de suppression)
  if [ "$old" != "$PORT $API_PORT $DB_PORT $REDIS_PORT $HARVESTER_PORT $CADDY_HTTP_PORT $CADDY_HTTPS_PORT" ]; then
    sync_derived_env "$old_port" "$old_api"
  fi
  export CORS_ORIGINS="$(env_value CORS_ORIGINS)" EXPO_PUBLIC_API_URL="$(env_value EXPO_PUBLIC_API_URL)"
  log "🔌 Ports : Web=$PORT API=$API_PORT DB=$DB_PORT Redis=$REDIS_PORT Harv=$HARVESTER_PORT HTTP=$CADDY_HTTP_PORT HTTPS=$CADDY_HTTPS_PORT"
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  COMPOSE_FILE="$PROJECT_DIR/compose.yaml"
  . "$PROJECT_DIR/scripts/compose-lib.sh"
  COMPOSE=()  # détection non fatale en standalone (sans moteur : on teste juste les ports)
  for cand in podman-compose "podman compose" "docker compose" docker-compose; do
    if $cand version >/dev/null 2>&1; then COMPOSE=($cand); break; fi  # shellcheck disable=SC2086
  done
  set -a; . "$ENV_FILE"; set +a
  select_dynamic_ports
fi
