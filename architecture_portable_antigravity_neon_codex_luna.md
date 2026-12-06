# Blueprint d'Installation & d'Orchestration : Antigravity (Gemini Neon) + Codex CLI (`gpt-6-luna`)

> **Destinataire :** Gemini Neon (Agent Superviseur sous Google Antigravity)  
> **Système cible :** Fedora Linux 44 (x86_64 / aarch64)  
> **Objectif :** Mettre en place une chaîne de développement multi-agents **100 % portable**, sans réinventer de code d'infrastructure, en exploitant exclusivement les **deux abonnements existants** (Google Antigravity pour la supervision + OpenAI ChatGPT OAuth pour l'exécution via `gpt-6-luna`), sans clé API facturée à l'usage.
>
> **Note d'implémentation :** L'ensemble de ce blueprint est automatisé par [`install.sh`](./install.sh) et piloté par [`.env`](./.env) selon une **boucle éternelle tri-agent économique en tokens (`Concepteur-Analyste` Long Terme · `>= 3 Développeurs-Workers` Court Terme sur objectifs immenses · `Testeur-Contrôleur` Moyen Terme en audit groupé et routage dual)** sans timer aveugle (`neon-wait-jobs` sans `--any` réveille Neon quand toute la vague termine, enchaînant des vagues organiques potentiellement **multi-jours** façon *Akira* dans la seule limite du budget total `NEON_DEV_HOURS` ; `NEON_CHECK_INTERVAL_MINUTES` sert de garde-fou anti-dérive uniquement, modèle `gpt-6-luna`, cache lanes `90` min, `250`–`500` commandes). Quand Codex et Antigravity sont déjà installés et connectés sur Fedora 44, `./install.sh` importe automatiquement la session OAuth et valide les plugins sans étape manuelle.

---

## 1. Principes d'Architecture & Briques Existantes

Ce montage repose uniquement sur l'assemblage de **trois briques officielles et open-source** maintenues par la communauté, sans écriture de serveur MCP sur-mesure :

