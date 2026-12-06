import { randomUUID } from 'node:crypto'
import type { CmsEvent } from '../events/event-bus.js'
import { deliverToWebhook } from './webhook-deliver.js'
import type { WebhookStore } from './webhook-store.js'
import type { WebhookDef } from './webhook.types.js'

export const WEBHOOK_DELIVER_QUEUE = 'cms-webhook-deliver'
export const MAX_WEBHOOK_ATTEMPTS = 5

/** Backoff exponentiel des retries : 30 s, 1 min, 2 min, 4 min, 8 min (plafond 15 min). */
export function retryDelayMs(attempt: number): number {
  return Math.min(30_000 * 2 ** (attempt - 1), 15 * 60_000)
}

/** Corps JSON signé envoyé aux webhooks. */
export function buildWebhookPayload(event: CmsEvent): string {
  return JSON.stringify({
    id: randomUUID(),
    type: event.type,
    occurredAt: event.occurredAt,
    siteId: event.siteId,
    documentId: event.documentId ?? null,
    entityUid: event.entityUid ?? null,
    payload: event.payload ?? {},
  })
}

export interface WebhookServiceDeps {
  webhooks: WebhookStore
  fetchImpl?: typeof fetch
  enqueue?: (queue: string, name: string, payload: unknown, opts?: { jobId?: string; delay?: number }) => Promise<unknown>
  now?: () => number
}

export interface DispatchResult {
  matched: number
  delivered: number
  retried: number
}

/** Sélectionne les webhooks actifs d'un site abonnés à l'événement (wildcard `*` accepté). */
export function matchWebhooks(hooks: WebhookDef[], eventType: string): WebhookDef[] {
  return hooks.filter((w) => w.events.includes('*') || w.events.includes(eventType))
}

/**
 * Dispatche un événement : livraison synchrone (1re tentative) + retry asynchrone
 * via la file BullMQ `cms-webhook-deliver` si échec, avec livraison journalisée.
 */
export async function dispatchEvent(deps: WebhookServiceDeps, rawEvent: Omit<CmsEvent, 'occurredAt'> & { occurredAt?: string }): Promise<DispatchResult> {
  const event: CmsEvent = { occurredAt: new Date().toISOString(), ...rawEvent }
  if (!event.siteId) return { matched: 0, delivered: 0, retried: 0 }
  const hooks = matchWebhooks(await deps.webhooks.listEnabledBySite(event.siteId), event.type)
  const payload = buildWebhookPayload(event)
  let delivered = 0
  let retried = 0
  for (const hook of hooks) {
    const res = await deliverToWebhook(hook, event.type, payload, 1, { fetchImpl: deps.fetchImpl, now: deps.now })
    await deps.webhooks.recordDelivery({
      webhookId: hook.id,
      eventType: event.type,
      payload: JSON.parse(payload) as Record<string, unknown>,
      statusCode: res.statusCode,
      latencyMs: res.latencyMs,
      attempt: 1,
      delivered: res.delivered,
      error: res.error,
    })
    if (res.delivered) {
      delivered += 1
    } else {
      retried += 1
      await deps.enqueue?.(
        WEBHOOK_DELIVER_QUEUE,
        'deliver',
        { webhookId: hook.id, event, attempt: 2 },
        { jobId: `wh-${hook.id}-${event.type}-${event.documentId ?? event.occurredAt}`, delay: retryDelayMs(2) }
      )
    }
  }
  return { matched: hooks.length, delivered, retried }
}
