# 10 — Cartes Récursives, Vues, Pages & Studio Visuel

> **Chapitre 10** | **Statut :** `[IMPL]` | **Maj :** 2026-12-01
> **Voir aussi :** [09_cms_modele_api.md](./09_cms_modele_api.md) (API) · [06_charte_ux_ui.md](./06_charte_ux_ui.md) (verre empilé ≤ 3 niveaux) · [11_cms_ai_control_plane.md](./11_cms_ai_control_plane.md) (blueprints de présentation)

## 1. Contrat d'une CardTemplate `[IMPL]`

Table `cms_card_templates` → JSON : `{ uid, name, entityUid, defaultDepth: 1|2|3, layoutVariant, slots }`.

- **Slots :** `header`, `media`, `body`, `tags`, `metrics`, `children`, `actions`.
- **Bindings :** `{ kind: 'field', path, widget }` (17 types → widgets, ex. `geo_point` → `tag_location`) ou `{ kind: 'nested_card', relationField, cardTemplateUid, layout, maxItems }`.
- **Auto-populate** (`card-populate.ts`) : `extractPopulateFromCard` déduit le `populate` depuis les slots (relation → `relationField.*` ou carte liée), profondeur bornée.

## 2. Rendu récursif : L1 → L3 verre, L4+ → RelationChip `[IMPL]`

- `RecursiveCard` (frontend `cms/renderer/recursive-card.tsx`) : profondeur visuelle **max 3** (`GlassSurface depth 1|2|3`, ≤ 2 `backdrop-filter` actifs, repli opaque natif) ; au-delà, repli automatique en **`RelationChip` cliquable** (piège #21 : jamais de poupée russe visuelle).
- **Anti-cycle :** graphe cyclique → `_circularRef` sur l'ancêtre, pas de boucle infinie.
- Avertissement `DEPTH_FALLBACK_TO_CHIP` quand un slot `children` dépasse la profondeur visuelle.

## 3. Vues & Pages `[IMPL]`

- **Views** (`cms_views`) : `entityUid` + `displayMode` (`grid | list | map | table | kanban | carousel`) + filtres exposés + carte de rendu ; exécutées côté backend (`view-executor.ts`) avec populate déduit de la carte.
- **Pages** (`cms_pages`) : `path` (`/`, `/blog/:slug`), sections L1, SEO (title/description/OG), `status` ; alias `cms_url_aliases` → redirect `301`.
- **Rendu public** (`routes/cms-render.ts`) : `GET /api/v1/render/:siteSlug/resolve?path=…` renvoie `{ site, page, views + données, cardTemplates, seo, etag }` avec `ETag`/`304` ; `sitemap.xml` dynamique.

## 4. Frontend : routes & rendu `[IMPL]`

| Chemin (`frontend/src/`) | Rôle |
| :--- | :--- |
| `app/s/[siteSlug]/[[...path]].tsx` | Site public SPA (résolve → `PageRenderer`, ETag/`304` via `use-site-page`) |
| `app/studio.tsx` + `app/studio/[siteSlug]/_layout.tsx` | Hub Studio (guide « Par où commencer ? » en 5 étapes) + menu du bas ordonné temporellement (docs/14 §4) : **Entités → Vues → Cartes → Pages → Médias → Plus** (≤ 6 onglets) ; ateliers avancés (Contenus, Composants, Releases, Équipe, Domaines, Webhooks, Mobile, IA, Extensions) en `href: null`, groupés par intention sur l'écran **Plus** (`plus.tsx` + `cms/studio/plus-menu.ts`) |
| `cms/renderer/*` | `RecursiveCard`, `CardSlotRenderer`, `FieldWidget`, `MediaGeoWidget`, `RelationChip`, `ViewRenderer`, `ViewFiltersBar`, `BreadcrumbScrollSpy` (`scroll-margin-top: 84px`) |
| `cms/api/*` + `cms/hooks/*` | Clients typés (`cmsAdmin`, `cmsContent`, `cmsRender`, `cmsAi`), `useCmsQuery` (cache SWR + `AbortController` + reset `loading` en `finally`), `useOfflineQueue` (mutations idempotentes `Idempotency-Key` + backoff) |
| `services/local-cache.ts`, `services/storage-adapter.ts` | Cache persistant (localStorage web / mémoire natif), sans secret |

## 5. Studio visuel ludique — ateliers guidés `[IMPL]`

Zéro formulaire monolithique : bulles progressives de **1–2 champs** (piège #9). Référentiel UX TDAH-friendly appliqué : [14_ux_tdah_zero_friction.md](./14_ux_tdah_zero_friction.md) (groupement fractal, navigation temporelle, vulgarisation, zéro code).

**Hub `/studio` :** guide « Par où commencer ? » (5 étapes) + **modèles de départ clé en main** en 1 clic (Blog / Vitrine / Annuaire — `site-templates.ts` + `apply-template.ts` + `template-picker.tsx`), surpassing Strapi qui démarre sur un écran vide.

1. **Entités** (`entities.tsx`) : `EntityCardEditor` (L2, badge « Plusieurs fiches / Fiche unique » + tags champ avec type vulgarisé) + `FieldAddBubble` (nom → type choisi dans le catalogue vulgarisé `field-types.ts` avec micro-aide → micro-bulle relation cible affichée + cardinalité vulgarisée + lien inverse) + `EntityCreateBubble` (identifiant + nom + collection/unique — inspiré du Content-Type Builder Strapi).
2. **Vues** (`views.tsx`) : constructeur de **briques visuelles zéro code** (`cms/studio/view-builder.tsx`) — 1. choix du type de fiche, 2. conditions en briques [champ (liste des champs) → opérateur vulgarisé (« est égal à », « contient », « est vide »…) → valeur], 3. tri (champ + croissant/décroissant), 4. limite (10/20/50/100) + aperçu live + sauvegarde ; libellés dans `view-query-builder.ts` (`FILTER_OP_LABELS`, `sortToString`).
3. **Cartes** (`cards.tsx`) : étapes guidées (1. fiche → 2. champ → 3. zone) + `CardBuilderPalette` (tap champ → tap zone de slot, libellés des champs) + `CardPreviewSection` (aperçu live `RecursiveCard` + sauvegarde).
4. **Contenus** (`content/[entityUid].tsx`) : `DisplayModePicker` (grid/list/map/kanban/table) + cartes cliquables + `InlineDocBubble` (édition 1 champ, PATCH optimiste).
5. **Pages** (`pages.tsx`) : liste des pages (micro-label ADRESSE WEB + statut vulgarisé) + `PageCreateBubble` (adresse web + titre) + `ThemeTokenEditor` (garde-fou WCAG AA : `assertWcagAA`, ratio ≥ 4,5:1).
6. **Plus** (`plus.tsx`) : réglages avancés groupés par intention (Mise en ligne, Équipe, Applications mobiles, Outils avancés).
7. **IA** (`ai.tsx`) : capacités, `TokenCreatePanel` (scopes), `SnapshotList` (export JSON, rollback derrière **confirmation explicite** — action destructive masquée, piège #10).

## 6. Invariants UX appliqués

Texte ≥ 17 px, cibles tactiles ≥ 48 × 48 px, `borderRadius` ≥ 10 (`Radius.input 14 / tag 16 / card 20 / pill 9999`), aucune couleur pure `#FFFFFF`/`#000000`, zero CLS (données précédentes conservées pendant le refresh), `finally` reset loading, `AbortController` au démontage.
