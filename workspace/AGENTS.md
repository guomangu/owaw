# Workspace Portable Neon + Codex Luna

Ce workspace héberge les projets pilotés par **Gemini Neon** (Superviseur & QA) et exécutés par **Codex CLI (`gpt-6-luna`)** via les plugins `codex-executor` et `neon-supervisor`.

## Avant de démarrer un projet ici (Autonomie Totale Multi-Jours — « Façon Akira »)
1. Initialiser le dossier projet avec `neon-project-init <nom_projet>` (initialise Git, `MASTER_PLAN.md` avec jalons zero-to-production & expansion continue, et `COMPETITOR_AUDIT.md`).
2. Benchmark GitHub via `neon-github-harvester <url_ou_owner/repo> ...` selon le protocole « Copier et Faire Mieux ».
3. Déléguer des vagues massives et disjointes via `codex_batch_exec` / `codex_exec` (`max_commands=500`, zéro retour partiel) sur des `lane`s stables (`core-engine`, `api-backend`, `ui-frontend`, `tests-e2e`).
4. **Aucun timer aveugle :** surveiller l'achèvement réel des workers via `neon-wait-jobs --jobs <ids> --max-wait <check_interval_sec>` pour réagir à la seconde où ils terminent (`check_interval_sec` = filet anti-dérive uniquement), auditer `neon-loop-checkpoint <dir> --tick` + `codex_job_status` + `git diff`, et enchaîner en développement continu potentiellement infini tant qu'il reste du budget temps total dans `NEON_DEV_HOURS` (heures ou plusieurs jours).
5. Tester intégralement jusqu'à la production : tests unitaires/intégration/E2E, inspection navigateur réelle (BrowserOS neo ou navigateur Antigravity) et porte finale `neon-prod-verify <dir>`.
