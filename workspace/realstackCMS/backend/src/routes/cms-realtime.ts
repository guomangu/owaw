import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import { ApiError } from '../lib/errors.js'
import { createRealtimeFeedsRouter } from './cms-realtime-feeds.js'

export const PREVIEW_EVENTS = ['preview.updated', 'document.updated', 'schema.updated', 'presence.changed'] as const

/** Vrai si l'événement intéresse le canal Live Preview. */
export function isPreviewEvent(type: string): boolean {
  return (PREVIEW_EVENTS as readonly string[]).includes(type)
}

export interface RealtimeDeps {
  sites: SiteStore
  events: EventBus
  authorizer?: Authorizer
  previewToken?: string
  heartbeatMs?: number
}

/**
 * Live Preview SSE (léger, passe tous les proxies, reconnexion native) :
 * `GET /api/v1/realtime/preview?siteSlug=...` — Bearer (scope content:read) ou `?token=` (previewToken).
 */
export function createRealtimeRouter(deps: RealtimeDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  router.route('/', createRealtimeFeedsRouter(deps))

  router.get('/api/v1/realtime/preview', async (c) => {
    const queryToken = c.req.query('token')
    if (deps.previewToken) {
      if (!queryToken || queryToken !== deps.previewToken) throw new ApiError(401, 'UNAUTHORIZED', 'Token de preview invalide.')
    } else {
      await auth.authorize(c, 'content:read')
    }
    const site = await deps.sites.findBySlug(c.req.query('siteSlug') ?? '')
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const heartbeatMs = deps.heartbeatMs ?? 25_000

    return streamSSE(c, async (stream) => {
      const off = deps.events.on('*', (event) => {
        if (event.siteId !== site.id || !isPreviewEvent(event.type)) return
        const data = JSON.stringify({ type: event.type, documentId: event.documentId ?? null, entityUid: event.entityUid ?? null, occurredAt: event.occurredAt })
        void stream.writeSSE({ event: event.type, data }).catch(() => {})
      })
      const hb = setInterval(() => {
        void stream
          .writeSSE({ event: 'heartbeat', data: JSON.stringify({ siteId: site.id, at: new Date().toISOString() }) })
          .catch(() => {})
      }, heartbeatMs)
      if (typeof hb === 'object' && 'unref' in hb) (hb as { unref: () => void }).unref()
      try {
        await new Promise<void>((resolve) => {
          c.req.raw.signal.addEventListener('abort', () => resolve(), { once: true })
          const guard = setTimeout(resolve, 60_000)
          if (typeof guard === 'object' && 'unref' in guard) (guard as { unref: () => void }).unref()
        })
      } finally {
        clearInterval(hb)
        off()
      }
    })
  })

  return router
}
