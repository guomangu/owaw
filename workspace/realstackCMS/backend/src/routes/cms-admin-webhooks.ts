import { randomBytes } from 'node:crypto'
import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import { WebhookInputSchema, WebhookPatchSchema } from '../cms/webhooks/webhook.types.js'
import { assertPublicHttpUrl, type IpResolver } from '../cms/webhooks/ssrf-guard.js'
import type { WebhookStore } from '../cms/webhooks/webhook-store.js'
import { dispatchEvent } from '../cms/webhooks/webhook-service.js'
import { createDlqRouter, type DlqDeps } from './cms-admin-dlq.js'
import type { DlqStore } from '../cms/webhooks/dlq-store.js'
import { ApiError } from '../lib/errors.js'

export interface AdminWebhooksDeps {
  sites: SiteStore
  webhooks: WebhookStore
  events?: EventBus
  ipResolver?: IpResolver
  fetchImpl?: typeof fetch
  enqueue?: (queue: string, name: string, payload: unknown, opts?: { jobId?: string; delay?: number }) => Promise<unknown>
  authorizer?: Authorizer
  dlq?: DlqStore
}

/** Routes admin des webhooks : /api/v1/admin/sites/:siteSlug/webhooks* (garde SSRF sur l'URL). */
export function createAdminWebhooksRouter(deps: AdminWebhooksDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  const siteOr404 = async (slug: string) => {
    const site = await deps.sites.findBySlug(slug)
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return site
  }

  router.get('/api/v1/admin/sites/:siteSlug/webhooks', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await siteOr404(c.req.param('siteSlug'))
    const items = await deps.webhooks.listBySite(site.id)
    return c.json({ items: items.map(({ secret, ...rest }) => ({ ...rest, hasSecret: secret.length > 0 })) })
  })

  router.get('/api/v1/admin/sites/:siteSlug/edge-hooks', async (c) => { await auth.authorize(c, 'site:read'); const site = await siteOr404(c.req.param('siteSlug')), items = await deps.webhooks.listBySite(site.id); return c.json({ items: items.map(({ secret, ...rest }) => ({ ...rest, hasSecret: secret.length > 0 })) }) })
  router.post('/api/v1/admin/sites/:siteSlug/edge-hooks', async (c) => { await auth.authorize(c, 'site:write'); const site = await siteOr404(c.req.param('siteSlug')), input = WebhookInputSchema.parse(await c.req.json().catch(() => ({}))); await assertPublicHttpUrl(input.url, { resolver: deps.ipResolver }); const created = await deps.webhooks.create(site.id, { ...input, secret: input.secret ?? `whsec_${randomBytes(24).toString('base64url')}` }); return c.json({ ...created, secret: undefined, hasSecret: created.secret.length > 0 }, 201) })

  router.post('/api/v1/admin/sites/:siteSlug/webhooks', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOr404(c.req.param('siteSlug'))
    const input = WebhookInputSchema.parse(await c.req.json().catch(() => ({})))
    await assertPublicHttpUrl(input.url, { resolver: deps.ipResolver })
    const created = await deps.webhooks.create(site.id, { ...input, secret: input.secret ?? `whsec_${randomBytes(24).toString('base64url')}` })
    return c.json({ ...created, secret: undefined, hasSecret: created.secret.length > 0 }, 201)
  })

  router.patch('/api/v1/admin/sites/:siteSlug/webhooks/:id', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOr404(c.req.param('siteSlug'))
    const existing = (await deps.webhooks.listBySite(site.id)).find((item) => item.id === c.req.param('id'))
    if (!existing) throw new ApiError(404, 'WEBHOOK_NOT_FOUND', 'Webhook introuvable.')
    const patch = WebhookPatchSchema.parse(await c.req.json().catch(() => ({})))
    if (patch.url) await assertPublicHttpUrl(patch.url, { resolver: deps.ipResolver })
    return c.json(await deps.webhooks.update(c.req.param('id'), patch))
  })

  router.delete('/api/v1/admin/sites/:siteSlug/webhooks/:id', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOr404(c.req.param('siteSlug'))
    if (!(await deps.webhooks.listBySite(site.id)).some((item) => item.id === c.req.param('id'))) throw new ApiError(404, 'WEBHOOK_NOT_FOUND', 'Webhook introuvable.')
    await deps.webhooks.delete(c.req.param('id'))
    return c.json({ deleted: true })
  })

  router.get('/api/v1/admin/sites/:siteSlug/webhooks/:id/deliveries', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await siteOr404(c.req.param('siteSlug'))
    if (!(await deps.webhooks.listBySite(site.id)).some((item) => item.id === c.req.param('id'))) throw new ApiError(404, 'WEBHOOK_NOT_FOUND', 'Webhook introuvable.')
    const requested = Number(c.req.query('limit') ?? 50), limit = Math.max(1, Math.min(200, Math.trunc(Number.isFinite(requested) ? requested : 50)))
    return c.json({ items: await deps.webhooks.listDeliveries(c.req.param('id'), limit) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/webhooks/:id/test', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOr404(c.req.param('siteSlug'))
    const result = await dispatchEvent(
      { webhooks: deps.webhooks, fetchImpl: deps.fetchImpl, enqueue: deps.enqueue },
      { type: 'webhook.test', siteId: site.id, payload: { note: 'événement de test' } }
    )
    return c.json(result)
  })

  if (deps.dlq) router.route('/', createDlqRouter({ sites: deps.sites, dlq: deps.dlq, enqueue: deps.enqueue, authorizer: auth } as DlqDeps))

  return router
}
