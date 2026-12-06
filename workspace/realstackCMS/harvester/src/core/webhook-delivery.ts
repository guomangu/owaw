import { createHmac, randomUUID } from 'node:crypto'
import { recordFinalDlq } from './webhook-dlq.js'

export const WEBHOOK_DELIVER_QUEUE = 'cms-webhook-deliver'
export const MAX_WEBHOOK_ATTEMPTS = 5

export interface WebhookDeliverPayload {
  webhookId: string
  event: { type: string; siteId: string | null; documentId?: string; entityUid?: string; payload?: Record<string, unknown>; occurredAt?: string }
  attempt: number
}

export interface WebhookDeliverDeps {
  findWebhook: (id: string) => Promise<{ id: string; url: string; secret: string; enabled: boolean; headersJson: unknown } | null>
  recordDelivery: (input: {
    webhookId: string
    eventType: string
    payload: Record<string, unknown>
    statusCode: number | null
    latencyMs: number
    attempt: number
    delivered: boolean
    error: string | null
  }) => Promise<void>
  fetchImpl: typeof fetch
  enqueueRetry?: (payload: WebhookDeliverPayload, nextAttempt: number) => Promise<void>
  recordDlq?: (input: {
    siteId: string | null
    refId: string
    eventType: string
    payload: Record<string, unknown>
    attempts: number
    lastError: string | null
  }) => Promise<void>
}

function sign(secret: string, body: string, ts: number): string {
  return `t=${ts},v1=${createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex')}`
}

/** Backoff identique au backend : 30 s, 1 min, 2 min, 4 min, 8 min (plafond 15 min). */
export function retryDelayMs(attempt: number): number {
  return Math.min(30_000 * 2 ** (attempt - 1), 15 * 60_000)
}

/** Gestion centralisée des erreurs réseau et HTTP. */
async function handleNetworkError(deps: WebhookDeliverDeps, payload: WebhookDeliverPayload, hook: { id: string }, error: unknown): Promise<void> {
  const body = JSON.stringify({
    id: randomUUID(),
    type: payload.event.type,
    occurredAt: payload.event.occurredAt ?? new Date().toISOString(),
    siteId: payload.event.siteId,
    documentId: payload.event.documentId ?? null,
    entityUid: payload.event.entityUid ?? null,
    payload: payload.event.payload ?? {},
  })
  
  const started = Date.now()
  
  await deps.recordDelivery({
    webhookId: hook.id,
    eventType: payload.event.type,
    payload: JSON.parse(body) as Record<string, unknown>,
    statusCode: null,
    latencyMs: Date.now() - started,
    attempt: payload.attempt,
    delivered: false,
    error: error instanceof Error ? error.message : String(error),
  })
  
  // Si on a encore des tentatives, on retry
  if (payload.attempt < MAX_WEBHOOK_ATTEMPTS) {
    if (deps.enqueueRetry) {
      await deps.enqueueRetry(payload, payload.attempt + 1)
    }
  } else {
    // Sinon, DLQ finale
    await recordFinalDlq(deps, hook, payload, error instanceof Error ? error.message : String(error))
  }
}

/** Re-livraison asynchrone d'un webhook (retry) avec signature HMAC fraîche et livraison journalisée. */
export async function runWebhookDelivery(deps: WebhookDeliverDeps, payload: WebhookDeliverPayload): Promise<void> {
  if (payload.attempt > MAX_WEBHOOK_ATTEMPTS) return
  const hook = await deps.findWebhook(payload.webhookId)
  if (!hook || !hook.enabled) return
  
  const body = JSON.stringify({
    id: randomUUID(),
    type: payload.event.type,
    occurredAt: payload.event.occurredAt ?? new Date().toISOString(),
    siteId: payload.event.siteId,
    documentId: payload.event.documentId ?? null,
    entityUid: payload.event.entityUid ?? null,
    payload: payload.event.payload ?? {},
  })
  
  const ts = Math.floor(Date.now() / 1000)
  const started = Date.now()
  const headers = (hook.headersJson ?? {}) as Record<string, string>
  
  try {
    const res = await deps.fetchImpl(hook.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-realstack-signature': sign(hook.secret, body, ts), 'x-realstack-event': payload.event.type, 'x-realstack-delivery-attempt': String(payload.attempt), ...headers },
      body,
    })
    
    await deps.recordDelivery({
      webhookId: hook.id,
      eventType: payload.event.type,
      payload: JSON.parse(body) as Record<string, unknown>,
      statusCode: res.status,
      latencyMs: Date.now() - started,
      attempt: payload.attempt,
      delivered: res.ok,
      error: res.ok ? null : `HTTP ${res.status}`,
    })
    
    if (!res.ok) {
      // Si c'est une erreur 4xx permanente, on met directement en DLQ
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        await recordFinalDlq(deps, hook, payload, `HTTP ${res.status}`)
      } else if (payload.attempt < MAX_WEBHOOK_ATTEMPTS) {
        // Si on a encore des tentatives et que ce n'est pas une erreur permanente
        if (deps.enqueueRetry) {
          await deps.enqueueRetry(payload, payload.attempt + 1)
        }
      } else {
        await recordFinalDlq(deps, hook, payload, `HTTP ${res.status}`)
      }
    }
  } catch (error) {
    // Gestion des erreurs réseau non HTTP
    await handleNetworkError(deps, payload, hook, error)
  }
}