import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

/** Verrous souples (soft locks) : un par document, expirés par heartbeat (TTL 30s). */
export const cmsDocumentLocks = pgTable(
  'cms_document_locks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    docRowId: uuid('doc_row_id').notNull(),
    userId: text('user_id').notNull(),
    displayName: text('display_name').notNull().default(''),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('cms_doc_locks_doc_idx').on(table.docRowId), index('cms_doc_locks_expires_idx').on(table.expiresAt)]
)
