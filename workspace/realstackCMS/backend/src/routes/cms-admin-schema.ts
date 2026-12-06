import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import {
  EntityTypeInputSchema,
  EntityTypePatchSchema,
  FieldInputSchema,
  FieldPatchSchema,
} from '../cms/admin/admin-schemas.js'
import type { SchemaService } from '../cms/admin/schema-service.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import { ApiError } from '../lib/errors.js'
export interface AdminSchemaDeps {
  sites: SiteStore
  service: SchemaService
  events?: EventBus
  isSlugTaken?: (siteId: string, uid: string, slug: string) => Promise<boolean>
  authorizer?: Authorizer
}
async function resolveSite(deps: AdminSchemaDeps, c: { req: { param: (k: string) => string } }): Promise<string> {
  const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  return site.id
}
/** Routes d'administration du sch\u00e9ma : entity-types & champs (avec champ inverse auto). */
export function createAdminSchemaRouter(deps: AdminSchemaDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const base = '/api/v1/admin/sites/:siteSlug/entity-types'
  router.get(base, async (c) => {
    await auth.authorize(c, 'schema:read')
    const siteId = await resolveSite(deps, c)
    return c.json({ items: await deps.service.listEntityTypes(siteId) })
  })
  router.post(base, async (c) => {
    await auth.authorize(c, 'schema:write')
    const siteId = await resolveSite(deps, c)
    const input = EntityTypeInputSchema.parse(await c.req.json().catch(() => ({})))
    const { fields, ...entityInput } = input
    const created = await deps.service.createEntity(siteId, entityInput, fields)
    await deps.events?.emit({ type: 'schema.updated', siteId, entityUid: created.uid, payload: { action: 'entity.create' } })
    return c.json(created, 201)
  })
  router.get(`${base}/:uid`, async (c) => {
    await auth.authorize(c, 'schema:read')
    const siteId = await resolveSite(deps, c)
    const found = await deps.service.entities.findByUid(siteId, c.req.param('uid'))
    if (!found) throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', 'Entit\u00e9 introuvable.')
    return c.json(found)
  })
  router.patch(`${base}/:uid`, async (c) => {
    await auth.authorize(c, 'schema:write')
    const siteId = await resolveSite(deps, c)
    const found = await deps.service.entities.findByUid(siteId, c.req.param('uid'))
    if (!found) throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', 'Entit\u00e9 introuvable.')
    const patch = EntityTypePatchSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.service.entities.update(found.id, patch))
  })
  router.delete(`${base}/:uid`, async (c) => {
    await auth.authorize(c, 'schema:write')
    const siteId = await resolveSite(deps, c)
    const found = await deps.service.entities.findByUid(siteId, c.req.param('uid'))
    if (!found) throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', 'Entit\u00e9 introuvable.')
    await deps.service.entities.softDelete(found.id)
    return c.json({ uid: found.uid, deleted: true })
  })
  router.post(`${base}/:uid/fields`, async (c) => {
    await auth.authorize(c, 'schema:write')
    const siteId = await resolveSite(deps, c)
    const input = FieldInputSchema.parse(await c.req.json().catch(() => ({})))
    const added = await deps.service.addField(siteId, c.req.param('uid'), input)
    await deps.events?.emit({ type: 'schema.updated', siteId, entityUid: c.req.param('uid'), payload: { action: 'field.add', field: input.name } })
    return c.json(added, 201)
  })
  router.patch(`${base}/:uid/fields/:fieldName`, async (c) => {
    await auth.authorize(c, 'schema:write')
    const siteId = await resolveSite(deps, c)
    const patch = FieldPatchSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.service.updateField(siteId, c.req.param('uid'), c.req.param('fieldName'), patch))
  })
  router.delete(`${base}/:uid/fields/:fieldName`, async (c) => {
    await auth.authorize(c, 'schema:write')
    const siteId = await resolveSite(deps, c)
    await deps.service.deleteField(siteId, c.req.param('uid'), c.req.param('fieldName'))
    await deps.events?.emit({ type: 'schema.updated', siteId, entityUid: c.req.param('uid'), payload: { action: 'field.delete', field: c.req.param('fieldName') } })
    return c.json({ field: c.req.param('fieldName'), deleted: true })
  })
  return router
}
