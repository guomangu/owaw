# 02 — Règles IA Obligatoires & Registre des Pièges

> **Chapitre 2** | **Statut :** Obligatoire | **Maj :** 2026-12-01
> **Usage :** Consulter avant toute création, modification ou refactoring.

## 1. Règles d'ingénierie obligatoires

### Structure & Code
- **≤ 100 lignes par fichier de code** (SRP strict : séparer `types`, `repo/service`, `routes/controller`, sous-composants UI).
- **Atomicité :** modules réutilisables, agnostiques au cas d'usage, injections de dépendances (`AppDeps`, `LocationsDeps`, `HarvestDeps`) pour tests isolés.
- **Documentation locale :** chaque dossier logique possède un `README.md` court ; fonctions complexes (LLM, async, SQL spatial) commentées par JSDoc.
- **Source unique du schéma :** toute évolution DB se fait dans `backend/src/db/schema.ts` + nouvelle migration SQL dans `backend/src/db/migrations/` (jamais de duplication dans `harvester/`).

### Double validation & Sécurité
- **Front-End :** validation immédiate des formats (PIN, WGS 84, bornes), plafonnement `.slice(0, 200)`, feedback visuel non bloquant.
- **Back-End :** validation Zod indépendante sur params/query/body, `limit = Math.min(raw, 200)` + `LIMIT` SQL, `secureHeaders()`, CORS explicite, hachage timing-safe, rate-limiting.
- **Secrets :** jamais de clé privée ni `.env` racine dans `frontend/.env` ou `EXPO_PUBLIC_*`. Jamais de données personnelles dans les logs.

