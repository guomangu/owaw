import { Hono } from 'hono'
import type { Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { SchemaRegistry } from '../cms/registry/schema-registry.js'
import type { CardStore } from '../cms/cards/card-repo.js'
import type { ViewStore } from '../cms/views/view-repo.js'
import type { PageStore } from '../cms/pages/page-repo.js'
import { createAdminCardsRouter, type AdminCardsDeps } from './cms-admin-cards.js'
import { createAdminViewsPagesRouter, type AdminViewsPagesDeps } from './cms-admin-views-pages.js'

export interface PresentationDeps extends AdminCardsDeps, AdminViewsPagesDeps {
  authorizer?: Authorizer
}

/** Monte les routeurs admin de pr\u00e9sentation (cartes, vues, pages). */
export function createAdminPresentationRouter(deps: PresentationDeps): Hono {
  const router = new Hono()
  const cardsDeps: AdminCardsDeps = { sites: deps.sites, cards: deps.cards, registry: deps.registry, authorizer: deps.authorizer }
  const viewsPagesDeps: AdminViewsPagesDeps = { sites: deps.sites, views: deps.views, pages: deps.pages, authorizer: deps.authorizer }
  router.route('/', createAdminCardsRouter(cardsDeps))
  router.route('/', createAdminViewsPagesRouter(viewsPagesDeps))
  return router
}

export type { SiteStore, SchemaRegistry, CardStore, ViewStore, PageStore }
