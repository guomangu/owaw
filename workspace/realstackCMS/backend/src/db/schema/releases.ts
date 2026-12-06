import { index, pgTable, text, timestamp, uuid, jsonb } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'
import { cmsDocuments } from './documents.js'

/** Releases de contenu atomiques (D11) : publication groupée multi-documents. */
export const cmsReleases = pgTable(
  'cms_releases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    name: text('name').notNull(),
    description: text('description'),
    status: text('status').notNull().default('draft'), // draft | scheduled | published | rolled_back
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    rolledBackAt: timestamp('rolled_back_at', { withTimezone: true }),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_releases_site_idx').on(table.siteId, table.status)]
)

/** Items d'une release : snapshot du contenu cible + snapshot précédent (rollback). */
export const cmsReleaseItems = pgTable(
  'cms_release_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    releaseId: uuid('release_id').notNull().references(() => cmsReleases.id),
    docRowId: uuid('doc_row_id').notNull().references(() => cmsDocuments.id),
    entityUid: text('entity_uid').notNull(),
    snapshot: jsonb('snapshot').notNull().default({}), // { data, slug, status } à publier
    previousSnapshot: jsonb('previous_snapshot'), // état avant publication (rollback)
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_release_items_release_idx').on(table.releaseId), index('cms_release_items_doc_idx').on(table.docRowId)]
)
