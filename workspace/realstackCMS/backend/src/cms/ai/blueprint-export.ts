import type { SiteStore } from '../admin/site-store.js'
import type { EntityStore } from '../admin/entity-store.types.js'
import type { CardStore } from '../cards/card-repo.js'
import type { ViewStore } from '../views/view-repo.js'
import type { PageStore } from '../pages/page-repo.js'
import type { ComponentStore } from '../registry/component-store.js'
import { exportBlueprintComponents } from './blueprint-components.js'
import { cardToBlueprint, entityToBlueprint, pageToBlueprint, viewToBlueprint } from './blueprint-export-mappers.js'
import type { Blueprint } from './blueprint.schema.js'
import { exportCanvasBlueprint } from './blueprint-canvas.js'
import type { CanvasStore } from '../canvas/canvas-store.js'
import type { TaxonomyStore } from '../canvas/taxonomy-store.js'
import type { FormStore } from '../plugins/builtin/forms/forms-store.js'

export interface ExportDeps {
  sites: SiteStore
  entities: EntityStore
  cards: CardStore
  views: ViewStore
  pages: PageStore
  components?: ComponentStore
  canvas?: CanvasStore
  taxonomies?: TaxonomyStore
  forms?: FormStore
}

/** Exporte un site complet au format Blueprint canonique (Config-as-Code). */
export async function exportSite(deps: ExportDeps, siteId: string): Promise<Blueprint> {
  const site = await deps.sites.findById(siteId)
  if (!site) throw new Error('SITE_NOT_FOUND')
  const [entityTypes, cards, views, pages] = await Promise.all([
    deps.entities.listBySite(siteId),
    deps.cards.listBySite(siteId),
    deps.views.listBySite(siteId),
    deps.pages.listBySite(siteId),
  ])
  const out = {
    ...await exportCanvasBlueprint(deps, siteId),
    site: {
      slug: site.slug,
      name: site.name,
      domain: site.domain,
      defaultLocale: site.defaultLocale,
      locales: site.locales,
      themeTokens: site.themeTokens,
      siteVariables: site.siteVariables ?? {},
      navigation: site.navigation,
      seoDefaults: site.seoDefaults,
      status: site.status,
    },
    components: await exportBlueprintComponents(deps, siteId),
    entityTypes: entityTypes.map(entityToBlueprint),
    cardTemplates: cards.map(cardToBlueprint),
    views: views.map(viewToBlueprint),
    pages: pages.map(pageToBlueprint),
    seedDocuments: [],
    forms: deps.forms ? await deps.forms.listForms(siteId) : [],
  }
  return out as unknown as Blueprint
}
