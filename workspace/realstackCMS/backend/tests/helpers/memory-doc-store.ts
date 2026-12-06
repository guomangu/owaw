import { randomUUID } from 'node:crypto'
import { matchesAst } from '../../src/cms/documents/filter-eval.js'
import type {
  DocumentRow,
  DocumentStore,
  NewDocumentRow,
  QueryParams,
  RelationRow,
  RevisionRow,
} from '../../src/cms/documents/document-store.types.js'
import type { SortClause } from '../../src/cms/documents/sort-pagination.js'

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6_371_000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * r * Math.asin(Math.sqrt(a))
}

const sysValue = (doc: DocumentRow, field: string): unknown =>
  ({
    id: doc.id,
    documentId: doc.documentId,
    entityUid: doc.entityUid,
    slug: doc.slug,
    locale: doc.locale,
    status: doc.status,
    version: doc.version,
    createdAt: new Date(doc.createdAt).getTime(),
    updatedAt: new Date(doc.updatedAt).getTime(),
    publishedAt: doc.publishedAt ? new Date(doc.publishedAt).getTime() : null,
  })[field] ?? doc.data[field]

function sortRows(rows: DocumentRow[], sort: SortClause[]): DocumentRow[] {
  return [...rows].sort((a, b) => {
    for (const clause of sort) {
      const va = sysValue(a, clause.field)
      const vb = sysValue(b, clause.field)
      if (va === vb) continue
      const cmp = va === null || va === undefined ? -1 : vb === null || vb === undefined ? 1 : va < (vb as never) ? -1 : 1
      return clause.dir === 'asc' ? cmp : -cmp
    }
    return 0
  })
}

/** DocumentStore en m\u00e9moire pour les tests (\u00e9valuation JS de l'AST de filtres). */
export function createMemoryDocStore(): DocumentStore {
  const docs: DocumentRow[] = []
  const rels: RelationRow[] = []
  const revs: RevisionRow[] = []
  const relTargets = (docId: string, field: string) =>
    rels.filter((r) => r.sourceDocId === docId && r.fieldName === field).map((r) => docs.find((d) => d.id === r.targetDocId)).filter((d): d is DocumentRow => Boolean(d) && !d.deletedAt)

  return {
    queryDocuments: async (params: QueryParams) => {
      let rows = docs.filter(
        (d) => d.siteId === params.siteId && d.entityUid === params.entityUid && !d.deletedAt
      )
      if (params.status && params.status !== 'all') rows = rows.filter((d) => d.status === params.status)
      if (params.locale) rows = rows.filter((d) => d.locale === params.locale)
      if (params.ast) rows = rows.filter((d) => matchesAst(d, params.ast!, relTargets))
      if (params.q) rows = rows.filter((d) => d.searchText.toLowerCase().includes(params.q!.toLowerCase()))
      if (params.near) {
        rows = rows.filter(
          (d) => d.latitude != null && d.longitude != null && haversineMeters(params.near!.lat, params.near!.lng, d.latitude!, d.longitude!) <= params.near!.radiusKm * 1000
        )
        rows.sort((a, b) => haversineMeters(params.near!.lat, params.near!.lng, a.latitude!, a.longitude!) - haversineMeters(params.near!.lat, params.near!.lng, b.latitude!, b.longitude!))
      } else {
        rows = sortRows(rows, params.sort)
      }
      const total = rows.length
      return { items: rows.slice(params.offset, params.offset + params.limit), total }
    },
    findByIdOrSlug: async (siteId, entityUid, idOrSlug, locale) =>
      docs.find((d) => d.siteId === siteId && d.entityUid === entityUid && !d.deletedAt && (d.id === idOrSlug || d.slug === idOrSlug) && (!locale || d.locale === locale)) ?? null,
    findByExternal: async (siteId, entityUid, source, externalId) =>
      docs.find((d) => d.siteId === siteId && d.entityUid === entityUid && !d.deletedAt && d.externalSource === source && d.externalId === externalId) ?? null,
    insertDocument: async (row: NewDocumentRow) => {
      const doc: DocumentRow = { ...row, id: randomUUID(), createdAt: new Date(), updatedAt: new Date() }
      docs.push(doc)
      return doc
    },
    updateDocument: async (id, patch) => {
      const doc = docs.find((d) => d.id === id)
      if (!doc) return null
      Object.assign(doc, patch, { updatedAt: new Date() })
      return doc
    },
    softDeleteDocument: async (id) => {
      const doc = docs.find((d) => d.id === id)
      if (!doc) return null
      doc.deletedAt = new Date()
      return doc
    },
    relationsForSources: async (sourceDocIds, fieldNames) =>
      rels.filter((r) => sourceDocIds.includes(r.sourceDocId) && (!fieldNames || fieldNames.includes(r.fieldName))),
    relationsForDoc: async (docId) => rels.filter((r) => r.sourceDocId === docId),
    relationsForTarget: async (docId) => rels.filter((r) => r.targetDocId === docId),
    replaceRelations: async (docId, entries) => {
      for (let i = rels.length - 1; i >= 0; i -= 1) if (rels[i].sourceDocId === docId) rels.splice(i, 1)
      for (const e of entries) {
        const src = docs.find((d) => d.id === docId)!
        const tgt = docs.find((d) => d.id === e.targetDocId)!
        rels.push({ id: randomUUID(), siteId: src.siteId, sourceDocId: docId, sourceEntityUid: src.entityUid, fieldName: e.fieldName, targetDocId: e.targetDocId, targetEntityUid: tgt.entityUid, position: e.position })
      }
    },
    upsertRelation: async (entry) => {
      if (!rels.some((r) => r.sourceDocId === entry.sourceDocId && r.fieldName === entry.fieldName && r.targetDocId === entry.targetDocId)) {
        const src = docs.find((d) => d.id === entry.sourceDocId)
        rels.push({ id: randomUUID(), siteId: src?.siteId ?? '', ...entry })
      }
    },
    docsByIds: async (ids) => docs.filter((d) => ids.includes(d.id) && !d.deletedAt),
    insertRevision: async (rev) => {
      const row: RevisionRow = { ...rev, id: randomUUID(), createdAt: new Date() }
      revs.push(row)
      return row
    },
    listRevisions: async (docRowId, limit) => revs.filter((r) => r.docRowId === docRowId).sort((a, b) => b.version - a.version).slice(0, limit),
    findRevision: async (docRowId, version) => revs.find((r) => r.docRowId === docRowId && r.version === version) ?? null,
  }
}
