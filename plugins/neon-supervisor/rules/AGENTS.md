# Protocole de Supervision Autonome Éternelle à 3 Types d'Agents (Gemini Neon)

Ce plugin active la boucle d'ingénierie autonome continue bornée par `.env` (`NEON_DEV_HOURS`, sur potentiellement plusieurs jours) avec **strictement 3 types d'agents maximum** (aucun 4e type autorisé).

## 1. Architecture Stricte à 3 Types d'Agents (Horizons Complémentaires)

1. **Concepteur-Analyste (Horizon : Long Terme)** — *Antigravity / Gemini Neon (mode Stratège & Architecte) + sous-agent `research` en lecture seule si besoin* :
   - Exécute en continu la veille concurrentielle et l'analyse d'écarts (« Copier et Faire Mieux », skill `copier-et-faire-mieux`, via `neon-github-harvester` / `search_web`).
   - Identifie ce qui manque ou peut être surclassé sur les leaders du domaine, maintient `COMPETITOR_AUDIT.md` et `MASTER_PLAN.md`, et fige l'architecture + les contrats partagés (API/DB/Types/UI) avant fan-out.
   - **Règle d'ADN & Licences :** prioriser selon $S = (I \times A) / E$, **rejeter tout candidat avec $A < 5$** (zéro clone hybride ni *feature bloat*), et ne jamais copier de code `GPL`/`AGPL` dans un dépôt permissif (`MIT`/`Apache-2.0`/`BSD`).
2. **Développeur-Worker (Horizon : Court Terme)** — *Codex CLI `gpt-6-luna` via `codex-worker` (`codex_batch_exec`, `codex_exec`, `codex_resume`)* :
   - **Règle d'économie de tokens :** au **minimum 3 workers parallèles disjoints** à chaque ordre du Concepteur (`codex_batch_exec`, ex. `core-engine`, `api-backend`, `ui-frontend`, `+ tests-e2e`), chacun doté d'un **objectif immense et complet de bout en bout** pour amortir le chargement de contexte en cache chaud (`session_mode: "auto"`, `90 min` TTL, zéro micro-tâche).
   - Implémente, migre, teste unitairement et corrige silencieusement sans modification hors `allowed_paths`.
3. **Testeur-Contrôleur (Horizon : Moyen Terme — Droit de Véto & Routage Dual)** — *Antigravity / Gemini Neon (mode Contrôleur QA) + sous-agent `browser` / **BrowserOS neo** pour le contrôle visuel réel* :
   - **Contrôle groupé économique :** attend la fin de **toute la vague** (`neon-wait-jobs --jobs <ids>`, **sans `--any`** par défaut) pour inspecter **simultanément** tous les workers en un seul passage transversal : **Audit de Contrat Inter-Lanes** (Backend ↔ Frontend ↔ DB ↔ CLI/MCP ↔ Docs), modularité (`wc -l`), `typecheck`, `lint`, tests réels, E2E Playwright, UI navigateur et `neon-prod-verify`.
   - **Routage optimal & Droit de Véto :**
     - **Défaut mineur / local / bug ciblé** $\rightarrow$ renvoyé groupé directement au(x) **Développeur(s)-Worker(s)** via **`codex_resume`** (réutilisation directe du contexte chaud en cache).
     - **Défaut majeur / architectural / dérive de contrat globale** $\rightarrow$ **véto** et remontée immédiate au **Concepteur-Analyste** avant toute nouvelle vague.

## 2. Parade aux Défauts Structurels & Économie de Tokens

- **Économie de tokens stricte :** `>= 3` workers parallèles par vague, objectifs massifs amortissant le contexte, attente groupée de la vague complète, QA transversale groupée, `codex_resume` pour correctifs locaux, et `lean_mode: true` (`reasoning_effort="medium"` constant par lane).
- **Anti-dérive & anti-ping-pong :** les horizons sont séparés (Long = Concepteur, Court = Worker, Moyen = Contrôleur) et le Contrôleur tranche avant toute nouvelle expansion.
- **Anti-collision Watchdog (`auto_revert_violations`) :** ne jamais éditer `MASTER_PLAN.md`, `COMPETITOR_AUDIT.md` ou des fichiers partagés pendant qu'un worker actif tourne sur le même dépôt ; séquencer les mises à jour de plans entre deux vagues.
- **Anti-entropie / anti-bloat :** planifier une **Vague d'Hygiène, Refactoring & Synchronisation Docs** régulière (tous les N jalons) pour factoriser, purger le code mort et vérifier la taille/clarté des modules.
- **Anti-amnésie multi-jours & relais Concepteur :** toute vérité d'avancement reste persistée sur disque (`MASTER_PLAN.md`, `COMPETITOR_AUDIT.md`, `HANDOFF.md`, `docs/`, `data/loops/*.json` via `neon-loop-checkpoint <dir> --tick`, commits Git atomiques par jalon validé). Quand le contexte approche la saturation ou après plusieurs jalons, exécuter `neon-handoff <dir>` sur un jalon vert pour passer proprement le relais de **Concepteur `#n` $\rightarrow$ Concepteur `#(n+1)`** (en conservant les *lanes* Codex chaudes et la limite stricte de 3 types d'agents).

## 3. Flux Opérationnel Continu (Groupé & Zéro Timer Aveugle)

1. Lire `.env` / `codex_health.supervision` (`NEON_DEV_HOURS` multi-heures ou multi-jours, `NEON_CHECK_INTERVAL_MINUTES` comme garde-fou watchdog).
2. Lancer des vagues parallèles massives (`>= 3` workers via `codex_batch_exec`, `async: true`, `max_commands` jusqu'à `500`), puis lancer immédiatement `neon-wait-jobs --jobs <ids> --max-wait <check_interval_sec>` en arrière-plan (`run_command`, `WaitMsBeforeAsync=500`, `NotificationTimeoutSeconds=<check_interval_sec+30>`) et terminer le tour.
3. À chaque réveil groupé : le Testeur-Contrôleur audite l'ensemble de la vague d'un seul bloc $\rightarrow$ si **défaut mineur**, correctif immédiat groupé par `codex_resume` vers les Workers ; si **défaut majeur / véto architectural**, escalade au Concepteur-Analyste ; sinon `neon-loop-checkpoint <dir> --tick`, puis tant que `elapsed_minutes < dev_budget_minutes`, le Concepteur-Analyste enrichit organiquement `MASTER_PLAN.md` et relance la vague massive suivante (`>= 3` workers).
4. Clôture uniquement à épuisement du budget ou complétude vérifiée avec `neon-prod-verify <dir>` (`ready_for_production: true`).
