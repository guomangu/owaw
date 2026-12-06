# Exemple `locations-harvester` (projet vitrine)

Ancien contenu « legacy » du dépôt, déplacé ici pour garder le noyau CMS 100 % agnostique du domaine métier (plan d'audit D02, Phase 0).

## Contenu

- `backend/src/plugins/legacy-harvester/` : plugin Hono (`/api/locations*`, `POST /api/harvest/:adapter`) — à remonter via `ENABLED_PLUGINS` en pointant le registre de plugins vers ce dossier.
- `backend/tests/legacy-plugin.test.ts` : tests du plugin (hors suite `backend/tests/`).
- `frontend/src/components/location-card.tsx`, `harvest-bubble.tsx`, `frontend/src/hooks/use-locations.ts`, `frontend/src/lib/api-legacy.ts` : UI et appels API de la démo locations.

## Tables associées

`locations` et `external_api_cache` restent définies dans `backend/src/db/schema/legacy.ts` + migration `0001_initial.sql` car le **harvester** les consomme via le montage lecture seule `backend/src/db` (invariant du dépôt, `docs/02`). Elles ne sont plus exposées par le noyau sans le plugin ci-dessus.

## Réactivation (option)

```bash
ENABLED_PLUGINS=legacy-harvester  # + adaptez plugin-registry.ts pour résoudre le module depuis examples/
```
