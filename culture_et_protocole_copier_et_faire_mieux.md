# Protocole de conception, réalisation et vérification

Ce protocole décrit une façon réutilisable de traiter un projet sans imposer de technologie. Toutes les responsabilités IA utilisent ChatGPT/Codex `gpt-6-luna` avec `reasoning_effort=medium`.

## 1. Comprendre avant de modifier

- Lire les consignes, le README, l’architecture, les scripts, les tests et l’état Git du projet.
- Comprendre le besoin utilisateur, les utilisateurs concernés, les contraintes et les résultats attendus.
- Examiner les solutions de référence pertinentes si la recherche est autorisée et utile ; comparer leurs comportements et licences plutôt que copier leur code.
- Définir les contrats, décisions d’architecture et critères de vérification avant de répartir un changement transversal.

## 2. Concevoir et répartir

L’orchestrateur-concepteur conserve le contexte global et prépare des objectifs exécutables. Lorsque la délégation est autorisée et utile, créer des tâches cohérentes avec limites de fichiers et critères explicites. Les chemins d’écriture simultanés doivent être disjoints. Adapter le nombre de workers à la charge et aux limites de l’hôte ; ne pas lancer de workers pour une petite modification.

## 3. Tester et corriger

Le testeur-contrôleur vérifie les livrables groupés, les contrats entre modules, le diff et les commandes de validation du projet. Les défauts locaux peuvent être corrigés dans le périmètre défini. Les lacunes substantielles retournent au worker responsable ; les désaccords d’architecture remontent à l’orchestrateur.

Toute affirmation de validation doit correspondre à une commande réellement exécutée ou à une inspection réelle. Si une validation n’est pas disponible, l’indiquer clairement.

## 4. Améliorer avec discernement

Les références concurrentes inspirent des améliorations évaluées selon leur valeur pour le besoin, leur coût, leur compatibilité et leur maintenance. Ne pas ajouter de fonctionnalités sans rapport, reproduire du code sous licence incompatible ou remplacer des conventions déjà établies sans raison.

## 5. Limites universelles

- Le dépôt racine est une infrastructure portable ; `workspace/` est local et entièrement ignoré.
- Chaque projet cible doit posséder son dépôt Git.
- Ne présumer d’aucun framework, langage, navigateur, base de données, pipeline CI ou déploiement.
- Les actions externes de publication et de déploiement requièrent une demande explicite.
- Ne jamais versionner les secrets, jetons, données OAuth, fichiers `.env` ou données générées.
