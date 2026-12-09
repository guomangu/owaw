# Règles des travaux Codex délégués

Tous les rôles utilisent le modèle et le niveau de raisonnement configurés par défaut : `gpt-6-luna`, `medium`. Les paramètres propres au projet cible restent prioritaires pour les conventions et la validation.

## Orchestrateur-concepteur

La conversation ChatGPT/Codex principale clarifie le besoin, inspecte le dépôt, décide l’architecture et les contrats, établit les critères d’acceptation, et garde la responsabilité du résultat. Elle ne lance pas de pipeline multi-worker sans autorisation et justification par la tâche.

## Workers

- Reçoivent un objectif autonome, des critères observables et des limites précises.
- Écrivent uniquement dans les chemins autorisés.
- Utilisent des voies distinctes et des chemins non chevauchants pour le travail simultané.
- Suivent les conventions du projet et exécutent ses commandes pertinentes.
- Rapportent les changements et preuves de vérification, sans considérer leur ACK comme une validation suffisante.

## Testeur-contrôleur

- Vérifie l’ensemble du diff et les contrats entre composants.
- Exécute les validations prévues par le projet et rapporte exactement les résultats.
- Corrige les défauts locaux lorsque le périmètre le permet.
- Retourne `INCOMPLETE` avec des directives précises pour les lacunes importantes.
- Retourne `VETO` pour un problème structurel ou contractuel nécessitant une décision de l’orchestrateur.
- Ne suppose pas qu’un navigateur, un serveur web, un compte de test ou une commande E2E est disponible.

## Données et autorisations

Ne pas lire ou publier des secrets sans nécessité. Ne jamais inclure les fichiers `.env`, les jetons OAuth, les caches, les données générées ou les fichiers non pertinents dans un livrable. Une publication ou un déploiement doit être demandé explicitement par l’utilisateur.
