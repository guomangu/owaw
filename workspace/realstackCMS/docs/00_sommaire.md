# 00 — Sommaire & Routage IA (The Universal Stack / `realstack`)

> **Chapitre 0** | **Point d'entrée unique** | **Maj :** 2026-12-06
> **Thèse :** Plateforme full-TypeScript, AI-Native, file-based, spatiale par défaut (Web SPA + Android + iOS). Assemble/normalise des données externes sans jamais inventer de donnée centrale.

## 1. Routage de lecture (charger UNIQUEMENT les chapitres utiles)

| Ch. | Fichier | Contenu | Lire quand |
| :-: | :--- | :--- | :--- |
| 0 | [00_sommaire.md](./00_sommaire.md) | Index, carte repo, commandes, matrice `[IMPL]`/`[SPEC]` | Toujours en premier |
| 1 | [01_architecture_infra.md](./01_architecture_infra.md) | Stack + versions, invariants, Compose/Podman, `start.sh`, `.env`, EAS | Infra, Docker/Podman, env, déploiement |
| 2 | [02_regles_ia_pieges.md](./02_regles_ia_pieges.md) | Règles de code obligatoires (≤100L, sécurité) + 42 pièges terrain | Avant toute écriture/refactor de code |
| 3 | [03_backend_db_modele.md](./03_backend_db_modele.md) | API Hono, Drizzle/PostGIS, migrations `[IMPL]` + EAV/États/Auth `[SPEC]` | Backend, SQL, schéma, endpoints |
| 4 | [04_api_cache_harvester.md](./04_api_cache_harvester.md) | Souveraineté, Cache/SWR/ETag/Bloom, Harvester BullMQ/Zod, adaptateurs | API externes, queues Redis, ingestion |
| 5 | [05_frontend_spa_offline.md](./05_frontend_spa_offline.md) | Expo Router, composants `[IMPL]` + SPA ancrée/ScrollSpy, Zero CLS, Offline/SEO `[SPEC]` | Frontend, écrans, navigation, hors-ligne |
| 6 | [06_charte_ux_ui.md](./06_charte_ux_ui.md) | Jakob/Hick/Fitts, tokens `theme.ts`/`craft-tokens.ts`, Craft CMS 5 Control Panel, CraftSidebar, éditeur 2 colonnes, Matrix/SlideOutDrawer, verre empilé, AA | UI publique & Studio Craft |
| 7 | [07_avancement_tests.md](./07_avancement_tests.md) | État réel, commandes de tests, validations, pièges ops, roadmap | Planification, QA, fin de session |
| 8 | [08_protocoles_templates.md](./08_protocoles_templates.md) | Protocole "Copier et Faire Mieux" + Template Feature Doc + cycle sync | Audit concurrentiel, nouvelle doc |
| 9 | [09_cms_modele_api.md](./09_cms_modele_api.md) | CMS multi-sites : schéma modulaire, Document Service Engine, API REST, workers | Backend CMS, schémas vivants, documents |
| 10 | [10_cms_cartes_studio.md](./10_cms_cartes_studio.md) | Cartes récursives L1–L3 → RelationChip, vues, pages, Studio 5 ateliers | Cartes/vues/pages, routes `/s/:site` et `/studio` |
| 11 | [11_cms_ai_control_plane.md](./11_cms_ai_control_plane.md) | Tokens `rsk_ai_*`, RBAC, blueprints idempotents, snapshots/rollback, MCP | IA, sécurité API admin, MCP |
| 12 | [12_plateforme_avancee.md](./12_plateforme_avancee.md) | Chantiers 2–9 : domaines/TLS, webhooks signés, SDK+SSE preview, Expo, auth users/RBAC fin, DAM, i18n, collaboration, CI intégration PG | Production, multi-domaines, équipes, mobile, i18n |
| 13 | [13_plan_audit_phases.md](./13_plan_audit_phases.md) | Plan directeur d’audit : matrice S=(I×A)/E, phases 0–4, jalons, pyramide de tests | Gouvernance, priorisation, avancement |
| 14 | [14_ux_tdah_zero_friction.md](./14_ux_tdah_zero_friction.md) | Référentiel UX TDAH-friendly & zéro friction : groupement fractal, navigation temporelle, vulgarisation, briques visuelles, 5 états, checklist 10 tests | Toute page `/studio/*`, refonte UX |

**Veille externe (non-vérité) :** [`stack-tech-docs/`](./stack-tech-docs/README.md) (`drizzle`, `expo`, `hono`, `podman`, `react-native`). ⚠️ `stack-tech-docs/harvester-docs/` concerne SUSE Harvester HCI, **pas** notre worker `harvester/`.

## 2. Arborescence réelle (`realstack/`)

