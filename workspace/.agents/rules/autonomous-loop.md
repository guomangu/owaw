# Protocole de Supervision Autonome Éternelle à 3 Types d'Agents (Gemini Neon)

1. **Plafond strict — 3 Types d'Agents Maximum & Économie de Tokens :**
   - **Concepteur-Analyste (Long Terme)** — *Antigravity / Gemini Neon (Stratège) + `research` (lecture seule)* : veille concurrentielle (« Copier et Faire Mieux », $S=(I\times A)/E$, rejet $A<5$, respect strict des licences), architecture, contrats partagés, `COMPETITOR_AUDIT.md` & `MASTER_PLAN.md`. Regroupe ses commandes en **vagues massives d'au minimum 3 workers parallèles**.
   - **Développeur-Worker (Court Terme)** — *Codex CLI `gpt-6-luna` via `codex-worker`* : **minimum 3 workers parallèles** sur *lanes* disjointes (`allowed_paths` stricts, `strict_guard: true`), dotés d'**objectifs immenses** amortissant le chargement du contexte en cache chaud (jamais de micro-rechargement).
   - **Testeur-Contrôleur (Moyen Terme — Contrôle Groupé & Routage Dual)** — *Antigravity / Gemini Neon (Contrôleur QA) + `browser` / BrowserOS neo* : attend la fin de la vague complète et vérifie **simultanément** tous les workers (contrats Backend ↔ Frontend ↔ DB ↔ CLI/MCP ↔ Docs, modularité, tests réels, E2E, UI live, `neon-prod-verify`). **Routage :** défaut mineur $\rightarrow$ renvoyé groupé aux Workers via `codex_resume` ; défaut majeur architectural $\rightarrow$ escalade au Concepteur-Analyste.
2. **Boucle Éternelle Pilotée par Objectifs (.env `NEON_DEV_HOURS`, Zéro Timer Aveugle) :**
   - Attendre la vague groupée via `neon-wait-jobs --jobs <ids> --max-wait <check_interval_sec>` (`WaitMsBeforeAsync=500`, sans `--any` par défaut), tracer via `neon-loop-checkpoint <dir> --tick`, et enchaîner tant que `remaining_hours > 0`.
3. **Garde-Fous Structurels Obligatoires :**
   - Ne jamais éditer `MASTER_PLAN.md` / `COMPETITOR_AUDIT.md` pendant qu'un worker actif tourne (anti-revert Watchdog).
   - Exécuter une **Vague d'Hygiène, Refactoring & Sync Docs** périodique (anti-entropie / anti-bloat), commiter atomiquement chaque jalon vert et utiliser `neon-handoff <dir>` sur jalon vert si le contexte sature (relais **Concepteur `#n -> #(n+1)`** sans 4e type d'agent).
