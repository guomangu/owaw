import { createHash } from 'node:crypto'
import { ApiError } from '../../lib/errors.js'
import type { SiteStore } from '../admin/site-store.js'
import type { SchemaRegistry } from '../registry/schema-registry.js'
import type { CardStore } from '../cards/card-repo.js'
import { extractPopulateFromCard } from '../cards/card-populate.js'
import type { ViewStore } from '../views/view-repo.js'
import { executeView } from '../views/view-executor.js'
import type { DocumentServiceApi } from '../documents/document-service.js'
import type { AliasStore, Page, PageStore } from './page-repo.js'
import { matchPage, normalizePath } from './route-matcher.js'
import type { DocumentEnvelope, DocumentPage } from '../documents/document.types.js'
import type { SiteDef } from '../registry/registry.types.js'
import type { CardTemplate } from '../cards/card.types.js'
import type { CanvasStore } from '../canvas/canvas-store.js'
import { renderPageCanvas } from '../canvas/page-canvas-render.js'

export interface RenderDeps {
  sites: SiteStore
  pages: PageStore
  aliases: AliasStore
  views: ViewStore
  cards: CardStore
  registry: SchemaRegistry
  documents: (siteId: string, entityUid: string) => DocumentServiceApi
  canvas?: CanvasStore
}

export interface RenderedPage {
  site: SiteDef
  path: string
  page: Page | null
  entity: DocumentEnvelope | null
  routeParams: Record<string, string>
  views: Awaited<ReturnType<ViewStore['listBySite']>>
  viewsData: Record<string, DocumentPage>
  cardTemplates: CardTemplate[]
  seo: Record<string, unknown>
  etag: string
  resolvedTree?: Awaited<ReturnType<typeof renderPageCanvas>>['resolvedTree']
  globalRegions?: Awaited<ReturnType<typeof renderPageCanvas>>['globalRegions']
  breadcrumbs?: Awaited<ReturnType<typeof renderPageCanvas>>['breadcrumbs']
}

export interface RenderRedirect {
  redirect: { targetPath: string; httpCode: number }
  etag: string
}

/** R\u00e9sout un chemin public : alias 301, page (statique/param\u00e9tr\u00e9e), entity_detail, vues hydrat\u00e9es. */
export async function resolvePath(deps: RenderDeps, siteSlug: string, rawPath: string, locale = 'fr', releaseId?: string): Promise<RenderedPage | RenderRedirect> {
  const site = await deps.sites.findBySlug(siteSlug)
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', `Site "${siteSlug}" introuvable.`)
  const path = normalizePath(rawPath)
  const alias = await deps.aliases.findBySource(site.id, path)
  if (alias) {
    return { redirect: { targetPath: alias.targetPath, httpCode: alias.httpCode }, etag: '' }
  }
  const allPages = (await deps.pages.listBySite(site.id)).filter((p) => p.status === 'published' && p.locale === locale)
  const matched = matchPage(allPages, path)
  const page = matched?.page ?? null
  const routeParams = matched?.params ?? {}
  let entity: DocumentEnvelope | null = null
  if (page?.pageKind === 'entity_detail' && page.boundEntityUid) {
    const slug = routeParams.slug ?? routeParams.id ?? page.slug
    entity = await deps.documents(site.id, page.boundEntityUid).findOne(slug, { status: 'published', releaseId })
  }
  const viewsData: Record<string, DocumentPage> = {}
  const allViews = await deps.views.listBySite(site.id)
  const allCards = await deps.cards.listBySite(site.id)
  const cardsByUid = new Map(allCards.map((c) => [c.uid, c]))
  for (const block of page?.blocks ?? []) {
    if (block.type !== 'view' || !block.viewUid) continue
    const view = allViews.find((v) => v.uid === block.viewUid)
    if (!view) continue
    const populate = extractPopulateFromCard(view.cardTemplateUid, cardsByUid)
    viewsData[view.uid] = await executeView({ ...view, queryConfig: { ...view.queryConfig, populate } }, {}, deps.documents(site.id, view.entityUid))
  }
  const entityUids = new Set<string>(allViews.map((v) => v.entityUid))
  if (page?.boundEntityUid) entityUids.add(page.boundEntityUid)
  const cardTemplates = allCards.filter((c) => entityUids.has(c.entityUid))
  const seo = { title: page?.title ?? site.name, ...(site.seoDefaults ?? {}), ...(page?.seo ?? {}) }
  const canvas = deps.canvas ? await renderPageCanvas({ store: deps.canvas, siteId: site.id, siteSlug: site.slug, tree: page?.tree, path, routeParams, entity: entity as never, views: deps.views, registry: deps.registry, docs: (uid) => deps.documents(site.id, uid) }) : undefined
  const body = { site: site.slug, path, page: page?.id ?? null, entity: entity?.id ?? null, views: Object.keys(viewsData) }
  const etag = `"${createHash('sha1').update(JSON.stringify(body)).digest('hex')}"`
  return { site, path, page, entity, routeParams, views: allViews, viewsData, cardTemplates, seo, etag, ...canvas }
}