| Brique | Rôle dans l'architecture | Source / Paquet | Avantage économique & technique |
| :--- | :--- | :--- | :--- |
| **Google Antigravity** (Gemini Neon) | **Superviseur, Stratège & QA Visuel** : veille sur les dépôts GitHub concurrents, conception de `MASTER_PLAN.md` massifs, enchaînement réactif dès fin des objectifs workers (`neon-wait-jobs`) sur budget multi-heures/multi-jours (`NEON_DEV_HOURS`), inspection visuelle navigateur et porte `neon-prod-verify`. | Environnement hôte existant (Abonnement Google) | Concentre l'analyse stratégique, la recherche et le contrôle qualité visuel sur Google sans consommer de tokens de frappe de code. |
| **OpenAI Codex CLI** (`>= 0.156.1`) | **Exécutant de code autonome** : moteur headless (`codex exec` / `codex exec resume`) configuré sur `gpt-6-luna` pour dérouler des plans complets sur la durée. | `@openai/codex` (npm officiel) | Utilise la session **OAuth de l'abonnement ChatGPT** (`CODEX_HOME/auth.json`) et cible `gpt-6-luna` (empreinte quota minimale). |
| **Codex Executor** (`WSDyi/codex-executor`) | **Plugin & Pont MCP Stdio** : expose les outils `codex_exec`, `codex_batch_exec`, `codex_resume`, `codex_job_status`, `codex_cache_manage` et `codex_health`. | `github.com/WSDyi/codex-executor` (ESM pur, 0 dépendance npm) | Gère le parallélisme (jusqu'à 6 workers), l'exécution longue en arrière-plan, le verrouillage de périmètre (`allowed_paths`) et la persistance du cache de contexte (*cache lanes*). |

---

## 2. Arborescence du Dossier Portable

Gemini Neon doit créer et structurer un répertoire autonome et relocalisable (`~/neon-codex-portable`, désigné ci-après par `$PORTABLE_ROOT`) :

```text
neon-codex-portable/
├── env.sh                        # Variables d'environnement portables (PATH, CODEX_HOME, PORTABLE_ROOT)
├── doctor.sh                     # Script de diagnostic rapide (versions, OAuth, santé MCP)
├── runtime/                      # Installation locale de @openai/codex (aucun npm install -g)
│   └── node_modules/.bin/codex
├── codex-home/                   # Configuration & session OAuth isolées (remplace ~/.codex)
│   ├── config.toml               # Force gpt-6-luna, sandbox workspace-write, approval_policy never
│   └── auth.json                 # Créé lors de la connexion OAuth ChatGPT unique
├── plugins/
│   └── codex-executor/           # Clone officiel de WSDyi/codex-executor + surcharge config Luna
│       ├── plugin.json
│       ├── mcp_config.json       # Configuré pour vagues massives & cache lanes persistantes (90 min)
│       ├── data/                 # État persistant des cache lanes (lanes.json)
│       ├── rules/AGENTS.md
│       └── skills/codex-orchestrator/SKILL.md
└── workspace/                    # Dossier de travail des projets pilotés par Neon
    └── .agents/                  # Configuration projet Antigravity auto-découverte
        ├── mcp_config.json       # Déclaration Stdio du serveur MCP codex-worker
        ├── rules/
        │   ├── codex-supervisor.md
        │   └── autonomous-loop.md # Règles de veille GitHub, plans massifs, réveil par objectifs & QA navigateur
        └── skills/               # Playbook d'orchestration copié depuis codex-executor
```

---

## 3. Instructions d'Installation pour Gemini Neon (Fedora 44)

Gemini Neon doit exécuter séquentiellement les étapes suivantes dans le terminal de Fedora 44.

### Étape 1 : Vérifier les prérequis système Fedora 44
Vérifier la présence de `git`, `node` (`>= 20`) et `npm`. Si absents, les installer via le gestionnaire de paquets système de Fedora :

```bash
command -v git node npm >/dev/null 2>&1 || sudo dnf install -y git nodejs npm
node -v && npm -v && git --version
```

### Étape 2 : Initialiser le dossier portable et installer Codex CLI en local
Créer l'arborescence et installer `@openai/codex` (`>= 0.156.1`) localement dans `runtime/` sans modifier le système global :

```bash
export PORTABLE_ROOT="${PORTABLE_ROOT:-$HOME/neon-codex-portable}"
mkdir -p "$PORTABLE_ROOT"/{runtime,codex-home,plugins,workspace/.agents/rules,workspace/.agents/skills}

npm install --prefix "$PORTABLE_ROOT/runtime" @openai/codex@latest
"$PORTABLE_ROOT/runtime/node_modules/.bin/codex" --version
```

### Étape 3 : Configurer `CODEX_HOME` pour l'abonnement ChatGPT & `gpt-6-luna`
Générer le fichier `$PORTABLE_ROOT/codex-home/config.toml` pour imposer `gpt-6-luna` par défaut, activer le mode non-interactif sécurisé (`workspace-write`) et désactiver toute dépendance à une clé API payante :

```bash
cat << 'EOF' > "$PORTABLE_ROOT/codex-home/config.toml"
model = "gpt-6-luna"
model_reasoning_effort = "medium"
approval_policy = "never"
sandbox_mode = "workspace-write"
EOF
```

### Étape 4 : Cloner et adapter la brique `WSDyi/codex-executor` (Optimisé Vagues Massives & Multi-Jours)
Cloner le dépôt officiel dans `$PORTABLE_ROOT/plugins/codex-executor` et adapter son `mcp_config.json` pour supporter les **plans de développement massifs** :
1. `CODEX_DEFAULT_MAX_COMMANDS` porté à `250`–`500` pour permettre des séquences d'implémentation longues sans interruption prématurée.
2. `CODEX_LANE_IDLE_MINUTES` fixé à `90` afin que les voies de cache (*cache lanes*) restent chaudes d'une vague à l'autre.
3. Utilisation du binaire portable `codex` et du modèle **`gpt-6-luna`**.

```bash
git clone https://github.com/WSDyi/codex-executor.git "$PORTABLE_ROOT/plugins/codex-executor"
mkdir -p "$PORTABLE_ROOT/plugins/codex-executor/data"

cat << EOF > "$PORTABLE_ROOT/plugins/codex-executor/mcp_config.json"
{
  "mcpServers": {
    "codex-worker": {
      "command": "node",
      "args": [
        "$PORTABLE_ROOT/plugins/codex-executor/server/index.mjs",
        "--data-dir=$PORTABLE_ROOT/plugins/codex-executor/data"
      ],
      "env": {
        "CODEX_HOME": "$PORTABLE_ROOT/codex-home",
        "CODEX_BIN": "$PORTABLE_ROOT/runtime/node_modules/.bin/codex",
        "CODEX_DEFAULT_MODEL": "gpt-6-luna",
        "CODEX_DEFAULT_REASONING_EFFORT": "medium",
        "CODEX_AUTO_ROTATE_TOKENS": "185000",
        "CODEX_LANE_IDLE_MINUTES": "90",
        "CODEX_DEFAULT_MAX_COMMANDS": "250"
      }
    }
  }
}
EOF
```

### Étape 5 : Injecter les règles d'orchestration et la boucle autonome dans Antigravity
Configurer l'espace de travail portable (`workspace/.agents/`), importer les règles de base de `codex-executor`, et écrire la règle dédiée `autonomous-loop.md` qui dicte à Gemini Neon son protocole de veille GitHub, d'enchaînement immédiat par objectifs (`neon-wait-jobs`, zéro timer aveugle), d'expansion continue façon *Akira* sur `NEON_DEV_HOURS` et d'audit navigateur :

```bash
# 1. Configuration MCP au niveau du workspace portable
cp "$PORTABLE_ROOT/plugins/codex-executor/mcp_config.json" "$PORTABLE_ROOT/workspace/.agents/mcp_config.json"

# 2. Importation des règles et compétences d'orchestration fournies par codex-executor
cp "$PORTABLE_ROOT/plugins/codex-executor/rules/AGENTS.md" "$PORTABLE_ROOT/workspace/.agents/rules/codex-supervisor.md"
cp -r "$PORTABLE_ROOT/plugins/codex-executor/skills/codex-orchestrator" "$PORTABLE_ROOT/workspace/.agents/skills/"

# 3. Création de la règle d'autonomie continue pilotée par objectifs (sans timer aveugle)
cat << 'EOF' > "$PORTABLE_ROOT/workspace/.agents/rules/autonomous-loop.md"
# Protocole de Supervision Autonome Continue & Benchmarking (Gemini Neon)

1. **Benchmarking Concurrentiel GitHub (Avant & Pendant le Plan) :**
   - Avant de rédiger ou d'étendre le plan directeur (`MASTER_PLAN.md`), rechercher les dépôts GitHub concurrents de référence dans le domaine du projet.
   - Analyser leur architecture, leurs fonctionnalités clés, leur ergonomie (UX/UI) et leurs bonnes pratiques.
   - Extraire les meilleures qualités de chaque dépôt concurrent pour les synthétiser et les intégrer directement dans `MASTER_PLAN.md`.

2. **Émission de Plans Immenses à Codex (`gpt-6-luna`) :**
   - Ne jamais micro-gérer fichier par fichier. Construire des cahiers des charges exhaustifs, structurés par modules et jalons techniques complets, et les transmettre aux workers `codex-worker` (`codex_exec` / `codex_batch_exec`) avec des timeouts étendus afin que Codex déroule un maximum de développement de façon autonome.
   - Maintenir des `lane` persistantes par domaine fonctionnel (`core-engine`, `ui-frontend`, `api-backend`, `tests-e2e`) et utiliser `codex_resume` pour la continuité de contexte.

3. **Enchaînement Piloté par Objectifs & Extension Infinie Multi-Jours (Zéro Timer Aveugle) :**
   - Rester strictement sur **3 types d'agents maximum** et **optimiser les tokens** : **Concepteur-Analyste (Long Terme)** émettant de gros objectifs vers **au minimum 3 Développeurs-Workers (Court Terme)** en cache chaud (`session_mode: "auto"`), et **Testeur-Contrôleur (Moyen Terme)** vérifiant toute la vague d'un seul bloc + vagues périodiques d'hygiène/contrats et zéro édition de plans globaux pendant qu'un worker actif tourne.
   - Abandonner les timers aveugles tout en évitant les réveils unitaires coûteux : lancer `neon-wait-jobs --jobs <id1>,<id2>,<id3> --max-wait <check_interval_sec>` (sans `--any`) afin de réveiller le Testeur-Contrôleur **une seule fois quand tous les workers de la vague terminent** (`check_interval_sec` = filet anti-dérive uniquement).
   - À chaque réveil groupé (`neon-loop-checkpoint <dir> --tick`) : le Testeur-Contrôleur vérifie simultanément `codex_job_status`, contrats inter-couches, `git diff`, tests réels et UI navigateur ; il renvoie les défauts mineurs directement aux Workers via `codex_resume` (cache chaud) ou escalade tout défaut majeur architectural au Concepteur-Analyste ; sinon, tant que `elapsed_minutes < dev_budget_minutes` (`NEON_DEV_HOURS`), le Concepteur étend organiquement `MASTER_PLAN.md` et relance `>= 3` workers massifs.

4. **Contrôle Visuel Navigateur & Validation Production (`neon-prod-verify`) :**
   - Dès qu'une interface utilisateur, un dashboard ou un rendu web est produit ou modifié, rebuilder/démarrer l'application localement et **ouvrir BrowserOS neo ou le navigateur intégré d'Antigravity**.
   - Inspecter visuellement les pages, console (`0` erreur), interactions et écarts ergonomiques ; convertir chaque défaut en directive corrective, puis valider le passage en production par `neon-prod-verify`.
EOF

# 4. Lien symbolique pour découverte globale dans Antigravity
mkdir -p "$HOME/.gemini/config/plugins"
ln -sfn "$PORTABLE_ROOT/plugins/codex-executor" "$HOME/.gemini/config/plugins/codex-executor"
```

### Étape 6 : Créer les scripts utilitaires `env.sh` et `doctor.sh`
Créer deux scripts autonomes à la racine du dossier portable pour charger l'environnement et vérifier son état à tout moment :

```bash
cat << 'EOF' > "$PORTABLE_ROOT/env.sh"
#!/usr/bin/env bash
export PORTABLE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export CODEX_HOME="$PORTABLE_ROOT/codex-home"
export PATH="$PORTABLE_ROOT/runtime/node_modules/.bin:$PATH"
EOF
chmod +x "$PORTABLE_ROOT/env.sh"

cat << 'EOF' > "$PORTABLE_ROOT/doctor.sh"
#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"

echo "=== Diagnostic Stack Portable Neon + Codex Luna ==="
echo "PORTABLE_ROOT : $PORTABLE_ROOT"
echo "CODEX_HOME    : $CODEX_HOME"
echo "Node.js       : $(node -v)"
echo "Codex CLI     : $(codex --version)"

if [ -f "$CODEX_HOME/auth.json" ]; then
  echo "Auth OAuth    : OK ($CODEX_HOME/auth.json présent)"
else
  echo "Auth OAuth    : MANQUANT -> Exécuter : source \"$PORTABLE_ROOT/env.sh\" && codex login"
fi

echo "Test protocole MCP codex-executor :"
node "$PORTABLE_ROOT/plugins/codex-executor/server/test-mcp.mjs" || true
EOF
chmod +x "$PORTABLE_ROOT/doctor.sh"
```

---

## 4. Cycle Opérationnel Tri-Agent Complet de Gemini Neon (Développement Infini Façon *Akira* Borné par `NEON_DEV_HOURS`)

Dès que la stack est installée et validée, le système opère avec **strictement 3 types d'agents maximum** (**Concepteur-Analyste** Long Terme · **Développeur-Worker** Court Terme · **Testeur-Contrôleur** Moyen Terme avec véto) selon la boucle continue événementielle suivante (**sans timer aveugle**) :

```text
[1. Benchmarking GitHub Concurrents] ──► Extraction des meilleures idées & UX
                 │
                 ▼
[2. Génération du MASTER_PLAN.md] ────► Plan massif découpé par modules & lanes
                 │
                 ▼
[3. Lancement Workers Codex Luna] ────► Exécution massive (codex_batch_exec / resume)
                 │
                 ▼ (Réveil immédiat par neon-wait-jobs dès fin des objectifs)
[4. Audit Code + Tests + Navigateur] ─► Contrôle diff, rendu visuel, neon-prod-verify
                 │
                 └──► Tant que NEON_DEV_HOURS > 0 : extension organique & vague suivante
```

1. **Phase 1 — Veille GitHub & Synthèse Concurrentielle :**
   - Pour tout nouveau projet ou fonctionnalité majeure, Neon explore les dépôts GitHub concurrents les plus étoilés/pertinents, recense leurs forces et consolide le meilleur de chacun dans `MASTER_PLAN.md`.
2. **Phase 2 — Délégation de Plans Massifs à `gpt-6-luna` :**
   - Neon envoie des spécifications complètes et structurées (architecture, modèles, logique métier, tests E2E et UI) aux workers Codex via `codex_exec` ou `codex_batch_exec` (`allowed_paths` disjoints, sans retour partiel).
3. **Phase 3 — Réveil Groupé & Testeur-Contrôleur (Moyen Terme + Routage Dual, Multi-Jours Possible) :**
   - Neon **n'attend ni sur un timer fixe ni worker par worker** : `neon-wait-jobs --jobs <ids> --max-wait <check_interval_sec>` réveille l'orchestrateur **une seule fois à l'achèvement de toute la vague (`>= 3` workers)**. Le Testeur-Contrôleur audite simultanément la cohérence transversale (Backend ↔ Frontend ↔ DB ↔ Docs), renvoie les défauts mineurs groupés directement aux Workers (`codex_resume`) et escalade tout défaut majeur au Concepteur-Analyste. Tant que `NEON_DEV_HOURS` reste positif, le cycle Conception massive $\rightarrow$ `>= 3` Workers $\rightarrow$ Contrôle groupé (+ Hygiène périodique) continue sans perte de contexte.
4. **Phase 4 — Inspection Visuelle & Mise en Production (`neon-prod-verify`) :**
   - Après chaque vague touchant l'API ou l'UI, Neon rebuilde/recharge la stack locale, inspecte le rendu réel dans le navigateur (BrowserOS neo / Antigravity) et valide la maturité complète jusqu'à la production via `neon-prod-verify`.

---

## 5. Checklist de Mise en Service (Action Utilisateur Unique)

Après exécution de ce document par `install.sh` :
1. **Authentifier l'abonnement ChatGPT (automatique si `~/.codex/auth.json` existe, sinon une fois) :**
   ```bash
   source ~/neon-codex-portable/env.sh
   codex login
   ```
2. **Vérifier la santé du système :**
   ```bash
   neon-doctor --quick
   ```
3. **Lancer le premier chantier autonome dans Antigravity :**
   Ouvrir un projet dans `~/neon-codex-portable/workspace` avec `@prompt_orchestrator.md` et fixer le budget temps total dans `.env` (`NEON_DEV_HOURS`) : Neon analyse les concurrents GitHub, bâtit `MASTER_PLAN.md`, lance les workers `gpt-6-luna`, se réveille dès la réalisation des objectifs et pousse le projet en autonomie totale jusqu'à la production.