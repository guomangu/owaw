import { Hono } from 'hono'
import { allowAllAuthorizer, hasScope, tryAuthorize, type Authorizer } from '../cms/auth/authorizer.js'
import { assertFieldsWritable } from '../cms/auth/field-row-rules.js'
import { applyActorRules } from './cms-documents-rules.js'
import type { createDocumentService } from '../cms/documents/document-service.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import { ApiError } from '../lib/errors.js'
import type { DocumentQuery } from '../cms/documents/document.types.js'
import { PublishBodySchema, QueryBodySchema, WriteBodySchema, parseJsonParam, queryFromSearch } from '../cms/documents/query-codec.js'
import type { SchemaRegistry } from '../cms/registry/schema-registry.js'
import { redactPublicDocument, redactPublicPage } from '../cms/documents/document-public-redaction.js'
import { createCmsDocumentsReactRouter } from './cms-documents-react.js'; import { attachExtractedHashtags } from '../cms/events/tag-extractor.js'
import { indexMentionNotifications, type NotificationStore } from '../cms/events/notification-store.js'
export interface CmsDocumentsDeps {
  sites: SiteStore
  service: ReturnType<typeof createDocumentService>
  authorizer?: Authorizer
  registry?: SchemaRegistry
  tagCache?: import('../cms/cache/tag-cache.js').TagCache
  events?: import('../cms/events/event-bus.js').EventBus; notifications?: NotificationStore
}
/** API contenu Strapi-like : /api/v1/cms/:siteSlug/:entityUid*. */
export function createCmsDocumentsRouter(deps: CmsDocumentsDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const base = '/api/v1/cms/:siteSlug/:entityUid'
  async function siteId(c: { req: { param: (k: string) => string } }): Promise<string> {
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return site.id
  }
  async function redact(site: string, uid: string, actor: Awaited<ReturnType<typeof tryAuthorize>>, value: any) {
    if (!deps.registry || (actor && hasScope(actor, 'schema:write'))) return value
    const entity = await deps.registry.entity(site, uid)
    return Array.isArray(value.items) ? redactPublicPage(value, entity) : redactPublicDocument(value, entity)
  }
  router.get(base, async (c) => {
    const sid = await siteId(c)
    const query = queryFromSearch(c)
    const actor = query.status === 'all' ? await auth.authorize(c, 'content:read') : await tryAuthorize(auth, c, 'content:read')
    const page = await deps.service.documents(sid, c.req.param('entityUid')).findMany(query)
    return c.json(applyActorRules(await redact(sid, c.req.param('entityUid'), actor, page), actor))
  })
  router.post(`${base}/query`, async (c) => {
    const sid = await siteId(c)
    const query = QueryBodySchema.parse(await c.req.json().catch(() => ({})))
    const actor = query.status === 'all' ? await auth.authorize(c, 'content:read') : await tryAuthorize(auth, c, 'content:read')
    const page = await deps.service.documents(sid, c.req.param('entityUid')).findMany(query as DocumentQuery)
    return c.json(applyActorRules(await redact(sid, c.req.param('entityUid'), actor, page), actor))
  })
  router.get(`${base}/:idOrSlug`, async (c) => {
    const sid = await siteId(c)
    const actor = await tryAuthorize(auth, c, 'content:read')
    const found = await deps.service
      .documents(sid, c.req.param('entityUid'))
      .findOne(c.req.param('idOrSlug'), { populate: parseJsonParam(c.req.query('populate'), 'populate') })
    if (!found) throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document introuvable.')
    return c.json(await redact(sid, c.req.param('entityUid'), actor, found))
  })
  router.post(base, async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const sid = await siteId(c)
    const body = WriteBodySchema.parse(await c.req.json().catch(() => ({}))); body.data = attachExtractedHashtags(body.data)
    assertFieldsWritable(Object.keys((body as { data?: Record<string, unknown> }).data ?? {}), actor.fieldRules)
    const created = await deps.service.documents(sid, c.req.param('entityUid')).create(body, actor); await indexMentionNotifications(deps.notifications, deps.events, { siteId: sid, entityUid: c.req.param('entityUid'), documentId: created.id, content: body.data }); return c.json(created, 201)
  })
  router.patch(`${base}/:id`, async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const sid = await siteId(c)
    const body = WriteBodySchema.parse(await c.req.json().catch(() => ({}))); body.data = attachExtractedHashtags(body.data)
    assertFieldsWritable(Object.keys((body as { data?: Record<string, unknown> }).data ?? {}), actor.fieldRules)
    return c.json(await deps.service.documents(sid, c.req.param('entityUid')).update(c.req.param('id'), body, actor))
  })
  router.delete(`${base}/:id`, async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const sid = await siteId(c)
    return c.json(await deps.service.documents(sid, c.req.param('entityUid')).delete(c.req.param('id'), actor))
  })
  router.post(`${base}/:id/publish`, async (c) => {
    const actor = await auth.authorize(c, 'content:publish')
    const sid = await siteId(c)
    const body = PublishBodySchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.service.documents(sid, c.req.param('entityUid')).publish(c.req.param('id'), body, actor))
  })
  router.get(`${base}/:id/revisions`, async (c) => {
    await auth.authorize(c, 'content:read')
    const sid = await siteId(c)
    const requested = c.req.query('limit') ? Number(c.req.query('limit')) : undefined, limit = requested === undefined ? undefined : Math.max(1, Math.min(200, Math.trunc(Number.isFinite(requested) ? requested : 50)))
    return c.json({ items: await deps.service.documents(sid, c.req.param('entityUid')).listRevisions(c.req.param('id'), limit) })
  })
  router.post(`${base}/:id/revisions/:version/rollback`, async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const sid = await siteId(c)
    const version = Number(c.req.param('version'))
    if (!Number.isInteger(version) || version < 1) throw new ApiError(400, 'INVALID_VERSION', 'Version invalide.')
    return c.json(await deps.service.documents(sid, c.req.param('entityUid')).rollbackRevision(c.req.param('id'), version, actor))
  })
  router.route('/', createCmsDocumentsReactRouter(deps))
  return router
}
