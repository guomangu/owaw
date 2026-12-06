# Workspace Portable Neon + Codex Luna

Ce workspace héberge les projets pilotés par **Gemini Neon** (Superviseur & QA) et exécutés par **Codex CLI (`gpt-6-luna`)** via les plugins `codex-executor` et `neon-supervisor`.

## Avant de démarrer un projet ici
1. Initialiser le dossier projet avec `neon-project-init <nom_projet>` (initialise Git, `MASTER_PLAN.md` et `COMPETITOR_AUDIT.md`).
2. Benchmark GitHub via `neon-github-harvester <url_ou_owner/repo> ...` selon le protocole « Copier et Faire Mieux ».
3. Déléguer les lots parallèles disjoints via `codex_batch_exec` / `codex_exec` sur des `lane`s stables (`core-engine`, `api-backend`, `ui-frontend`, `tests-e2e`).
4. Cadencer les points de contrôle selon `.env` (`NEON_DEV_HOURS`, `NEON_CHECK_INTERVAL_MINUTES`, `NEON_MAX_CONTROL_CYCLES`, ex. 5h / 30 min = 10 cycles) via `neon-loop-checkpoint <dir> --tick` + `codex_job_status` + `git diff` et inspecter le rendu web dans BrowserOS neo ou le navigateur Antigravity.
