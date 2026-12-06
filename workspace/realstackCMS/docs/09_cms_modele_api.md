# 09 — CMS Multi-Sites : Modèle de Données & API

> **Chapitre 9** | **Statut :** `[IMPL]` | **Maj :** 2026-12-01
> **Voir aussi :** [03_backend_db_modele.md](./03_backend_db_modele.md) (socle) · [10_cms_cartes_studio.md](./10_cms_cartes_studio.md) (cartes/studio) · [11_cms_ai_control_plane.md](./11_cms_ai_control_plane.md) (IA) · [02_regles_ia_pieges.md](./02_regles_ia_pieges.md)

## 1. Schéma Drizzle modulaire (source unique)

`backend/src/db/schema.ts` ré-exporte `backend/src/db/schema/*.ts` (jamais de duplication côté harvester, qui monte `./backend/src/db:/app/shared-db:ro,z`) :

| Module | Tables |
| :--- | :--- |
| `legacy.ts` | `external_api_cache`, `locations` (migration `0001`, inchangée) |
| `sites.ts` | `cms_sites` |
| `entities.ts` | `cms_entity_types`, `cms_fields` (17 types de champs, config relation avec champ inverse auto) |
| `documents.ts` | `cms_documents`, `cms_document_relations` |
| `revisions-media.ts` | `cms_document_revisions`, `cms_media` |
| `presentation.ts` | `cms_card_templates`, `cms_views`, `cms_pages`, `cms_url_aliases`, `cms_design_tokens` |
| `auth-ai.ts` | `cms_roles` (seed admin/architect/editor/viewer), `cms_users`, `cms_api_tokens`, `cms_config_snapshots`, `cms_audit_logs` |

- **Migrations :** SQL numérotées idempotentes dans `backend/src/db/migrations/` (`0002_cms_core.sql`, `0003_cms_cards_views_pages.sql`, `0004_cms_auth_ai_audit.sql`), verrou consultatif `748_291_01`.
- **Pas de `ON DELETE CASCADE`** sur les tables importantes : soft-delete (`deleted_at`) ; révisions immuables.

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
| `* /card-templates`, `*/views`, `*/pages`, `*/presentation`, `*/design-tokens` | `/api/v1/admin/sites/:slug/…` | Présentation (cartes, vues, pages) |
| `GET/POST/PATCH/DELETE` | `/api/v1/cms/:site/:entity*`, `POST /query` | API contenu Strapi-like (filtres/populate/publish/révisions/rollback) |
| `GET` | `/api/v1/render/:siteSlug/resolve?path=…` | Résolution page (ETag/`304`, redirect `301` alias) |
| `GET` | `/api/v1/render/:siteSlug/sitemap.xml` | Sitemap dynamique |
| `POST/GET/DELETE` | `/api/v1/admin/sites/:slug/media*`, `GET /api/v1/media/:key` | Upload (MIME whitelist, 10 Mo max, stockage `uuid` anti path-traversal) |
| `* ` | `/api/v1/admin/tokens` | Tokens IA scopés (voir [11](./11_cms_ai_control_plane.md)) |
| `* ` | `/api/v1/ai/*`, `POST /api/v1/mcp`, `/api/v1/openapi.json` | AI Control Plane (voir [11](./11_cms_ai_control_plane.md)) |

Toutes les routes `/api/v1/admin/*`, `/api/v1/ai/*` et les mutations `/api/v1/cms/*` passent par `requireScope` (401 sans token, 403 scope insuffisant, 429 rate-limit Redis INCR+EXPIRE 60 s).

## 4. Harvester — workers CMS `[IMPL]`

- `cms-sink.ts` (+ `cms-sink.drizzle.ts`) : upsert pur de documents/relations côté harvester (même schéma via `shared-db`).
- `media-processor.worker.ts` (file `cms-media-process`, jobId `media-<id>`) : extraction dimensions image (PNG/GIF/JPEG/WebP) + métadonnées.
- `scheduled-publish.worker.ts` (file `cms-scheduled-publish`) : publication différée + révision système + invalidation des tags de cache.
