import { index, pgTable, text, timestamp, uuid, boolean, integer } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Redirections HTTP par site : 301/302/307/308/410, wildcard (`/blog/*`) ou regex, compteur d'impacts. */
export const cmsRedirects = pgTable(
  'cms_redirects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    sourcePath: text('source_path').notNull(),
    targetPath: text('target_path').notNull(),
    statusCode: integer('status_code').notNull(),
    isRegex: boolean('is_regex').notNull().default(false),
    hitCount: integer('hit_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_redirects_site_idx').on(table.siteId, table.sourcePath)]
)