### Agent Loop & Robustesse
- **Boucles bornées :** `max_iterations` explicite (ex. `10`) sur tout workflow agentique pour éviter les boucles infinies sur erreur.
- **Timeouts stricts :** wall-clock timeout global + timeout par appel externe/HTTP (`fetchJson` 15 s, client frontend 8 s).
- **Idempotence :** toute écriture/action ré-exécutable sans doublon (`ON CONFLICT DO UPDATE`, `jobId` dédupliqué, vérif d'état avant action).
- **Erreurs explicites :** utiliser `ApiError` (backend), `HttpError`/`AdapterError` (harvester), `ClientApiError` (frontend). **Toujours** réinitialiser `loading` dans `finally` et annuler les requêtes au démontage (`AbortController`).
- **Contexte LLM :** tronquer/résumer les historiques longs pour ne pas saturer la fenêtre de contexte.

### Fiabilité & Propagation transverse
- **Cycle de fix :** reproduire → corriger la cause racine → chercher l'impact sur les autres endpoints/écrans/moteurs → ajouter un test de non-régression.
- **Sobriété :** pagination + index adaptés serveur ; listes virtualisées (>50 items), memoization, max 2 couches de flou client.
- **Fin de session :** synchroniser les chapitres impactés + [07_avancement_tests.md](./07_avancement_tests.md) ; inscrire tout nouveau piège majeur dans le tableau ci-dessous.

### Plateforme avancée (ajouts 2026-12-01)
- **Pas de FK `ON DELETE CASCADE`** sur les tables métier importantes : nettoyage applicatif explicite (ex. `LockStore.releaseForDoc`).
- **Webhooks : valider l'URL (SSRF, plages privées bloquées)** et signer HMAC avec fenêtre anti-rejeu (5 min).
- **Rate limiting** sur auth (`/api/v1/auth/*`), vérification DNS et transformations d'images.
- **Stockage média abstrait (`StorageDriver`)** : local par défaut, S3 SigV4 si `CMS_STORAGE_DRIVER=s3` ; jamais de chemin disque exposé, clés uuid uniquement.
- **Variantes d'images par presets nommés** (pas de génération infinie) + cache disque + `Cache-Control: immutable`.
- **Fallback de locales avec garde-fou de cycle** ; préfixe `/fr/...` uniquement si la locale est activée sur le site.

## 2. Registre des 38 Pièges & Anti-Patterns (à ne jamais reproduire)

| # | Anti-pattern / Symptôme | Règle / Remédiation obligatoire |
| :-: | :--- | :--- |
| 1 | Fichiers monolithiques (200–500 lignes) saturant le contexte LLM | Découper en modules SRP strictement **≤ 100 lignes**. |
| 2 | Supposer qu'un prestataire est toujours un `user` (`target_user_id` FK casse sur `team`) | Utiliser `(provider_type: 'user' \| 'team', provider_id)` ou 2 FK optionnelles avec `CHECK` exclusif. |
| 3 | `INSERT` aveugle créant des discussions/paniers `DRAFT` dupliqués à chaque clic | Recherche/upsert idempotent du panier `DRAFT` existant + `ON CONFLICT DO NOTHING` sur les lignes ; activer discussion seulement à la soumission. |
| 4 | `ON DELETE CASCADE` sur comptes détruisant discussions/messages/commandes | Soft-delete (`account_status = 'DELETED'`), anonymisation PII (« Compte supprimé ») + snapshots immuables des paniers. |
| 5 | `catch {}` silencieux bloquant les boutons en état `loading` | Lever `ApiError`/`ClientApiError`, afficher erreur + `Réessayer`, reset `loading` dans `finally`. |
| 6 | Appels API externes répétés sans persistance locale (rate-limit/bannissement) | Lire BDD locale d'abord ; persister toute réponse externe dans `external_api_cache` + tables métier. |
| 7 | `UPDATE` unilatéral sur un devis/panier déjà accepté | Machine à états `basket_changes` : révision appliquée uniquement après validation des **deux parties**. |
| 8 | Appels réseau directs sans gestion hors-ligne (écran blanc/perte saisie) | Cache local persistant + `useNetworkState` + file de mutations idempotentes + `emitEntityChanged`. |
| 9 | Formulaires monolithiques (8–15 champs ouverts en permanence) | Déclencheur contextuel (tag `+ Ajouter`) ouvrant une bulle locale de **1 à 2 champs max**. |
| 10 | Coins droits (`borderRadius: 0`), `#ffffff`/`#000000` purs, zones destructives visibles | Arrondis `12–24px`, tons nuancés ([06_charte_ux_ui.md](./06_charte_ux_ui.md)), zones destructives en accordéon masqué. |
| 11 | `docker compose` codé en dur (casse sur Fedora/Podman) | Auto-détection : `COMPOSE_CMD` → `podman-compose` → `podman compose` → `docker compose` → `docker-compose`. |
| 12 | Bind `./backend:/app` masquant `/app/node_modules` (`tsx: not found`) | Ajouter volume nommé `*_node_modules:/app/node_modules` + valider par `GET /health`. |
| 13 | Inventer/éditer localement des données centrales ou exposer des payloads bruts | Zéro donnée centrale inventée (« information indisponible ») ; normaliser + conserver `(source, external_id)`. |
| 14 | Charger un parent sans hydrater ni persister ses entités enfants | Dispatcher automatiquement les jobs enfants (`dispatchNextJob`), persister relations, servir cache + SWR. |
| 15 | Écrans blancs globaux pendant le chargement / UI illisible pour seniors | Spinners/squelettes locaux, 4 états explicites, texte ≥ 17px, contraste AA, cibles ≥ 48px. |
| 16 | Prérequis système implicites (`podman`/`node` supposés installés) | `ensure-dependencies.sh` détecte et installe les manquants (`dnf`/`apt-get`/`pacman`/`zypper`) puis revérifie. |
| 17 | Script à flags multiples et conteneurs orphelins après arrêt | `./start.sh` sans option, tout détaché (`up -d` + `restart: always` dans `compose.yaml`) + `./stop.sh` pour arrêter proprement (`compose down` + kill Expo). |
| 18 | Copier `.env` racine dans `frontend/.env` (fuite secrets serveur) | Filtrer `frontend/.env` sur `^(EXPO_PUBLIC_.*\|PORT)=` uniquement ; `frontend/.env` dans `.gitignore`. |
| 19 | Doc absente, dispersée ou non synchronisée avec le code | Chapitres numérotés `docs/00..08`, source unique par sujet, sync obligatoire en fin de session. |
| 20 | Bind `./harvester:/app:z` exposant symlink hôte `shared-db` sous `crun` | Montages sélectifs (`src`, `package*.json`, `tsconfig.json`, `docker-entrypoint.sh`) + `./backend/src/db:/app/shared-db:ro,z`. |
| 21 | Imbrication > 3 niveaux de cartes (« effet poupée russe ») ou palettes opaques codées en dur | Limiter strictement à **3 niveaux de cartes** + verre empilé unique ([06_charte_ux_ui.md](./06_charte_ux_ui.md)). |
| 22 | Vider une valeur pendant un refresh ou décaler la mise en page à l'apparition d'un spinner (CLS) | Garder l'ancienne valeur (`opacity: 0.6`), micro-spinner `14–16px` adjacent dans un espace réservé (Zero CLS). |
| 23 | Saut d'ancre masqué par un header fixe ou rechargement complet cassant la SPA | Appliquer `scroll-margin-top = H_header + E_respiration`, fil d'Ariane ScrollSpy et transitions SPA sans rupture. |
| 24 | Écrire du texte contenant des séquences `\uXXXX` via un outil de fichiers (copie à l'identique : `\u00e9` reste du texte brut illisible dans le dépôt) | Toujours écrire l'UTF-8 réel dans les nouveaux fichiers ; pour patcher un fichier existant contenant des `\uXXXX` littéraux, passer par un script (python/sed) avec des ancres 100 % ASCII. |
| 25 | Ports codés en dur ou `.env` désynchronisé des ports réellement bindés (`rootlessport ... bind: address already in use` au `up`) | Ports dynamiques à chaque lancement (`scripts/select-ports.sh`) : port des services actifs lu via `compose port`, sinon itération depuis le port du `.env` jusqu'au premier port libre (bind test toutes interfaces, plage +100) ; `.env` réécrit + `CORS_ORIGINS`/`EXPO_PUBLIC_API_URL` resynchronisés si changement ; appels `compose` protégés (`|| true`) : sous `set -euo pipefail`, un pipeline en échec ne doit jamais quitter le script silencieusement ; le `.env` n'est jamais réinitialisé (patch par ligne de port) et les URL dérivées sont patchées par segment `:port` (`scripts/sync-urls.sh`) pour préserverer les domaines personnalisés ; anti-collision entre ports retenus (`USED_PORTS`). |
| 26 | `FROM postgres:16-bookworm` non qualifié dans un Dockerfile → prompt interactif podman « Please select an image » qui bloque `start.sh` | Toujours qualifier les images (`docker.io/library/...`) dans tous les Dockerfile, `infra/postgres` inclus. |
| 27 | `depends_on: condition: service_healthy` sous podman-compose → `podman wait --condition=healthy` bloque indéfiniment si la dépendance ne devient jamais healthy (ex. `data/postgres` avec mauvais propriétaire) | `condition: service_started` + `restart: always` (le backend réessaie jusqu'à la dispo réelle) + attentes applicatives avec progression et timeout (`scripts/wait-up.sh` : `wait_port_open`, `wait_api_health`) → échec rapide avec `ps` + logs au lieu d'un hang. |
| 28 | `<Link asChild>` (expo-router / radix Slot) avec enfant en `style={[...]}` (tableau) → crash web en export de production : `Failed to set an indexed property [n] on 'CSSStyleDeclaration'` (écran blanc) | Toujours `StyleSheet.flatten([...])` le style de l'enfant d'un `asChild` sur web (ex. `frontend/src/app/index.tsx`). |
| 29 | Croire que `expo export` (web statique) inline `EXPO_PUBLIC_*` depuis `.env`/process.env → bundle figé sur le défaut `localhost:3000`, URL perso ignorée (`ERR_CONNECTION_REFUSED`) | Sur web statique, injection runtime : `scripts/serve-static.mjs` injecte `window.__RS_ENV__` (var `RS_API_BASE_URL`) dans le HTML ; `resolveApiBaseUrl()` le lit en priorité. Test : build propre, grep du bundle. |
| 30 | Pipeline `… | head -n1` sous `set -euo pipefail` : `podman port` renvoie 2 lignes (IPv4+IPv6), head ferme tôt → SIGPIPE (141) sur sed → `set -e` tue le script SANS message | Parser en bash pur (`while IFS= read -r ln; do … done <<< "$out"`) ou protéger toute la pipeline par `|| true` ; + `trap … ERR` dans `start.sh` qui logue `ligne $LINENO : $BASH_COMMAND` — plus jamais de sortie silencieuse. |
| 31 | Dernière commande d'une fonction en `A && B` (ex. `[ -n "$add" ] && set_env_var …`) : si A échoue, la fonction renvoie 1 → `set -e` tue le script au niveau de l'appel, sans message (cas réel : CORS déjà à jour → add vide) | Toujours terminer une fonction par un `if …; then …; fi` (qui renvoie 0) ou un `return 0` explicite — jamais par un `A && B` potentiellement faux. |
| 32 | Servir l'export statique Expo avec un fallback SPA qui ne tente pas `{path}.html` (ex. Caddy `try_files {path} /index.html`) : `/login` reçoit `index.html`, le routeur client hydrate la route `/login` sur le HTML prerendu de `/` → **React #418** (hydration) en console, page sinon OK après re-rendu client | Toujours `try_files {path} {path}.html {path}/index.html /index.html` (`frontend/Caddyfile`) — idem clean URLs dans `scripts/serve-static.mjs` (`${path}.html` avant le fallback). Sans navigateur local, valider l'hydratation en jsdom (`hydrateRoot` sur le HTML servi) : #418 reproduit si mauvais fichier servi. |
| 33 | `fetch` cross-origin (Studio guuv.fr → API api.guuv.fr, ou localhost:8081 → localhost:3000) sans `credentials: 'include'` + CORS sans `credentials: true` : le navigateur ignore les cookies HttpOnly de session → 401 « fantômes » sur /studio même après login UI | Toujours `credentials: 'include'` dans `requestJson` (`frontend/src/lib/api.ts`) + `credentials: true` dans le middleware CORS (`backend/src/app.ts`) ; SameSite=Lax suffit car sous-domaine du même site. |
| 34 | Servir `index.html` pour une route dynamique (`/s/:slug/...`, `/studio/:slug/...` — l'export statique n'a que des fichiers à littéraux `[slug]`) : le routeur client hydrate la page demandée sur le HTML pré-rendu d'une autre route → **React #418** dans la console | Servir une **coquille SPA** (`scripts/serve-static.mjs`) : `<div id="root">` vidé et `<script>globalThis.__EXPO_ROUTER_HYDRATE__=true</script>` retiré → React monte en `createRoot` (client-only), aucune hydratation à comparer. Les routes fichier (`/`, `/login`, `/studio`) restent hydratées normalement. |
| 35 | Parser `podman-compose port` en n'acceptant que `host:port` (`*:[0-9]*`) : certaines versions renvoient le **port seul** (`3001`) → port mappé jugé introuvable, la variable est considérée occupée puis incrémentée à chaque run (API qui dérive vers 3001 alors que l'edge route `api.guuv.fr` → 3000, 502) | Accepter les deux formats (`*:[0-9]*` → `${ln##*:}` et `[0-9]*` → ligne entière) dans `scripts/select-ports.sh` ; vérifier après `./start.sh` que `API_PORT` correspond à la route de l'edge public. |
| 36 | Mettre en cache en mémoire la coquille SPA (`index.html`) du serveur statique et servir du HTML pour un asset manquant : après un rebuild le `<script src>` hashé n'existe plus → le navigateur reçoit la coquille en `text/html` → `Unexpected token '<'`, page blanche | Construire la coquille **à chaque navigation** depuis l'`index.html` courant (le hash du bundle change à chaque rebuild) et réponse **404 stricte** pour tout chemin d'asset (`/_expo/`, `/assets/`, extension de fichier) — `scripts/serve-static.mjs`. |
| 37 | `const slug = String(useLocalSearchParams().siteSlug)` : pendant une navigation SPA, Expo Router monte l'écran avant d'avoir propagé les params → `slug = "undefined"` → `GET /api/v1/admin/sites/undefined/...` 404, et au passage React #418 si une autre route est hydratée | Ne jamais convertir un paramètre absent en chaîne : `useStudioSiteSlug()` résout le slug par le **contexte fourni par le layout** (`StudioSiteSlugProvider`), puis params/URL ; le layout ne monte aucun écran tant que le slug est absent et redirige vers `/studio` si l'URL est invalide. Idem `useSitePage` (aucune requête si slug vide). |
| 38 | Routeur générique monté avant un routeur spécifique : `GET /api/v1/cms/:siteSlug/:entityUid` capture `/api/v1/cms/:siteSlug/media` → `404 ENTITY_TYPE_NOT_FOUND` sur l'atelier Médias | Monter les routeurs spécifiques **avant** les génériques dans `backend/src/app.ts` (`createCmsMediaRouter` avant `createCmsDocumentsRouter`). |
