import { sql } from 'drizzle-orm'
import { doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { cmsDocuments } from './documents.js'
import { cmsSites } from './sites.js'

/** R\u00e9visions immuables des documents (rollback). */
export const cmsDocumentRevisions = pgTable(
  'cms_document_revisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    docRowId: uuid('doc_row_id').notNull().references(() => cmsDocuments.id),
    version: integer('version').notNull(),
    status: text('status').notNull(),
    data: jsonb('data').notNull(),
    relationsSnapshot: jsonb('relations_snapshot').notNull().default({}),
    actorType: text('actor_type').notNull().default('user'),
    actorId: text('actor_id'),
    changeSummary: text('change_summary'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('cms_doc_rev_version_idx').on(table.docRowId, table.version),
    index('cms_doc_rev_recent_idx').on(table.docRowId, table.createdAt),
  ]
)

/** M\u00e9diath\u00e8que (fichiers upload\u00e9s, variantes g\u00e9n\u00e9r\u00e9es par le harvester). */
export const cmsMedia = pgTable(
  'cms_media',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    filename: text('filename').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageKey: text('storage_key').notNull(),
    url: text('url').notNull(),
    width: integer('width'),
    height: integer('height'),
    focalX: doublePrecision('focal_x').notNull().default(0.5),
    focalY: doublePrecision('focal_y').notNull().default(0.5),
    cropJson: jsonb('crop_json'),
    rotateDeg: integer('rotate_deg').default(0),
    blurhash: text('blurhash'),
    altText: text('alt_text').notNull().default(''),
    folderId: uuid('folder_id'),
    caption: text('caption').notNull().default(''),
    variants: jsonb('variants').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cms_media_storage_key_idx').on(table.storageKey),
    index('cms_media_site_idx').on(table.siteId, table.createdAt).where(sql`deleted_at IS NULL`),
  ]
)
