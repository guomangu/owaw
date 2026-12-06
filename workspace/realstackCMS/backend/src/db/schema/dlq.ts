import { index, pgTable, text, timestamp, uuid, integer, jsonb } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Dead Letter Queue inspectable : webhooks/jobs en échec définitif après retries (rejeu manuel possible). */
export const cmsDlq = pgTable(
  'cms_dlq',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').references(() => cmsSites.id),
    kind: text('kind').notNull(), // 'webhook' | 'job'
    refId: text('ref_id').notNull(), // webhookId ou jobId
    eventType: text('event_type'),
    payload: jsonb('payload').notNull().default({}),
    attempts: integer('attempts').notNull().default(1),
    lastError: text('last_error'),
    status: text('status').notNull().default('failed'), // 'failed' | 'replayed'
    failedAt: timestamp('failed_at', { withTimezone: true }).notNull().defaultNow(),
    replayedAt: timestamp('replayed_at', { withTimezone: true }),
  },
  (table) => [index('cms_dlq_site_idx').on(table.siteId, table.status), index('cms_dlq_ref_idx').on(table.kind, table.refId)]
)
