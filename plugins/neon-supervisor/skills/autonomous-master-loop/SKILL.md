---
name: autonomous-master-loop
description: Boucle autonome éternelle économique en tokens à 3 types d'agents maximum (Concepteur-Analyste Long Terme, >= 3 Développeurs-Workers Court Terme sur objectifs massifs, Testeur-Contrôleur Moyen Terme en audit groupé et routage dual) pilotée par achèvement groupé de vagues via neon-wait-jobs, bornée par NEON_DEV_HOURS (.env), avec audit concurrentiel et neon-prod-verify.
---

# Boucle Autonome Éternelle Tri-Agent Économique en Tokens (Multi-Jours / Façon Akira)

Ce skill orchestre une évolution logicielle continue sans dépasser **3 types d'agents maximum**, tout en **maximisant l'économie de tokens** (gros objectifs amortissant le chargement du contexte, minimum 3 workers parallèles, attente et contrôle groupés par vague, réutilisation cache chaud via `codex_resume`).

## 0. Les 3 Types d'Agents (Plafond Strict, Horizons & Économie de Tokens)

| Type d'agent | Horizon | Rôle & Outils | Frontière, Économie & Pouvoir |
| :--- | :--- | :--- | :--- |
| **1. Concepteur-Analyste** | **Long Terme** | Antigravity / Gemini Neon (Stratège) + `research` (lecture seule) | Veille concurrentielle (`copier-et-faire-mieux`), jugement qualitatif de maturité *prêt pour la production* & rotation autonome vers de nouvelles familles d'objectifs via `neon-github-harvester`, architecture, contrats partagés, `COMPETITOR_AUDIT.md`, `MASTER_PLAN.md`. Regroupe un **maximum de primitives/chantiers par ordre** sur `>= 3` workers parallèles (zéro vague mono-widget). |
| **2. Développeur-Worker** | **Court Terme** | Codex CLI `gpt-6-luna` via `codex-worker` (`codex_wave_pipeline`, `codex_batch_exec`, `codex_exec`, `codex_resume`) | **3 à 4 workers parallèles maximum** (`CODEX_MAX_CONCURRENCY=4`) sur *lanes* disjointes (`allowed_paths` larges par dossiers). **Méga-vagues multi-familles** (`timeout_sec: 3600`, `max_commands: 500`) exploitant tout le contexte de chaque agent pour maximiser les fonctionnalités développées par token dépensé (`session_mode: "auto"`). |
| **3. Testeur-Contrôleur** | **Moyen Terme** | Codex CLI `gpt-6-luna` via `codex_wave_pipeline` (`lane: "testeur-controleur"`, `sandbox: "danger-full-access"` + `strict_guard: true`, accès **`http://127.0.0.1:9010/mcp` BrowserOS neo DOM-only**) + `neon-prod-verify` | **Petit Orchestrateur des Workers (`Orchestrateur <-> Testeur <-> Workers`) :** dispatche les `<= 4` Workers, **accède concrètement aux fonctionnalités développées** (API + BrowserOS neo **balises DOM & arbre d'accessibilité uniquement, zéro image/capture**), corrige sur place ou renvoie aux Workers (`INCOMPLETE`/harmonisation) jusqu'à perfection & harmonie (calibré sur `NEON_MEGAWAVE_MIN_MINUTES`), puis réveille le Concepteur sur **`COMPLETE`** ou **`VETO`**. |

*(Interdiction absolue de créer un 4e type d'agent — toute sous-tâche relève de l'un de ces 3 rôles.)*

## Phase 1 — Initialisation & Concepteur-Analyste (Long Terme)

1. Vérifier la santé système avec `codex_health` et lire `supervision` (`NEON_DEV_HOURS` multi-heures/multi-jours ; `NEON_WORKER_TIMEOUT_SEC` = plafond max par vague).
2. Exécuter `neon-loop-checkpoint <project_dir> --init --hours <NEON_DEV_HOURS>`.
3. En rôle **Concepteur-Analyste**, appliquer `copier-et-faire-mieux`, rejeter tout candidat avec $A < 5$ ou licence `GPL`/`AGPL`, puis figer dans `COMPETITOR_AUDIT.md` et `MASTER_PLAN.md` :
   - Un macro-chantier massif regroupant plusieurs sous-objectifs complémentaires ;
   - Les **contrats partagés inter-couches** (routes API, DTO, types TS, migrations DB, UX no-code) **avant** le fan-out pour éviter tout gaspillage de tokens en aller-retour.

## Phase 2 — Développeur-Worker (Court Terme — Minimum 3 Workers, Objectifs Immenses)

1. Découper systématiquement l'ordre du Concepteur en **minimum 3 workers parallèles** sur *lanes* cache chaudes aux `allowed_paths` larges et strictement disjoints par dossiers (ex. `backend/`, `frontend/`, `packages/`, `e2e/specs/`).
2. Regrouper un **maximum de primitives, familles d'objectifs entières avec leurs fonctionnalités et recommandations associées** dans **un seul méga-chantier immense par worker** (`max_commands: 500`, `timeout_sec: 3600`, `lean_mode: true`, `reasoning_effort: "medium"` constant par lane) afin que chaque worker développe **en continu sur une longue durée** sans rechargement fréquent de contexte ni réveils prématurés de l'orchestrateur — viser **2–3 lancements massifs** plutôt que des micro-relances répétitives, et rentabiliser chaque démarrage par une grande avancée globale.
3. **Barrière anti-collision :** tant qu'un worker actif tourne sur le dépôt, ne jamais modifier `MASTER_PLAN.md`, `COMPETITOR_AUDIT.md` ou des fichiers hors lanes (`auto_revert_violations`).

## Phase 3 — Pipeline Fermé Workers ↔ Testeur-Contrôleur & Réveil Concepteur

1. **Exécution en boucle fermée (`codex_wave_pipeline`) & attente groupée (`neon-wait-jobs`) :** lancer la vague via `codex_wave_pipeline` (`async: true`, `>= 3` workers + `tester: { acceptance_criteria, max_loops: 2 }`), puis lancer immédiatement en arrière-plan (`run_command`, `WaitMsBeforeAsync=500`, `NotificationTimeoutSeconds=<worker_timeout_sec+30>`) :
   ```bash
   neon-wait-jobs --jobs <pl_job_id> --max-wait <worker_timeout_sec>
   ```
   Puis terminer le tour. *(`codex_wave_pipeline` orchestre en interne `Workers -> Testeur-Contrôleur (auto-corrections directes) -> retours INCOMPLETE aux Workers concernés en cache chaud -> Testeur-Contrôleur`, à **0 token Concepteur** jusqu'à `COMPLETE` ou `VETO`.)*
2. À l'intérieur du pipeline, le **Testeur-Contrôleur (`gpt-6-luna` sur `lane: "testeur-controleur"`, `tester-output-schema.json`)** réalise :
   - **Audit de Contrat Inter-Lanes** (Backend ↔ Frontend ↔ DB ↔ CLI/MCP) + limites structurelles (`wc -l`, modularité) ;
   - `typecheck`, `lint`, builds + tests unitaires ;
   - **Auto-Correction Directe & Retour Ciblé Workers :** corrige lui-même les bugs locaux/mineurs sur place, renvoie uniquement les manques substantiels (`INCOMPLETE`, `missing: [{ lane, directive }]`) aux Workers concernés, et n'émet **`COMPLETE`** ou **`VETO`** qu'une fois la boucle tranchée.
3. Au réveil du Concepteur, inspecter `pipeline_summary` + `guard_audit` via `codex_job_status` et compléter côté hôte uniquement si loopback PG / **contrôle navigateur DOM-only** requis (**exclusivement arbre d'accessibilité / balises DOM**, zéro capture d'écran/image ; tout écart visuel est transmis à `lane: "testeur-controleur"` via `codex_resume`) :
   - **Si `VETO`** $\rightarrow$ le Concepteur-Analyste corrige l'architecture/contrats et relance la vague.
   - **Si `COMPLETE` (FEU VERT)** $\rightarrow$ exécuter `neon-loop-checkpoint <project_dir> --tick`, mettre à jour `MASTER_PLAN.md` et la doc d'avancement, commiter atomiquement, puis vérifier `remaining_hours`.

## Phase 4 — Boucle Éternelle, Hygiène Périodique & Garde-Fous Structurels

1. **Rotation Hygiène & Cohérence (anti-entropie) :** tous les 2 à 3 jalons, imposer une vague dédiée à la déduplication, au respect de la taille max des fichiers, à la purge du code mort et à la synchronisation documentation ↔ code réel.
2. **Persistance multi-jours & Passation Concepteur `#n -> #(n+1)` :** toute vérité reste sur disque (`MASTER_PLAN.md`, `COMPETITOR_AUDIT.md`, `HANDOFF.md`, `docs/`, `data/loops/*.json`, commits Git atomiques). Quand le contexte sature ou ralentit l'IDE, valider d'abord le jalon vert puis exécuter `neon-handoff <project_dir>` (ou `--spawn` via `agy`) pour transférer le flambeau au **Concepteur `#(n+1)`** avec contrats figés et `thread_id` cache chauds préservés.
3. **Boucle continue & Rotation qualitative multi-familles :** tant que `elapsed_minutes < dev_budget_minutes`, le **Concepteur-Analyste** évalue qualitativement (sans seuil chiffré rigide) si la famille d'objectifs courante est **prête pour la production** :
   - si non, il regroupe le maximum de chantiers restants en une méga-vague massive (`>= 3` workers, zéro vague mono-widget) ;
   - si oui, il relance obligatoirement `neon-github-harvester` / `search_web` sur de nouveaux concurrents GitHub d'un domaine complémentaire, enrichit `COMPETITOR_AUDIT.md` & `MASTER_PLAN.md` avec une **nouvelle famille d'objectifs**, et démarre sa méga-vague.
4. **Validation Zero-to-Production (jalon par vague, jamais arrêt anticipé) :** à chaque jalon majeur, exécuter `neon-prod-verify <project_dir> --api-url ... --web-url ...` (`ready_for_production: true`). Tant que `loop.status == "CONTINUE"` (`remaining_minutes > 0`) et sans arrêt explicite de l'utilisateur, ne jamais conclure le tour après `neon-prod-verify` : enchaîner immédiatement sur le cycle suivant (`neon-github-harvester` → `codex_wave_pipeline` → `neon-wait-jobs`) jusqu'à `BUDGET_REACHED`.
