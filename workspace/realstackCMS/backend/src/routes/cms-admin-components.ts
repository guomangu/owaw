import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { ComponentStore } from '../cms/registry/component-store.js'
import { UID_REGEX } from '../cms/registry/registry.types.js'

const FieldSchema = z.object({
  name: z.string().trim().regex(UID_REGEX),
  label: z.string().trim().min(1).max(120),
  fieldType: z.string().min(1).max(40),
  required: z.boolean().default(false),
  validationRules: z.record(z.string(), z.unknown()).default({}),
  uiHints: z.record(z.string(), z.unknown()).default({}),
  position: z.number().int().min(0).default(0),
})

const ComponentInputSchema = z.object({
  uid: z.string().trim().regex(UID_REGEX),
  displayName: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  category: z.string().trim().min(1).max(80).default('default'),
  icon: z.string().trim().min(1).max(80).default('layers'),
  fields: z.array(FieldSchema).max(50).default([]),
})

const ComponentPatchSchema = ComponentInputSchema.partial().omit({ uid: true })

export interface AdminComponentsDeps {
  sites: SiteStore
  components: ComponentStore
  authorizer?: Authorizer
}

/** CRUD des composants réutilisables d'un site (champs `component`/`blocks`). */
export function createAdminComponentsRouter(deps: AdminComponentsDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  const siteOr404 = async (c: Context) => {
    const site = await deps.sites.findBySlug(c.req.param('siteSlug') as string)
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return site
  }

  router.get('/api/v1/admin/sites/:siteSlug/components', async (c) => {
    await auth.authorize(c, 'schema:read')
    return c.json({ items: await deps.components.listBySite((await siteOr404(c)).id) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/components', async (c) => {
    await auth.authorize(c, 'schema:write')
    const site = await siteOr404(c)
    const input = ComponentInputSchema.parse(await c.req.json().catch(() => ({})))
    if (await deps.components.findByUid(site.id, input.uid)) throw new ApiError(409, 'COMPONENT_CONFLICT', `Composant "${input.uid}" déjà existant.`)
    return c.json(await deps.components.create(site.id, input as never), 201)
  })

  router.patch('/api/v1/admin/sites/:siteSlug/components/:uid', async (c) => {
    await auth.authorize(c, 'schema:write')
    const site = await siteOr404(c)
    const patch = ComponentPatchSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.components.update(site.id, c.req.param('uid') as string, patch as never))
  })

  router.delete('/api/v1/admin/sites/:siteSlug/components/:uid', async (c) => {
    await auth.authorize(c, 'schema:write')
    const site = await siteOr404(c)
    await deps.components.delete(site.id, c.req.param('uid') as string)
    return c.json({ deleted: true })
  })

  return router
}
