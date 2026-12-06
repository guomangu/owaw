import { desc, eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsWebhookDeliveries, cmsWebhooks } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import type { WebhookStore, WebhookInput, WebhookPatch, DeliveryInput } from './webhook-store.js'
import type { DeliveryDef, WebhookDef } from './webhook.types.js'

function hookToDef(row: typeof cmsWebhooks.$inferSelect): WebhookDef {
  return {
    id: String(row.id),
    siteId: String(row.siteId),
    name: row.name,
    url: row.url,
    events: Array.isArray(row.events) ? (row.events as string[]) : [],
    secret: row.secret,
    enabled: row.enabled,
    headers: (row.headersJson ?? {}) as Record<string, string>,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  }
}

function deliveryToDef(row: typeof cmsWebhookDeliveries.$inferSelect): DeliveryDef {
  return {
    id: String(row.id),
    webhookId: String(row.webhookId),
    eventType: row.eventType,
    payload: (row.payload ?? {}) as Record<string, unknown>,
    statusCode: row.statusCode,
    latencyMs: row.latencyMs,
    attempt: row.attempt,
    delivered: row.delivered,
    error: row.error,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

/** Implémentation Drizzle/Postgres du WebhookStore. */
export function createDrizzleWebhookStore(): WebhookStore {
  const db = () => getDb()
  return {
    listBySite: async (siteId) => {
      const rows = await db().select().from(cmsWebhooks).where(eq(cmsWebhooks.siteId, siteId))
      return rows.map(hookToDef)
    },
    listEnabledBySite: async (siteId) => {
      const rows = await db().select().from(cmsWebhooks).where(eq(cmsWebhooks.siteId, siteId))
      return rows.filter((r) => r.enabled).map(hookToDef)
    },
    findById: async (id) => {
      const [row] = await db().select().from(cmsWebhooks).where(eq(cmsWebhooks.id, id)).limit(1)
      return row ? hookToDef(row) : null
    },
    create: async (siteId, input) => {
      const [row] = await db()
        .insert(cmsWebhooks)
        .values({ siteId, name: input.name, url: input.url, events: input.events, secret: input.secret, enabled: input.enabled, headersJson: input.headers })
        .returning()
      return hookToDef(row)
    },
    update: async (id, patch: WebhookPatch) => {
      const [row] = await db()
        .update(cmsWebhooks)
        .set({ ...patch, events: patch.events ?? undefined, headersJson: patch.headers ?? undefined, updatedAt: new Date() })
        .where(eq(cmsWebhooks.id, id))
        .returning()
      if (!row) throw new ApiError(404, 'WEBHOOK_NOT_FOUND', 'Webhook introuvable.')
      return hookToDef(row)
    },
    delete: async (id) => {
      const [row] = await db().delete(cmsWebhooks).where(eq(cmsWebhooks.id, id)).returning()
      if (!row) throw new ApiError(404, 'WEBHOOK_NOT_FOUND', 'Webhook introuvable.')
    },
    recordDelivery: async (input: DeliveryInput) => {
      const [row] = await db()
        .insert(cmsWebhookDeliveries)
        .values({
          webhookId: input.webhookId,
          eventType: input.eventType,
          payload: input.payload,
          statusCode: input.statusCode,
          latencyMs: input.latencyMs,
          attempt: input.attempt,
          delivered: input.delivered,
          error: input.error,
        })
        .returning()
      return deliveryToDef(row)
    },
    listDeliveries: async (webhookId, limit = 50) => {
      const rows = await db()
        .select()
        .from(cmsWebhookDeliveries)
        .where(eq(cmsWebhookDeliveries.webhookId, webhookId))
        .orderBy(desc(cmsWebhookDeliveries.createdAt))
        .limit(Math.min(limit, 200))
      return rows.map(deliveryToDef)
    },
  }
}
