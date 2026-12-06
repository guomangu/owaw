import { hashKey, type TagCache } from '../cache/tag-cache.js'
import type { EventBus } from '../events/event-bus.js'
import type { SchemaRegistry } from '../registry/schema-registry.js'
import { compileFilter } from './filter-compiler.js'
import { populateDocuments } from './populate-engine.js'
import { clampLimit, clampOffset, decodeCursor, parseSort, validateSort } from './sort-pagination.js'
import { filterCtx, popCtx, toEnvelope } from './document-context.js'
import { SYSTEM_FIELDS, type SiteDef } from '../registry/registry.types.js'
import { findByIdOrSlugWithFallback } from '../i18n/document-locale-fallback.js'
import type { RedirectStore } from '../seo/redirect-store.js'
import type { ComponentStore } from '../registry/component-store.js'
import type { ReleaseStore } from '../releases/release-store.js'
import type { WorkflowStore } from '../collaboration/workflow-store.js'
import { makeFindOne } from './document-find.js'
import { projectDocumentData } from './document-projection.js'
import type { DocumentStore } from './document-store.types.js'
import { createDocumentMutations, type DocumentMutations } from './document-mutations.js'
import type { DocumentEnvelope, DocumentPage, DocumentQuery } from './document.types.js'
export type { ActorContext, CreateDocumentInput, DocumentRevision, UpdateDocumentInput } from './document.types.js'

/** Puits optionnel pour les alias 301 (impl\u00e9ment\u00e9 en Phase 3). */
export interface AliasSink {
  create: (input: { siteId: string; sourcePath: string; targetPath: string; httpCode?: number; entityDocId?: string }) => Promise<void>
}

export interface DocumentServiceDeps {
  store: DocumentStore
  registry: SchemaRegistry
  tagCache?: TagCache
  aliases?: AliasSink
  enqueueScheduledPublish?: (docId: string, scheduledAt: Date) => Promise<void>
  enqueueScheduledTransition?: (docId: string, at: Date, action: 'publish' | 'unpublish') => Promise<void>
  events?: EventBus
  siteResolver?: (siteId: string) => Promise<SiteDef | null>
  redirects?: RedirectStore
  components?: ComponentStore
  releases?: ReleaseStore
  workflows?: WorkflowStore
}

export interface DocumentServiceApi extends DocumentMutations {
  kind: () => Promise<'collection' | 'single'>
  findMany: (query?: DocumentQuery) => Promise<DocumentPage>
  findOne: (idOrSlug: string, opts?: Pick<DocumentQuery, 'fields' | 'populate' | 'locale' | 'status' | 'releaseId'>) => Promise<DocumentEnvelope | null>
}

/** Fa\u00e7ade Strapi-like : `cms.documents(siteId, uid).findMany({...})`. */ export function createDocumentService(deps: DocumentServiceDeps) {
  const tagCache = deps.tagCache

  async function common(siteId: string, entityUid: string) {
    const entity = await deps.registry.entity(siteId, entityUid)
    const byUid = new Map((await deps.registry.getSchema(siteId)).entityTypes.map((e) => [e.uid, e]))
    return { entity, byUid }
  }

  function documents(siteId: string, entityUid: string): DocumentServiceApi {
    const mutations = createDocumentMutations(deps, siteId, entityUid, common)
    return {
      ...mutations,
      kind: async () => (await common(siteId, entityUid)).entity.kind,
      findMany: async (query = {}) => {
        const { entity, byUid } = await common(siteId, entityUid)
        const allowed = new Set([...SYSTEM_FIELDS, ...entity.fields.map((f) => f.name)])
        const ast = query.filters ? compileFilter(query.filters, filterCtx(entity, byUid)) : undefined
        const sort = parseSort(query.sort)
        validateSort(sort, allowed)
        const limit = clampLimit(query.limit)
        const offset = query.cursor ? decodeCursor(query.cursor) : clampOffset(query.offset)
        const status = query.status ?? 'published'
        const q = query.q?.trim().slice(0, 200)
        const cacheKey = hashKey('findMany', siteId, entityUid, { ast, sort, limit, offset, status, locale: query.locale, q, near: query.near, fields: query.fields })
        const cached = tagCache ? await tagCache.get<DocumentPage>(cacheKey) : null
        if (cached) return cached
        const { items, total } = await deps.store.queryDocuments({
          siteId,
          entityUid,
          status,
          locale: query.locale,
          ast,
          q,
          near: query.near,
          sort,
          limit,
          offset,
          fieldByName: new Map(entity.fields.map((f) => [f.name, f])),
        })
        const populated = await populateDocuments(items, query.populate, popCtx(entity, byUid, deps.store))
        const page: DocumentPage = { items: items.map((row) => ({ ...toEnvelope(row, populated.get(row.id) ?? {}), data: projectDocumentData(row.data, query.fields) })), total, limit, offset }
        if (tagCache) {
          await tagCache.set(cacheKey, page, { ttlSec: 60, tags: [`site:${siteId}`, `entity:${siteId}:${entityUid}`] })
        }
        return page
      },
      findOne: makeFindOne(deps, common, siteId, entityUid),
    }
  }

  return { documents }
}

