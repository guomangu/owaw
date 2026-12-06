import type { DocumentRow, RelationRow, RevisionRow } from './document-store.types.js'

type Row = Record<string, unknown>
const str = (v: unknown): string => String(v)
const strN = (v: unknown): string | null => (v == null ? null : String(v))

/** Convertit une ligne Drizzle cms_documents en DocumentRow. */
export function docRow(r: Row): DocumentRow {
  return {
    id: str(r.id),
    documentId: str(r.documentId),
    siteId: str(r.siteId),
    entityTypeId: str(r.entityTypeId),
    entityUid: str(r.entityUid),
    slug: strN(r.slug),
    locale: str(r.locale),
    status: str(r.status),
    data: (r.data ?? {}) as Record<string, unknown>,
    searchText: str(r.searchText ?? ''),
    latitude: r.latitude == null ? null : Number(r.latitude),
    longitude: r.longitude == null ? null : Number(r.longitude),
    externalSource: strN(r.externalSource),
    externalId: strN(r.externalId),
    authorId: strN(r.authorId),
    publishedAt: (r.publishedAt as Date | null) ?? null,
    firstPublishedAt: (r.firstPublishedAt as Date | null) ?? null,
    workflowStageId: (r.workflowStageId as string | null) ?? null,
    assigneeId: (r.assigneeId as string | null) ?? null,
    scheduledAt: (r.scheduledAt as Date | null) ?? null,
    scheduledUnpublishAt: (r.scheduledUnpublishAt as Date | null) ?? null,
    version: Number(r.version ?? 1),
    createdAt: r.createdAt as Date,
    updatedAt: r.updatedAt as Date,
    deletedAt: (r.deletedAt as Date | null) ?? null,
  }
}

/** Convertit une ligne Drizzle cms_document_relations en RelationRow. */
export function relRow(r: Row): RelationRow {
  return {
    id: str(r.id),
    siteId: str(r.siteId),
    sourceDocId: str(r.sourceDocId),
    sourceEntityUid: str(r.sourceEntityUid),
    fieldName: str(r.fieldName),
    targetDocId: str(r.targetDocId),
    targetEntityUid: str(r.targetEntityUid),
    position: Number(r.position ?? 0),
  }
}

/** Convertit une ligne Drizzle cms_document_revisions en RevisionRow. */
export function revRow(r: Row): RevisionRow {
  return {
    id: str(r.id),
    docRowId: str(r.docRowId),
    version: Number(r.version),
    status: str(r.status),
    data: (r.data ?? {}) as Record<string, unknown>,
    relationsSnapshot: (r.relationsSnapshot ?? {}) as Record<string, unknown>,
    actorType: str(r.actorType),
    actorId: strN(r.actorId),
    changeSummary: strN(r.changeSummary),
    createdAt: r.createdAt as Date,
  }
}
