import type { Hono } from 'hono'
import type { CmsPlugin, PluginContext } from '../../../../../../backend/src/cms/plugins/plugin.types.js'
import { enqueueHarvestJob } from '../../../../../../backend/src/lib/queue.js'
import { createHarvestRouter, type HarvestDeps } from './harvest.routes.js'
import { createLocationsRouter, type LocationsDeps } from './locations.routes.js'
import { findLocationWithFreshness, queryLocations } from './locations-repo.js'

export type { HarvestDeps, LocationsDeps }

export const LEGACY_HARVEST_QUEUE = 'legacy-harvest'

/**
 * Plugin `legacy-harvester` (exemple full-stack, D15) : isole les routes métier historiques
 * (`/api/locations*`, `POST /api/harvest/:adapter`) hors du noyau CMS, plus un onglet Studio,
 * un outil MCP et un worker déclarés via l'API plugin.
 * Activer via `ENABLED_PLUGINS=path:./examples/locations-harvester/backend/src/plugins/legacy-harvester/index.ts`.
 */
export function legacyHarvesterPlugin(
  _ctx: PluginContext,
  deps: { locations?: LocationsDeps; harvest?: HarvestDeps } = {}
): CmsPlugin {
  return {
    name: 'legacy-harvester',
    version: '1.0.0',
    registerRoutes(app: Hono) {
      app.route('/', createLocationsRouter(deps.locations ?? { queryLocations, findLocationWithFreshness }))
      app.route('/', createHarvestRouter(deps.harvest ?? { enqueue: enqueueHarvestJob }))
    },
    registerMcpTools(addTool) {
      addTool({
        name: 'legacy_locations_query',
        description: 'Requête les lieux harvestés (plugin legacy-harvester).',
        inputSchema: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } } },
        handler: async (args) => ({ items: queryLocations(String(args.q ?? ''), Number(args.limit ?? 20)) }),
      })
    },
    registerStudioSlots(addSlot) {
      addSlot({ area: 'tab', name: 'legacy-locations', label: 'Lieux (legacy)', component: 'LegacyLocationsTab', route: '/studio/[siteSlug]/plugin/legacy-locations' })
    },
    registerWorkers(addWorker) {
      addWorker({
        queue: LEGACY_HARVEST_QUEUE,
        name: 'harvest',
        concurrency: 2,
        handler: async () => {
          /* le vrai traitement reste côté harvester (jobs harvest-*) ; ici: no-op traçable */
        },
      })
    },
  }
}

/** Convention de chargement `path:` : default export = factory (ctx) => CmsPlugin. */
export default function legacyHarvesterPluginDefault(ctx: PluginContext): CmsPlugin {
  return legacyHarvesterPlugin(ctx)
}
