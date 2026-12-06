# 05 — Frontend Universel (Expo Router), SPA, Offline & SEO

> **Chapitre 5** | **Statut :** Socle `[IMPL]` + SPA/Offline/SEO `[SPEC]` | **Maj :** 2026-12-01
> **Voir aussi :** [06_charte_ux_ui.md](./06_charte_ux_ui.md) (tokens, verre empilé, cartes ≤ 3 niveaux) · [03_backend_db_modele.md](./03_backend_db_modele.md) (API)

## 1. Compatibilité universelle & Configuration API `[IMPL]`

- **1 codebase → 3 cibles :** Web (SPA sans rupture / static / SSR via React Native Web), Android natif, iOS natif (Expo 57 + Expo Router 57 + React Native 0.86).
- **Paradigme SPA sans rupture :** conserver en-tête, navigation et fil d'Ariane intacts entre les transitions ; ne muter que les zones concernées (zéro rechargement complet).
- **Résolution API (`frontend/src/lib/config.ts`) :** `resolveApiBaseUrl()` = injection runtime `window.__RS_ENV__.API_BASE_URL` (web statique servi par `scripts/serve-static.mjs` via `RS_API_BASE_URL` — l'export statique n'inline PAS `EXPO_PUBLIC_API_URL`) > `EXPO_PUBLIC_API_URL` (défaut `http://localhost:3000`) > défaut. Sur Android (`Platform.OS === 'android'`), réécrit `localhost`/`127.0.0.1` en `10.0.2.2`.
- **Client HTTP (`frontend/src/lib/api.ts`) :** `requestJson<T>()` avec `AbortController`, timeout 8 s, annulation externe, `ClientApiError(status, code, message)`. Fonctions : `fetchHealth`, `fetchLocations` (clamp `1..200`), `triggerHarvest`.

## 2. Routes & Modules actuels `[IMPL]`

