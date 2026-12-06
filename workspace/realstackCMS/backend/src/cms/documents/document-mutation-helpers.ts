import { ApiError } from '../../lib/errors.js'
import type { EntityTypeDef } from '../registry/registry.types.js'
import { populateDocuments } from './populate-engine.js'
import { popCtx, toEnvelope } from './document-context.js'
import type { DocumentRow } from './document-store.types.js'
import type { ActorContext, DocumentEnvelope } from './document.types.js'
import type { ComponentDef } from '../registry/component.types.js'
import type { DocumentServiceDeps } from './document-service.js'

export type Common = (
  siteId: string,
  entityUid: string
) => Promise<{ entity: EntityTypeDef; byUid: Map<string, EntityTypeDef> }>

export interface MutationCtx {
  deps: DocumentServiceDeps
  siteId: string
  entityUid: string
  common: Common
  invalidate: () => Promise<void>
  mustRow: (id: string) => Promise<DocumentRow>
  writeRevision: (row: DocumentRow, summary: string, actor: ActorContext) => Promise<void>
  envelopeFor: (row: DocumentRow) => Promise<DocumentEnvelope>
  componentMap: () => Promise<Map<string, ComponentDef> | undefined>
}

/** Helpers partag\u00e9s par toutes les mutations du Document Service. */
export function createMutationCtx(deps: DocumentServiceDeps, siteId: string, entityUid: string, common: Common): MutationCtx {
  const { store, tagCache } = deps
  const invalidate = async () => {
    await tagCache?.invalidateTags([`site:${siteId}`, `entity:${siteId}:${entityUid}`])
  }
  let cachedComponents: Map<string, ComponentDef> | undefined | null = null
  const componentMap = async () => {
    if (!deps.components) return undefined
    if (cachedComponents === null) cachedComponents = new Map((await deps.components.listBySite(siteId)).map((c) => [c.uid, c]))
    return cachedComponents
  }
  const mustRow = async (id: string) => {
    const row = await store.findByIdOrSlug(siteId, entityUid, id)
    if (!row) throw new ApiError(404, 'DOCUMENT_NOT_FOUND', `Document introuvable : ${id}.`)
    return row
  }
  const writeRevision = async (row: DocumentRow, summary: string, actor: ActorContext) => {
    const rels = await store.relationsForDoc(row.id)
    const snap: Record<string, string[]> = {}
    for (const r of rels) (snap[r.fieldName] ??= []).push(r.targetDocId)
    await store.insertRevision({
      docRowId: row.id,
      version: row.version,
      status: row.status,
      data: row.data,
      relationsSnapshot: snap,
      actorType: actor.type,
      actorId: actor.id,
      changeSummary: summary,
    })
  }
  const envelopeFor = async (row: DocumentRow) => {
    const { entity, byUid } = await common(siteId, entityUid)
    const rels = await store.relationsForDoc(row.id)
    const populate: Record<string, true> = Object.fromEntries(rels.map((r) => [r.fieldName, true]))
    const populated = await populateDocuments([row], populate, popCtx(entity, byUid, store))
    return toEnvelope(row, populated.get(row.id) ?? {})
  }
  return { deps, siteId, entityUid, common, invalidate, mustRow, writeRevision, envelopeFor, componentMap }
}
