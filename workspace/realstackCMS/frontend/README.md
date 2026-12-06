# Frontend (React Native + Expo)

L'application frontend est conçue avec **Expo** et **React Native**. Une seule base de code produit :

- une **single page app Web** (React Native Web / Expo Router),
- une application **Android** native,
- une application **iOS** native (build EAS ou simulateur macOS).

## Lancement

Le plus simple est d'utiliser le script racine : `git pull` auto, dépendances auto-installées, **ports dynamiques** (itération depuis ceux du `.env` jusqu'au premier port libre), stack lancée en **arrière-plan** (`restart: always`, terminal libéré), puis le **site web uniquement** : export statique servi sur `http://localhost:8081` (aucune génération Android/iOS) :

```bash
./start.sh      # puis ouvrir http://localhost:8081  (Studio : http://localhost:8081/login)
./stop.sh       # arrêt propre (compose down + serveur web)
```

Le site servi est l'export statique `frontend/dist` (build `expo export`, ignoré si à jour), servi par `scripts/serve-static.mjs` (journaux `.logs/web.log`, PID `.logs/web.pid`).

## Production (conteneur `frontend`, derrière le Caddy edge)

`compose.prod.yaml` build le conteneur `frontend` (`frontend/Dockerfile` : `expo export` puis Caddy sur `/srv`). Deux points de vigilance :

- `frontend/Caddyfile` : `try_files {path} {path}.html {path}/index.html /index.html` — le `{path}.html` est **indispensable** (piège #32) : sinon `/login` reçoit `index.html` et le routeur client hydrate la route `/login` sur le HTML prerendu de `/` → erreur React #418 (hydration) dans la console.
- Pas d'injection runtime en prod (pas de `serve-static.mjs`) : l'URL API est bakée dans l'export au build via le build-arg `EXPO_PUBLIC_API_URL` (transmis par `compose.prod.yaml` depuis le `.env` racine).

## Lancement manuel (dev interactif, HMR)

```bash
npm ci
npx expo start -c --web --port 8081
```

## Environnement

- `frontend/.env` est généré et **régénéré à chaque lancement** par `start.sh` avec uniquement les variables `EXPO_PUBLIC_*` et `PORT` (ports retenus après sélection dynamique). Les secrets serveur (base de données, SMTP, clés API privées) ne sont jamais exposés au processus Expo.
- Le `.env` racine est la source de vérité : ajoutez-y les variables publiques avec le préfixe `EXPO_PUBLIC_`.
- La variable `EXPO_PUBLIC_API_URL` doit pointer vers l'API (`http://localhost:3000` en développement). En web statique (`./start.sh`), elle est injectée à l'exécution par `scripts/serve-static.mjs` (`RS_API_BASE_URL` → `window.__RS_ENV__`) car l'export statique n'inline pas les `EXPO_PUBLIC_*` — aucun rebuild nécessaire quand l'URL change.
- **Android** : dans l'émulateur, `localhost` désigne l'émulateur lui-même. Utiliser `http://10.0.2.2:3000` (ou l'IP LAN de la machine pour un appareil physique).
- **iOS / Web** : `http://localhost:3000` fonctionne.

## Dépendances

- Node.js 20+ (Node 22 recommandé).
- `npm ci` utilise `package-lock.json` pour une installation reproductible.
