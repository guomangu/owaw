# 10 — Cartes Récursives, Vues, Pages & Studio Visuel

> **Chapitre 10** | **Statut :** `[IMPL]` | **Maj :** 2026-12-06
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
| `app/s/[siteSlug]/index.tsx` & `[...path].tsx` | Site public SPA (`PageRenderer` : `navigation` avec `StyleSheet.flatten`, `CanvasRenderer` + `renderCanvasWidget`, `ETag`/`304`) |
| `app/studio.tsx` + `app/studio/[siteSlug]/_layout.tsx` | Hub Studio et Control Panel Craft CMS 5.x : `CraftSidebar` persistante, navigation métier et routes site-scoped ; `ScreenShell` partage titre, fil d’Ariane et zone principale. Les ateliers Entités/Vues/Cartes/Pages/Médias/Canvas/Taxonomies/Code Components restent accessibles sans chrome concurrent. |
| `cms/renderer/*` | `RecursiveCard` (avec fallback scalaire si `slots` vides), `CardSlotRenderer`, `FieldWidget`, `MediaGeoWidget`, `RelationChip`, `ViewRenderer`, `ViewFiltersBar`, `CanvasRenderer`, `canvas-widgets.tsx` (`renderCanvasWidget`, `ContentCard`/`CtaButton` cliquables `/s/:site/...`, `BadgeChip`), `PageBreadcrumbs`, `BreadcrumbScrollSpy` (`scroll-margin-top: 84px`) |
| `cms/api/*` + `cms/hooks/*` | Clients typés (`cmsAdmin`, `cmsContent`, `cmsRender`, `cmsAi`), `useCmsQuery` (cache SWR + `AbortController` + reset `loading` en `finally`), `useOfflineQueue` (mutations idempotentes `Idempotency-Key` + backoff) |
| `services/local-cache.ts`, `services/storage-adapter.ts` | Cache persistant (localStorage web / mémoire natif), sans secret |

## 5. Studio visuel ludique — ateliers guidés `[IMPL]`

L’architecture administrative unifiée suit le Control Panel Craft 5.x (`CraftSidebar` + `ScreenShell`) pour tous les modules, y compris Forms, Commerce, CRM, Analytics, Emails, Gift Cards et API Mapper. Le parcours de conformité est `e2e/specs/139-studio-all-pages-craft-audit.spec.ts` : routes de sidebar authentifiées, `h1`, navigation/fil d’Ariane et erreurs runtime/API.

Zéro formulaire monolithique : bulles progressives de **1–2 champs** (piège #9). Référentiel UX TDAH-friendly appliqué : [14_ux_tdah_zero_friction.md](./14_ux_tdah_zero_friction.md) (groupement fractal, navigation temporelle, vulgarisation, zéro code).

**Hub `/studio` :** guide « Par où commencer ? » (5 étapes) + **modèles & recettes Drupal Canvas en 1 clic** (Blog, Vitrine, Annuaire + `blog-carousel`, `directory-geo`, `catalog-vitrine` — `site-templates.ts` + `apply-template.ts` + `template-picker.tsx`), surpassing Strapi qui démarre sur un écran vide.

1. **Entités** (`entities.tsx`) : `EntityCardEditor` (L2, badge « Plusieurs fiches / Fiche unique » + tags champ avec type vulgarisé dont `taxonomy`) + `FieldAddBubble` (noms kebab-case `UID_REGEX` → catalogue vulgarisé `field-types.ts` + taxonomie liée via `taxonomyUid`) + `EntityCreateBubble` (identifiant, `pathPattern` Pathauto + collection/unique).
2. **Vues** (`views.tsx`) : constructeur de **briques visuelles zéro code** (`cms/studio/view-builder.tsx`) + logique `AND`/`OR`, filtres contextuels, mode `carousel` et pagination.
3. **Canvas, Taxonomies & Lab Code** (`canvas.tsx`, `taxonomies.tsx`, `code-components.tsx`) : édition visuelle d'arbres `CanvasNode[]` (clone récursif `Dupliquer`, historique `Annuler`/`Rétablir`, presets 1-clic de sections, assistant `Générer une section IA`), recettes 1-clic, configurateur `Filtres exposés au visiteur` (`visual-query-controls.tsx`), contrôles `Espacement (px)` & `Alignement` (`props-inspector.tsx`/`canvas-renderer.tsx`), sélecteur DAM `Choisir une image (DAM)` (`props-inspector.tsx`/`canvas-editor.tsx`), aperçu responsive `Bureau`/`Tablette`/`Mobile`, création 1-clic de **Régions Globales** + règles de visibilité (`region-visibility.tsx`), gestion des **Patterns** sauvegardés, liste/aperçu serveur/suppression des Code Components publiés dans `/code-components`, liens cliquables vers `/s/:site` et taxonomies hiérarchiques.
4. **Cartes** (`cards.tsx`) : étapes guidées (1. fiche → 2. champ → 3. zone) + `CardBuilderPalette` (tap champ → tap zone de slot, libellés des champs) + `CardPreviewSection` (aperçu live `RecursiveCard` + sauvegarde).
5. **Contenus** (`content/[entityUid].tsx`) : `DisplayModePicker` (grid/list/map/kanban/table) + `TaxonomyInput` filtré sur `taxonomyUid` + cartes cliquables + `InlineDocBubble`.
6. **Pages** (`pages.tsx`) : liste des pages (ADRESSE WEB + bouton « Voir la page » + « Éditer dans Canvas ») + `PageCreateBubble` + `ThemeTokenEditor` (garde-fou WCAG AA : `assertWcagAA`, ratio ≥ 4,5:1).
7. **Plus** (`plus.tsx`) : réglages avancés groupés par intention (Mise en ligne, Équipe, Applications mobiles, Outils avancés).
8. **IA** (`ai.tsx`) : capacités, `TokenCreatePanel` (scopes), `SnapshotList` (export JSON, rollback derrière **confirmation explicite** — action destructive masquée, piège #10).

## 6. Invariants UX appliqués

Texte ≥ 17 px, cibles tactiles ≥ 48 × 48 px, `borderRadius` ≥ 10 (`Radius.input 14 / tag 16 / card 20 / pill 9999`), aucune couleur pure `#FFFFFF`/`#000000`, zero CLS (données précédentes conservées pendant le refresh), `finally` reset loading, `AbortController` au démontage.
