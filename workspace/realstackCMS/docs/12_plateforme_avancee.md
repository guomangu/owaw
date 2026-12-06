# 12 — Plateforme Avancée `[IMPL]` (chantiers 2–9 + transverse CI)

> **Chapitre 12** | **Maj :** 2026-12-01
> **Thèse :** au-dessus du moteur CMS (docs 09–11), la plateforme gagne des capacités production : domaines & TLS auto, événements signés, SDK/preview temps réel, pilotage mobile Expo, auth utilisateurs/RBAC fin, DAM, i18n, collaboration éditoriale, et CI avec tests d'intégration PostgreSQL réels.

## 1. Domaines personnalisés & TLS automatique (C2)

- `cms_domains` (migration `0005`) : hostname, rôle `primary|alias`, `redirect_to_primary`, statut DNS (`pending|valid|invalid`), token de vérification.
- `createDomainResolverMiddleware` résout `Host`/`X-Forwarded-Host` → site (header `x-resolved-site-id`, 301 vers le domaine primary si `redirect_to_primary`), et alimente le CORS dynamique.
- Caddy on-demand TLS : endpoint interne `POST /internal/tls-ask` (secret `CMS_INTERNAL_SECRET`) appelé par le `Caddyfile` ; vérification DNS réelle (`domain-verifier.ts`, CNAME cible `CMS_PUBLIC_CNAME_TARGET`).
- API Studio : `POST /api/v1/admin/sites/:slug/domains`, `POST .../domains/:id/verify`, `POST .../domains/:id/primary`.

## 2. Événements, webhooks signés & publication programmée (C3)

- Bus d'événements interne (`cms/events/event-bus.ts`) + table `cms_events`; `POST /api/v1/admin/webhooks` avec **validation SSRF** (plages privées bloquées) et signature HMAC `X-RealStack-Signature: t=...,v1=...` (anti-rejeu fenêtre 5 min).
- Événements : `document.created|updated|published|unpublished|deleted|translated|transitioned`, `schema.updated`, `presence.changed`, `domain.verified`, `expo.release.published`, `preview.updated`.
- Publication programmée : `scheduledAt`/`scheduledUnpublishAt` sur les documents, file BullMQ `cms-scheduled-publish`.

## 3. SDK TypeScript & Live Preview SSE (C4)

- Générateur OpenAPI 3.1 + SDK TS strict (`cms/ai/openapi-generator.ts`, `sdk-generator.ts`).
- Live Preview par **SSE** (léger, passe les proxies) : `GET /api/v1/realtime/preview?siteSlug=...` (Bearer `content:read` ou `?token=$CMS_PREVIEW_TOKEN`), heartbeat 25 s, événements `preview.updated|document.updated|schema.updated|presence.changed`, ETag/304 côté rendu.

## 4. Pilotage mobile Expo (C5)

- Tables `cms_expo_*` (migration `0007`) : apps, releases (canaux, manifeste signé optionnel), config runtime (branding/feature flags), bundles auto-hébergés via le DAM.
- SDUI : le rendu `/api/v1/render/:site/resolve?target=expo` sérialise la page en blocs pilotant l'app Expo (`sdui-serializer.ts`).
- OTA : `POST /api/v1/expo/...` publie une release, rollback 1 clic (`cms_expo_rollback_release` aussi exposé en MCP), audit + événements.

## 5. Authentification utilisateurs & RBAC fin (C6)

