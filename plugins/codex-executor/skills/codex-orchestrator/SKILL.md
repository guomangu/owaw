---
name: codex-orchestrator
version: 2.0.0
description: Utiliser le serveur MCP Codex pour exécuter des travaux délimités et les vérifier avec gpt-6-luna medium.
---

# Utiliser Codex Worker

L’orchestrateur-concepteur garde la conversation utilisateur, le contexte global et les décisions. Tous les travaux délégués utilisent `gpt-6-luna` avec effort `medium` par défaut, pour le testeur comme pour les workers.

## Avant une délégation

- Confirmer le dépôt et son état de travail.
- Lire les consignes et commandes de validation du projet.
- Fournir un objectif complet, des critères observables et des limites de fichiers.
- N’utiliser `codex_wave_pipeline` que lorsque le travail s’y prête et que la délégation est autorisée.
- Éviter les voies d’écriture qui se chevauchent.

## Après une délégation

Lire le statut du pipeline, le verdict du testeur, les changements Git et les résultats de commandes. Un résultat `COMPLETE` ne remplace pas l’inspection des preuves. En cas de `INCOMPLETE`, traiter les directives manquantes avant de conclure. En cas de `VETO`, reprendre les décisions d’architecture avec l’utilisateur ou l’orchestrateur.

Le testeur peut réparer des défauts locaux dans les limites accordées et relancer les validations correspondantes. Il ne doit pas inventer de scripts de test, de navigateur ou de critères absents du projet.

## Sécurité

Choisir une sandbox adaptée à l’objectif. Protéger les secrets, limiter les chemins d’écriture et ne pas publier ou déployer sans demande explicite.
