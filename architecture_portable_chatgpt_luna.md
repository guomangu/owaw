# Architecture portable de développement ChatGPT Luna

## But

Cette base fournit une infrastructure réutilisable pour développer différents projets avec ChatGPT/Codex. L’orchestrateur-concepteur, le testeur et les workers partagent le modèle `gpt-6-luna` et le niveau de raisonnement `medium`. La base n’impose aucun framework au projet déposé dans `workspace/`.

## Composants

- `codex-home/` : configuration Codex isolée et session OAuth locale, jamais publiée.
- `runtime/` : installation portable de Codex CLI.
- `plugins/codex-executor/` : serveur MCP qui expose l’exécution bornée, les voies de cache et le pipeline fermé workers → testeur → retours.
- `bin/` : commandes utilitaires pour initialiser et inspecter des projets.
- `workspace/` : espace local ignoré par Git pour cloner ou déposer les projets cibles.
- `.env.example` : configuration portable par défaut ; `.env` local n’est pas versionné.

## Flux de travail

1. L’orchestrateur ChatGPT examine le dépôt cible et définit l’objectif, les contrats et les critères d’acceptation.
2. Si la tâche s’y prête et que la délégation est autorisée, `codex_wave_pipeline` répartit le travail en tâches aux chemins disjoints et démarre les workers Luna moyen.
3. Le testeur Luna moyen audite la vague, exécute les validations prévues dans le projet et effectue ou demande les corrections.
4. L’orchestrateur vérifie le verdict et les preuves Git, puis présente le résultat à l’utilisateur.

Les composants peuvent être employés séparément. Le mode multi-agent n’est pas lancé automatiquement par l’installation. BrowserOS, la recherche Web, les tests E2E et les outils de livraison restent facultatifs et dépendants du projet.

## Installation

```bash
./install.sh
```

L’installateur installe ou réutilise Codex CLI, synchronise `.env` vers `codex-home/config.toml`, configure le serveur `codex-worker` et prépare les commandes `neon-*`. Il peut importer une session ChatGPT OAuth depuis `~/.codex`; sinon `./install.sh --login` ouvre le flux de connexion.

## Isolation des projets

Tout contenu de `workspace/` est ignoré par le dépôt portable et ne sera pas envoyé avec ses commits. Chaque projet cible doit avoir un dépôt Git indépendant. Cette règle évite que l’état d’un projet soit confondu avec le dépôt d’infrastructure.

La configuration d’un projet reste locale à celui-ci. Les outils détectent et respectent les conventions disponibles plutôt que d’imposer une architecture universelle.
