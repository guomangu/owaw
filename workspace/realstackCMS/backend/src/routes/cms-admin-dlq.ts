import { Hono } from 'hono'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { DlqStore, DlqEntry } from '../cms/webhooks/dlq-store.js'
import { WEBHOOK_DELIVER_QUEUE } from '../cms/webhooks/webhook-service.js'

export interface DlqDeps {
  sites: SiteStore
  dlq: DlqStore
  enqueue?: (queue: string, name: string, payload: unknown, opts?: { jobId?: string; delay?: number }) => Promise<unknown>
  authorizer?: Authorizer
}
async function enqueueReplay(deps: DlqDeps, entry: DlqEntry) {
  if (entry.kind === 'webhook') { const event = (entry.payload as { event?: Record<string, unknown> }).event ?? {}; await deps.enqueue?.(WEBHOOK_DELIVER_QUEUE, 'deliver', { webhookId: entry.refId, event, attempt: 1 }, { jobId: `wh-replay-${entry.id}` }) }
  else { const p = entry.payload as { queue?: string; name?: string; data?: unknown }; await deps.enqueue?.(p.queue ?? 'cms-dlq-replay', p.name ?? 'replay', p.data ?? {}, { jobId: `replay-${entry.id}` }) }
}

/** DLQ inspectable : liste par site, rejeu (webhook/job) en 1 clic, purge. */
export function createDlqRouter(deps: DlqDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  router.get('/api/v1/admin/sites/:siteSlug/dlq', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug') as string)
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const status = c.req.query('status') === 'replayed' ? ('replayed' as const) : c.req.query('status') === 'failed' ? ('failed' as const) : undefined
    return c.json({ items: await deps.dlq.listBySite(site.id, status) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/dlq/:id/replay', async (c) => {
    await auth.authorize(c, 'site:write')
    const entry = await deps.dlq.get(c.req.param('id') as string)
    if (!entry) throw new ApiError(404, 'DLQ_NOT_FOUND', 'Entrée DLQ introuvable.')
    await enqueueReplay(deps, entry)
    await deps.dlq.markReplayed(entry.id)
    return c.json({ replayed: true, id: entry.id })
  })

  router.post('/api/v1/admin/sites/:siteSlug/webhooks/dlq/:id/replay', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const entry = await deps.dlq.get(c.req.param('id'))
    if (!entry || entry.siteId !== site.id) throw new ApiError(404, 'DLQ_NOT_FOUND', 'Entrée DLQ introuvable.')
    await enqueueReplay(deps, entry)
    await deps.dlq.markReplayed(entry.id)
    return c.json({ replayed: true, id: entry.id })
  })

  router.post('/api/v1/admin/sites/:siteSlug/dlq/replay-all', async (c) => {
    await auth.authorize(c, 'site:write'); const site = await deps.sites.findBySlug(c.req.param('siteSlug')); if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const entries = await deps.dlq.listBySite(site.id, 'failed'), ids: string[] = []
    for (const entry of entries) { await enqueueReplay(deps, entry); await deps.dlq.markReplayed(entry.id); ids.push(entry.id) }
    return c.json({ replayedCount: ids.length, ids })
  })

  router.delete('/api/v1/admin/sites/:siteSlug/dlq/:id', async (c) => {
    await auth.authorize(c, 'site:write')
    await deps.dlq.remove(c.req.param('id') as string)
    return c.json({ deleted: true })
  })

  return router
}
