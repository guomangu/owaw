import type { DocumentRow } from './document-store.types.js'
import type { EntityTypeDef } from '../registry/registry.types.js'
import { SYSTEM_FIELDS } from '../registry/registry.types.js'
import type { FilterContext } from './filter-compiler.js'
import type { PopulateContext } from './populate-normalize.js'
import type { DocumentStore } from './document-store.types.js'
import type { DocumentEnvelope } from './document.types.js'

/** Construit le contexte de compilation des filtres pour une entit\u00e9 (+ cibles de relations). */
export function filterCtx(entity: EntityTypeDef, byUid: Map<string, EntityTypeDef>): FilterContext {
  const fieldByName = new Map(entity.fields.map((f) => [f.name, f]))
  return {
    allowed: new Set([...SYSTEM_FIELDS, ...entity.fields.map((f) => f.name)]),
    fieldByName,
    resolveRelationTarget: (fieldName) => {
      const def = fieldByName.get(fieldName)
      const targetUid = def?.relationConfig?.targetEntityUid
      const target = targetUid ? byUid.get(targetUid) : undefined
      return target ? filterCtx(target, byUid) : null
    },
  }
}

/** Construit le contexte de populate BFS pour une entit\u00e9. */
export function popCtx(entity: EntityTypeDef, byUid: Map<string, EntityTypeDef>, store: DocumentStore): PopulateContext {
  return {
    store,
    fieldByName: new Map(entity.fields.map((f) => [f.name, f])),
    resolveRelationTarget: (entityUid: string, field: string) => {
      const current = entityUid === entity.uid ? entity : byUid.get(entityUid)
      const def = current?.fields.find((f) => f.name === field)
      const targetUid = def?.relationConfig?.targetEntityUid
      const target = targetUid ? byUid.get(targetUid) : undefined
      return current && target ? popCtx(target, byUid, store) : null
    },
  }
}

/** Construit l'enveloppe canonique d'un document. */
export function toEnvelope(row: DocumentRow, relations: Record<string, unknown>): DocumentEnvelope {
  return {
    id: row.id,
    documentId: row.documentId,
    entityUid: row.entityUid,
    slug: row.slug,
    locale: row.locale,
    status: row.status,
    data: row.data,
    relations: relations as DocumentEnvelope['relations'],
    computed: {},
    version: row.version,
    publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
    firstPublishedAt: row.firstPublishedAt ? new Date(row.firstPublishedAt).toISOString() : null,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  }
}
