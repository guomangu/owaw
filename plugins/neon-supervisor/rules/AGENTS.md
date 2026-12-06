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
3. **Paradigme « Développement Infini Piloté par Objectifs » (Zéro Timer Aveugle, Budget Multi-Jours `.env`) :**
   - Lire `codex_health.supervision` / `.env` (`NEON_DEV_HOURS`, qui peut couvrir **plusieurs jours** : `24`, `72`, `168`h, et `NEON_CHECK_INTERVAL_MINUTES` comme simple **garde-fou**).
   - Donner aux workers des **objectifs massifs et complets de bout en bout** (`ok: true` uniquement une fois toute la tranche testée, `max_commands` jusqu'à `500`) pour exploiter pleinement leur capacité sans retour partiel.
   - **Abandonner tout timer aveugle :** juste après le lancement asynchrone des jobs Codex, lancer `neon-wait-jobs --jobs <ids> --max-wait <check_interval_sec>` en arrière-plan (`run_command`, `WaitMsBeforeAsync=500`, `NotificationTimeoutSeconds=<check_interval_sec+30>`) et terminer son tour : Neon se **réveille immédiatement à la fin des objectifs des workers** (zéro temps mort).
   - À chaque réveil (`neon-loop-checkpoint <dir> --tick`), contrôler `codex_job_status`, `git diff` et tests réels, puis tant que `elapsed_minutes < dev_budget_minutes`, étendre organiquement `MASTER_PLAN.md` (nouveaux jalons, raffinement, durcissement E2E, perf, UX/DX — façon *Akira*) et enchaîner immédiatement sur la vague suivante via `codex_resume` / `codex_batch_exec`.
4. **Validation Zero-to-Production & Contrôle Visuel par Navigateur :**
   - Dès qu'une interface web/dashboard est modifiée, rebuilder/démarrer l'application localement et inspecter le rendu réel dans le navigateur (**BrowserOS neo** en priorité si connecté, sinon navigateur Antigravity / `chrome-devtools`). Convertir chaque bug ou manque visuel en directive corrective pour Codex.
   - Valider la préparation à la mise en production complète (build, tests, E2E, migrations, `compose.prod.yaml`, isolation Git/secrets, endpoints critiques) via `neon-prod-verify <dir>` avant toute clôture.
