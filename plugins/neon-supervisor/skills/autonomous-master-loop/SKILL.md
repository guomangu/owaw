---
name: autonomous-master-loop
description: >-
  Boucle de développement autonome continue et potentiellement infinie (multi-heures ou multi-jours,
  façon Akira) pilotée par l'achèvement réel des objectifs des workers via neon-wait-jobs (zéro
  timer aveugle) : veille GitHub, plans massifs, enchaînement immédiat par vagues jusqu'à
  épuisement de NEON_DEV_HOURS, QA navigateur et validation production neon-prod-verify.
---

# Boucle Autonome Continue Pilotée par Objectifs (Multi-Jours / Façon Akira)

Utiliser cette skill pour développer et faire évoluer un projet complexe de zéro à la production en autonomie totale, **sans jamais attendre passivement un timer aveugle**. Le développement fonctionne par **vagues d'objectifs massives** qui s'enchaînent dès que les workers terminent, jusqu'à épuisement du budget temps global `NEON_DEV_HOURS` (de quelques heures à plusieurs jours).

## Phase 1 — Initialisation, Budget `.env` & Veille Concurrentielle
1. Vérifier que le projet cible est initialisé en Git (`git status`). Sinon, l'initialiser :
   ```bash
   neon-project-init <chemin_projet>
   ```
2. Appeler `codex_health` et lire `supervision` (issu du `.env` central) :
   - `dev_hours` / `dev_minutes` : horizon global en autonomie (ex. `5h`, `24h`, `72h`, `168h` sur plusieurs jours — borne principale du développement continu)
   - `check_interval_minutes` / `check_interval_sec` : plafond **garde-fou** anti-dérive uniquement (`neon-wait-jobs --max-wait`) ; dès qu'une vague finit plus tôt, Neon reprend immédiatement sans attendre
   - `worker_timeout_sec` (ex. `1800s`, jusqu'à `3600s` par vague massive)
3. Exécuter le protocole `copier-et-faire-mieux` (`neon-github-harvester` sur les dépôts concurrents GitHub + `search_web`) pour synthétiser `COMPETITOR_AUDIT.md` et `MASTER_PLAN.md` structuré par modules et `lane`s disjointes.

## Phase 2 — Émission de Plans Massifs à Codex (`gpt-6-luna`)
- Construire des Work Orders complets et massifs (architecture, migrations, API, UI, cas limites, tests unitaires + intégration + E2E) afin que les workers exploitent tout leur créneau sans micro-gestion ni retour partiel (`"No partial returns: finish every item and verify before final ACK"`).
- Utiliser `codex_exec(async: true, timeout_sec: <worker_timeout_sec>, max_commands: 500)` pour un module lourd ou `codex_batch_exec` pour jusqu'à 4-6 modules indépendants aux `allowed_paths` strictement disjoints.
- Garder des noms de `lane` stables par domaine (`core-engine`, `api-backend`, `ui-frontend`, `tests-e2e`) afin de préserver les caches de contexte entre cycles (`CODEX_LANE_IDLE_MINUTES`, défaut `90` min).
- Par défaut, utiliser les valeurs `.env` (`gpt-6-luna` + `medium`) ; n'élever à `profile: "heavy"` (`high`) ou `"max"` (`max`) que pour les conceptions critiques ou déblocages complexes.

## Phase 3 — Réveil Immédiat par Achèvement d'Objectifs (Zéro Timer Aveugle)
1. Juste après avoir lancé les workers asynchrones (`cx_*`), lancer la détection événementielle d'achèvement :
   ```bash
   neon-wait-jobs --jobs <id1>,<id2>,... --max-wait <check_interval_sec>
   ```
   via `run_command(WaitMsBeforeAsync=500, NotificationTimeoutSeconds=<check_interval_sec + 30>)`, puis terminer son tour sans poll ni timer aveugle :
   - Dès que **tous** les workers Codex terminent leurs objectifs, `neon-wait-jobs` sort à la milliseconde et réveille Neon immédiatement (**zéro minute perdue**).
   - `--max-wait <check_interval_sec>` ne sert que de **filet de sécurité anti-dérive** si un worker très long n'a pas encore rendu la main.
   - Ne plus utiliser `schedule` comme temporisation aveugle entre vagues Codex.
2. À chaque réveil (vagues `#1, #2, ..., ∞` tant que `elapsed_minutes < dev_budget_minutes`) :
   - Exécuter `neon-loop-checkpoint <chemin_projet> --tick` pour tracer la vague (`waves_completed`), le temps écoulé/restant sur `NEON_DEV_HOURS` (potentiellement sur **plusieurs jours**, ex. `24h`, `72h`, `168h`), les lanes chaudes, `git diff --stat` et `MASTER_PLAN.md`.
   - Appeler `codex_job_status` sur les jobs actifs/terminés et inspecter `guard_audit` + `observed_evidence` + respecter les limites de taille/qualité du dépôt cible.
   - Lancer les commandes de build/tests locales critiques pour confirmer la réalité terrain et mettre à jour la stack locale si modifiée.
   - **Expansion infinie organique (*façon Akira*)** : dès que la vague actuelle compile et passe tests/QA navigateur, tant qu'il reste du budget dans `NEON_DEV_HOURS`, ne pas s'arrêter au minimum viable ! Auditer de nouveaux angles concurrents, approfondir la parité fonctionnelle, enrichir les tests E2E Playwright, améliorer UX/accessibilité WCAG, optimiser performances/cache, durcir la sécurité production, mettre à jour `MASTER_PLAN.md` et relancer immédiatement la vague suivante via `codex_resume` ou `codex_batch_exec`.
   - Clôturer uniquement quand `loop.status == "BUDGET_REACHED"` (`elapsed_minutes >= dev_budget_minutes`) ou quand tous les critères finaux + `neon-prod-verify` sont explicitement validés.

## Phase 4 — Contrôle Visuel Navigateur & Vérification Zero-to-Production
Dès qu'une interface utilisateur, API web ou dashboard est généré ou modifié :
1. Rebuilder et démarrer l'application localement (vérifier le port/healthcheck) et **ouvrir la page réelle dans le navigateur** :
   - Utiliser **BrowserOS neo** en priorité (si connecté, conformément à la skill `browseros-neo`).
   - Sinon, utiliser le sous-agent `browser` d'Antigravity ou `chrome-devtools` (`a2a-gateway`).
2. Vérifier visuellement le rendu, la mise en page, la console (`0` erreur JS/hydratation/réseau `4xx`/`5xx`), les formulaires/labels et parcours critiques de bout en bout.
3. Convertir immédiatement chaque défaut visuel ou fonctionnalité manquante en directive corrective ciblée pour le prochain cycle Codex.
4. Avant mise en production, exécuter `neon-prod-verify <chemin_projet> --api-url <url_api> --web-url <url_web>` et vérifier `ready_for_production: true`.
