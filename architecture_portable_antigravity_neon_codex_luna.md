# Blueprint d'Installation & d'Orchestration : Antigravity (Gemini Neon) + Codex CLI (`gpt-6-luna`)

> **Destinataire :** Gemini Neon (Agent Superviseur sous Google Antigravity)  
> **Système cible :** Fedora Linux 44 (x86_64 / aarch64)  
> **Objectif :** Mettre en place une chaîne de développement multi-agents **100 % portable**, sans réinventer de code d'infrastructure, en exploitant exclusivement les **deux abonnements existants** (Google Antigravity pour la supervision + OpenAI ChatGPT OAuth pour l'exécution via `gpt-6-luna`), sans clé API facturée à l'usage.
>
> **Note d'implémentation :** L'ensemble de ce blueprint est automatisé par le script central [`install.sh`](./install.sh) et centralisé dans [`.env`](./.env) (`NEON_DEV_HOURS=5`, `NEON_CHECK_INTERVAL_MINUTES=30`, `NEON_MAX_CONTROL_CYCLES=10`, modèle `gpt-6-luna`, cache lanes `90` min, `250` commandes). Quand Codex et Antigravity sont déjà installés et connectés sur Fedora 44, `./install.sh` importe automatiquement la session OAuth et valide les plugins sans étape manuelle.

---

## 1. Principes d'Architecture & Briques Existantes

Ce montage repose uniquement sur l'assemblage de **trois briques officielles et open-source** maintenues par la communauté, sans écriture de serveur MCP sur-mesure :

| Brique | Rôle dans l'architecture | Source / Paquet | Avantage économique & technique |
| :--- | :--- | :--- | :--- |
| **Google Antigravity** (Gemini Neon) | **Superviseur, Stratège & QA Visuel** : veille sur les dépôts GitHub concurrents, conception de plans de développement massifs (`MASTER_PLAN.md`), contrôle toutes les 30 minutes et inspection visuelle via le **navigateur Antigravity**. | Environnement hôte existant (Abonnement Google) | Concentre l'analyse stratégique, la recherche et le contrôle qualité visuel sur Google sans consommer de tokens de frappe de code. |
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
│       ├── mcp_config.json       # Configuré pour les exécutions longues & cache lanes > 30 min
│       ├── data/                 # État persistant des cache lanes (lanes.json)
│       ├── rules/AGENTS.md
│       └── skills/codex-orchestrator/SKILL.md
└── workspace/                    # Dossier de travail des projets pilotés par Neon
    └── .agents/                  # Configuration projet Antigravity auto-découverte
        ├── mcp_config.json       # Déclaration Stdio du serveur MCP codex-worker
        ├── rules/
        │   ├── codex-supervisor.md
        │   └── autonomous-loop.md # Règles de veille GitHub, plans massifs, cycle 30 min & QA navigateur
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

### Étape 4 : Cloner et adapter la brique `WSDyi/codex-executor` (Optimisé Cycles 30 min)
Cloner le dépôt officiel dans `$PORTABLE_ROOT/plugins/codex-executor` et adapter son `mcp_config.json` pour supporter les **plans de développement massifs** :
1. `CODEX_DEFAULT_MAX_COMMANDS` porté à `250` pour permettre des séquences d'implémentation longues sans interruption prématurée.
2. `CODEX_LANE_IDLE_MINUTES` fixé à `90` afin que les voies de cache (*cache lanes*) restent chaudes entre deux points de contrôle de 30 minutes.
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
Configurer l'espace de travail portable (`workspace/.agents/`), importer les règles de base de `codex-executor`, et écrire la règle dédiée `autonomous-loop.md` qui dicte à Gemini Neon son cycle de veille GitHub, de macro-planification et d'audit navigateur toutes les 30 minutes :

