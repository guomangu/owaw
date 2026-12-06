import { sql } from 'drizzle-orm'
import {
  customType,
  doublePrecision,
  geometry,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  integer,
} from 'drizzle-orm/pg-core'

const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' })
import { cmsEntityTypes } from './entities.js'
import { cmsSites } from './sites.js'

/** Documents : instances d'entit\u00e9s, donn\u00e9es en JSONB + index plein texte + g\u00e9o. */
export const cmsDocuments = pgTable(
  'cms_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id').notNull().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    entityTypeId: uuid('entity_type_id').notNull().references(() => cmsEntityTypes.id),
    entityUid: text('entity_uid').notNull(),
    slug: text('slug'),
    locale: text('locale').notNull().default('fr'),
    status: text('status').notNull().default('draft'),
    data: jsonb('data').notNull().default({}),
    searchText: text('search_text').notNull().default(''),
    searchVector: tsvector('search_vector'),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    geom: geometry('geom', { type: 'point', srid: 4326 }),
    externalSource: text('external_source'),
    externalId: text('external_id'),
    authorId: uuid('author_id'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    firstPublishedAt: timestamp('first_published_at', { withTimezone: true }),
    workflowStageId: uuid('workflow_stage_id'),
    assigneeId: uuid('assignee_id'),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    scheduledUnpublishAt: timestamp('scheduled_unpublish_at', { withTimezone: true }),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cms_docs_logical_locale_idx')
      .on(table.siteId, table.entityUid, table.documentId, table.locale)
      .where(sql`deleted_at IS NULL`),
    uniqueIndex('cms_docs_slug_locale_idx')
      .on(table.siteId, table.entityUid, table.slug, table.locale)
      .where(sql`slug IS NOT NULL AND deleted_at IS NULL`),
    uniqueIndex('cms_docs_external_idx')
      .on(table.siteId, table.entityUid, table.externalSource, table.externalId)
      .where(sql`external_source IS NOT NULL AND external_id IS NOT NULL AND deleted_at IS NULL`),
    index('cms_docs_list_idx').on(table.siteId, table.entityUid, table.status, table.createdAt).where(sql`deleted_at IS NULL`),
    index('cms_docs_data_gin_idx').using('gin', table.data),
    index('cms_docs_search_gin_idx').using('gin', table.searchVector),
    index('cms_docs_geom_gist_idx').using('gist', table.geom),
  ]
)

/** Graphe de relations typ\u00e9es entre documents. */
export const cmsDocumentRelations = pgTable(
  'cms_document_relations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    sourceDocId: uuid('source_doc_id').notNull().references(() => cmsDocuments.id),
    sourceEntityUid: text('source_entity_uid').notNull(),
    fieldName: text('field_name').notNull(),
    targetDocId: uuid('target_doc_id').notNull().references(() => cmsDocuments.id),
    targetEntityUid: text('target_entity_uid').notNull(),
    position: integer('position').notNull().default(0),
    meta: jsonb('meta').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('cms_doc_rel_unique_idx').on(table.sourceDocId, table.fieldName, table.targetDocId),
    index('cms_doc_rel_source_idx').on(table.sourceDocId, table.fieldName, table.position),
    index('cms_doc_rel_target_idx').on(table.targetDocId, table.fieldName),
  ]
)
