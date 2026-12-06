# Règles Workspace — Boucle Autonome & Benchmarking

1. Tout nouveau projet dans ce workspace doit être un dépôt **Git** (`neon-project-init <dir>`) pour garantir le suivi `git diff` et le rollback automatique `auto_revert_violations`.
2. Maintenir `MASTER_PLAN.md` et `COMPETITOR_AUDIT.md` à la racine du projet actif selon le protocole `copier-et-faire-mieux`.
3. Respecter le budget temps et les cycles définis dans `../.env` (`NEON_DEV_HOURS`, `NEON_CHECK_INTERVAL_MINUTES`, `NEON_MAX_CONTROL_CYCLES`, ex. 5h / 30 min = 10 cycles) via `autonomous-master-loop` et `neon-loop-checkpoint <dir> --tick`, avec vérification navigateur réelle dès qu'une interface web est modifiée.
