#!/usr/bin/env bash
# Mise à jour automatique du dépôt avant lancement (sourcé par start.sh).
# Jamais bloquant : hors-ligne, divergence ou modifications locales → on continue.
set -euo pipefail

declare -F log >/dev/null 2>&1 || log() { printf '\n\033[1;36m%s\033[0m\n' "$*"; }

git_update_repo() {
  local project_dir="${1:-$(pwd)}" branch
  command -v git >/dev/null 2>&1 || return 0
  [ -d "$project_dir/.git" ] || return 0
  branch="$(git -C "$project_dir" branch --show-current 2>/dev/null || true)"
  [ -n "$branch" ] || return 0
  if [ -n "$(git -C "$project_dir" status --porcelain 2>/dev/null)" ]; then
    log "⚠️ Modifications locales détectées : git pull ignoré (branche $branch)."
    return 0
  fi
  if git -C "$project_dir" pull --ff-only >/dev/null 2>&1; then
    log "📥 Dépôt à jour (git pull --ff-only, branche $branch)."
  else
    log "⚠️ git pull --ff-only impossible (hors-ligne ou divergence) : code local conservé."
  fi
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then git_update_repo "${1:-$(pwd)}"; fi
