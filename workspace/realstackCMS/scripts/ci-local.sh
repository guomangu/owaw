#!/usr/bin/env bash
# ==============================================================================
# CI locale SANS conteneur (runner de workflows local de substitution à act) :
# rejoue tous les jobs CI qui ne nécessitent pas Docker/Podman.
# Intégration PostgreSQL + e2e Playwright : CI GitHub (artifacts e2e-artifacts)
# ou compose.test.yaml quand un moteur de conteneurs est disponible.
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR/.."

step() { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }

step "Syntaxe des scripts bash (start.sh, stop.sh, scripts/*)"
bash -n start.sh stop.sh scripts/*.sh

step "npm ci (workspaces, racine)"
npm ci --no-audit --no-fund

step "Typecheck (backend, harvester, frontend)"
npm run typecheck

step "Tests unitaires backend (node:test, mémoire)"
npm test --workspace backend

step "Tests unitaires harvester"
npm test --workspace harvester

step "Lint + tests frontend (Vitest)"
npm run lint --workspace frontend
npm test --workspace frontend

step "Tests CLI realstack + SDK expo-sdui"
npm run test:cli
npm run test:sdui

printf '\n\033[1;32m✅ CI locale verte (hors intégration PG / e2e navigateur).\033[0m\n'
printf 'Intégration + e2e : CI GitHub (artifact e2e-artifacts) ou :\n'
printf '  podman compose -f compose.test.yaml up -d\n'
printf '  DATABASE_URL=postgres://postgres:postgres_password@localhost:5433/universal_test REDIS_URL=redis://localhost:6380 npm run test:integration\n'
printf '  npm run test:e2e  (après build frontend + backend + scripts/serve-static.mjs)\n'
