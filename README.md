# Neon Codex Luna Portable

Base de développement portable et réutilisable pour les projets placés dans `workspace/`. L’orchestration, la conception, les tests et les workers utilisent tous **ChatGPT/Codex `gpt-6-luna` avec un raisonnement `medium`**.

## Organisation des rôles

- **Orchestrateur-concepteur (ChatGPT Luna moyen)** : échange avec l’utilisateur, inspecte le projet, fixe l’architecture et les critères d’acceptation, prépare les lots de travail et décide de la suite.
- **Testeur-contrôleur (ChatGPT Luna moyen)** : examine le travail livré, exécute les vérifications disponibles, corrige les défauts locaux et renvoie les lacunes au worker concerné. Le pipeline `codex_wave_pipeline` automatise cette boucle.
- **Workers (ChatGPT Luna moyen)** : réalisent des tâches délimitées sur des voies (`lanes`) aux chemins disjoints et rendent compte des changements et vérifications.

Les rôles sont des responsabilités distinctes exécutées par le même modèle configuré. Le nombre de workers s’adapte à la tâche, dans la limite de `CODEX_MAX_CONCURRENCY` (4 par défaut). Le mode multi-agent n’est pas lancé par l’installation.

## Démarrage

```bash
./install.sh
```

L’installation configure un `CODEX_HOME` isolé, installe Codex CLI dans `runtime/`, synchronise le modèle et le raisonnement depuis `.env`, configure le serveur MCP `codex-worker` dans `codex-home/config.toml` et expose les commandes `neon-*` dans `~/.local/bin/`.

La connexion OAuth ChatGPT peut être importée depuis `~/.codex` lorsqu’elle existe. Sinon :

```bash
./install.sh --login
```

Vérification locale :

```bash
neon-doctor --quick
```

Pour le protocole de travail et le prompt de démarrage, lire [prompt_orchestrator.md](./prompt_orchestrator.md). Les variables sont documentées dans [.env.example](./.env.example).

## Projets dans `workspace/`

`workspace/` est un emplacement local de travail : son contenu est entièrement ignoré par le Git de cette base. Déposer ou cloner un projet dans un sous-dossier, puis s’assurer qu’il possède son propre dépôt Git avant de confier des changements aux workers. Un fichier `.gitkeep` conserve le dossier vide dans les clones.

```bash
neon-project-init workspace/mon-projet --name "Mon projet"
```

Les règles de développement propres à un projet restent dans ce projet et sont lues au démarrage. Aucun langage, framework, format de build ou suite de tests n’est imposé par cette base.

## Outils

- `neon-project-init` : prépare un projet isolé avec Git, plan et audit initial.
- `neon-github-harvester` : recueille les métadonnées publiques de dépôts de référence.
- `neon-loop-checkpoint` : résume l’état Git, le plan et les voies de travail.
- `neon-wait-jobs` : attend la fin d’un groupe de travaux.
- `neon-prod-verify` : vérifie les critères de livraison disponibles pour un projet.
- `neon-handoff` : prépare une passation et un prompt à reprendre dans une nouvelle conversation ChatGPT.
- `neon-codex` : lance Codex CLI avec le `CODEX_HOME` portable.

## Configuration centrale

`.env.example` est le modèle versionné. `.env`, les identifiants OAuth, les caches, les installations locales et les données de travail ne sont pas publiés. Le modèle et l’effort par défaut sont `gpt-6-luna` et `medium`.

## Développement de cette base

Le serveur MCP se trouve dans `plugins/codex-executor/`. Il est intégré au dépôt comme code source ordinaire pour que le clone de cette base contienne toute l’infrastructure nécessaire. Les données générées du serveur restent ignorées.
