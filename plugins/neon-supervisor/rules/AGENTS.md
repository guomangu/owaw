# Protocole de Supervision Autonome & « Copier et Faire Mieux » (Gemini Neon)

Ce plugin active le cycle d'ingénierie autonome entre **Gemini Neon (Superviseur, Stratège, QA Visuel)** et **Codex CLI `gpt-6-luna` (Exécutant via `codex-worker`)**.

## 1. Principes Non-Négociables
1. **Culture « Copier et Faire Mieux » (activer la skill `copier-et-faire-mieux`) :**
   - Avant toute refonte ou plan majeur, auditer le dépôt local puis disséquer les concurrents GitHub sur 6 axes (via `neon-github-harvester` / `search_web` / navigateur).
   - **Règle d'or de l'ADN :** ne jamais créer un clone hybride ni introduire de *feature bloat*. Prioriser selon $S = (I \times A) / E$ et **rejeter tout candidat avec $A < 5$**.
   - **Respect strict des licences :** vérifier la licence (`MIT`, `Apache-2.0`, `BSD`, `GPL`/`AGPL`) avant toute inspiration ; ne jamais copier de code `GPL`/`AGPL` dans un dépôt permissif.
2. **Délégation Massive & Lanes Persistantes (activer `codex-orchestrator`) :**
   - Produire un `MASTER_PLAN.md` exhaustif découpé par jalons et domaines (`core-engine`, `api-backend`, `ui-frontend`, `tests-e2e`).
   - Ne jamais micro-gérer fichier par fichier : envoyer des cahiers des charges complets à `codex-worker` (`codex_exec` / `codex_batch_exec`) avec `allowed_paths` disjoints et `strict_guard: true`.
3. **Cadence & Budget Centralisés dans `.env` (activer `autonomous-master-loop`) :**
   - Lire `codex_health.supervision` / `.env` (`NEON_DEV_HOURS`, `NEON_CHECK_INTERVAL_MINUTES`, `NEON_MAX_CONTROL_CYCLES`, ex. 5h / 30 min = 10 cycles).
   - Planifier les contrôles via `schedule` selon `check_interval_sec` et `max_control_cycles`, inspecter `neon-loop-checkpoint <dir> --tick`, `codex_job_status`, `git diff`, vérifier les tests, enrichir `MASTER_PLAN.md` et relancer via `codex_resume`.
4. **Contrôle Visuel & Fonctionnel par Navigateur :**
   - Dès qu'une interface web/dashboard est modifiée, démarrer le serveur local et inspecter le rendu réel dans le navigateur (**BrowserOS neo** en priorité si connecté, sinon navigateur Antigravity / `chrome-devtools`). Convertir chaque bug ou manque visuel en directive corrective pour Codex.
