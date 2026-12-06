# Modèles de Référence — Supervision & Copier et Faire Mieux

## 1. Rapport d'Audit Concurrentiel (Format Obligatoire)

```markdown
### 1. Diagnostic de Notre Projet Actuel
* **Identité & Forces à préserver :** [Résumé de l'ADN du projet]
* **Défauts & Manques critiques identifiés :**
  * [Défaut 1]
  * [Défaut 2]

### 2. Synthèse des Meilleures Qualités Concurrentes (Harvesting)
* **[Nom du Concurrent 1] (`licence`) :** [Qualité majeure retenue] -> *Corrige / Apporte : [Lien]*
* **[Nom du Concurrent 2] (`licence`) :** [Qualité majeure retenue] -> *Corrige / Apporte : [Lien]*

### 3. Plan d'Amélioration Priorisé (« Faire Mieux »)
| Priorité | Amélioration / Correction | Source d'inspiration | Comment nous allons faire mieux | $I$ | $A$ | $E$ | Score ($S$) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| 1 | [Titre] | [Dépôt X + Dépôt Y] | [Approche supérieure adaptée à notre ADN] | 9 | 9 | 3 | 27.0 |

### 4. Prochaine Action Immédiate
[Première implémentation atomique prête à être déléguée à Codex]
```

---

## 2. Template `MASTER_PLAN.md` (Multi-Lanes Codex)

```markdown
# MASTER_PLAN — [Nom du Projet]

> **Objectif :** [Vision synthétique & ADN à préserver]
> **Dernier point de contrôle :** AAAA-MM-JJ HH:MM

## Architecture & Conventions
- Stack, structure des dossiers, règles de tests/lint/typecheck, interdits.

## Répartition des Lanes Parallèles (Disjointes)
| Lane | Périmètre (`allowed_paths`) | Interdits (`forbidden_paths`) | Objectif courant |
| :--- | :--- | :--- | :--- |
| `core-engine` | `src/core/` | `.env`, `docs/` | ... |
| `api-backend` | `backend/` | `frontend/`, `.env` | ... |
| `ui-frontend` | `frontend/` | `backend/`, `.env` | ... |
| `tests-e2e` | `e2e/`, `tests/` | `src/` | ... |

## Jalons & Tâches
### Jalon 1 — [Nom]
- [ ] **[core-engine]** [Spécification précise + commande de test]
- [ ] **[api-backend]** [Spécification précise + commande de test]

### Jalon 2 — [Nom]
- [ ] **[ui-frontend]** [Spécification + maquette/tokens + critères QA navigateur]
- [ ] **[tests-e2e]** [Scénarios Playwright / intégration]

## Journal des Vagues d'Objectifs & QA Navigateur (Multi-Jours)
- **AAAA-MM-JJ HH:MM (Vague #1)** — [Diff vérifié, tests, défauts visuels détectés, prochain lot massif Codex]
```

---

## 3. Modèle de Fiche Fonctionnalité (10 Sections)

```markdown
# XX — [Nom de la fonctionnalité]
> **Statut :** [SPEC] / [IMPL] | **Maj :** AAAA-MM-JJ

## 1. Objectif
## 2. Portée (Inclus / Exclus)
## 3. Flux de données
## 4. Structures (Tables, types, clés, index)
## 5. Modules réutilisables (Chemin | Type | Responsabilité)
## 6. États & Erreurs (`loading`, `partial`, `success`, `empty`, `error`, reprise)
## 7. Performance & Sécurité
## 8. Tests (Unitaires, intégration, non-régression)
## 9. Fichiers concernés
## 10. Statut & Prochaines étapes (`- [ ] ...`)
```
