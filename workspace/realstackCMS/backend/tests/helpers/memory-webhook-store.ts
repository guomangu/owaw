import { randomUUID } from 'node:crypto'
import type { WebhookStore, WebhookInput, WebhookPatch, DeliveryInput } from '../../src/cms/webhooks/webhook-store.js'
import type { DeliveryDef, WebhookDef } from '../../src/cms/webhooks/webhook.types.js'
import { ApiError } from '../../src/lib/errors.js'

/** WebhookStore en mémoire pour les tests (aucune DB). */
export function createMemoryWebhookStore(): WebhookStore & { hooks: WebhookDef[]; deliveries: DeliveryDef[] } {
  const hooks: WebhookDef[] = []
  const deliveries: DeliveryDef[] = []
  const toHook = (r: WebhookDef): WebhookDef => ({ ...r, events: [...r.events], headers: { ...r.headers } })
  return {
    hooks,
    deliveries,
    listBySite: async (siteId) => hooks.filter((h) => h.siteId === siteId).map(toHook),
    listEnabledBySite: async (siteId) => hooks.filter((h) => h.siteId === siteId && h.enabled).map(toHook),
    findById: async (id) => hooks.find((h) => h.id === id) ?? null,
    create: async (siteId, input: WebhookInput) => {
      const row: WebhookDef = {
        id: randomUUID(),
        siteId,
        name: input.name,
        url: input.url,
        events: [...input.events],
        secret: input.secret,
        enabled: input.enabled,
        headers: { ...input.headers },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      hooks.push(row)
      return toHook(row)
    },
    update: async (id, patch: WebhookPatch) => {
      const row = hooks.find((h) => h.id === id)
      if (!row) throw new ApiError(404, 'WEBHOOK_NOT_FOUND', 'Webhook introuvable.')
      Object.assign(row, patch, { updatedAt: new Date().toISOString() })
      return toHook(row)
    },
    delete: async (id) => {
      const idx = hooks.findIndex((h) => h.id === id)
      if (idx < 0) throw new ApiError(404, 'WEBHOOK_NOT_FOUND', 'Webhook introuvable.')
      hooks.splice(idx, 1)
    },
    recordDelivery: async (input: DeliveryInput) => {
      const row: DeliveryDef = { id: randomUUID(), createdAt: new Date().toISOString(), ...input }
      deliveries.push(row)
      return { ...row }
    },
    listDeliveries: async (webhookId, limit = 50) =>
      deliveries.filter((d) => d.webhookId === webhookId).slice(-Math.min(limit, 200)).reverse(),
  }
}
