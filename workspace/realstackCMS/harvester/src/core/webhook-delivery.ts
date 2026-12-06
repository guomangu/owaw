import { recordFinalDlq } from './webhook-dlq.js'
import { buildWebhookEnvelope, sign } from './webhook-envelope.js'
import type { WebhookDeliverDeps, WebhookDeliverPayload } from './webhook-envelope.js'

export type { WebhookDeliverDeps, WebhookDeliverPayload } from './webhook-envelope.js'

export const WEBHOOK_DELIVER_QUEUE = 'cms-webhook-deliver'
export const MAX_WEBHOOK_ATTEMPTS = 5

export function retryDelayMs(attempt: number): number {
  return Math.min(30_000 * 2 ** (attempt - 1), 15 * 60_000)
}

async function handleNetworkError(deps: WebhookDeliverDeps, payload: WebhookDeliverPayload, hook: { id: string }, error: unknown, startedAt: number, eventRecord: Record<string, unknown>): Promise<void> {
  await deps.recordDelivery({
    webhookId: hook.id,
    eventType: payload.event.type,
    payload: eventRecord,
    statusCode: null,
    latencyMs: Date.now() - startedAt,
    attempt: payload.attempt,
    delivered: false,
    error: error instanceof Error ? error.message : String(error),
  })
  if (payload.attempt < MAX_WEBHOOK_ATTEMPTS) {
    if (deps.enqueueRetry) {
      await deps.enqueueRetry(payload, payload.attempt + 1)
    }
  } else {
    await recordFinalDlq(deps, hook, payload, error instanceof Error ? error.message : String(error))
  }
}

export async function runWebhookDelivery(deps: WebhookDeliverDeps, payload: WebhookDeliverPayload): Promise<void> {
  if (payload.attempt > MAX_WEBHOOK_ATTEMPTS) return
  const hook = await deps.findWebhook(payload.webhookId)
  if (!hook || !hook.enabled) return
  const { body, eventRecord } = buildWebhookEnvelope(payload)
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
      payload: eventRecord,
      statusCode: res.status,
      latencyMs: Date.now() - started,
      attempt: payload.attempt,
      delivered: res.ok,
      error: res.ok ? null : `HTTP ${res.status}`,
    })
    if (!res.ok) {
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        await recordFinalDlq(deps, hook, payload, `HTTP ${res.status}`)
      } else if (payload.attempt < MAX_WEBHOOK_ATTEMPTS) {
        if (deps.enqueueRetry) {
          await deps.enqueueRetry(payload, payload.attempt + 1)
        }
      } else {
        await recordFinalDlq(deps, hook, payload, `HTTP ${res.status}`)
      }
    }
  } catch (error) {
    await handleNetworkError(deps, payload, hook, error, started, eventRecord)
  }
}
