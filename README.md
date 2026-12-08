# Neon + Codex Luna Portable Infrastructure

Stack de développement autonome **100 % portable et relocalisable** couplant :
- **Google Antigravity (Gemini Neon) + Codex CLI (`gpt-6-luna`) — Boucle Éternelle Tri-Agent Économique en Tokens (MAX 3 strict)** bornée par `.env` (`NEON_DEV_HOURS` sur plusieurs heures ou jours, attente groupée via `neon-wait-jobs`, zéro timer aveugle) :
  1. **Concepteur-Analyste / Architecte (Long Terme)** — Gemini Neon (Stratège autonome) + `research` (lecture seule) : benchmark GitHub (*Copier et Faire Mieux*), jugement qualitatif de maturité *prêt pour la production* puis ouverture autonome de **nouvelles familles d'objectifs** (zéro seuil chiffré rigide), architecture, contrats inter-couches, `COMPETITOR_AUDIT.md`, `MASTER_PLAN.md`, méga-ordres regroupant un maximum de primitives vers **minimum 3 workers parallèles** (viser **2–3 lancements** par famille au lieu de 10 micro-vagues). Gère en autonomie le cycle MCP (`agy plugin disable/enable codex-executor`) et évite les analyses visuelles pour préserver ses tokens.
  2. **Développeur-Worker (Court Terme)** — `codex-worker` (`gpt-6-luna`) : **3 à 4 workers parallèles maximum** (`CODEX_MAX_CONCURRENCY=4` pour préserver les ressources du PC) sur *lanes* disjointes (`allowed_paths` par dossiers, `timeout_sec: 3600`, `max_commands: 500`, `strict_guard: true`, `leanMode` sans MCP) exécutant des **tâches immenses regroupant des familles d'objectifs entières avec leurs fonctionnalités et recommandations associées** en continu sans rechargement fréquent de contexte.
  3. **Testeur-Contrôleur (Moyen Terme — Petit Orchestrateur des Workers, Boucle Fermée `codex_wave_pipeline`, BrowserOS neo)** — Exécuté par **Codex CLI `gpt-6-luna`** (`lane: "testeur-controleur"`, `sandbox: "danger-full-access"` avec `strict_guard: true` et accès natif `http://127.0.0.1:9010/mcp` BrowserOS neo conservé automatiquement) : reçoit les méga-objectifs du Concepteur, pilote les **3–4 Workers en boucle fermée (`Orchestrateur <-> Testeur <-> Workers`)**, accède concrètement aux fonctionnalités développées (balises DOM & arbre d'accessibilité par défaut, ou `screenshot` si explicitement autorisé dans `acceptanceCriteria`), corrige les défauts ou harmonise jusqu'à ce que le résultat soit parfait et harmonieux (calibré sur `NEON_MEGAWAVE_MIN_MINUTES` dans `.env`), puis réveille le Concepteur (`COMPLETE` / `VETO`) pour recevoir de nouveaux gros objectifs.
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

Toutes les variables clés sont centralisées dans [`.env`](./.env) (modèle [`.env.example`](./.env.example)), pilotées par **budget temps global** (`NEON_DEV_HOURS`, ex. `12` ou `72`) et **achèvement immédiat des objectifs** (`neon-wait-jobs`, sans timer périodique ni `NEON_CHECK_INTERVAL_MINUTES`) :

```dotenv
NEON_DEV_HOURS=12                 # Budget temps total en autonomie complète (ex. 5, 12, 24, 72)
NEON_WORKER_TIMEOUT_SEC=3600      # Timeout max d'un worker Codex / plafond d'attente neon-wait-jobs (60 min)
NEON_MEGAWAVE_MIN_MINUTES=30      # Durée minimum recommandée par méga-vague (Workers + Testeur avant réveil Concepteur)

CODEX_DEFAULT_MODEL=gpt-6-luna
CODEX_DEFAULT_REASONING_EFFORT=medium
CODEX_LANE_IDLE_MINUTES=150
CODEX_DEFAULT_MAX_COMMANDS=500
```

## Outils CLI inclus (`bin/`, liés dans `~/.local/bin/` par `install.sh`)

- `neon-doctor [--quick|--live]` : vérifie `.env`, prérequis, `config.toml --strict-config`, sandbox Linux, auth OAuth, validation stricte des plugins Antigravity, MCP `codex-worker` et surfaces navigateur.
- `neon-project-init [dir] [--name NAME] [--no-git]` : prépare un projet (Git + `MASTER_PLAN.md` avec budget `.env` + `COMPETITOR_AUDIT.md`).
- `neon-github-harvester <owner/repo|url>... [--search "..."]` : extrait métadonnées, licences (avec alerte copyleft), structure, dépendances et README des concurrents GitHub avec cache local 6h.
- `neon-loop-checkpoint [dir] [--tick] [--reset-loop] [--json]` : génère un résumé compact à chaque vague (`waves_completed`, budget temps `.env`, lanes chaudes, jobs récents, `git diff --stat`, avancement `MASTER_PLAN.md`).
- `neon-wait-jobs --jobs <id1,id2,...> [--max-wait <sec>]` : attend en mode événementiel que tous les jobs Codex se terminent (réveil immédiat à 0s de latence, plafond par défaut `NEON_WORKER_TIMEOUT_SEC`).
- `neon-prod-verify [dir] [--api-url URL] [--web-url URL] [--max-lines N]` : vérifie de bout en bout qu'un projet/CMS est prêt pour la production (Git, secrets, compose dev/prod, build, tests/E2E, santé API & UI) — sert de jalon qualité par vague sans interrompre la boucle tant que `NEON_DEV_HOURS` (`loop.status == "CONTINUE"`) reste disponible.
- `neon-handoff [dir] [--summary TXT] [--contracts TXT] [--next TXT] [--spawn]` : génère `HANDOFF.md` + compteur de génération pour passer le relais de **Concepteur `#n` $\rightarrow$ Concepteur `#(n+1)`** sans perte de cache ni ré-audit lorsque le contexte sature.
- `neon-codex [args...]` : exécute Codex CLI directement dans le `CODEX_HOME` portable isolé sans toucher au `~/.codex` global.
