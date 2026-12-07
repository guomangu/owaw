import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Types d'entit\u00e9s d'un site (collection ou single type). */
export const cmsEntityTypes = pgTable(
  'cms_entity_types',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    uid: text('uid').notNull(),
    displayName: text('display_name').notNull(),
    singularName: text('singular_name').notNull(),
    pluralName: text('plural_name').notNull(),
    kind: text('kind').notNull().default('collection'),
    icon: text('icon').notNull().default('layers'),
    description: text('description'),
    slugField: text('slug_field'),
    hasGeo: boolean('has_geo').notNull().default(false),
    draftAndPublish: boolean('draft_and_publish').notNull().default(true),
    i18nEnabled: boolean('i18n_enabled').notNull().default(false),
    defaultCardUid: text('default_card_uid'),
    config: jsonb('config').notNull().default({}),
    groupId: uuid('group_id'),
    pathPattern: text('path_pattern'),
    mainField: text('main_field'),
    listConfig: jsonb('list_config').notNull().default({}),
    editConfig: jsonb('edit_config').notNull().default({}),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cms_entity_types_site_uid_idx').on(table.siteId, table.uid).where(sql`deleted_at IS NULL`),
    index('cms_entity_types_site_idx').on(table.siteId),
  ]
)

/** D\u00e9finition typ\u00e9e des champs (scalaires, m\u00e9dia, g\u00e9o, relation, json). */
export const cmsFields = pgTable(
  'cms_fields',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    entityTypeId: uuid('entity_type_id').notNull().references(() => cmsEntityTypes.id),
    name: text('name').notNull(),
    label: text('label').notNull(),
    fieldType: text('field_type').notNull(),
    tabName: text('tab_name').default('Contenu'),
    widthPct: integer('width_pct').notNull().default(100),
    conditionJson: jsonb('condition_json'),
    helpText: text('help_text'),
    reusableFieldId: uuid('reusable_field_id'),
    required: boolean('required').notNull().default(false),
    uniqueValue: boolean('unique_value').notNull().default(false),
    indexed: boolean('indexed').notNull().default(false),
    searchable: boolean('searchable').notNull().default(true),
    localized: boolean('localized').notNull().default(false),
    defaultValue: jsonb('default_value'),
    validationRules: jsonb('validation_rules').notNull().default({}),
    relationConfig: jsonb('relation_config'),
    uiHints: jsonb('ui_hints').notNull().default({}),
    position: integer('position').notNull().default(0),
    private: boolean('private').notNull().default(false),
    configurable: boolean('configurable').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('cms_fields_width_pct_check', sql`${table.widthPct} IN (25, 50, 75, 100)`),
    uniqueIndex('cms_fields_entity_name_idx').on(table.entityTypeId, table.name),
    index('cms_fields_entity_pos_idx').on(table.entityTypeId, table.position),
  ]
)