```text
realstack/
├── start.sh                    # Point d'entrée unique (aucune option) : git pull, deps auto, ports dynamiques, up -d
├── stop.sh                     # Arrêt propre (compose down + Expo détaché)
├── compose.yaml                # Services restart: always : backend, harvester, redis, database (PostGIS), caddy
├── .env.example                # Modèle de configuration racine (ports de départ ; itération auto si occupés)
├── scripts/                    # ensure-dependencies, prepare-environment, select-ports, git-update, compose-lib, wait-up, serve-static, ci-local
├── backend/                    # API Hono + Drizzle ORM + migrations SQL
│   ├── src/{index,app,bootstrap-app-routes}.ts # Serveur, DI AppDeps, routeurs CMS, secureHeaders, CORS
│   ├── src/db/                 # schema.ts (SOURCE UNIQUE), client.ts, migrate.ts, migrations/, locations-repo.ts
│   ├── src/routes/             # health.ts, cms-*.ts, internal-tls.ts
│   ├── src/cms/              # registry, admin, documents, cards, views, pages, media, auth, ai (+ openapi-paths), cache
│   └── src/mcp/              # handler JSON-RPC 2.0 + outils MCP
│   ├── src/lib/                # env.ts, errors.ts (ApiError), queue.ts (BullMQ)
│   └── tests/api.test.ts       # Suite node:test (tsx)
├── harvester/                  # Worker asynchrone BullMQ + Zod (ACL)
│   ├── shared-db -> ../backend/src/db  # Lien local; monté :ro,z en Compose
│   ├── src/index.ts            # Amorçage workers, sonde :3001/health, arrêt propre
│   ├── src/core/               # base-adapter.ts, queue-manager.ts, http-client.ts
│   ├── src/db/                 # client.ts, schema.ts (ré-export shared-db)
│   ├── src/adapters/           # example.adapter.ts, example-photo.adapter.ts
│   ├── src/workers/          # media-processor.worker.ts, scheduled-publish.worker.ts
│   └── tests/harvester.test.ts # Suite node:test (tsx)
├── frontend/                   # Expo 57 / RN 0.86 / Expo Router (Web SPA, Android, iOS)
│   ├── src/app/                # _layout, index, explore, s/[siteSlug]/[[...path]], studio*
│   ├── src/components/         # glass-surface, async-section, location-card, harvest-bubble, app-tabs...
│   ├── src/constants/theme.ts  # Tokens Colors (light/dark), Spacing, Radius
│   ├── src/hooks/              # use-locations.ts, use-theme.ts, use-color-scheme*.ts
│   ├── src/lib/                # config.ts (10.0.2.2 Android), api.ts (ClientApiError), agent-props.ts (Agent-First)
│   ├── src/cms/                # types, api/*, hooks/*, renderer/*, studio/* (confirm-action, form-field, redirects-panel)
│   └── src/services/           # local-cache, storage-adapter
├── database/                   # Doc sauvegarde/restauration (volumes dans ./data/postgres & ./data/redis)
└── docs/                       # Chapitres 00..11 + stack-tech-docs/
```

## 3. Commandes essentielles

```bash
./start.sh                                      # Tout auto (git pull, deps, ports dynamiques, services détachés restart:always, site web statique servi sur $PORT)
./stop.sh                                       # Arrêt propre (compose down + Expo)
npm run ci:local                                # CI locale sans conteneur (typecheck + tests + lint + CLI + SDK)
bash -n start.sh stop.sh scripts/*.sh           # Syntaxe scripts
(cd backend && npm run typecheck && npm test)   # Checks & tests backend
(cd harvester && npm run typecheck && npm test) # Checks & tests harvester
(cd frontend && npm run typecheck && npm run lint) # Checks frontend
```

## 4. Matrice d'état (`[IMPL]` vs `[SPEC]`)

| Domaine | `[IMPL]` Présent dans le code | `[SPEC]` Spécifié, à implémenter |
| :--- | :--- | :--- |
| **Infra** | `start.sh`, `scripts/*`, `compose.yaml` (Podman/Docker, `:z`, healthchecks) | Vérif rootless `/etc/subuid`, CI bootstrap |
| **Backend/DB** | Socle Hono/Drizzle + **CMS multi-sites `[IMPL]`** : schémas vivants, Document Engine, cartes/vues/pages, médias, RBAC tokens, AI Control Plane (`/api/v1/admin| cms| render| ai| mcp`, docs 09–11) | Auth frictionless PIN/Magic Link, EAV polymorphique générique |
| **Harvester** | Socle BullMQ + workers CMS `cms-media-process`, `cms-scheduled-publish`, `cms-sink` | Adaptateurs réels (SIRENE, SNCF, OSM), ETag/304, Bloom |
| **Frontend** | Expo Router (`index`, `explore`, `s/[siteSlug]/[[...path]]`, `studio`), `GlassSurface depth 1|2|3`, renderer de cartes récursives, Studio TDAH-friendly (menu temporel ≤ 6 onglets + écran « Plus » groupé, constructeur de vues en briques zéro code, guide de démarrage — [14](./14_ux_tdah_zero_friction.md)), cache local + file offline | SEO OG/JSON-LD avancé, listes virtualisées > 50 items |

## 5. Règle de synchronisation fin de session

Mettre à jour dans la même session : le chapitre concerné (`01`–`11`), [`07_avancement_tests.md`](./07_avancement_tests.md) et, si piège résolu, [`02_regles_ia_pieges.md`](./02_regles_ia_pieges.md).