```bash
# 1. Configuration MCP au niveau du workspace portable
cp "$PORTABLE_ROOT/plugins/codex-executor/mcp_config.json" "$PORTABLE_ROOT/workspace/.agents/mcp_config.json"

# 2. Importation des règles et compétences d'orchestration fournies par codex-executor
cp "$PORTABLE_ROOT/plugins/codex-executor/rules/AGENTS.md" "$PORTABLE_ROOT/workspace/.agents/rules/codex-supervisor.md"
cp -r "$PORTABLE_ROOT/plugins/codex-executor/skills/codex-orchestrator" "$PORTABLE_ROOT/workspace/.agents/skills/"

# 3. Création de la règle d'autonomie, veille GitHub, cycle 30 min et contrôle navigateur
cat << 'EOF' > "$PORTABLE_ROOT/workspace/.agents/rules/autonomous-loop.md"
# Protocole de Supervision Autonome & Benchmarking (Gemini Neon)

1. **Benchmarking Concurrentiel GitHub (Avant & Pendant le Plan) :**
   - Avant de rédiger ou d'étendre le plan directeur (`MASTER_PLAN.md`), rechercher les dépôts GitHub concurrents de référence dans le domaine du projet.
   - Analyser leur architecture, leurs fonctionnalités clés, leur ergonomie (UX/UI) et leurs bonnes pratiques.
   - Extraire les meilleures qualités de chaque dépôt concurrent pour les synthétiser et les intégrer directement dans `MASTER_PLAN.md`.

2. **Émission de Plans Immenses à Codex (`gpt-6-luna`) :**
   - Ne jamais micro-gérer fichier par fichier. Construire des cahiers des charges exhaustifs, structurés par modules et jalons techniques complets, et les transmettre aux workers `codex-worker` (`codex_exec` / `codex_batch_exec`) avec des timeouts étendus afin que Codex déroule un maximum de développement de façon autonome.
   - Maintenir des `lane` persistantes par domaine fonctionnel (`core-engine`, `ui-frontend`, `api-backend`, `tests-e2e`) et utiliser `codex_resume` pour la continuité de contexte.

3. **Cycle de Contrôle & Correction Toutes les 30 Minutes :**
   - Mettre en place une cadence de supervision stricte toutes les **30 minutes** (via suivi des tâches en arrière-plan `codex_job_status` et temporisation/cadencement de session).
   - À chaque point de contrôle de 30 minutes :
     a. Inspecter l'avancement des workers (`codex_job_status`), les commits et le `git diff`.
     b. Identifier les blocages, régressions ou écarts par rapport au `MASTER_PLAN.md`.
     c. Enrichir `MASTER_PLAN.md` avec les étapes suivantes et relancer/corriger les workers via `codex_resume` ou `codex_batch_exec`.

4. **Contrôle Visuel & Fonctionnel via le Navigateur Antigravity :**
   - Dès qu'une interface utilisateur, un dashboard ou un rendu web est produit ou modifié, lancer l'application localement et **ouvrir le navigateur intégré d'Antigravity**.
   - Inspecter visuellement les pages, tester les interactions, repérer les éléments manquants, les bugs d'affichage ou les manques ergonomiques par rapport aux standards des dépôts GitHub concurrents.
   - Traduire immédiatement chaque défaut visuel ou fonctionnalité manquante constatée dans le navigateur en directives correctives pour le prochain cycle Codex.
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

## 4. Cycle Opérationnel Complet de Gemini Neon (Une fois en place)

Dès que la stack est installée et validée, **Gemini Neon** opère selon la boucle continue suivante :

```text
[1. Benchmarking GitHub Concurrents] ──► Extraction des meilleures idées & UX
                 │
                 ▼
[2. Génération du MASTER_PLAN.md] ────► Plan massif découpé par modules & lanes
                 │
                 ▼
[3. Lancement Workers Codex Luna] ────► Exécution longue durée (codex_exec / batch)
                 │
                 ▼ (Toutes les 30 minutes)
[4. Audit Code + Navigateur Antigravity] ► Contrôle diff, rendu visuel & manques
                 │
                 └──► Mise à jour du MASTER_PLAN.md & codex_resume (Corrections + Suite)
```

1. **Phase 1 — Veille GitHub & Synthèse Concurrentielle :**
   - Pour tout nouveau projet ou fonctionnalité majeure, Neon explore les dépôts GitHub concurrents les plus étoilés/pertinents, recense leurs forces (architecture, raccourcis clavier, composants UI, gestion des erreurs, performances) et consolide le meilleur de chacun dans `MASTER_PLAN.md` à la racine du projet.
2. **Phase 2 — Délégation de Plans Massifs à `gpt-6-luna` :**
   - Neon envoie des spécifications complètes et structurées (architecture de fichiers, modèles de données, logique métier, tests et UI) aux workers Codex via `codex_exec` ou `codex_batch_exec` (avec `allowed_paths` disjoints en cas de parallélisme) afin que Codex produise un volume maximal de code sans solliciter Neon à chaque micro-étape.
3. **Phase 3 — Contrôle & Pilotage Toutes les 30 Minutes :**
   - Toutes les **30 minutes**, Neon vérifie l'avancement des tâches (`codex_job_status`), examine les modifications générées (`git status` / `git diff`), ajuste les priorités dans `MASTER_PLAN.md` et relance les workers via `codex_resume` pour corriger toute dérive ou enchaîner sur le lot suivant.
4. **Phase 4 — Inspection Visuelle & Fonctionnelle par Navigateur :**
   - À chaque point de contrôle de 30 minutes (ou fin de jalon), Neon lance le serveur de développement local et utilise le **navigateur d'Antigravity** pour vérifier le rendu visuel réel, la mise en page, la réactivité et l'absence de fonctionnalités manquantes. Toute anomalie visuelle ou lacune détectée est immédiatement convertie en correctif dans le plan de Codex.

---

## 5. Checklist de Mise en Service (Action Utilisateur Unique)

Après exécution de ce document par Gemini Neon :
1. **Authentifier l'abonnement ChatGPT (une seule fois) :**
   ```bash
   source ~/neon-codex-portable/env.sh
   codex login
   ```
   *(Suivre le lien OAuth dans le navigateur pour enregistrer le jeton de l'abonnement dans `~/neon-codex-portable/codex-home/auth.json` — aucune clé API requise).*
2. **Vérifier la santé du système :**
   ```bash
   ~/neon-codex-portable/doctor.sh
   ```
3. **Lancer le premier cycle autonome dans Antigravity :**
   Ouvrir ton projet dans `~/neon-codex-portable/workspace` et donner l'objectif global à Gemini Neon : il analysera les dépôts GitHub concurrents, bâtira le `MASTER_PLAN.md`, lancera les workers `gpt-6-luna` et assurera le contrôle code + navigateur toutes les 30 minutes.