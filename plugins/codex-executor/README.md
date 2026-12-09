# Codex Worker MCP Server

Serveur MCP local pour une base de développement ChatGPT/Codex. L’orchestrateur, le testeur et les workers utilisent le modèle configuré dans `.env` : par défaut `gpt-6-luna` avec `reasoning_effort=medium`.

## Rôles du flux fermé

1. L’orchestrateur-concepteur fournit l’objectif, les limites d’écriture et les critères d’acceptation.
2. Le pipeline distribue des tâches cohérentes aux workers dans des voies aux chemins disjoints.
3. Le testeur vérifie les changements ensemble, effectue les corrections locales et retourne des directives ciblées pour les lacunes restantes.
4. Le pipeline retourne un verdict exploitable à l’orchestrateur.

Le serveur n’active ni le pipeline ni des workers tout seul. Le client choisit quand appeler `codex_wave_pipeline`. Les intégrations navigateur sont facultatives.

## Utilisation portable

`install.sh` ajoute ce serveur à `codex-home/config.toml` avec le chemin du checkout courant. Les données d’exécution sont conservées sous `data/`, qui est ignoré par Git. Pour un autre client MCP, le point d’entrée est `server/index.mjs`.

## Garde-fous et vérification

Le serveur applique les paramètres par défaut de `.env`, les limites de chemins, le suivi des commandes, les voies de cache et les plafonds de concurrence/temps. Les résultats d’un worker ou du testeur doivent être confirmés en lisant le diff et les sorties de validation.

Une vérification locale peut être lancée depuis la racine du dépôt avec :

```bash
node plugins/codex-executor/server/test-mcp.mjs --unit
```
