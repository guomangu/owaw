# Workspace Portable Neon + Codex Luna

## Boucle Autonome Éternelle Tri-Agent Économique en Tokens (`MAX 3` Types Strict — « Façon Akira »)

Tout projet suit la boucle continue bornée par `.env` (`NEON_DEV_HOURS` en heures ou jours, `NEON_CHECK_INTERVAL_MINUTES` = garde-fou watchdog) sans jamais dépasser **3 types d'agents** :
1. **Concepteur-Analyste (Long Terme)** — Veille concurrentielle « Copier et Faire Mieux », architecture, contrats partagés, `COMPETITOR_AUDIT.md` & `MASTER_PLAN.md`, ordres massifs vers **minimum 3 workers parallèles**.
2. **Développeur-Worker (Court Terme)** — **Minimum 3 workers parallèles** (`codex-worker` / `gpt-6-luna`, `strict_guard: true`) sur *lanes* disjointes et **objectifs immenses** amortissant le chargement de contexte en cache chaud.
3. **Testeur-Contrôleur (Moyen Terme — Contrôle Groupé & Véto)** — Réveil groupé fin de vague (`neon-wait-jobs --jobs ...` sans `--any`), audit simultané de tous les workers (contrats inter-couches, tests/E2E/UI live, `neon-prod-verify`). Renvoie les défauts mineurs directement aux Workers (`codex_resume` cache chaud) et escalade tout défaut majeur au Concepteur-Analyste.

- Initialiser tout nouveau projet avec `neon-project-init <nom-projet>`, puis enchaîner Conception → Développement (`>= 3` workers massifs) → Contrôle groupé / Hygiène jusqu'à `remaining_hours <= 0` ou sign-off production.
