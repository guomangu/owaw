import { ApiError } from '../../lib/errors.js'
import type { SchemaLoader } from './entity-store.types.js'
import type { SiteStore } from './site-store.js'
import type { EntityStore } from './entity-store.types.js'

/** Charge le sch\u00e9ma complet d'un site (site + entit\u00e9s + leurs champs). */
export function createSchemaLoader(sites: SiteStore, entities: EntityStore): SchemaLoader {
  return async (siteId) => {
    const site = await sites.findById(siteId)
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return { site, entityTypes: await entities.listBySite(siteId) }
  }
}
