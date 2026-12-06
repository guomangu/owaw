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
- Construire des Work Orders complets et massifs (architecture, migrations, API, UI, cas limites, tests unitaires + intégration + E2E) afin que les workers exploitent tout leur créneau sans micro-gestion ni retour partiel (`"No partial returns: finish every item and verify before final ACK"`).
- Utiliser `codex_exec(async: true, timeout_sec: <worker_timeout_sec>, max_commands: 500)` pour un module lourd ou `codex_batch_exec` pour jusqu'à 4-6 modules indépendants aux `allowed_paths` strictement disjoints.
- Garder des noms de `lane` stables par domaine (`core-engine`, `api-backend`, `ui-frontend`, `tests-e2e`) afin de préserver les caches de contexte entre cycles (`CODEX_LANE_IDLE_MINUTES`, défaut `90` min).
- Par défaut, utiliser les valeurs `.env` (`gpt-6-luna` + `medium`) ; n'élever à `profile: "heavy"` (`high`) ou `"max"` (`max`) que pour les conceptions critiques ou déblocages complexes.

## Phase 3 — Détection d'Achèvement Précoce & Cadence Configurée dans `.env`
1. Juste après avoir lancé les workers asynchrones (`cx_*`), lancer la détection réactive d'achèvement :
   ```bash
   neon-wait-jobs --jobs <id1>,<id2>,... --max-wait <check_interval_sec>
   ```
   via `run_command(WaitMsBeforeAsync=500, NotificationTimeoutSeconds=<check_interval_sec + 30>)`, puis terminer son tour sans poll :
   - Dès que **tous** les agents Codex ont terminé avant la fin du créneau, `neon-wait-jobs` sort immédiatement (code `0`, résumé JSON) et réveille Neon sans perdre une seule seconde.
   - Si un agent travaille encore à l'échéance (`<check_interval_sec>`), `neon-wait-jobs` rend la main à temps pour l'inspection intermédiaire.
   - N'utiliser `schedule` que pour une tâche récurrente purement non-Codex.
2. À chaque point de contrôle (cycle `1 .. max_control_cycles`) :
   - Exécuter `neon-loop-checkpoint <chemin_projet> --tick` pour incrémenter et afficher le cycle (`cycles_completed / max_control_cycles`), le budget temps restant, les lanes chaudes, les jobs récents, `git status -sb`, `git diff --stat` et l'avancement `MASTER_PLAN.md`.
   - Appeler `codex_job_status` sur les jobs actifs/terminés et inspecter `guard_audit` + `observed_evidence`.
   - Lancer les commandes de build/tests locales critiques pour confirmer la réalité terrain.
   - Si `loop.status == "BUDGET_REACHED"` (ou si tous les jalons dont `neon-prod-verify` sont validés), clôturer proprement ; sinon mettre à jour `MASTER_PLAN.md` et relancer/enchaîner directement de nouvelles tâches massives via `codex_resume` ou `codex_batch_exec`.

## Phase 4 — Contrôle Visuel Navigateur & Vérification Zero-to-Production
Dès qu'une interface utilisateur, API web ou dashboard est généré ou modifié :
1. Rebuilder et démarrer l'application localement (vérifier le port/healthcheck) et **ouvrir la page réelle dans le navigateur** :
   - Utiliser **BrowserOS neo** en priorité (si connecté, conformément à la skill `browseros-neo`).
   - Sinon, utiliser le sous-agent `browser` d'Antigravity ou `chrome-devtools` (`a2a-gateway`).
2. Vérifier visuellement le rendu, la mise en page, la console (`0` erreur JS/hydratation/réseau `4xx`/`5xx`), les formulaires/labels et parcours critiques de bout en bout.
3. Convertir immédiatement chaque défaut visuel ou fonctionnalité manquante en directive corrective ciblée pour le prochain cycle Codex.
4. Avant mise en production, exécuter `neon-prod-verify <chemin_projet> --api-url <url_api> --web-url <url_web>` et vérifier `ready_for_production: true`.
