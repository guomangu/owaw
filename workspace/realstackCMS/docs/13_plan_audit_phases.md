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
| 11 | Drupal Webform + Content Creator | **Phases 11–12 (`Vagues #9–#10`)** — CRUD Formulaires no-code, Wizards multi-étapes, Répétiteurs infinis, Calculs temps réel, Mapping Entités, Édition propriétaire & Modération | 31.0 | ✅ livrées (`Vagues #9–#10` vérifiées `ci:local` + PG + DOM-only) |
| 12 | Thème Multi-Modes, Variables Site & Apps | **Phases 13–14 (`Vagues #11–#12`)** — Modes Sombre/Mi-sombre/Clair + couleurs, Variables Site (image/vidéo fond), Recettes Réseau Social & Wiki (`social-community` / `wiki-knowledge` + `/react` + `wiki-toc`) | 32.0 | ✅ livrées (`Vagues #11–#12` vérifiées `ci:local` + PG + DOM-only) |
| 13 | Embarquement Canvas, Recherche & Hygiène | **Phase 15 (`Vague #13`)** — Bloc Canvas `ui.form_embed` + `<FormWizardRenderer>`, recherche publique multi-entités & audit modularité `<= 100L` | 30.0 | ✅ livrée (`Vague #13` vérifiée `ci:local` + PG + DOM-only) |
| 14 | Portail Membre & Fils Sociaux | **Phase 16 (`Vague #14`)** — Portail End-Users `/s/:site/compte`, commentaires liés & modération groupée | 30.0 | ✅ livrée (`Vague #14` vérifiée `ci:local` + PG + DOM-only) |
| 15 | Export Webforms, Détails & Hygiène | **Phase 17 (`Vague #15`)** — Export CSV soumissions, réactions/commentaires sur pages détail & hygiène `<= 100L` | 29.0 | ✅ livrée (`Vague #15` vérifiée `ci:local` + PG + DOM-only) |
| 16 | Commentaires Live, Transfert & Presets | **Phase 18 (`Vague #16`)** — `ui.comment_list` live, parité Data Transfer (`forms`/`siteVariables`) & présets palettes 1-clic | 29.0 | ✅ livrée (`Vague #16` vérifiée `ci:local` + PG + DOM-only) |
| 17 | Historique Wiki, Tri & Hygiène | **Phase 19 (`Vague #17`)** — Historique révisions Wiki public (`ui.wiki_history`), tri/pagination commentaires & audit `<= 100L` | 30.0 | ✅ terminé (`201` BE + `129` FE + `34` CLI + `28` SDUI + `24` E2E + `635` fichiers `<= 100L`, `0` violations) |
| 18 | Clonage Site, SSE Temps Réel & RBAC | **Phase 20 (`Vague #18`)** — Duplication 1-clic site (`cards`/`views`/`canvas`), flux temps réel SSE (`events`) & gestion rôles visiteurs | 32.0 | ✅ terminé (`204` BE + `132` FE + `35` CLI + `30` SDUI + `25` E2E + `837` fichiers `<= 100L`, `0` violations) |
| 19 | Mentions, Notifications & Responsive | **Phase 21 (`Vague #19`)** — `@mentions`, notifications temps réel (`0022`), RBAC public effectif & aperçu thème Studio | 34.0 | ✅ terminé (`208` BE + `134` FE + `36` CLI + `32` SDUI + `26` E2E, `0` violations `<= 100L`) |
| 20 | Diffs Wiki, Restauration & Hashtags | **Phase 22 (`Vague #20`)** — Diff révisions Wiki (`?includeDiff=1`), rollback CLI & extraction `#hashtags` (`?tag=`) | 36.0 | ✅ terminé (`211` BE + `137` FE + `38` CLI + `34` SDUI + `27` E2E, `856` fichiers `<= 100L`) |
| 21 | Sélecteur Mode Public & Wizard UX | **Phase 23 (`Vague #21`)** — Widget public `ui.theme_switcher` & barre de progression Webform multi-étapes | 38.0 | ✅ terminé (`213` BE + `139` FE + `40` CLI + `36` SDUI + `28` E2E, `863` fichiers `<= 100L`) |
| 22 | Favoris Visiteurs & Export Schémas Form | **Phase 24 (`Vague #22`)** — Bookmarks visiteurs (`0023`) & import/export schémas Webform JSON | 40.0 | ✅ terminé (`215` BE + `142` FE + `42` CLI + `38` SDUI + `29` E2E, `875` fichiers `<= 100L`) |
| 23 | Hygiène, Factorisation & Profils `@handle` | **Phase 25 (`Vague #23`)** — Factorisation `@/#` & pages profil contributeur `/s/:site/membre/:handle` | 42.0 | ✅ terminé (`217` BE + `144` FE + `43` CLI + `40` SDUI + `30` E2E, `886` fichiers `<= 100L`) |
| 24 | Rétroliens Wiki & Stats Webforms | **Phase 26 (`Vague #24`)** — Rétroliens `[[slug]]` (`ui.wiki_backlinks`) & statistiques soumissions Webforms | 44.0 | ✅ terminé (`220` BE + `147` FE + `44` CLI + `42` SDUI + `31` E2E, `895` fichiers `<= 100L`) |
| 25 | Interpolation `{{var.*}}` & Modération Globale | **Phase 27 (`Vague #25`)** — Variables `{{var.*}}` live SPA, file modération globale & `/api/v1/plugins` | 46.0 | ✅ terminé (`222` BE + `149` FE + `46` CLI + `44` SDUI + `32` E2E, `904` fichiers `<= 100L`) |
| 26 | Repeater Reorder & Audit Routes Studio | **Phase 28 (`Vague #26`)** — Réordonnancement repeater/étapes & audit routes `ENABLED_PLUGINS=""` | 48.0 | ✅ terminé (`224` BE + `152` FE + `47` CLI + `46` SDUI + `33` E2E, `912` fichiers `<= 100L`) |
| 27 | Manifeste App & Aperçu Live Thème | **Phase 29 (`Vague #27`)** — Manifeste `/manifest.json` (ETag) & `<ThemeLivePreviewCard>` Studio | 50.0 | ✅ terminé (`225` BE + `154` FE + `48` CLI + `48` SDUI + `34` E2E, `921` fichiers `<= 100L`) |
| 28 | Télémétrie Communauté & Durcissement | **Phase 30 (`Vague #28`)** — Widget `ui.community_stats`, notice save persistante `theme.tsx` & durcissement Studio | 52.0 | ✅ terminé (`227` BE + `157` FE + `49` CLI + `50` SDUI + `35` E2E, `929` fichiers `<= 100L`) |
| 29 | Hygiène & Fil Tendance Communauté | **Phase 31 (`Vague #29`)** — Factorisation `public-doc-summary.ts` & fil tendance `ui.trending_feed` | 54.0 | ✅ terminé (`229` BE + `159` FE + `50` CLI + `51` SDUI + `36` E2E, `935` fichiers `<= 100L`) |
| 30 | Annuaire Contributeurs & Récap Form | **Phase 32 (`Vague #30`)** — Widget `ui.contributors_grid` & récapitulatif post-soumission Webform | 56.0 | ✅ terminé (`230` BE + `161` FE + `51` CLI + `52` SDUI + `37` E2E, `940` fichiers `<= 100L`) |
| 31 | Nuage `#hashtags` & Handles Normalisés | **Phase 33 (`Vague #31`)** — Widget `ui.tag_cloud` (`/tags`) & normalisation handles auteurs | 58.0 | ✅ terminé (`232` BE + `163` FE + `52` CLI + `53` SDUI + `38` E2E, `945` fichiers `<= 100L`) |
| 32 | Navigation Voisins & Aperçu Webform | **Phase 34 (`Vague #32`)** — Widget `ui.doc_neighbors` (`/neighbors`) & aperçu interactif Studio Webforms | 60.0 | ✅ terminé (`234` BE + `165` FE + `53` CLI + `54` SDUI + `39` E2E, `950` fichiers `<= 100L`) |
| 33 | Fil Chronologique Multi-Entités | **Phase 35 (`Vague #33`)** — Widget `ui.activity_feed` (`/activity` filtrable par type) | 62.0 | ✅ terminé (`235` BE + `166` FE + `54` CLI + `55` SDUI + `40` E2E, `955` fichiers `<= 100L`) |
| 34 | Hygiène Canvas & Fils Imbriqués | **Phase 36 (`Vague #34`)** — Factorisation `community-catalog.ts`, `/comments` imbriqués & compteur répétiteur | 64.0 | ✅ terminé (`237` BE + `169` FE + `55` CLI + `56` SDUI + `41` E2E, `961` fichiers `<= 100L`) |
| 35 | Modération Groupée & Recherche | **Phase 37 (`Vague #35`)** — Recherche `?q=`/`?formUid=` & modération multi-formulaires groupée | 66.0 | ✅ terminé (`239` BE + `170` FE + `57` CLI + `58` SDUI + `42` E2E, `967` fichiers `<= 100L`) |
| 36 | Contraste WCAG, `/summary` & Ariane | **Phase 38 (`Vague #36`)** — Contraste WCAG Studio, `/summary` & fil d'Ariane `ui.breadcrumbs_bar` | 68.0 | ✅ terminé (`241` BE + `172` FE + `58` CLI + `60` SDUI + `43` E2E, `974` fichiers `<= 100L`) |
| 37 | Profil Visiteur & Bouton Favori | **Phase 39 (`Vague #37`)** — `PATCH /auth/me` visiteur & widget Canvas `ui.bookmark_button` | 70.0 | ✅ terminé (`243` BE + `174` FE + `60` CLI + `61` SDUI + `44` E2E, `978` fichiers `<= 100L`) |
| 38 | Export Markdown & Hygiène | **Phase 40 (`Vague #38`)** — Export Markdown public `.md` (`/markdown`) & widget `ui.markdown_export` | 72.0 | ✅ terminé (`245` BE + `175` FE + `62` CLI + `62` SDUI + `45` E2E, `986` fichiers `<= 100L`) |
| 39 | Partage Social/Wiki & Parité Builtins | **Phase 41 (`Vague #39`)** — Widget `ui.share_bar` (`/share-meta`) & audit parité `BUILTIN_COMPONENTS` | 74.0 | ✅ terminé (`247` BE + `177` FE + `63` CLI + `64` SDUI + `46` E2E, `993` fichiers `<= 100L`) |
| 40 | Navigation & Presets Thème | **Phase 42 (`Vague #40`)** — Widget `ui.site_nav` (`/navigation`) & export/import presets thème | 76.0 | ✅ terminé (`249` BE + `179` FE + `64` CLI + `66` SDUI + `47` E2E, `1 000` fichiers `<= 100L`) |
| 41 | Lecture & Sécurité Visiteur | **Phase 43 (`Vague #41`)** — Widget `ui.reading_stats` (`/doc-stats`) & `POST /auth/password` visiteur | 78.0 | ✅ terminé (`251` BE + `181` FE + `65` CLI + `68` SDUI + `48` E2E, `1 008` fichiers `<= 100L`) |
| 42 | Callout Wiki & Santé Studio | **Phase 44 (`Vague #42`)** — Widget `ui.callout_box` & bilan santé `GET .../health` | 80.0 | ✅ terminé (`253` BE + `183` FE + `67` CLI + `70` SDUI + `49` E2E, `1 016` fichiers `<= 100L`) |
| 43 | Annuaire Webforms & Final | **Phase 45 (`Vague #43`)** — Widget `ui.forms_directory` (`/render/.../forms`) & vérification prod | 82.0 | ✅ terminé (`254` BE + `185` FE + `69` CLI + `72` SDUI + `50` E2E, `1 024` fichiers `<= 100L`) |
| 44 | Hygiène, Factorisation & Smoke | **Phase 46 (`Vague #44`)** — Refactoring routeurs/widgets/CLI (`< 80L`) & smoke E2E #51 | 84.0 | ✅ terminé (`256` BE + `186` FE + `71` CLI + `72` SDUI + `51` E2E, `1 030` fichiers `<= 100L`) |
| 45 | Recherche Facettée & Types | **Phase 47 (`Vague #45`)** — Tri `/search?sort=` & types `/types` | 86.0 | ✅ terminé (`257` BE + `187` FE + `73` CLI + `74` SDUI + `52` E2E, `1 037` fichiers `<= 100L`) |
| 46 | Stats Publiques Webform & Clôture | **Phase 48 (`Vague #46`)** — Widget `ui.form_stats` (`/forms/:uid/stats`) & audit final | 88.0 | ✅ terminé (`258` BE + `188` FE + `74` CLI + `76` SDUI + `53` E2E, `1 042` fichiers `<= 100L`) |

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
