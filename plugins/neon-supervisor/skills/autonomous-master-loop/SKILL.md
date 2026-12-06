---
name: autonomous-master-loop
description: Boucle autonome éternelle économique en tokens à 3 types d'agents maximum (Concepteur-Analyste Long Terme, >= 3 Développeurs-Workers Court Terme sur objectifs massifs, Testeur-Contrôleur Moyen Terme en audit groupé et routage dual) pilotée par achèvement groupé de vagues via neon-wait-jobs, bornée par NEON_DEV_HOURS (.env), avec audit concurrentiel et neon-prod-verify.
---

# Boucle Autonome Éternelle Tri-Agent Économique en Tokens (Multi-Jours / Façon Akira)

Ce skill orchestre une évolution logicielle continue sans dépasser **3 types d'agents maximum**, tout en **maximisant l'économie de tokens** (gros objectifs amortissant le chargement du contexte, minimum 3 workers parallèles, attente et contrôle groupés par vague, réutilisation cache chaud via `codex_resume`).

## 0. Les 3 Types d'Agents (Plafond Strict, Horizons & Économie de Tokens)

| Type d'agent | Horizon | Rôle & Outils | Frontière, Économie & Pouvoir |
| :--- | :--- | :--- | :--- |
| **1. Concepteur-Analyste** | **Long Terme** | Antigravity / Gemini Neon (Stratège) + `research` (lecture seule) | Veille concurrentielle (`copier-et-faire-mieux`), architecture, contrats partagés, `COMPETITOR_AUDIT.md`, `MASTER_PLAN.md`. Émet des **ordres massifs répartis sur minimum 3 workers parallèles**. |
| **2. Développeur-Worker** | **Court Terme** | Codex CLI `gpt-6-luna` via `codex-worker` (`codex_batch_exec`, `codex_exec`, `codex_resume`) | **Au minimum 3 workers parallèles** sur *lanes* disjointes (`allowed_paths` stricts). Objectifs **immenses** de bout en bout pour amortir le coût de contexte cache chaud (`session_mode: "auto"`). |
| **3. Testeur-Contrôleur** | **Moyen Terme** | Codex CLI `gpt-6-luna` (`lane: "testeur-controleur"`, code/tests modifiables) + contrôles loopback/visuels (`browser` / BrowserOS neo / `neon-prod-verify`) | Attend la vague complète et vérifie **en un seul lot groupé** tous les workers (contrats Backend ↔ Frontend ↔ DB ↔ CLI/MCP, `wc -l`, tests, build, UI). **Auto-correction directe** : corrige lui-même les défauts mineurs et re-teste dans son thread chaud ; **véto** $\rightarrow$ Concepteur-Analyste si défaut majeur. |

*(Interdiction absolue de créer un 4e type d'agent — toute sous-tâche relève de l'un de ces 3 rôles.)*

## Phase 1 — Initialisation & Concepteur-Analyste (Long Terme)

1. Vérifier la santé système avec `codex_health` et lire `supervision` (`NEON_DEV_HOURS` multi-heures/multi-jours ; `NEON_CHECK_INTERVAL_MINUTES` = simple plafond watchdog).
2. Exécuter `neon-loop-checkpoint <project_dir> --init --hours <NEON_DEV_HOURS>`.
3. En rôle **Concepteur-Analyste**, appliquer `copier-et-faire-mieux`, rejeter tout candidat avec $A < 5$ ou licence `GPL`/`AGPL`, puis figer dans `COMPETITOR_AUDIT.md` et `MASTER_PLAN.md` :
   - Un macro-chantier massif regroupant plusieurs sous-objectifs complémentaires ;
   - Les **contrats partagés inter-couches** (routes API, DTO, types TS, migrations DB, UX no-code) **avant** le fan-out pour éviter tout gaspillage de tokens en aller-retour.

## Phase 2 — Développeur-Worker (Court Terme — Minimum 3 Workers, Objectifs Immenses)

1. Découper systématiquement l'ordre du Concepteur en **minimum 3 workers parallèles** sur *lanes* cache chaudes aux `allowed_paths` strictement disjoints (ex. `core-engine`, `api-backend`, `ui-frontend`, `+ tests-e2e`).
2. Confier à chaque worker un **objectif immense et dense** (`max_commands: 250..500`, `timeout_sec: 1800..3600`, `lean_mode: true`, `reasoning_effort: "medium"` constant par lane) incluant code + migrations + tests locaux — **jamais recharger un contexte worker pour une micro-tâche**.
3. **Barrière anti-collision :** tant qu'un worker actif tourne sur le dépôt, ne jamais modifier `MASTER_PLAN.md`, `COMPETITOR_AUDIT.md` ou des fichiers hors lanes (`auto_revert_violations`).

