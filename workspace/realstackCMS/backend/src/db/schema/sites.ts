import { sql } from 'drizzle-orm'
import { integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

/** Sites multi-tenant du CMS (soft-delete via deleted_at). */
export const cmsSites = pgTable(
  'cms_sites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    domain: text('domain'),
    defaultLocale: text('default_locale').notNull().default('fr'),
    locales: jsonb('locales').notNull().default([]),
    localeFallback: jsonb('locale_fallback').notNull().default({}),
    themeTokens: jsonb('theme_tokens').notNull().default({}),
    siteVariables: jsonb('site_variables').notNull().default({}),
    navigation: jsonb('navigation').notNull().default([]),
    seoDefaults: jsonb('seo_defaults').notNull().default({}),
    preferences: jsonb('preferences').notNull().default({}),
    status: text('status').notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cms_sites_slug_active_idx').on(table.slug).where(sql`deleted_at IS NULL`),
    uniqueIndex('cms_sites_domain_active_idx').on(table.domain).where(sql`domain IS NOT NULL AND deleted_at IS NULL`),
  ]
)

/** Alias d'URL avec redirections (301/302/307/308). */
export const cmsUrlAliases = pgTable(
  'cms_url_aliases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    sourcePath: text('source_path').notNull(),
    targetPath: text('target_path').notNull(),
    httpCode: integer('http_code').notNull().default(301),
    entityDocId: uuid('entity_doc_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('cms_url_aliases_site_src_idx').on(table.siteId, table.sourcePath)]
)
