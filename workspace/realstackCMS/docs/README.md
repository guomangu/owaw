# Documentation — The Universal Stack (`realstack`)

> **Point d'entrée unique :** lire [**`00_sommaire.md`**](./00_sommaire.md) pour le routage IA par chapitre (00 → 13), la carte du repo et la matrice `[IMPL]`/`[SPEC]`.

| Ch. | Document | Sujet |
| :-: | :--- | :--- |
| 00 | [00_sommaire.md](./00_sommaire.md) | Sommaire, routage IA, arborescence, commandes |
| 01 | [01_architecture_infra.md](./01_architecture_infra.md) | Stack + versions, invariants, Compose/Podman, `start.sh`, `.env`, EAS |
| 02 | [02_regles_ia_pieges.md](./02_regles_ia_pieges.md) | Règles obligatoires (≤100L, sécurité) + 33 anti-patterns |
| 03 | [03_backend_db_modele.md](./03_backend_db_modele.md) | API Hono, Drizzle/PostGIS, migrations + modèle cible EAV/États/Auth |
| 04 | [04_api_cache_harvester.md](./04_api_cache_harvester.md) | Cache/SWR/ETag/Bloom, Harvester BullMQ/Zod, ajout d'adaptateur |
| 05 | [05_frontend_spa_offline.md](./05_frontend_spa_offline.md) | Expo Router, SPA ancrée/ScrollSpy, Zero CLS, offline, SEO |
| 06 | [06_charte_ux_ui.md](./06_charte_ux_ui.md) | Jakob/Hick/Fitts, tokens `theme.ts`, verre empilé (≤3 cartes), tags/micro-labels, AA/senior |
| 07 | [07_avancement_tests.md](./07_avancement_tests.md) | État réel, tests, validations, roadmap |
| 08 | [08_protocoles_templates.md](./08_protocoles_templates.md) | Protocole "Copier et Faire Mieux" + Template Feature Doc |
| 09 | [09_cms_modele_api.md](./09_cms_modele_api.md) | CMS : schéma modulaire, Document Engine, API REST, workers médias |
| 10 | [10_cms_cartes_studio.md](./10_cms_cartes_studio.md) | Cartes récursives L1–L3 → RelationChip, vues, pages, Studio 5 ateliers |
| 11 | [11_cms_ai_control_plane.md](./11_cms_ai_control_plane.md) | Tokens `rsk_ai_*` RBAC, blueprints idempotents, snapshots/rollback, MCP |
| 12 | [12_plateforme_avancee.md](./12_plateforme_avancee.md) | Chantiers 2–9 : domaines/TLS, webhooks signés, SDK+SSE, Expo, auth/RBAC fin, DAM, i18n, collaboration, CI intégration PG |
| 13 | [13_plan_audit_phases.md](./13_plan_audit_phases.md) | Plan directeur d’audit (18 défauts D01–D18, score S=(I×A)/E) : phases 0–4, jalons, pyramide de tests | Gouvernance & avancement |