## Phase 3 — Réveil Groupé & Testeur-Contrôleur (Moyen Terme + Routage Dual)

1. **Attente groupée (économie maximale de tokens, zéro timer aveugle) :** lancer immédiatement en arrière-plan (`run_command`, `WaitMsBeforeAsync=500`, `NotificationTimeoutSeconds=<check_interval_sec+30>`) :
   ```bash
   neon-wait-jobs --jobs <id1>,<id2>,<id3> --max-wait <check_interval_sec>
   ```
   *(Sans `--any` par défaut : on attend la fin de la vague complète afin que le Testeur-Contrôleur inspecte tous les développements ensemble en un seul passage.)* Puis terminer le tour.
2. Au réveil, le **Testeur-Contrôleur (`gpt-6-luna` sur `lane: "testeur-controleur"`, avec droits d'écriture code/tests/build)** exécute **en un seul audit groupé** sur tous les workers de la vague :
   - `codex_job_status` groupé (`guard_audit.passed`, `scope_violations`, `observed_evidence`, `cache_metrics`) ;
   - **Audit de Contrat Inter-Lanes** (Backend ↔ Frontend ↔ DB ↔ CLI/MCP) + limites structurelles (`wc -l`, modularité) ;
   - `typecheck`, `lint`, builds + tests unitaires (+ PG / live HTTP / contrôle navigateur côté hôte si sandbox isolée). Pour le **contrôle navigateur**, utiliser **exclusivement les instantanés structurés (arbre d'accessibilité / balises DOM / `data-agent-*`)** et **proscrire les captures d'écran / mode image** par économie stricte de tokens.
3. **Auto-Correction Directe & Droit de Véto (Économie maximale de tokens) :**
   - **Défaut mineur / ciblé** (bug local, test cassé, ajustement UI, petit écart de champ, y compris découvertes navigateur passées via `codex_resume` au Testeur) $\rightarrow$ **corrigé directement sur place et re-testé par le Testeur-Contrôleur `gpt-6-luna` dans son propre thread chaud** (zéro aller-retour ni relance vers les Développeurs-Workers).
   - **Défaut majeur / architectural / dérive de conception ou contrat** $\rightarrow$ **VÉTO** (`ok: false`) et remontée directe au **Concepteur-Analyste** pour corriger le plan, les contrats et la répartition avant de relancer la grande vague suivante.
   - **FEU VERT :** exécuter `neon-loop-checkpoint <project_dir> --tick`, mettre à jour `MASTER_PLAN.md` et la doc d'avancement, commiter atomiquement, puis vérifier `remaining_hours`.

## Phase 4 — Boucle Éternelle, Hygiène Périodique & Garde-Fous Structurels

1. **Rotation Hygiène & Cohérence (anti-entropie) :** tous les 2 à 3 jalons, imposer une vague dédiée à la déduplication, au respect de la taille max des fichiers, à la purge du code mort et à la synchronisation documentation ↔ code réel.
2. **Persistance multi-jours & Passation Concepteur `#n -> #(n+1)` :** toute vérité reste sur disque (`MASTER_PLAN.md`, `COMPETITOR_AUDIT.md`, `HANDOFF.md`, `docs/`, `data/loops/*.json`, commits Git atomiques). Quand le contexte sature ou ralentit l'IDE, valider d'abord le jalon vert puis exécuter `neon-handoff <project_dir>` (ou `--spawn` via `agy`) pour transférer le flambeau au **Concepteur `#(n+1)`** avec contrats figés et `thread_id` cache chauds préservés.
3. **Boucle continue :** tant que `elapsed_minutes < dev_budget_minutes`, le **Concepteur-Analyste** conçoit un nouveau macro-lot complet et relance `>= 3` workers massifs.
4. **Validation Zero-to-Production :** avant clôture (ou à chaque jalon majeur), exécuter `neon-prod-verify <project_dir> --api-url ... --web-url ...` et exiger `ready_for_production: true`.
