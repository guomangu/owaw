# 09 — CMS Multi-Sites : Modèle de Données & API

> **Chapitre 9** | **Statut :** `[IMPL]` | **Maj :** 2026-12-06
> **Voir aussi :** [03_backend_db_modele.md](./03_backend_db_modele.md) (socle) · [10_cms_cartes_studio.md](./10_cms_cartes_studio.md) (cartes/studio) · [11_cms_ai_control_plane.md](./11_cms_ai_control_plane.md) (IA) · [02_regles_ia_pieges.md](./02_regles_ia_pieges.md)

## 1. Schéma Drizzle modulaire (source unique)

`backend/src/db/schema.ts` ré-exporte `backend/src/db/schema/*.ts` (jamais de duplication côté harvester, qui monte `./backend/src/db:/app/shared-db:ro,z`) :

| Module | Tables |
| :--- | :--- |
| `legacy.ts` | `external_api_cache`, `locations` (migration `0001`, inchangée) |
| `sites.ts` | `cms_sites` |
| `entities.ts` | `cms_entity_types` (`path_pattern`), `cms_fields` (25 types de champs dont `taxonomy`, `color`, `blocks`), `cms_entity_groups` |
| `documents.ts` | `cms_documents`, `cms_document_relations` |
| `revisions-media.ts` | `cms_document_revisions`, `cms_media`, `cms_media_folders` |
| `presentation.ts` | `cms_card_templates`, `cms_views` (`filter_logic`, `contextual_filters`, `view_mode`, `pagination_config`), `cms_pages` (`tree` Canvas JSONB), `cms_url_aliases`, `cms_design_tokens` |
| `canvas.ts` / `taxonomies.ts` | `cms_canvas_components`, `cms_global_regions`, `cms_canvas_patterns`, `cms_taxonomies`, `cms_taxonomy_terms` |
| `auth-ai.ts` | `cms_roles` (seed admin/architect/editor/viewer), `cms_users`, `cms_api_tokens`, `cms_config_snapshots`, `cms_audit_logs` |

- **Migrations :** SQL numérotées idempotentes dans `backend/src/db/migrations/` (`0002`–`0019`, dont `0018_drupal_canvas_engine.sql` et `0019_field_types_check.sql`), verrou consultatif `748_291_01`.
- **Conventions champs :** noms conformes à `UID_REGEX` (`/^[a-z][a-z0-9-]{0,62}$/`), distincts des `SYSTEM_FIELDS`. Pas de `ON DELETE CASCADE` sur les tables importantes : soft-delete (`deleted_at`) ; révisions immuables.

## 2. Document Service Engine (Strapi-like) `[IMPL]`

Façade : `createDocumentService(deps).documents(siteId, entityUid)` (`backend/src/cms/documents/document-service.ts`).

```ts
cms.documents(siteId, uid).findMany({ filters, sort, limit, offset, populate, status })
cms.documents(siteId, uid).findOne(idOrSlug, { populate })
cms.documents(siteId, uid).create(body) / .update(id, patch) / .delete(id)   // soft-delete
cms.documents(siteId, uid).publish(id) / .rollback(revisionId)
```

- **Filtres** (`filter-compiler.ts` → AST → `filter-sql.ts` Drizzle ou `filter-eval.ts` mémoire) : `$eq $ne $gt $gte $lt $lte $in $nin $contains $startsWith $endsWith $null $notNull $between $search $and $or $not`, relations `field.$ref` ; profondeur ≤ 4 (relations ≤ 3) ; champ inconnu → `400 INVALID_QUERY_FIELD`.
- **PostGIS :** `$near { lat, lng, withinKm }` compilé en `ST_DWithin(ST_MakePoint(lng,lat)::geography, …)`.
- **Pagination :** `limit = Math.min(raw, 200)`, `offset ≤ 50000`, curseur base64url ; enveloppe canonique `{ data, meta: { pagination, populate, timingsMs } }`.
- **Populate BFS anti-N+1** (`populate-engine.ts`) : batch par niveau, `MAX_POPULATE_DEPTH = 4`, anti-cycle `_circularRef`.
- **Cache par tags** (`cache/tag-cache.ts`) : mémoire + Redis `cms:tag:*`, clé `cms:cache:<sha1>`, invalidation par tags sur mutation.
- **Stores en DI :** interfaces (`SiteStore`, `EntityStore`, `FieldStore`, `DocumentStore`, …) + implémentations Drizzle + **implémentations mémoire** pour les tests (`backend/tests/helpers/*`) — aucun test ne touche DB/Redis.

