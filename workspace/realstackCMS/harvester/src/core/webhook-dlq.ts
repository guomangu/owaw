import type { WebhookDeliverDeps, WebhookDeliverPayload } from './webhook-delivery.js'

/** Enregistre en DLQ un échec définitif de livraison webhook (attempt = MAX, plus de retry). */
export async function recordFinalDlq(
  deps: WebhookDeliverDeps,
  hook: { id: string },
  payload: WebhookDeliverPayload,
  lastError: string | null
): Promise<void> {
  await deps.recordDlq?.({
    siteId: payload.event.siteId,
    refId: hook.id,
    eventType: payload.event.type,
    payload: { webhookId: hook.id, event: payload.event, attempt: payload.attempt },
    attempts: payload.attempt,
    lastError,
  })
}
