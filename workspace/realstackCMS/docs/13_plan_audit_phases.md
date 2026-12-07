# 13 — Plan Directeur d'Audit & Phases de Développement

> **Chapitre 13** | **Statut :** Plan directeur vivant (audit interne + protocole « Copier et Faire Mieux ») | **Maj :** 2026-12-01
> **Voir aussi :** [00_sommaire.md](./00_sommaire.md) (routage) · [07_avancement_tests.md](./07_avancement_tests.md) (état & tests) · [12_plateforme_avancee.md](./12_plateforme_avancee.md) (chantiers 2–9 livrés)

## 1. Méthode

Audit complet du dépôt (18 défauts `D01`–`D18`, 7 domaines), score de priorité `S = (I × A) / E` (rejet si alignement ADN `A < 5`), garde-fous *No Bloat* (pas de GraphQL, pas de WYSIWYG libre, pas de multi-SGBD). Chaque lot = une branche + une PR atomique (code + migration + tests + docs).

## 2. Matrice & avancement

| Rang | Défauts | Phase / lots | Score | Statut |
| :---: | :--- | :--- | :---: | :--- |
| 1 | D01–D03 | **Phase 0** — monorepo racine, purge legacy → `examples/`, LICENSE/CONTRIBUTING/SECURITY, tests frontend Vitest + CI | 26.7 | ✅ livrée |
| 2 | D04, D05 | **Phase 1** — parité Studio : 7 clients API typés + auth/SSE + 6 ateliers (team, médias, vues, domaines, webhooks, mobile) + surcouches collaboration/i18n | 16.7 | ✅ livrée |
| 3 | D06, D07 | **Phase 2** — SSR/ISR multi-site, métadonnées SEO, moteur de redirections 301/302/307/410 | 15.0 | ✅ livré (D06 SSR/ISR HTML + D07 SEO/redirections) |
| 7 | D16–D18 | **Phase 2 (durcissement)** — rate-limit Redis, observabilité `/health/live|ready` + `/metrics` + DLQ, `compose.prod.yaml`, E2E Playwright | 12.0 | ✅ livré (rate-limit Redis, health/metrics, DLQ+rejeu, compose.prod, E2E Playwright CI) |
| 6 | D08, D09 | **Phase 3** — blocs polymorphes `blocks`/`component`, Rich-Text AST JSON multi-plateforme | 13.5 | ✅ livré (D08 blocs + D09 richtext AST) — **Phase 3 terminée** |
| 8 | D11 | **Phase 3** — Content Releases atomiques multi-documents + preview de perspective | 12.0 | ✅ livré |
| 4 | D14, D03 | **Phase 4** — RAG natif `pgvector` + recherche hybride MCP, CLI `realstack` | 15.0 | ✅ livrée lot 4.2 (RAG pgvector + hybride RRF + MCP sémantique/diff + CLI `realstack`) |
| 5 | D10, D13 | **Phase 4** — Visual Editing (click-to-edit) + console Expo OTA avancée | 14.3 | ✅ livrée lot 4.1 (visual editing click-to-edit + aperçu live Studio + SDK `@realstack/expo-sdui` ; console Expo OTA en place depuis la Phase 1) |
| 9 | D15, D12 | **Phase 4** — plugins full-stack (slots Studio + MCP + workers) & plugin Formulaires officiel | 10.3 | ✅ livrée lot 4.3 (API plugin full-stack + plugin forms officiel + exemple legacy-harvester + CI réparée) |
| 10 | Drupal Canvas × Payload × Puck | **Phases 2–10 (`Vagues #1–#8`)** — AST Canvas récursif, Recipes, Pathauto, Filtres exposés, Code Lab, Fil d'Ariane, AI Generator, RSS/JSON Feed, Visibilité Régions, Audit liens, DLQ `replay-all`, Diff Snapshots & Présets Media (`<= 100L/fichier`) | 29.0 | ✅ livrées (`Vagues #1–#8` vérifiées `ci:local` + PG + DOM-only) |
| 11 | Drupal Webform + Content Creator | **Phases 11–12 (`Vagues #9–#10`)** — CRUD Formulaires no-code, Wizards multi-étapes, Répétiteurs infinis, Calculs temps réel, Mapping Entités & Modération | 31.0 | 🚧 Phase 11 livrée (Vague #9) · Phase 12 prête (Vague #10) |
| 12 | Thème Multi-Modes, Variables Site & Apps | **Phases 13–14 (`Vagues #11–#12`)** — Modes Sombre/Mi-sombre/Clair + couleurs, Variables Site (image/vidéo fond), Recettes Réseau Social & Wiki | 32.0 | 🚧 planifié (Vagues #11–#12) |

## 3. Jalons de validation par phase

- **Phase 0 :** monorepo propre, 0 résidu legacy dans le noyau, tests backend + harvester + frontend verts en CI.
- **Phase 1 :** 100 % des routes admin pilotables depuis le Studio sans outil externe.
- **Phase 2 :** `curl` sur une page publique renvoie un HTML complet (title, meta, OG, JSON-LD) ; changement de slug → `301` immédiat + sitemap invalidé ; rate-limit cohérent sur 2 instances ; CI E2E bloquante.
- **Phase 3 :** landing modulaire (blocs + rich-text + médias) publiée atomiquement avec 3 articles dans une Release, prévisualisable, sur Web + Mobile.
- **Phase 4 :** ✅ lots 4.1 (D10/D13), 4.2 (D14/D03), 4.3 (D15/D12) livrés — RAG pgvector+RRF+MCP+CLI, visual editing + SDK expo-sdui, plugins full-stack + plugin forms. ✅ e2e spec 05 validé en CI (run main `46540549544`, 6/6) — **CI 100 % verte**. Outillage livré en transverse : `start.sh` v2 (git pull auto, ports dynamiques, `restart: always` détaché, `./stop.sh`), `npm run ci:local`, artifacts e2e CI (`error-context.md`), node 24.

## 4. Pyramide de tests cible

| Couche | Outil | CI |
| :--- | :--- | :--- |
| `backend/` | node:test (mémoire) + intégration PostgreSQL (`compose.test.yaml`, job `backend-integration`) | chaque PR |
| `harvester/` | node:test | chaque PR |
| `frontend/` | Vitest + Testing Library (jsdom, `react-native` → `react-native-web`) | chaque PR (`frontend-test`) |
| E2E | Playwright (6 parcours critiques) sur `compose.test.yaml` + artifacts `test-results/` uploadés en CI (`error-context.md` + capture + trace) | chaque PR / main |
