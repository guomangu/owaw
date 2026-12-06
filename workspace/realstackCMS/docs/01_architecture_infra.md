# 01 — Architecture, Stack Technique & Infrastructure

> **Chapitre 1** | **Statut :** `[IMPL]` Référence | **Maj :** 2026-12-01
> **Dépend de :** [00_sommaire.md](./00_sommaire.md)

## 1. Stack technologique réelle (versions `package.json` / `compose.yaml`)

| Couche | Technologie & version | Rôle | Dossier / Service |
| :--- | :--- | :--- | :--- |
| **Frontend** | Expo `~57`, React `19.2`, RN `0.86`, Expo Router `~57`, RN Web `0.21` | Web SPA/SSR, Android, iOS (1 codebase) | `frontend/` |
| **Backend API** | Hono `^4.13`, `@hono/node-server`, Zod `^4.6`, TS `^7.0` | API typée, lecture locale, push jobs | `backend/` (`:3000`) |
| **ORM / SQL** | Drizzle ORM `^0.45`, `postgres` (postgres.js `^4.0`) | Schéma unique partagé, migrations SQL | `backend/src/db/` |
| **Harvester** | Node 20+, BullMQ `^5.81`, Zod `^4.6`, Drizzle | Ingestion async, rate-limit, ACL, upsert | `harvester/` (`:3001`) |
| **Broker / Queues** | Redis `7-alpine` (`appendonly yes`) | Files par source, débits, déduplication | service `redis` (`:6379`) |
| **Base / Spatial** | PostgreSQL `16` + PostGIS `3.4` (`postgis/postgis:16-3.4`) | Données métier, cache brut, WGS 84 (4326) | service `database` (`:5432`) |
| **Orchestration** | Podman 5+ rootless (Fedora 44) / Docker Compose | Conteneurs portables, SELinux `:z` | `compose.yaml`, `start.sh` |

## 2. Invariants d'architecture

1. **Souveraineté des données :** zéro donnée centrale créée localement ; uniquement assemblage/normalisation de sources externes identifiées par `(source, external_id)`. Création locale autorisée uniquement pour les données secondaires (comptes, discussions, messages, préférences, paniers).
2. **Local-First :** PostgreSQL local = source de vérité primaire ; le réseau ne sert qu'à compléter ou rafraîchir.
3. **Asynchrone par défaut :** aucun appel externe synchrone dans une requête Hono ; l'API sert le cache ou retourne `202 Accepted` après push Redis.
4. **Idempotence :** toute écriture passe par `INSERT ... ON CONFLICT DO UPDATE` ; tout job rejoué = zéro doublon.
5. **Dégradation gracieuse :** si une API externe tombe, servir le cache local + état explicite, jamais d'écran blanc.
6. **Portabilité autonome :** un seul dossier autonome, `./start.sh` sans option, aucune dépendance globale manuelle.

## 3. Flux système global

```mermaid
flowchart LR
  UI[Expo Web/iOS/Android] --> API[Backend Hono :3000]
  API -->|lecture locale| DB[(PostgreSQL 16 + PostGIS)]
  API -->|202 + jobId SHA1| Redis[(Redis 7 AOF)]
  Redis -->|rate-limit par source| Worker[Harvester :3001]
  Worker -->|fetchJson + Zod ACL| Ext[API Externes]
  Worker -->|tx: cache brut + upsert WGS84| DB
  Worker -->|jobs enfants| Redis
```

## 4. Bootstrap & Lancement (`./start.sh` — tout est automatique et détaché)

