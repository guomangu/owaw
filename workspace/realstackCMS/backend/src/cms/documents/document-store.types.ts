import type { FieldDef } from '../registry/registry.types.js'
import type { FilterAst } from './filter-compiler.js'
import type { NearFilter } from './document.types.js'
import type { SortClause } from './sort-pagination.js'

/** Ligne cms_documents (valeurs s\u00e9rialisables). */
export interface DocumentRow {
  id: string
  documentId: string
  siteId: string
  entityTypeId: string
  entityUid: string
  slug: string | null
  locale: string
  status: string
  data: Record<string, unknown>
  searchText: string
  latitude: number | null
  longitude: number | null
  externalSource: string | null
  externalId: string | null
  authorId: string | null
  publishedAt: Date | string | null
  firstPublishedAt?: Date | string | null
  workflowStageId?: string | null
  assigneeId?: string | null
  scheduledAt: Date | string | null
  scheduledUnpublishAt: Date | string | null
  version: number
  createdAt: Date | string
  updatedAt: Date | string
  deletedAt: Date | string | null
}

export interface NewDocumentRow extends Omit<DocumentRow, 'id' | 'createdAt' | 'updatedAt'> {}

export interface RelationRow {
  id: string
  siteId: string
  sourceDocId: string
  sourceEntityUid: string
  fieldName: string
  targetDocId: string
  targetEntityUid: string
  position: number
}

export interface RevisionRow {
  id: string
  docRowId: string
  version: number
  status: string
  data: Record<string, unknown>
  relationsSnapshot: Record<string, unknown>
  actorType: string
  actorId: string | null
  changeSummary: string | null
  createdAt: Date | string
}

export interface QueryParams {
  siteId: string
  entityUid: string
  status?: string
  scheduledUnpublishAt?: Date | string | null
  locale?: string
  ast?: FilterAst
  q?: string
  near?: NearFilter
  sort: SortClause[]
  limit: number
  offset: number
  fieldByName: Map<string, FieldDef>
}

/** Port de persistance des documents (Drizzle en prod, m\u00e9moire en test). */
export interface DocumentStore {
  queryDocuments: (params: QueryParams) => Promise<{ items: DocumentRow[]; total: number }>
  findByIdOrSlug: (siteId: string, entityUid: string, idOrSlug: string, locale?: string) => Promise<DocumentRow | null>
  findByExternal: (siteId: string, entityUid: string, source: string, externalId: string) => Promise<DocumentRow | null>
  insertDocument: (row: NewDocumentRow) => Promise<DocumentRow>
  updateDocument: (id: string, patch: Partial<DocumentRow>) => Promise<DocumentRow | null>
  softDeleteDocument: (id: string) => Promise<DocumentRow | null>
  relationsForSources: (sourceDocIds: string[], fieldNames?: string[]) => Promise<RelationRow[]>
  relationsForDoc: (docId: string) => Promise<RelationRow[]>
  relationsForTarget: (docId: string) => Promise<RelationRow[]>
  replaceRelations: (docId: string, entries: { fieldName: string; targetDocId: string; position: number }[]) => Promise<void>
  upsertRelation: (entry: Omit<RelationRow, 'id' | 'siteId'>) => Promise<void>
  docsByIds: (ids: string[]) => Promise<DocumentRow[]>
  insertRevision: (rev: Omit<RevisionRow, 'id' | 'createdAt'>) => Promise<RevisionRow>
  listRevisions: (docRowId: string, limit: number) => Promise<RevisionRow[]>
  findRevision: (docRowId: string, version: number) => Promise<RevisionRow | null>
}