| Chemin (`frontend/src/`) | Rôle |
| :--- | :--- |
| `app/_layout.tsx`, `index.tsx`, `explore.tsx` | Layout + `AppTabs`, Accueil (`/health` + `LocationCard`), Explorer (recherche + `+ Collecter` → `HarvestBubble`). |
| `hooks/use-locations.ts` | `useStackOverview(limit)` : santé + locations, annulation au démontage et reset `loading` dans `finally`. |
| `components/glass-surface.tsx` | Surface vitrée bleu clair arrondie (`Radius.card = 20`), `backdropFilter: blur(12px)` Web + repli opaque natif. |
| `components/async-section.tsx` | Enveloppe unifiée `loading` / `error` (+ `Réessayer`) / `empty` / `success` (préserve les données visibles lors d'un refresh). |
| `components/location-card.tsx`, `harvest-bubble.tsx` | Carte d'entité normalisée (WGS 84, distance) ; bulle contextuelle (1 champ) vers `POST /api/harvest/example`. |

## 3. Architecture Cible : Routes, Composants & Navigation Ancrée `[SPEC]`

### Arborescence cible (`frontend/src/app/`)
```text
app/
├── _layout.tsx               # Providers (thème, réseau, cache local, barre fil d'Ariane fixe)
├── (tabs)/{index,search,account}.tsx
├── entity/[type]/[slug].tsx  # Détail d'entité (URL sémantique)
└── discussion/[id].tsx       # Discussion & panier lié
```

### Modules réutilisables cibles
- **Implémentés :** `GlassSurface`, `AsyncSection`, `LocationCard`, `HarvestBubble`.
- **À créer :** `EntityCard`, `EntityHeader`, `RelationList` (enfants + complétude), `InlineSpinner` (`14–16px`), `ErrorState`, `ActionTag`, `ProgressiveForm`, `BreadcrumbScrollSpy`.

### Navigation SPA par Ancres & Fil d'Ariane Dynamique (`[SPEC]`)
1. **Ancres structurelles :** chaque Carte Niveau 1 (et majeures Niveau 2) porte une ancre sémantique unique (`id="section-livraison"`).
2. **ScrollSpy bidirectionnel :** barre supérieure fixe translucide aux bords arrondis mettant en surbrillance la section visible (ex. `Catalogue > Configuration > [Options] > Récapitulatif`).
3. **Téléportation verticale fluide :** clic sur segment → `scroll-behavior: smooth` à la hauteur exacte de l'ancre.
4. **Compensation d'en-tête fixe :** chaque conteneur ancré définit $\text{scroll-margin-top} = H_{\text{header}} + E_{\text{respiration}}$ (ex. `64px + 20px = 84px`).
5. **Feedback d'arrivée :** bref renforcement de la bordure spéculaire de la carte cible qui s'estompe sur `800ms`.

## 4. Chorégraphie Asynchrone, Zero CLS & Mode Hors-Ligne `[SPEC]`

### Contrat d'états visuels & Stabilité de mise en page
| État | Comportement UI obligatoire |
| :--- | :--- |
| `loading` (création) | **Skeleton screen** aux dimensions exactes, même palier de verre empilé + `--radius-standard`, pulsation lente (zéro écran blanc). |
| `loading` (refresh) | **Micro-spinner en ligne (`14–16px`)** directement adjacent à la valeur (`149,00 € [⟳]`), ancienne valeur préservée à `opacity: 0.6`, **espace réservé (Zero CLS)**. |
| `partial` | Données parentes affichées + micro-spinner local sur les enfants en cours d'hydratation. |
| `success` | Données complètes réordonnées selon le contexte métier (jamais payload brut). |
| `empty` / `error` | Message explicite (« information indisponible ») ou erreur + `Réessayer` **sans effacer** l'existant. |
| `offline` | Bandeau discret « hors-ligne » + service depuis le cache local persistant. |

> **Invariants :** reset `loading` dans `finally` ; annuler les requêtes au démontage (`AbortController`).

### 4 couches de données client (`[SPEC]`)
1. **État serveur** (source de vérité) → 2. **Cache local persistant** (`AsyncStorage` / `services/local-cache.ts`, sans secrets en clair) → 3. **Cache mémoire** (déduplication, rendu immédiat) → 4. **File offline** (`useNetworkState` + `useOfflineQueue`) : mutations idempotentes rejouées à la reconnexion (backoff + plafond), conflits = version serveur conservée + proposition locale + log, invalidation via `emitEntityChanged`.

## 5. SEO, URLs & Performance Appareils Modestes `[SPEC]`

- **SEO :** URLs sémantiques (`/entity/place/<slug>`, `/u/<slug>`), balises `og:*`, Schema.org JSON-LD (`Person`, `Organization`, `Service`), `GET /api/sitemap.xml` dynamique.
- **Performance :** listes virtualisées > 50 éléments, lazy-loading images/sections secondaires, animations limitées à `opacity`/`transform`, jamais de `backdrop-filter` animé ni sur toute une liste virtualisée.


## 6. CMS : sites publics, renderer de cartes & Studio `[IMPL]` (détail : [10_cms_cartes_studio.md](./10_cms_cartes_studio.md))

- **Routes :** `app/s/[siteSlug]/[[...path]].tsx` (site public SPA, ETag/`304` via `use-site-page`) ; `app/studio.tsx` + `app/studio/[siteSlug]/*` (5 ateliers : entités, cartes, contenus, pages, IA).
- **Renderer :** `cms/renderer/*` — `RecursiveCard` L1–L3 (verre empilé `GlassSurface depth`, ≤ 2 blurs), repli `RelationChip` au-delà, anti-cycle `_circularRef` ; `ViewRenderer` (grid/list/map/kanban/table/carousel) ; `BreadcrumbScrollSpy` (`scroll-margin-top: 84px`).
- **Data :** `cms/api/*` (clients typés), `cms/hooks/use-cms-query.ts` (cache SWR mémoire + persistant, `AbortController`, zero CLS), `use-offline-queue.ts` (mutations idempotentes `Idempotency-Key` + backoff), `services/local-cache.ts` (localStorage web / mémoire natif, sans secret).
- **Studio :** bulles progressives 1–2 champs (`cms/studio/*`), zéro formulaire monolithique, actions destructives derrière confirmation explicite.
## 7. Pilotage mobile Expo : SDUI, config runtime & OTA `[IMPL]` (détails : [12_plateforme_avancee.md](./12_plateforme_avancee.md))

- Le rendu serveur peut cibler Expo : `GET /api/v1/render/:site/resolve?target=expo&platforms=ios,android` sérialise la page en blocs SDUI (`sdui-serializer.ts`) consommés par l'app mobile.
- Hub Expo (`cms/expo/`, migration `0007`) : apps, releases par canal, config runtime (branding, feature flags), bundles JS/assets hébergés par le DAM, **rollback 1 clic** (`cms_expo_rollback_release`, aussi en MCP), audit + événements.
- Live Preview SSE : `GET /api/v1/realtime/preview?siteSlug=...&token=$CMS_PREVIEW_TOKEN`, heartbeat 25 s, reconnexion native.
