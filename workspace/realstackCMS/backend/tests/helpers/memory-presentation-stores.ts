import { randomUUID } from 'node:crypto'
import { ApiError } from '../../src/lib/errors.js'
import type { CardStore, CardInput } from '../../src/cms/cards/card-repo.js'
import type { CardTemplate } from '../../src/cms/cards/card.types.js'
import type { ViewStore } from '../../src/cms/views/view-repo.js'
import type { ViewConfig, ViewInput } from '../../src/cms/views/view.types.js'
import type { AliasRow, AliasStore, Page, PageInput, PageStore } from '../../src/cms/pages/page-repo.js'

/** Stores m\u00e9moire pour card-templates, vues, pages et alias (tests sans r\u00e9seau). */
export function createMemoryPresentationStores() {
  const cards = new Map<string, CardTemplate>()
  const views = new Map<string, ViewConfig>()
  const pages = new Map<string, Page>()
  const aliases = new Map<string, AliasRow>()
  const key = (siteId: string, uid: string) => `${siteId}:${uid}`

  const cardStore: CardStore = {
    listBySite: async (siteId) => [...cards.values()].filter((c) => c.siteId === siteId),
    findByUid: async (siteId, uid) => cards.get(key(siteId, uid)) ?? null,
    upsert: async (siteId, input: CardInput) => {
      const k = key(siteId, input.uid)
      const existing = cards.get(k)
      const card: CardTemplate = {
        id: existing?.id ?? randomUUID(),
        siteId,
        uid: input.uid,
        name: input.name,
        entityUid: input.entityUid,
        defaultDepth: input.defaultDepth ?? 2,
        layoutVariant: input.layoutVariant ?? 'stack',
        slots: input.slots ?? {},
        styleConfig: input.styleConfig ?? {},
        interactionConfig: input.interactionConfig ?? {},
        version: existing ? existing.version + 1 : 1,
      }
      cards.set(k, card)
      return card
    },
    softDelete: async (siteId, uid) => {
      if (!cards.delete(key(siteId, uid))) throw new ApiError(404, 'CARD_NOT_FOUND', 'Carte introuvable.')
    },
  }

  const viewStore: ViewStore = {
    listBySite: async (siteId) => [...views.values()].filter((v) => v.siteId === siteId),
    findByUid: async (siteId, uid) => views.get(key(siteId, uid)) ?? null,
    upsert: async (siteId, input: ViewInput) => {
      const k = key(siteId, input.uid)
      const view: ViewConfig = {
        id: views.get(k)?.id ?? randomUUID(),
        siteId,
        uid: input.uid,
        name: input.name,
        entityUid: input.entityUid,
        queryConfig: input.queryConfig ?? {},
        exposedFilters: input.exposedFilters ?? [],
        displayMode: input.displayMode ?? 'grid',
        cardTemplateUid: input.cardTemplateUid,
        layoutConfig: input.layoutConfig ?? {},
        cacheTtlSec: input.cacheTtlSec ?? 60,
      }
      views.set(k, view)
      return view
    },
    softDelete: async (siteId, uid) => {
      if (!views.delete(key(siteId, uid))) throw new ApiError(404, 'VIEW_NOT_FOUND', 'Vue introuvable.')
    },
  }

  const pageStore: PageStore = {
    listBySite: async (siteId) => [...pages.values()].filter((p) => p.siteId === siteId),
    findPublishedByPath: async (siteId, path, locale) =>
      [...pages.values()].find((p) => p.siteId === siteId && p.path === path && p.locale === locale && p.status === 'published') ?? null,
    findById: async (id) => [...pages.values()].find((p) => p.id === id) ?? null,
    upsert: async (siteId, id, input: PageInput) => {
      const page: Page = {
        id: id ?? randomUUID(),
        siteId,
        slug: input.slug,
        path: input.path,
        title: input.title,
        pageKind: input.pageKind ?? 'static',
        boundEntityUid: input.boundEntityUid ?? null,
        blocks: input.blocks ?? [],
        tree: input.tree,
        seo: input.seo ?? {},
        status: input.status ?? 'draft',
        locale: input.locale ?? 'fr',
        version: 1,
      }
      pages.set(page.id, page)
      return page
    },
    softDelete: async (siteId, id) => {
      const page = [...pages.values()].find((p) => p.siteId === siteId && p.id === id)
      if (!page) throw new ApiError(404, 'PAGE_NOT_FOUND', 'Page introuvable.')
      pages.delete(id)
    },
  }

  const aliasStore: AliasStore = {
    findBySource: async (siteId, sourcePath) => aliases.get(`${siteId}:${sourcePath}`) ?? null,
    create: async (input) => {
      aliases.set(`${input.siteId}:${input.sourcePath}`, {
        sourcePath: input.sourcePath,
        targetPath: input.targetPath,
        httpCode: input.httpCode ?? 301,
        entityDocId: input.entityDocId ?? null,
      })
    },
    listBySite: async (siteId) => [...aliases.values()].filter((a) => a.sourcePath && aliases.get(`${siteId}:${a.sourcePath}`) === a),
  }

  return { cards: cardStore, views: viewStore, pages: pageStore, aliases: aliasStore }
}
