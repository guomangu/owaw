import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import type { createDocumentService } from '../cms/documents/document-service.js'
import { clampLockTtl, type LockStore } from '../cms/collaboration/lock-store.js'

const LockBodySchema = z.object({ ttlSec: z.number().optional() })

export interface CollabLockDeps {
  sites: SiteStore
  service: ReturnType<typeof createDocumentService>
  locks: LockStore
  events?: EventBus
  authorizer?: Authorizer
}

async function siteIdOf(deps: CollabLockDeps, c: Context): Promise<string> {
  const site = await deps.sites.findBySlug(c.req.param('siteSlug') as string)
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  return site.id
}

async function docOr404(deps: CollabLockDeps, siteId: string, entityUid: string, docId: string) {
  const doc = await deps.service.documents(siteId, entityUid).findOne(docId, { status: 'all' })
  if (!doc) throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document introuvable.')
  return doc
}

async function emitPresence(deps: CollabLockDeps, siteId: string, docId: string): Promise<void> {
  const locks = await deps.locks.listActiveBySite(siteId)
  await deps.events?.emit({ type: 'presence.changed', siteId, documentId: docId, payload: { locks } })
}

/** Verrous souples + présence : acquire/heartbeat/release + liste ( diffusée en SSE presence.changed). */
export function createCollaborationLocksRouter(deps: CollabLockDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  router.post('/api/v1/cms/:siteSlug/:entityUid/:docId/lock', async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const sid = await siteIdOf(deps, c)
    const doc = await docOr404(deps, sid, c.req.param('entityUid') as string, c.req.param('docId') as string)
    const body = LockBodySchema.parse(await c.req.json().catch(() => ({})))
    const lock = await deps.locks.acquire({ docRowId: doc.id, siteId: sid, userId: actor.id, displayName: actor.id, ttlSec: clampLockTtl(body.ttlSec) })
    await emitPresence(deps, sid, doc.id)
    return c.json(lock, 201)
  })

  router.post('/api/v1/cms/:siteSlug/:entityUid/:docId/lock/heartbeat', async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const sid = await siteIdOf(deps, c)
    const doc = await docOr404(deps, sid, c.req.param('entityUid') as string, c.req.param('docId') as string)
    const body = LockBodySchema.parse(await c.req.json().catch(() => ({})))
    const lock = await deps.locks.heartbeat(doc.id, actor.id, clampLockTtl(body.ttlSec))
    if (!lock) throw new ApiError(409, 'LOCK_LOST', 'Verrou perdu (expiré ou repris par un autre éditeur).')
    await emitPresence(deps, sid, doc.id)
    return c.json(lock)
  })

  router.delete('/api/v1/cms/:siteSlug/:entityUid/:docId/lock', async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const sid = await siteIdOf(deps, c)
    const doc = await docOr404(deps, sid, c.req.param('entityUid') as string, c.req.param('docId') as string)
    const released = await deps.locks.release(doc.id, actor.id)
    await emitPresence(deps, sid, doc.id)
    return c.json({ released })
  })

  router.get('/api/v1/collaboration/:siteSlug/presence', async (c) => {
    await auth.authorize(c, 'content:read')
    const sid = await siteIdOf(deps, c)
    return c.json({ locks: await deps.locks.listActiveBySite(sid) })
  })

  return router
}
