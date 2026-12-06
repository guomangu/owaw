#!/usr/bin/env bash
# Détection du moteur Compose, partagée par start.sh et stop.sh (sourcé).
# COMPOSE_FILE doit être défini avant de sourcer ce fichier.
set -euo pipefail

declare -F log >/dev/null 2>&1 || log() { printf '\n\033[1;36m%s\033[0m\n' "$*"; }
declare -F die >/dev/null 2>&1 || die() { printf '\n\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

detect_compose() {
  if [ -n "${COMPOSE_CMD:-}" ]; then
    read -r -a COMPOSE <<< "$COMPOSE_CMD"
    [ "${#COMPOSE[@]}" -gt 0 ] || die "COMPOSE_CMD est vide ou invalide."
  elif command -v podman-compose >/dev/null 2>&1; then
    COMPOSE=(podman-compose)
  elif command -v podman >/dev/null 2>&1 && podman compose version >/dev/null 2>&1; then
    COMPOSE=(podman compose)
  elif command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    COMPOSE=(docker compose)
  elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE=(docker-compose)
  else
    die "Aucun moteur Compose disponible."
  fi
  log "🐳 Moteur de conteneurs : ${COMPOSE[*]}"
}

