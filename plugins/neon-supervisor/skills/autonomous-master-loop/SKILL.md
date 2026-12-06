---
name: autonomous-master-loop
description: >-
  Boucle de supervision autonome toutes les 30 minutes pour Gemini Neon pilotant Codex CLI
  (gpt-6-luna) : veille GitHub, génération de MASTER_PLAN.md massifs, exécution longue/parallèle
  sur cache lanes, point de contrôle code + diff, et inspection visuelle navigateur.
---

# Boucle Autonome de Supervision (Pilotée par `.env`)

Utiliser cette skill pour orchestrer un projet complet sur la durée sans micro-gestion, en couplant l'intelligence stratégique/visuelle de **Gemini Neon** à la puissance de frappe autonome de **Codex (`gpt-6-luna`)**.

## Phase 1 — Initialisation, Budget `.env` & Veille Concurrentielle
1. Vérifier que le projet cible est initialisé en Git (`git status`). Sinon, l'initialiser :
   ```bash
   neon-project-init <chemin_projet>
   ```
2. Appeler `codex_health` et lire `supervision` (issu du `.env` central) :
   - `dev_hours` / `dev_minutes` (ex. `5h` = `300 min`)
   - `check_interval_minutes` / `check_interval_sec` (ex. `30 min` = `1800s`)
   - `max_control_cycles` (ex. `10` cycles pour 5h toutes les 30 min)
   - `worker_timeout_sec` (ex. `1800s`)
3. Exécuter le protocole `copier-et-faire-mieux` (`neon-github-harvester` sur les dépôts concurrents GitHub + `search_web`) pour synthétiser `COMPETITOR_AUDIT.md` et `MASTER_PLAN.md` structuré par modules et `lane`s disjointes.

## Phase 2 — Émission de Plans Massifs à Codex (`gpt-6-luna`)
- Construire des Work Orders complets (architecture, signatures, cas limites, tests de validation) plutôt que de micro-gérer fichier par fichier.
- Utiliser `codex_exec(async: true, timeout_sec: <worker_timeout_sec>)` pour un module lourd ou `codex_batch_exec` pour jusqu'à 4-6 modules indépendants aux `allowed_paths` strictement disjoints.
- Garder des noms de `lane` stables par domaine (`core-engine`, `api-backend`, `ui-frontend`, `tests-e2e`) afin de préserver les caches de contexte entre cycles (`CODEX_LANE_IDLE_MINUTES`, défaut `90` min).
- Par défaut, utiliser les valeurs `.env` (`gpt-6-luna` + `medium`) ; n'élever à `profile: "heavy"` (`high`) ou `"max"` (`max`) que pour les conceptions critiques ou déblocages complexes.

## Phase 3 — Cadence de Supervision Configurée dans `.env`
1. Juste après avoir lancé les workers asynchrones, programmer le contrôle récurrent ou le prochain réveil via `schedule` selon le `.env` (ex. `DurationSeconds: <check_interval_sec>` ou `CronExpression: "*/30 * * * *"` avec `MaxIterations: <max_control_cycles>`), puis attendre le réveil.
2. À chaque point de contrôle (cycle `1 .. max_control_cycles`) :
   - Exécuter `neon-loop-checkpoint <chemin_projet> --tick` pour incrémenter et afficher le cycle (`cycles_completed / max_control_cycles`), le budget temps restant, les lanes chaudes, les jobs récents, `git status -sb`, `git diff --stat` et l'avancement `MASTER_PLAN.md`.
   - Appeler `codex_job_status` sur les jobs actifs/terminés et inspecter `guard_audit` + `observed_evidence`.
   - Lancer les commandes de build/tests locales critiques pour confirmer la réalité terrain.
   - Si `loop.status == "BUDGET_REACHED"` (ou si tous les jalons sont terminés), clôturer proprement ; sinon mettre à jour `MASTER_PLAN.md` et relancer/corriger les workers via `codex_resume` ou `codex_batch_exec`.

## Phase 4 — Contrôle Visuel & Fonctionnel par Navigateur
Dès qu'une interface utilisateur, API web ou dashboard est généré ou modifié :
1. Démarrer l'application localement (vérifier le port/healthcheck) et **ouvrir la page dans le navigateur** :
   - Utiliser **BrowserOS neo** en priorité (si connecté, conformément à la skill `browseros-neo`).
   - Sinon, utiliser le sous-agent `browser` d'Antigravity ou `chrome-devtools` (`a2a-gateway`).
2. Vérifier visuellement le rendu, la mise en page, la console (0 erreur JS/réseau), les interactions clés et les écarts ergonomiques face aux concurrents GitHub.
3. Convertir immédiatement chaque défaut visuel ou fonctionnalité manquante en directive corrective ciblée pour le prochain cycle Codex.
