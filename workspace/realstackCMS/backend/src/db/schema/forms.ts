import { boolean, index, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Définitions de formulaires du plugin officiel `forms` (D12), par site. */
export const cmsForms = pgTable(
  'cms_forms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').references(() => cmsSites.id),
    uid: text('uid').notNull(),
    name: text('name').notNull(),
    entityUid: text('entity_uid'),
    fields: jsonb('fields').notNull().default([]),
    steps: jsonb('steps').notNull().default([]),
    contentMapping: jsonb('content_mapping'),
    accessPolicy: jsonb('access_policy').notNull().default({ submitRole: 'public', editOwn: false }),
    moderationEnabled: boolean('moderation_enabled').notNull().default(false),
    honeypot: text('honeypot').notNull().default('website'),
    status: text('status').notNull().default('published'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('cms_forms_site_uid').on(table.siteId, table.uid), index('cms_forms_site_idx').on(table.siteId, table.status)]
)

/** Soumissions de formulaires (anti-spam : honeypot + rate-limit côté service). */
export const cmsFormSubmissions = pgTable(
  'cms_form_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').references(() => cmsSites.id),
    formId: uuid('form_id').notNull(),
    data: jsonb('data').notNull().default({}),
    ownerUserId: uuid('owner_user_id'),
    editTokenHash: text('edit_token_hash'),
    moderationStatus: text('moderation_status').notNull().default('published'),
    targetDocumentId: uuid('target_document_id'),
    computed: jsonb('computed').notNull().default({}),
    ip: text('ip'),
    status: text('status').notNull().default('received'), // 'received' | 'spam'
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_form_sub_site_idx').on(table.siteId, table.formId, table.createdAt)]
)