- Migrations `0004`/`0008` : `cms_users` (hash Argon2id), `cms_sessions` (rotation du refresh, révocation), `cms_invitations`, `cms_site_members` (`row_rules`/`field_rules`).
- Routes : `POST /api/v1/auth/register` (1er compte = admin, puis invitation), `/login`, `/refresh` (rotation), `/logout`, `GET /me`, admin invitations/membres, OIDC (`/api/v1/auth/oidc/login|callback`, discovery + state HMAC). Cookies `rsk_acc_`/`rsk_ref_` HttpOnly + Bearer accepté.
- Amorçage & état public : `GET /api/v1/auth/status` (`hasUsers`, `registrationOpen`, `oidcConfigured`) permet à `/login` d'afficher le formulaire **« Créer le compte administrateur »** quand aucun utilisateur n'existe ; `GET /api/v1/auth/session` renvoie toujours 200 (`{authenticated:false}` sans cookie valide) — `/studio` le consulte avant toute route admin, donc aucun 401 « fantôme » en console.
- Rate limiting mémoire sur `/api/v1/auth/*` (`lib/rate-limit.ts`).
- Côté Studio (web) : `/login` crée le premier admin si la base est vide (`auth/status`), puis `/studio` vérifie `auth/session` (200) avant `admin/sites` (`use-studio-sites.ts`) — **aucun 401 `admin/sites`/`auth/refresh`** en console déconnecté ; si une session expire en cours de route, 401 → tentative unique de `POST /auth/refresh` puis `ClientApiError(401, 'SESSION_EXPIRED')` (`client-base.ts`), `useCmsQuery` expose `errorCode` et `/studio` redirige vers `/login`. Cross-origin (Studio `guuv.fr` → API `api.guuv.fr`, ou ports différents en local) : `requestJson` envoie `credentials: 'include'` et le CORS répond `Access-Control-Allow-Credentials: true` (piège #33) — sinon les cookies `rsk_*` ne sont jamais transmis.
- RBAC : rôles scopés par site (`super_admin|site_admin|editor|reviewer|viewer`), **row-level** (`ownOnly`, `allowedStatuses`) appliqué en lecture (`applyActorRules`) et **field-level** (allow/deny : masquage lecture + blocage écriture `assertFieldsWritable`). Authorizer composite token `rsk_ai_*` + utilisateur.

## 6. DAM médias & stockage abstrait (C7)

- `StorageDriver` : `LocalDiskDriver` (`CMS_MEDIA_DIR`) ou `S3CompatibleDriver` (SigV4 en `node:crypto`, path-style, compatible AWS S3 / Cloudflare R2 / MinIO / Scaleway) — sélection via `CMS_STORAGE_DRIVER=s3` + `S3_ENDPOINT/BUCKET/REGION/ACCESS_KEY_ID/SECRET_ACCESS_KEY/FORCE_PATH_STYLE`.
- Transformations à la volée (sharp) : `GET /api/v1/cms/:site/media/:id/transform?w&h&fit&format&q&blur&preset=` (dims ≤ 4096), presets `thumb`, `placeholder`, `web_hero`, `expo_card_2x`, `expo_card_3x`, **cache disque des variantes** + `Cache-Control: public, max-age=31536000, immutable`.
- Point focal `focal_x/focal_y` (0..1) : `PATCH .../media/:id/focal`, recadrage `cover` focalisé ; déviation documentée : le `blurhash` est remplacé par le preset `placeholder` (variante 32 px floutée générée à la volée).

## 7. i18n natif par site (C8)

- `cms_sites.default_locale`, `locales`, `locale_fallback` (migration `0009`, ex `{"fr-CH": "fr"}`) ; champ `localized` sur chaque définition de champ.
- Routage : préfixe de locale `/fr/...` (détecté si activé) + `?locale=` ; repli `findOne` sur la chaîne de fallback ; `DocumentStatus`/pages filtrés par locale.
- Traduction IA : outil MCP **`cms_translate_document_blueprint`** → brouillon en locale cible (champs localisés remplacés, non localisés partagés), slug `-{locale}`, révision v1 + événement `document.translated`.

## 8. Collaboration éditoriale & workflows (C9)

- Soft locks (migration `0010`, `cms_document_locks`, TTL 30 s) : `POST .../documents/:id/lock`, `/lock/heartbeat`, `DELETE .../lock`, présence `GET /api/v1/collaboration/:site/presence`, diffusée en SSE via `presence.changed` (409 `LOCK_HELD`/`LOCK_LOST`).
- Diff de révisions : `GET .../revisions/:revA/diff/:revB` (champ par champ) + restauration sélective/complète `POST .../revisions/:rev/restore`.
- Workflow : `draft → in_review → approved → published → archived` (`POST .../transition`), gardé par scope RBAC (`content:publish`/`content:review`), révision + audit + webhook à chaque transition.

## 9. Tests & CI (transverse)

- Pyramide : tests unitaires mémoire (`backend/tests/*.test.ts`, 133 tests) + **intégration PostgreSQL réelle** (`backend/tests/integration-pg.test.ts`, skippée sans `DATABASE_URL`) : migrations `0001..0016` idempotentes, `filter-sql` compilé, `relation-sync`, résolution de domaine par `Host`.
- `compose.test.yaml` (PostGIS + Redis éphémères, ports 5433/6380) et `.github/workflows/ci.yml` (node 24) : jobs `backend-unit`, `harvester-unit`, `frontend-test`, `backend-integration` (image `infra/postgres` PostGIS+pgvector + Redis 7), `e2e` (Playwright 6 parcours, artifacts `e2e-artifacts` : `test-results/` avec `error-context.md`, `playwright-report/`, `e2e-logs/`, `if: always()`).
- Commandes : `cd backend && npm run typecheck && npm test` ; intégration : `podman compose -f compose.test.yaml up -d` puis `DATABASE_URL=postgres://postgres:postgres_password@localhost:5433/universal_test npm run test:integration` ; sans conteneur : `npm run ci:local` (tous les jobs hors PG/navigateur).

## 10. Migrations & variables d'environnement ajoutées

| Élément | Détail |
| :--- | :--- |
| Migrations | `0005_cms_domains`, `0006_cms_webhooks_events`, `0007_cms_expo`, `0008_cms_users_auth`, `0009_cms_i18n` (`locale_fallback`), `0010_cms_collaboration` (`cms_document_locks`) |
| Env | `CMS_STORAGE_DRIVER`, `S3_*`, `CMS_PREVIEW_TOKEN`, `CMS_INTERNAL_SECRET`, `CMS_PUBLIC_CNAME_TARGET`, `OIDC_*` (issuer/client/secret/redirect), `API_BASE_URL` |

## 11. Plugins full-stack & plugin Formulaires (Phase 4, D15/D12) — livré 2026-12-01

- Contrat `CmsPlugin` étendu : routes + outils MCP + **slots Studio** (`tab`/`fieldWidget`/`cardSlot`/`pageBlock`) + **workers BullMQ** déclarés + hook `onDocumentEvent`.
- Activation : `ENABLED_PLUGINS=forms` (builtin) ou `ENABLED_PLUGINS=path:./examples/locations-harvester/.../index.ts` (default export `CmsPlugin | (ctx) => CmsPlugin`). Manifest admin : `GET /api/v1/plugins`.
- Plugin officiel **forms** : migration `0016_cms_forms`, soumission publique `POST /api/v1/forms/:site/:formUid/submissions` (honeypot + rate-limit IP 5/60 s + validation), événement `form.submitted` (webhooks), MCP `cms_forms_submit` / `cms_forms_list_submissions`, worker `forms-notify` (audit), onglet Studio **Extensions** + `FormsTab` + widget `plugin:FormEmbedWidget`.
- RAG pgvector (D14) : migration `0015_cms_pgvector` (`CREATE EXTENSION vector`) — **l'image Postgres doit contenir pgvector** : `infra/postgres/Dockerfile` (base `postgres:16-bookworm` + `postgresql-16-postgis-3` + `postgresql-16-pgvector` depuis PGDG), utilisée par `compose.yaml`, `compose.test.yaml` et la CI.
- Visual editing (D10) : `data-rs-source="entityUid:docId:field:locale"` en mode preview (`sourceMap=1` + `x-preview-token` ou session `content:read`), aperçu live Studio split-screen (Desktop/Tablet/Mobile) + click-to-edit.
- CI : install racine `npm ci` (workspaces) ; jobs `backend-unit`, `harvester-unit`, `frontend-test`, `backend-integration`, `e2e` (Playwright, serveur statique `scripts/serve-static.mjs`).
