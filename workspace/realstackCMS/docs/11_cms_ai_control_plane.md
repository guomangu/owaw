# 11 — AI Control Plane : RBAC, Blueprints, Snapshots & MCP

> **Chapitre 11** | **Statut :** `[IMPL]` | **Maj :** 2026-12-06
> **Voir aussi :** [09_cms_modele_api.md](./09_cms_modele_api.md) (API) · [10_cms_cartes_studio.md](./10_cms_cartes_studio.md) (atelier IA) · [02_regles_ia_pieges.md](./02_regles_ia_pieges.md) (sécurité)

## 1. Authentification & RBAC `[IMPL]`

- **Tokens IA** (`token-service.ts`) : format `rsk_ai_` + 32 octets base64url, préfixe 12 caractères stocké, **hachage sha256** en base, comparaison `timingSafeEqual`. Le token en clair n'est affiché qu'une fois (atelier IA).
- **Bootstrap :** `CMS_BOOTSTRAP_ADMIN_TOKEN` (généré par `scripts/prepare-environment.sh`, **backend uniquement**, jamais dans `frontend/.env`) donne un accès admin via `createTokenAuthorizer` (`index.ts`).
- **Scopes** : `ai:read`, `content:read|write|publish`, `schema:read|write`, `cards:read|write`, `blueprint:apply`, `snapshot:rollback`, `*` ; rôles seed `admin / architect / editor / viewer`.
- **Middleware** (`rbac-middleware.ts`) : `401` sans token, `403` scope insuffisant, `429` rate-limit (Redis `INCR`+`EXPIRE 60`), restriction `allowed_site_ids` via header `X-Site-Slug`. Audit de chaque action dans `cms_audit_logs`.

## 2. AI Control Plane — endpoints `[IMPL]`

| Méthode | Route | Rôle |
| :--- | :--- | :--- |
| `GET` | `/api/v1/ai/capabilities?siteSlug=` | Manifeste (protocole, 25 types de champs dont `taxonomy`, `transformPresets`, `maxVisualCardDepth`, modes d'affichage) |
| `GET` | `/api/v1/openapi.json` | OpenAPI 3.1 généré depuis le schéma vivant |
| `POST` | `/api/v1/ai/blueprint` | Applique un blueprint (`dryRun: true` = plan sans écriture, inclut `pathPattern`, `pages[].tree`, `taxonomies`, `globalRegions`) |
| `GET` | `/api/v1/ai/export/:siteSlug` | Export blueprint valide complet du site (entités `pathPattern`, arbres Canvas, régions globales, taxonomies) |
| `GET` | `/api/v1/ai/snapshots?siteSlug=` | Liste des snapshots de configuration |
| `GET` | `/api/v1/ai/snapshots/:id/diff` | Diff structuré du snapshot contre le blueprint courant du site (`create`/`update`/`delete`) |
| `POST` | `/api/v1/ai/snapshots/:id/rollback` | Rollback (structure uniquement, jamais de documents utilisateur supprimés) |
| `POST` | `/api/v1/mcp` | JSON-RPC 2.0 (`tools/list`, `tools/call`) : `cms_capabilities`, `cms_get_schema`, `cms_query_documents`, `cms_create_document`, `cms_react_document`, `cms_public_search`, `cms_apply_blueprint`, `cms_apply_recipe`, `cms_generate_canvas_tree`, `cms_audit_links`, `cms_update_site_theme`, `cms_list_forms`, `cms_upsert_form`, `cms_moderate_form_submission`, `cms_bulk_moderate_submissions`, `cms_list_snapshots`, outils Canvas/Taxonomies/Plugins |

## 3. Blueprints : planification & application idempotente `[IMPL]`

- **Schéma Zod v4** (`blueprint.schema.ts`, `blueprint-presentation.schema.ts`) : site + entités (`pathPattern` Pathauto)/champs (`UID_REGEX`)/relations (inverse auto) + cartes imbriquées + vues v2 + pages (`tree` Canvas) + `globalRegions` + `taxonomies` + documents seed avec `$ref` entre eux.
- **Planner** (`blueprint-planner.ts`) : topologie d'application, étapes **A–H** (site → entités → champs → relations → cartes → vues → pages → documents seed), avertissements de profondeur, `$ref` résolus.
- **Applier** (`blueprint-applier.ts`) : `dryRun` d'abord ; **idempotence** via `cms_config_snapshots.idempotency_key` (index partiel unique stockant `{ blueprint, result }` — le même `Idempotency-Key` rejoué ne crée aucun doublon) ; snapshot de pré-application + audit + invalidation des tags de cache.
- **Snapshots** (`snapshot-service.ts`) : export complet + rollback avec snapshot `pre_rollback`.

## 4. Chaîne de confiance bout-en-bout (test E2E)

`backend/tests/cms-ai-blueprint.test.ts` couvre : 401/403/200 (bootstrap) → `capabilities` → blueprint `dryRun` → apply avec `idempotencyKey` (site complet : 3 entités reliées + 3 cartes imbriquées + 2 vues + 2 pages + documents `$ref`) → **rejeu identique = zéro doublon** → `render/resolve` hydraté → export → rollback → appels MCP. Le tout avec des stores mémoire (pas de DB/Redis en test).
