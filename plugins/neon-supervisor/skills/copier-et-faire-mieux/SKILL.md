---
name: copier-et-faire-mieux
description: >-
  Protocole stratégique d'ingénierie "Copier et Faire Mieux" en 5 phases : audit interne,
  benchmarking concurrentiel GitHub sur 6 axes (via neon-github-harvester), analyse des écarts
  priorisée par S=(I*A)/E, design unifié sans bloat ni violation de licence, et exécution atomique.
---

# Protocole « Copier et Faire Mieux »

Utiliser cette skill dès que l'utilisateur demande d'analyser un projet face à des concurrents GitHub, d'extraire les meilleures idées open source, ou de bâtir un `MASTER_PLAN.md` d'amélioration.

## Les 4 Piliers
1. **Humilité analytique :** chaque concurrent pertinent a probablement résolu au moins un problème mieux que notre état actuel.
2. **Synthèse sélective :** prélever uniquement les mécanismes à haute valeur ajoutée (*anti feature bloat*).
3. **Règle d'or de l'ADN :** chaque ajout doit élever la vision et la simplicité du projet d'origine.
4. **Transmutation (« Faire Mieux ») :** adapter à nos conventions et notre stack, simplifier l'API/implémentation, éliminer les dépendances superflues, mieux tester et mieux documenter que l'original.

## Workflow en 5 Phases (Piloté par Concepteur-Analyste, Contrôlé par Testeur-Contrôleur)

Ce protocole est exécuté en continu par le **Concepteur-Analyste (Long Terme)**, implémenté par le **Développeur-Worker (Court Terme)** et validé sous droit de véto par le **Testeur-Contrôleur (Moyen Terme)** (sans jamais dépasser 3 types d'agents).

### Phase 1 : Audit Interne (Base de Référence)
Analyser notre dépôt avant de regarder la concurrence :
- **Identité & forces (ADN)** à préserver absolument.
- **Dettes & bugs** (gestion d'erreurs, typage, concurrence, tests manquants).
- **Frictions UX / DX** (onboarding, CLI, messages d'erreur, config).

### Phase 2 : Extraction Concurrentielle ($C_1 \dots C_n$)
Lancer d'abord le collecteur local sans dépendance si des URLs/dépôts GitHub sont donnés :
```bash
neon-github-harvester <url_ou_owner/repo> [...] --out COMPETITOR_HARVEST.md
```
Compléter au besoin par `search_web` ou BrowserOS neo. Disséquer chaque concurrent sur **6 axes** :
1. Architecture & séparation des responsabilités.
2. Fonctionnalités clés à forte valeur.
3. DX & onboarding (`README`, CLI, scripts).
4. Robustesse & cas limites (réseau, entrées invalides, concurrence).
5. Performance, cache, paresse (*lazy loading*), poids des dépendances.
6. Qualité, tests, CI/CD et documentation.

### Phase 3 : Gap Analysis & Score de Priorité
Évaluer chaque amélioration candidate selon :
$$S = \frac{I \times A}{E}$$
- $I \in [1, 10]$ : **Impact** réel pour l'utilisateur ou correction critique.
- $A \in [1, 10]$ : **Alignement ADN** (**rejeter impérativement si $A < 5$**).
- $E \in [1, 10]$ : **Effort** / complexité de maintenance.

### Phase 4 : Design d'Intégration (« Faire Mieux »)
- Unifier nativement dans l'architecture existante sans dette technique.
- Corriger les défauts d'ergonomie ou d'API observés chez le concurrent.
- Zéro dépendance superflue : privilégier la bibliothèque standard ou les paquets déjà présents.

### Phase 5 : Exécution Groupée & Validation (Méga-Lots Multi-Primitives)
1. **Méga-vagues multi-familles (exploitation complète du contexte) :** regrouper **des familles d'objectifs entières avec leurs fonctionnalités et recommandations associées** dans **de grands chantiers cohérents** sur `>= 3` workers parallèles (`codex_wave_pipeline` / `codex_batch_exec`, `timeout_sec: 3600`, `max_commands: 500`), afin d'exploiter tout le contexte disponible de chaque agent, de maximiser les fonctionnalités développées par token dépensé et d'éviter les micro-vagues répétitives.
2. Écrire/mettre à jour la batterie complète de tests unitaires, d'intégration et E2E dans la même passe.
3. Synchroniser la documentation (`README.md`, docstrings, `MASTER_PLAN.md`) puis, dès que le Concepteur juge la famille **prête pour la production**, relancer `neon-github-harvester` pour découvrir une **nouvelle famille d'objectifs**.

## Garde-Fous Stricts
- **Licences Open Source :** vérifier systématiquement `MIT`, `Apache-2.0`, `BSD`, `GPL`, `AGPL` (signalées par `neon-github-harvester`). Ne jamais copier de code `GPL`/`AGPL` dans un dépôt permissif ; réimplémenter le concept de zéro.
- **Anti-Surcharge (*No Bloat*) :** rejeter toute fonctionnalité servant ~5 % des cas au prix de +50 % de complexité.
- **Cohérence Stylistique :** le code doit donner l'impression d'avoir été écrit par un seul architecte senior.

## Format Obligatoire du Rapport d'Audit
Consulter [references/templates.md](./references/templates.md) pour les modèles exacts du **Rapport d'Audit**, de la **Fiche Fonctionnalité (10 sections)** et du **`MASTER_PLAN.md`**.
