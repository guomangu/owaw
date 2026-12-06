import { sql } from 'drizzle-orm'
import { index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Mod\u00e8les de cartes r\u00e9cursives (slots JSONB par zone norm\u00e9e). */
export const cmsCardTemplates = pgTable(
  'cms_card_templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    uid: text('uid').notNull(),
    name: text('name').notNull(),
    entityUid: text('entity_uid').notNull(),
    defaultDepth: integer('default_depth').notNull().default(2),
    layoutVariant: text('layout_variant').notNull().default('stack'),
    slots: jsonb('slots').notNull().default({}),
    styleConfig: jsonb('style_config').notNull().default({}),
    interactionConfig: jsonb('interaction_config').notNull().default({}),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cms_cards_site_uid_idx').on(table.siteId, table.uid).where(sql`deleted_at IS NULL`),
    index('cms_cards_site_entity_idx').on(table.siteId, table.entityUid).where(sql`deleted_at IS NULL`),
  ]
)

/** Vues d\u00e9claratives : requ\u00eate Strapi-like + filtres expos\u00e9s + mode d'affichage. */
export const cmsViews = pgTable(
  'cms_views',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    uid: text('uid').notNull(),
    name: text('name').notNull(),
    entityUid: text('entity_uid').notNull(),
    queryConfig: jsonb('query_config').notNull().default({}),
    exposedFilters: jsonb('exposed_filters').notNull().default([]),
    displayMode: text('display_mode').notNull().default('grid'),
    filterLogic: text('filter_logic').notNull().default('AND'),
    contextualFilters: jsonb('contextual_filters').notNull().default([]),
    viewMode: text('view_mode').notNull().default('card'),
    paginationConfig: jsonb('pagination_config').notNull().default({ mode: 'limit', limit: 20 }),
    cardTemplateUid: text('card_template_uid').notNull(),
    layoutConfig: jsonb('layout_config').notNull().default({}),
    cacheTtlSec: integer('cache_ttl_sec').notNull().default(60),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cms_views_site_uid_idx').on(table.siteId, table.uid).where(sql`deleted_at IS NULL`),
    index('cms_views_site_entity_idx').on(table.siteId, table.entityUid).where(sql`deleted_at IS NULL`),
  ]
)

/** Pages : assemblage de blocs/sections L1. */
export const cmsPages = pgTable(
  'cms_pages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    slug: text('slug').notNull(),
    path: text('path').notNull(),
    title: text('title').notNull(),
    pageKind: text('page_kind').notNull().default('static'),
    boundEntityUid: text('bound_entity_uid'),
    blocks: jsonb('blocks').notNull().default([]),
    tree: jsonb('tree').notNull().default([]),
    seo: jsonb('seo').notNull().default({}),
    status: text('status').notNull().default('draft'),
    locale: text('locale').notNull().default('fr'),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cms_pages_site_path_locale_idx').on(table.siteId, table.path, table.locale).where(sql`deleted_at IS NULL`),
    index('cms_pages_site_status_idx').on(table.siteId, table.status).where(sql`deleted_at IS NULL`),
  ]
)
