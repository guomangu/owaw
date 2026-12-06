#!/usr/bin/env bash
# Resynchronise les URL dérivées du .env après un changement de ports, SANS jamais
# écraser les valeurs personnalisées : seul le segment :<ancien port> est remplacé
# (ex. http://localhost:3000,https://api.guuv.fr -> http://localhost:3001,https://api.guuv.fr).
# Sourcé par select-ports.sh (qui fournit ENV_FILE, set_env_var, PORT, API_PORT).
set -euo pipefail

declare -F log >/dev/null 2>&1 || log() { printf '\n\033[1;36m%s\033[0m\n' "$*"; }

env_value() { grep "^$1=" "$ENV_FILE" 2>/dev/null | head -n1 | cut -d= -f2- || true; }

# key old_port new_port : remplace :old_port (suivi d'un non-chiffre ou fin de ligne).
patch_env_port() {
  local key=$1 oldp=$2 newp=$3 line
  line="$(env_value "$key")"
  [ -n "$line" ] || return 0
  case "$line" in
    *":$oldp"*)
      set_env_var "$key" "$(printf '%s' "$line" | sed -e "s/:${oldp}\\([^0-9]\\)/:${newp}\\1/g" -e "s/:${oldp}$/:${newp}/")"
      ;;
  esac
}

# Garantit la présence de http://localhost:$PORT et http://127.0.0.1:$PORT dans CORS_ORIGINS.
ensure_cors_localhost() {
  local line add=""
  line="$(env_value CORS_ORIGINS)"
  if [ -z "$line" ]; then
    set_env_var CORS_ORIGINS "http://localhost:${PORT},http://127.0.0.1:${PORT}"
    return 0
  fi
  case ",$line," in *",http://localhost:${PORT},"*) ;; *) add="http://localhost:${PORT}" ;; esac
  case ",$line," in *",http://127.0.0.1:${PORT},"*) ;; *) add="${add:+$add,}http://127.0.0.1:${PORT}" ;; esac
  if [ -n "$add" ]; then set_env_var CORS_ORIGINS "$line,$add"; fi  # if explicite : un `A && B` final qui échoue ferait quitter set -e (piège #31)
}

# Appelé quand un port a changé : patch les URL dérivées puis réexporte.
sync_derived_env() { # old_port old_api
  patch_env_port EXPO_PUBLIC_API_URL "$2" "$API_PORT"
  patch_env_port CORS_ORIGINS "$1" "$PORT"
  patch_env_port OIDC_REDIRECT_URI "$2" "$API_PORT"
  ensure_cors_localhost
  CORS_ORIGINS="$(env_value CORS_ORIGINS)"
  EXPO_PUBLIC_API_URL="$(env_value EXPO_PUBLIC_API_URL)"
  export CORS_ORIGINS EXPO_PUBLIC_API_URL
  log "🔗 URLs patchées (domaines perso conservés) : EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL CORS_ORIGINS=$CORS_ORIGINS"
}
