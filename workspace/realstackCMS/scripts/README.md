# Scripts d'Automatisation

Ces scripts sont appelés par `start.sh`, qui reste **le seul point d'entrée** pour l'utilisateur (`./stop.sh` arrête proprement). Ils peuvent aussi être exécutés seuls pour diagnostiquer l'environnement.

| Script | Rôle |
| :---- | :---- |
| `ensure-dependencies.sh` | Vérifie et installe automatiquement Podman, podman-compose, Node.js 20+, npm et curl. |
| `prepare-environment.sh` | Crée/charge `.env`, prépare `data/*`, génère `frontend/.env` (public uniquement) et installe les dépendances npm. |
| `git-update.sh` | `git pull --ff-only` automatique si le dépôt est propre (jamais bloquant). |
| `compose-lib.sh` | Détection du moteur Compose partagée par `start.sh` / `stop.sh` + test « services déjà actifs ». |
| `select-ports.sh` | **Ports dynamiques** : conserve le port réellement réservé par chaque service actif (`compose port`), sinon itère depuis le port du `.env` jusqu'au premier port libre (plage +100, hors ports déjà retenus — anti-collision) ; réécrit uniquement les lignes de ports changés. |
| `sync-urls.sh` | Patch des URL dérivées (`EXPO_PUBLIC_API_URL`, `CORS_ORIGINS`, `OIDC_REDIRECT_URI`) **par segment `:port`** après changement de ports : domaines personnalisés préservés, `.env` jamais réinitialisé. |
| `wait-up.sh` | Attentes de démarrage avec progression et timeout : `wait_port_open` (TCP DB/Redis), `wait_api_health` (`/health` → `"status":"ok"`), `wait_web` (HTTP 200 sur `$PORT`). |
| `serve-static.mjs` | Sert l'export statique `frontend/dist` — clean URLs (`/login` → `login.html` **avant** le fallback, piège #32) — utilisé par `start.sh` (`STATIC_PORT=$PORT`, `RS_API_BASE_URL` = URL API injectée en runtime **dans `<head>`** du HTML via `window.__RS_ENV__`, jamais avant `<!DOCTYPE html>`) et la CI e2e. Routes dynamiques (`/s/:slug/...`, `/studio/:slug/...`) sans fichier HTML exact : coquille SPA **vide et sans `__EXPO_ROUTER_HYDRATE__`** (montage `createRoot`, pas d'hydratation), reconstruite **à chaque navigation** depuis l'`index.html` courant (le hash du bundle change à chaque rebuild) — servir `index.html` y provoquerait React #418. Tout chemin d'asset (`/_expo/`, `/assets/`, extension) manquant renvoie **404** (jamais du HTML). |
| `ci-local.sh` | CI locale sans conteneur (`npm run ci:local`) : rejoue tous les jobs CI hors Docker/Podman. |

## Bootstrap des dépendances

- Gestionnaires pris en charge : `dnf` (Fedora/RHEL), `apt-get` (Debian/Ubuntu), `pacman` (Arch), `zypper` (openSUSE).
- Fedora 44 : les paquets Node sont `nodejs22` / `nodejs22-npm` ; le script essaie `nodejs`, puis `nodejs22`, puis `nodejs20`.
- Élévation de privilèges testée dans l'ordre : `root`, `sudo -n` (sans mot de passe), `sudo` interactif (si terminal), `pkexec` (desktop), `doas`.
- Aucun paquet n'est installé si toutes les dépendances sont déjà présentes.
- Après installation : `hash -r` puis vérification finale de chaque commande.

## Préparation de l'environnement

- `.env` est créé depuis `.env.example` s'il manque ; sinon un `.env` minimal est généré avec des valeurs sûres.
- `DATABASE_URL` est reconstruite si elle est absente ou vide.
- `AUTH_SECRET` est généré pour la session s'il manque (à ajouter au `.env` pour le conserver).
- `frontend/.env` ne contient que `EXPO_PUBLIC_*` et `PORT` : les secrets serveur ne sont jamais transmis à Expo.
- Les réglages `REDIS_URL`, `REDIS_PORT`, `HARVESTER_*` et `DATABASE_URL` restent côté serveur.
- Les dossiers `data/postgres` et `data/redis` sont créés avant le démarrage des conteneurs.
- `npm ci` n'est relancé que si `node_modules` est absent ou si `package-lock.json` est plus récent.

## Ports dynamiques

- Les ports du `.env` (`PORT`, `API_PORT`, `DB_PORT`, `REDIS_PORT`, `HARVESTER_PORT`, `CADDY_HTTP_PORT`, `CADDY_HTTPS_PORT`) sont des **ports de départ**.
- `select-ports.sh` lit d'abord le port hôte réellement mappé par chaque service compose actif (`compose port <service> <port>`) et le recopie dans `.env` — jamais de conflit `bind: address already in use`.
- Sans service actif, il teste chaque port (bind Node sur toutes les interfaces, comme rootlessport) et itère vers le haut (+100) jusqu'au premier libre, puis réécrit `.env`.
- Si un port change, seules les lignes de ports concernées sont réécrites dans `.env`, puis `sync-urls.sh` patch les URL dérivées par segment `:port` (vos domaines, ex. `https://guuv.fr`, sont conservés) ; sinon `.env` est inchangé.
- Les ports déjà retenus pour un autre service sont exclus (anti-collision `API_PORT`/`HARVESTER_PORT`).
- Relancer `./start.sh` est idempotent : les ports des services actifs sont conservés.
- `compose_host_port` parse en bash pur (`while read`) : jamais de `| head` sous `set -euo pipefail` (SIGPIPE, piège #30).

## CI locale (sans Docker/Podman)

```bash
npm run ci:local        # bash -n + npm ci + typecheck + tests unitaires + lint + CLI + SDK
```

L'intégration PostgreSQL et l'e2e Playwright nécessitent un moteur de conteneurs (`compose.test.yaml`) ou la CI GitHub, qui upload désormais les artifacts e2e (`test-results/` avec `error-context.md`, `playwright-report/`, `e2e-logs/`).

## Exécution directe

```bash
bash scripts/ensure-dependencies.sh
bash scripts/prepare-environment.sh
bash scripts/select-ports.sh    # nécessite un .env à la racine
```

> Chaque script respecte la limite de 100 lignes et ne contient qu'une responsabilité.
