import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Webhooks sortants signés (HMAC-SHA256) déclenchés par le bus d'événements. */
export const cmsWebhooks = pgTable(
  'cms_webhooks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    name: text('name').notNull(),
    url: text('url').notNull(),
    events: jsonb('events').notNull().default([]),
    secret: text('secret').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    headersJson: jsonb('headers_json').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_webhooks_site_idx').on(table.siteId, table.enabled)]
)

/** Historique des livraisons de webhooks (code HTTP, latence, tentatives, erreur). */
export const cmsWebhookDeliveries = pgTable(
  'cms_webhook_deliveries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    webhookId: uuid('webhook_id').notNull().references(() => cmsWebhooks.id),
    eventType: text('event_type').notNull(),
    payload: jsonb('payload').notNull().default({}),
    statusCode: integer('status_code'),
    latencyMs: integer('latency_ms'),
    attempt: integer('attempt').notNull().default(1),
    delivered: boolean('delivered').notNull().default(false),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_webhook_deliveries_hook_idx').on(table.webhookId, table.createdAt)]
)
