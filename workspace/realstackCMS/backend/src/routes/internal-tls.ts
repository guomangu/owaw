import { timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { normalizeHostnameSafe } from '../cms/domains/domain.types.js'
import type { DomainStore } from '../cms/domains/domain-store.js'

export interface InternalTlsDeps {
  domains: DomainStore
  /** Secret optionnel : si renseigné, l'en-tête X-Internal-Secret doit correspondre (timing-safe). */
  secret?: string
}

/**
 * Endpoint interne Caddy On-Demand TLS : `GET /internal/tls-ask?domain=...`.
 * 200 uniquement si le domaine existe en base avec dns_status = 'verified' (anti-abus Let's Encrypt),
 * 403 sinon. Protégé par le réseau interne Docker + secret optionnel (jamais publié publiquement).
 */
export function createInternalTlsRouter(deps: InternalTlsDeps): Hono {
  const router = new Hono()
  router.get('/internal/tls-ask', async (c) => {
    if (deps.secret) {
      const provided = Buffer.from(c.req.header('x-internal-secret') ?? '')
      const expected = Buffer.from(deps.secret)
      if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
        return c.json({ error: 'forbidden' }, 403)
      }
    }
    const host = normalizeHostnameSafe(c.req.query('domain'))
    const row = host ? await deps.domains.findByHostname(host) : null
    if (row && row.dnsStatus === 'verified') return c.text('OK', 200)
    return c.json({ error: 'forbidden' }, 403)
  })
  return router
}