- **Règle stricte :** `./start.sh` refuse tout argument (`$# -eq 0`). Arrêt propre : `./stop.sh` (aucune option non plus). **Zéro sortie silencieuse :** `trap ERR` logue `ligne $LINENO : $BASH_COMMAND` de toute commande en échec (pièges #30/#31 : pas de pipeline `| head` sous `set -euo pipefail`, et jamais de `A && B` en dernière commande d'une fonction — `if` explicite à la place). start.sh simulé de bout en bout en local (faux podman-compose) : exit 0.
- **Séquence :**
  1. `scripts/git-update.sh` : `git pull --ff-only` si le dépôt est propre (ignoré avec avertissement si modifications locales, hors-ligne ou divergence) — le projet est à jour à chaque lancement.
  2. `scripts/ensure-dependencies.sh` : vérifie `curl`, moteur Compose (`podman-compose` / `podman compose` / `docker compose` / `docker-compose`), Node ≥ 20, `npm`/`npx`. Installe les manquants via `dnf` (`nodejs`/`nodejs22`/`nodejs20`), `apt-get`, `pacman` ou `zypper`.
     - Élévation de privilèges testée dans l'ordre : `root` → `sudo -n` → `sudo` interactif (si TTY) → `pkexec` (si GUI) → `doas`.
  3. `scripts/prepare-environment.sh` (`load_env`) : copie `.env.example` → `.env` (ou génère un `.env` minimal, `chmod 600`), reconstruit `DATABASE_URL` si vide, génère `AUTH_SECRET` / `CMS_BOOTSTRAP_ADMIN_TOKEN` si vides, crée `data/postgres`, `data/redis`, `data/media`.
  4. `scripts/compose-lib.sh` (`detect_compose`) : `COMPOSE_CMD` → `podman-compose` → `podman compose` → `docker compose` → `docker-compose`. Vérifie `podman info`.
  5. `scripts/select-ports.sh` (**ports dynamiques**, appelé à chaque lancement) : pour `database`/`redis`/`backend`, conserve d'abord le port hôte **réellement réservé** par le service s'il est actif (lu via `compose port <svc> <port>` — évite tout conflit `rootlessport ... bind: address already in use` quand le `.env` a été régénéré) ; sinon itère depuis le port du `.env` (`PORT` 8081, `API_PORT` 3000, `DB_PORT` 5432, `REDIS_PORT` 6379, `HARVESTER_PORT` 3001, `CADDY_HTTP_PORT` 80, `CADDY_HTTPS_PORT` 443 — y compris 80/443, souvent occupés sur un poste de dev) jusqu'au premier port libre (bind test Node sur toutes les interfaces, comme rootlessport, plage +100). `PORT` est conservé si le serveur web (`.logs/web.pid`) tourne. `ensure_cors_localhost` ajoute `http://localhost:$PORT` / `http://127.0.0.1:$PORT` à `CORS_ORIGINS` à chaque run s'il manque (idempotent, sans jamais supprimer vos origines). Toute modification de port réécrit **uniquement les lignes de ports changés** dans `.env` (le fichier n'est jamais réinitialisé) et appelle `scripts/sync-urls.sh` : `EXPO_PUBLIC_API_URL`, `CORS_ORIGINS` et `OIDC_REDIRECT_URI` sont **patchées par segment `:port`** (ex. `http://localhost:3000,https://api.guuv.fr` → `http://localhost:3001,https://api.guuv.fr`) — les domaines personnalisés sont conservés ; les ports déjà retenus pour un autre service sont exclus (anti-collision `API_PORT` ≠ `HARVESTER_PORT`).
  6. `prepare_frontend` : régénère `frontend/.env` filtré (`EXPO_PUBLIC_*` + `PORT`) avec les ports retenus, `npm ci` frontend si `node_modules` manque ou `package*.json` a changé.
  7. `compose build` (progression visible, cache moteur ; ~1 min la première fois) puis `compose up -d` : services **détachés** avec `restart: always` (usage long terme, le terminal est libéré). `depends_on: service_started` (jamais `service_healthy` : `podman wait --condition=healthy` peut bloquer indéfiniment — piège #27) ; l'ordre réel est assuré par `restart: always`. Attentes avec progression (`scripts/wait-up.sh`) : `wait_port_open $DB_PORT` (120 s) → `wait_port_open $REDIS_PORT` (60 s) → `wait_api_health` sur `GET 127.0.0.1:$API_PORT/health` (`"status":"ok"`, 2 s, max `API_HEALTH_TIMEOUT=300` s) + vérifie que `harvester` n'est pas `exited/dead/created` (sinon affiche `ps` + 40 lignes de logs). **Ctrl-C pendant le démarrage :** `trap INT TERM` explique que les services déjà lancés continuent (`restart: always`) — relancer `./start.sh` termine (idempotent).
  8. **Site web uniquement** (pas de Metro, pas de build Android/iOS) : `npm run build -w frontend` (`expo export` → `frontend/dist`, ignoré si à jour — **rebuild aussi si `.env` / `frontend/.env` a changé**, car `EXPO_PUBLIC_API_URL` est baké dans le bundle), puis serveur statique en arrière-plan `RS_API_BASE_URL=${EXPO_PUBLIC_API_URL:-http://localhost:$API_PORT} STATIC_PORT=$PORT setsid nohup node scripts/serve-static.mjs` (injection runtime de l'URL API dans le HTML servi : l'export statique n'inline pas `EXPO_PUBLIC_API_URL`, piège #29) (PID `.logs/web.pid`, journaux `.logs/web.log`, clean URLs + fallback SPA), attente `wait_web` → site sur `http://localhost:$PORT`, Studio sur `/login`.
  9. **Arrêt :** `./stop.sh` → `compose down` + `kill` du groupe du serveur web (`-$pid`).

## 5. Règles Compose, SELinux & Podman Rootless

- **Images qualifiées :** préfixe `docker.io/...` partout, y compris `infra/postgres/Dockerfile` (`docker.io/library/postgres:16-bookworm`) — un nom court déclenche le prompt interactif « Please select an image » de podman, qui bloque `start.sh` (piège #26).
- **Builds natifs sur alpine :** `backend/Dockerfile` installe `python3 make g++` (`argon2` n'a pas de prebuild musl ; `sharp` en a).
- **SELinux :** tout bind mount utilise `:z` (ou `:ro,z` en lecture seule).
- **Protection `node_modules` :** volumes nommés `backend_node_modules` et `harvester_node_modules` montés sur `/app/node_modules` + `docker-entrypoint.sh` avec hash `.deps-hash` (évite que le bind du code masque les binaires `tsx` de l'image).
- **Montage sélectif `harvester` :** ne JAMAIS monter `./harvester:/app:z` (casserait le symlink local `shared-db -> ../backend/src/db` sous `crun`). `compose.yaml` monte sélectivement `src`, `package*.json`, `tsconfig.json`, `docker-entrypoint.sh` + `./backend/src/db:/app/shared-db:ro,z`.
- **Healthchecks :** `database` (`pg_isready`), `redis` (`redis-cli ping`), `backend` (`GET /health`), `harvester` (`GET /health`) — informatifs (`compose ps`) ; le démarrage n'y dépend PAS (`service_started`, piège #27), les vraies sondes sont dans `scripts/wait-up.sh`.
- **Podman rootless (persistance `./data/postgres` et `./data/redis`) :** fichiers détenus par l'UID mappé du conteneur → utiliser `podman unshare`, **jamais** `sudo chown` :
  ```bash
  podman unshare ls -l data/postgres
  podman unshare rm -rf data/postgres      # reset destructif (après compose down)
  podman-compose exec -T database pg_dump -U postgres -d universal_db -Fc > backup.dump
  podman-compose exec -T database pg_restore -U postgres -d universal_db --clean --if-exists < backup.dump
  ```

## 6. Variables d'environnement (`.env`)

| Variable | Portée | Rôle | Défaut |
| :--- | :--- | :--- | :--- |
| `API_PORT` | Backend / start.sh | Port HTTP Hono | `3000` |
| `NODE_ENV` | Backend / Harvester | Environnement Node | `development` |
| `CORS_ORIGINS` | Backend | Origines autorisées (CSV ou `*`) | `http://localhost:8081` |
| `AUTH_SECRET` | Backend | Secret session (auto-généré si vide) | aléatoire 64 hex |
| `POSTGRES_USER` / `PASSWORD` / `DB` | DB | Identifiants PostgreSQL | `postgres` / `postgres_password` / `universal_db` |
| `DB_PORT` / `DATABASE_URL` | DB / Backend / Harvester | Port & URI PostgreSQL interne | `5432` / `postgres://...@database:5432/...` |
| `REDIS_PORT` / `REDIS_URL` | Redis / Backend / Harvester | Port & URI Redis | `6379` / `redis://redis:6379` |
| `HARVESTER_PORT` | Harvester | Port sonde `/health` | `3001` |
| `HARVESTER_DB_POOL` | Harvester | Taille pool `postgres.js` | `5` |
| `HARVESTER_ENABLE_EXAMPLE` | Harvester | Active adaptateurs démo (`1`/`0`) | `0` |
| `HARVESTER_EXAMPLE_URL` | Harvester | Base URL API de démo | vide |
| `API_HEALTH_TIMEOUT` | `start.sh` | Timeout attente `/health` (s) | `300` |
| `COMPOSE_CMD` | `start.sh` | Force le binaire Compose | auto-détecté |
| `PORT` | **Public** (`frontend/.env`) | Port du site web statique servi par `start.sh` | `8081` |
| `CADDY_HTTP_PORT` / `CADDY_HTTPS_PORT` | Edge Caddy (hôte) | Ports 80/443 dynamiques (souvent occupés) | `80` / `443` |
| `EXPO_PUBLIC_API_URL` | **Public** (`frontend/.env`) | URL API (Android mappe `localhost` → `10.0.2.2`) | `http://localhost:3000` |

> **Sécurité :** seules `EXPO_PUBLIC_*` et `PORT` passent dans `frontend/.env`. Jamais de secret serveur dans `EXPO_PUBLIC_*`.

> **Ports dynamiques :** les valeurs du `.env` sont des ports de **départ** ; `./start.sh` conserve d'abord les ports réellement réservés par les services actifs (`compose port`), sinon itère vers le haut (+100, hors ports déjà retenus) jusqu'au premier port libre. Le `.env` n'est jamais réinitialisé ; seules les lignes de ports changés sont réécrites et les URL dérivées sont patchées par segment `:port` (`scripts/sync-urls.sh`).

## 7. Build mobile (EAS & Bare)

- **Cloud (recommandé, requis pour iOS sous Linux) :**
  - Android APK preview : `eas build --platform android --profile preview`
  - Android AAB Play Store : `eas build --platform android --profile production`
  - iOS simulateur / App Store : `eas build --platform ios --profile preview-simulator` | `--profile production`
- **Local (Bare) :** `npx expo prebuild --clean` puis `cd android && ./gradlew assembleRelease` (ou `bundleRelease`).
