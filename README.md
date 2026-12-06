# Neon + Codex Luna Portable Infrastructure

Stack de développement autonome **100 % portable et relocalisable** couplant :
- **Google Antigravity (Gemini Neon) + Codex CLI (`gpt-6-luna`) — Boucle Éternelle Tri-Agent Économique en Tokens (MAX 3 strict)** bornée par `.env` (`NEON_DEV_HOURS` sur plusieurs heures ou jours, attente groupée via `neon-wait-jobs`, zéro timer aveugle) :
  1. **Concepteur-Analyste (Long Terme)** — Gemini Neon (Stratège) + `research` (lecture seule) : benchmark GitHub (*Copier et Faire Mieux*), architecture, contrats inter-couches, `COMPETITOR_AUDIT.md`, `MASTER_PLAN.md`, ordres massifs vers **minimum 3 workers parallèles**.
  2. **Développeur-Worker (Court Terme)** — `codex-worker` (`gpt-6-luna`) : **minimum 3 workers parallèles** sur *lanes* disjointes (`allowed_paths` stricts, `strict_guard: true`) exécutant de **gros objectifs complets** pour amortir le chargement du contexte en cache chaud.
  3. **Testeur-Contrôleur (Moyen Terme — Contrôle Groupé, Auto-Correction & Véto)** — Exécuté par **Codex CLI `gpt-6-luna`** (`lane: "testeur-controleur"`, avec droits d'écriture code/tests pour **corriger directement sur place les défauts mineurs et re-tester dans le même thread chaud** sans aller-retour vers les workers, pour l'économie de tokens) + contrôles hôte/navigateur par **arbre d'accessibilité & balises DOM uniquement** (mode image / captures d'écran proscrit par économie de tokens) via `browser` / **BrowserOS neo** / `neon-prod-verify` ; escalade uniquement les défauts majeurs/architecturaux au Concepteur-Analyste.
- **OpenAI Codex CLI (`gpt-6-luna`)** : exécution autonome isolée dans `runtime/` + `codex-home/` via session OAuth ChatGPT (aucune clé API facturée à l'usage).
- **Plugins Antigravity** :
  - `plugins/codex-executor` (`codex-worker` MCP stdio, garde-fous temps réel, cache lanes 90 min, 250–500 commandes max, kill récursif Linux, piloté par `.env`).
  - `plugins/neon-supervisor` (règles et skills `copier-et-faire-mieux` & `autonomous-master-loop`).

## Mise en service automatique (1 commande)

Le script central `install.sh` automatise toute l'installation et la relocalisation :
- crée `.env` depuis `.env.example` si absent et synchronise `codex-home/config.toml` ;
- vérifie les prérequis système (`git`, `node >= 20`, `npm`, `curl`) et le binaire Codex ;
- **importe automatiquement la session OAuth ChatGPT active** depuis `~/.codex` vers `codex-home/` si Codex est déjà connecté sur la machine (sans relancer `codex login`) ;
- lie et valide les plugins Antigravity (`codex-executor`, `neon-supervisor`) ;
- expose les commandes `neon-*` dans `~/.local/bin/` ;
- exécute le diagnostic complet.

```bash
# Installation / relocalisation complète (idempotent)
~/neon-codex-portable/install.sh

# Optionnel : inclure un test live bout-en-bout MCP + gpt-6-luna
~/neon-codex-portable/install.sh --live
```

Options utiles de `install.sh` : `--sync-auth` (re-synchroniser `~/.codex`), `--sync-config`, `--login` (connexion OAuth interactive si jamais non connecté), `--update-codex`, `--system-codex`, `--install-deps`, `--no-path-links`, `--live`.

## Configuration centralisée (`.env`)

Toutes les variables clés sont centralisées dans [`.env`](./.env) (modèle [`.env.example`](./.env.example)), notamment l'**horizon total de développement autonome** (`NEON_DEV_HOURS`, qui peut couvrir **plusieurs jours**) et le plafond garde-fou anti-dérive (`NEON_CHECK_INTERVAL_MINUTES`) :

```dotenv
NEON_DEV_HOURS=72                 # Budget temps total en autonomie complète (ex. 5h, 24h, 72h, 168h)
NEON_CHECK_INTERVAL_MINUTES=30    # Garde-fou max si un worker n'a pas encore fini (aucune attente si fini avant)
NEON_MAX_CONTROL_CYCLES=          # Laisser vide : vagues illimitées tant que NEON_DEV_HOURS > 0
NEON_ENFORCE_WAVE_CAP=0           # 0 = développement continu piloté par l'achèvement des objectifs
NEON_WORKER_TIMEOUT_SEC=1800      # Timeout par défaut d'un worker Codex (30 min par vague massive)

CODEX_DEFAULT_MODEL=gpt-6-luna
CODEX_DEFAULT_REASONING_EFFORT=medium
CODEX_LANE_IDLE_MINUTES=90
CODEX_DEFAULT_MAX_COMMANDS=250
```

## Outils CLI inclus (`bin/`, liés dans `~/.local/bin/` par `install.sh`)

- `neon-doctor [--quick|--live]` : vérifie `.env`, prérequis, `config.toml --strict-config`, sandbox Linux, auth OAuth, validation stricte des plugins Antigravity, MCP `codex-worker` et surfaces navigateur.
- `neon-project-init [dir] [--name NAME] [--no-git]` : prépare un projet (Git + `MASTER_PLAN.md` avec budget `.env` + `COMPETITOR_AUDIT.md`).
- `neon-github-harvester <owner/repo|url>... [--search "..."]` : extrait métadonnées, licences (avec alerte copyleft), structure, dépendances et README des concurrents GitHub avec cache local 6h.
- `neon-loop-checkpoint [dir] [--tick] [--reset-loop] [--json]` : génère un résumé compact pour chaque point de contrôle (compteur de cycles `cycle / NEON_MAX_CONTROL_CYCLES`, budget temps `.env`, lanes chaudes, jobs récents, `git diff --stat`, avancement `MASTER_PLAN.md`).
- `neon-wait-jobs --jobs <id1,id2,...> [--max-wait <sec>]` : attend en mode événementiel que tous les jobs Codex se terminent avant l'échéance `.env` (détection d'achèvement précoce à 0s de latence).
- `neon-prod-verify [dir] [--api-url URL] [--web-url URL] [--max-lines N]` : vérifie de bout en bout qu'un projet/CMS est prêt pour la production (Git, secrets, compose dev/prod, build, tests/E2E, santé API & UI).
- `neon-handoff [dir] [--summary TXT] [--contracts TXT] [--next TXT] [--spawn]` : génère `HANDOFF.md` + compteur de génération pour passer le relais de **Concepteur `#n` $\rightarrow$ Concepteur `#(n+1)`** sans perte de cache ni ré-audit lorsque le contexte sature.
- `neon-codex [args...]` : exécute Codex CLI directement dans le `CODEX_HOME` portable isolé sans toucher au `~/.codex` global.