## 3. API REST `[IMPL]`

| Méthode | Route | Description |
| :--- | :--- | :--- |
| `GET/POST` | `/api/v1/admin/sites`, `GET/PATCH /api/v1/admin/sites/:slug` | CRUD sites |
| `* /entity-types*`, `*/fields` | `/api/v1/admin/sites/:slug/entity-types…` | Schéma vivant (Zod v4 double validation) |
| `* /card-templates`, `*/views`, `*/pages`, `*/presentation`, `*/design-tokens` | `/api/v1/admin/sites/:slug/…` | Présentation (cartes, vues v2, pages `tree`) |
| `* /canvas-components`, `*/canvas/*`, `*/regions*`, `*/patterns*`, `*/audit/links` | `/api/v1/admin/sites/:slug/…` | Drupal Canvas (composants code + `.../preview`, `validate`/`preview`/`query-preview`/`generate`, régions globales + `visibilityRules`, patterns, audit liens) |
| `* /taxonomies*`, `GET /recipes`, `POST .../recipes/:id/apply` | `/api/v1/admin/sites/:slug/taxonomies…`, `/api/v1/admin/recipes…` | Taxonomies hiérarchiques & Recettes 1-clic (`blog-carousel`, `directory-geo`, `catalog-vitrine`) |
| `GET/POST/PATCH/DELETE` | `/api/v1/cms/:site/:entity*`, `POST /query` | API contenu Strapi-like (filtres/populate/publish/révisions/rollback) |
| `GET` | `/api/v1/render/:siteSlug/resolve?path=…`, `/s/:siteSlug/*`, `/sitemap.xml`, `/feed.xml`, `/feed.json` | Résolution page Canvas/blocs (`exposedFilters`, `sort`), SSR HTML (`<img>`/`<a>`/`<link rel="alternate">`), sitemap & flux RSS 2.0 / JSON Feed 1.1 |
| `GET` | `/api/v1/render/:siteSlug/sitemap.xml` | Sitemap dynamique |
| `POST/GET/DELETE` | `/api/v1/admin/sites/:slug/media*`, `GET /api/v1/media/:key` | Upload (MIME whitelist, 10 Mo max, stockage `uuid`) & transformations `?preset=thumbnail|hero|webp` |
| `GET/POST/DELETE` | `/api/v1/admin/sites/:slug/dlq*` | Dead Letter Queue webhooks (`liste`, `:id/replay`, **`replay-all`**, purge) |
| `* /forms*`, `POST/GET /forms/:site/:uid*` | `/api/v1/admin/sites/:slug/forms*`, `/api/v1/forms/:site/:uid*` | **Webform Engine v2** (CRUD, `duplicate`, conditions `showIf`/`requiredIf`, répétiteurs, formules serveur sans `eval`, Content Creator vers `cms_documents`) |
| `* ` | `/api/v1/admin/tokens` | Tokens IA scopés (voir [11](./11_cms_ai_control_plane.md)) |
| `* ` | `/api/v1/ai/*`, `POST /api/v1/mcp`, `/api/v1/openapi.json` | AI Control Plane (voir [11](./11_cms_ai_control_plane.md)) |

Toutes les routes `/api/v1/admin/*`, `/api/v1/ai/*` et les mutations `/api/v1/cms/*` passent par `requireScope` (401 sans token, 403 scope insuffisant, 429 rate-limit Redis INCR+EXPIRE 60 s).

## 4. Harvester — workers CMS `[IMPL]`

- `cms-sink.ts` (+ `cms-sink.drizzle.ts`) : upsert pur de documents/relations côté harvester (même schéma via `shared-db`).
- `media-processor.worker.ts` (file `cms-media-process`, jobId `media-<id>`) : extraction dimensions image (PNG/GIF/JPEG/WebP) + métadonnées.
- `scheduled-publish.worker.ts` (file `cms-scheduled-publish`) : publication différée + révision système + invalidation des tags de cache.
