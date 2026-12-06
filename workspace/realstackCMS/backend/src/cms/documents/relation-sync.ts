import { ApiError } from '../../lib/errors.js'
import type { EntityTypeDef, FieldDef } from '../registry/registry.types.js'
import type { DocumentRow, DocumentStore } from './document-store.types.js'
import type { RelationInput } from './document.types.js'

export interface ResolvedRelation {
  field: FieldDef
  targets: DocumentRow[]
}

export interface RelationSyncDeps {
  store: DocumentStore
  siteId: string
}

/** Valide et r\u00e9sout les relations d'entr\u00e9e (uuid ou slug) vers des documents cibles. */
export async function resolveRelations(
  deps: RelationSyncDeps,
  entity: EntityTypeDef,
  relations: Record<string, RelationInput>,
  existing: Record<string, string[]> = {},
): Promise<ResolvedRelation[]> {
  const out: ResolvedRelation[] = []
  for (const [fieldName, raw] of Object.entries(relations)) {
    const field = entity.fields.find((f) => f.name === fieldName)
    if (!field || field.fieldType !== 'relation' || !field.relationConfig) {
      throw new ApiError(400, 'INVALID_RELATION_FIELD', `Champ relation inconnu : "${fieldName}".`)
    }
    let ids: string[]
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      ids = raw.set ?? [...new Set([...(existing[fieldName] ?? []), ...(raw.connect ?? [])])].filter((id) => !raw.disconnect?.includes(id))
    } else ids = raw === null ? [] : Array.isArray(raw) ? raw : [raw]
    const cardinality = field.relationConfig.cardinality
    if ((cardinality === 'oneToOne' || cardinality === 'manyToOne') && ids.length > 1) {
      throw new ApiError(400, 'RELATION_CARDINALITY', `Le champ "${fieldName}" accepte un seul document (${cardinality}).`)
    }
    const targets: DocumentRow[] = []
    for (const idOrSlug of ids) {
      const found = await deps.store.findByIdOrSlug(deps.siteId, field.relationConfig.targetEntityUid, idOrSlug)
      if (!found) {
        throw new ApiError(404, 'RELATION_TARGET_NOT_FOUND', `Cible introuvable : "${idOrSlug}" (${field.relationConfig.targetEntityUid}).`)
      }
      targets.push(found)
    }
    out.push({ field, targets })
  }
  return out
}

/** Snapshot s\u00e9rialisable des relations pour les r\u00e9visions. */
export function relationsSnapshot(resolved: ResolvedRelation[]): Record<string, string[]> {
  const snap: Record<string, string[]> = {}
  for (const r of resolved) snap[r.field.name] = r.targets.map((t) => t.id)
  return snap
}

/**
 * Remplace les relations sortantes du document et g\u00e9n\u00e8re les relations
 * inverses (champ miroir) sur chaque cible.
 */
export async function syncRelations(
  store: DocumentStore,
  siteId: string,
  doc: DocumentRow,
  resolved: ResolvedRelation[]
): Promise<void> {
  const entries: { fieldName: string; targetDocId: string; position: number }[] = []
  for (const r of resolved) {
    r.targets.forEach((target, position) => entries.push({ fieldName: r.field.name, targetDocId: target.id, position }))
  }
  await store.replaceRelations(doc.id, entries)
  for (const r of resolved) {
    const inverse = r.field.relationConfig?.inverseField
    if (!inverse) continue
    for (const target of r.targets) {
      await store.upsertRelation({
        sourceDocId: target.id,
        sourceEntityUid: target.entityUid,
        fieldName: inverse,
        targetDocId: doc.id,
        targetEntityUid: doc.entityUid,
        position: 0,
      })
    }
  }
  void siteId
}
