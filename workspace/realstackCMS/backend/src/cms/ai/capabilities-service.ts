import { CARD_SLOTS, FIELD_WIDGETS } from '../cards/card.types.js'
import { DISPLAY_MODES } from '../views/view.types.js'
import { FILTER_OPERATORS } from '../documents/document.types.js'
import { FIELD_TYPES } from '../registry/registry.types.js'
import type { SiteStore } from '../admin/site-store.js'
import type { SchemaRegistry } from '../registry/schema-registry.js'
import type { CardStore } from '../cards/card-repo.js'
import type { ViewStore } from '../views/view-repo.js'
import type { PageStore } from '../pages/page-repo.js'
import { TRANSFORM_PRESETS } from '../media/media-transformer.js'

export interface CapabilitiesDeps {
  sites: SiteStore
  registry?: SchemaRegistry
  cards?: CardStore
  views?: ViewStore
  pages?: PageStore
}

/** Manifeste compact du AI Control Plane (\u22644 Ko sans site). */
export async function buildCapabilities(deps: CapabilitiesDeps, siteSlug?: string) {
  const sites = await deps.sites.listActive()
  const manifest: Record<string, unknown> = {
    protocolVersion: '1.0',
    fieldTypes: FIELD_TYPES,
    filterOperators: FILTER_OPERATORS,
    widgets: FIELD_WIDGETS,
    cardSlots: CARD_SLOTS,
    displayModes: DISPLAY_MODES,
    maxVisualCardDepth: 3,
    transformPresets: TRANSFORM_PRESETS,
    sites: sites.map((s) => ({ slug: s.slug, name: s.name, status: s.status })),
  }
  if (siteSlug && deps.registry && deps.cards && deps.views && deps.pages) {
    const site = sites.find((s) => s.slug === siteSlug)
    if (site) {
      const schema = await deps.registry.getSchema(site.id)
      manifest.site = {
        slug: site.slug,
        entityTypes: schema.entityTypes.map((e) => ({
          uid: e.uid,
          fields: e.fields.map((f) => ({ name: f.name, fieldType: f.fieldType, required: f.required })),
        })),
        cardTemplates: (await deps.cards.listBySite(site.id)).map((c) => ({ uid: c.uid, entityUid: c.entityUid })),
        views: (await deps.views.listBySite(site.id)).map((v) => ({ uid: v.uid, entityUid: v.entityUid, displayMode: v.displayMode })),
        pages: (await deps.pages.listBySite(site.id)).map((p) => ({ path: p.path, pageKind: p.pageKind })),
      }
    }
  }
  return manifest
}
