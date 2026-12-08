import { signWebhookPayload } from './webhook-signer.js'
import { assertPublicHttpUrl } from '../security/public-http-url.js'
import type { WebhookDef } from './webhook.types.js'

export interface DeliverResult {
  delivered: boolean
  statusCode: number | null
  latencyMs: number
  error: string | null
}

export interface DeliverDeps {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  now?: () => number
}

/**
 * Livre un événement à un webhook : POST signé HMAC-SHA256
 * (`X-RealStack-Signature`, `X-RealStack-Event`), timeout 10 s par défaut.
 */
export async function deliverToWebhook(
  webhook: WebhookDef,
  eventType: string,
  payload: string,
  attempt: number,
  deps: DeliverDeps = {}
): Promise<DeliverResult> {
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? 10_000
  const now = deps.now ?? Date.now
  const ts = Math.floor(now() / 1000)
  const signature = signWebhookPayload(webhook.secret, payload, ts)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const started = now()
  try {
    await assertPublicHttpUrl(webhook.url, { resolveDns: deps.fetchImpl === undefined })
    const res = await fetchImpl(webhook.url, {
      method: 'POST',
      redirect: 'error',
      headers: {
        'content-type': 'application/json',
        'x-realstack-signature': signature,
        'x-realstack-event': eventType,
        'x-realstack-delivery-attempt': String(attempt),
        ...webhook.headers,
      },
      body: payload,
      signal: controller.signal,
    })
    return { delivered: res.ok, statusCode: res.status, latencyMs: now() - started, error: res.ok ? null : `HTTP ${res.status}` }
  } catch (error) {
    return { delivered: false, statusCode: null, latencyMs: now() - started, error: error instanceof Error ? error.message : String(error) }
  } finally {
    clearTimeout(timer)
  }
}
