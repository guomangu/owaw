import { index, pgTable, text, timestamp, uuid, jsonb, unique } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Composants réutilisables d'un site : schémas de blocs pour les champs `component`/`blocks`. */
export const cmsComponents = pgTable(
  'cms_components',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    uid: text('uid').notNull(),
    displayName: text('display_name').notNull(),
    description: text('description'),
    category: text('category').notNull().default('default'),
    icon: text('icon').notNull().default('layers'),
    fields: jsonb('fields').notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('cms_components_site_uid_idx').on(table.siteId, table.uid), index('cms_components_site_idx').on(table.siteId)]
)
