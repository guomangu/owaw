# Workspace Portable Neon + Codex Luna

Ce workspace héberge les projets pilotés par **Gemini Neon** (Superviseur & QA) et exécutés par **Codex CLI (`gpt-6-luna`)** via les plugins `codex-executor` et `neon-supervisor`.

## Avant de démarrer un projet ici (De Zéro à la Production)
1. Initialiser le dossier projet avec `neon-project-init <nom_projet>` (initialise Git, `MASTER_PLAN.md` avec jalons zero-to-production et `COMPETITOR_AUDIT.md`).
2. Benchmark GitHub via `neon-github-harvester <url_ou_owner/repo> ...` selon le protocole « Copier et Faire Mieux ».
3. Déléguer des lots massifs et disjoints via `codex_batch_exec` / `codex_exec` (`max_commands=500`, zéro retour partiel) sur des `lane`s stables (`core-engine`, `api-backend`, `ui-frontend`, `tests-e2e`).
4. Surveiller l'achèvement précoce avec `neon-wait-jobs --jobs <ids> --max-wait <check_interval_sec>` pour enchaîner immédiatement dès que tous les workers ont terminé sans gaspiller le créneau, puis exécuter `neon-loop-checkpoint <dir> --tick` + `codex_job_status` + `git diff`.
5. Tester intégralement jusqu'à la production : tests unitaires/intégration/E2E, inspection navigateur réelle (BrowserOS neo ou navigateur Antigravity) et porte finale `neon-prod-verify <dir>`.
