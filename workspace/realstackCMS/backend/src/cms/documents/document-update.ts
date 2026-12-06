import { ApiError } from '../../lib/errors.js'
import { validateDocumentData } from '../registry/zod-compiler.js'
import { autoSlug, buildSearchText, extractGeo } from './search-indexer.js'
import { resolveRelations, syncRelations } from './relation-sync.js'
import type { MutationCtx } from './document-mutation-helpers.js'
import { assertRichtextRefsExist } from '../richtext/richtext-refs.js'
import type { ActorContext, DocumentEnvelope, UpdateDocumentInput } from './document.types.js'
import { assertUniqueValues } from './document-unique.js'
import { hashPasswordFields } from './document-password.js'

/** Mise \u00e0 jour partielle (+ alias 301 si slug chang\u00e9 sur un document publi\u00e9) + soft-delete. */
export async function updateDocument(
  ctx: MutationCtx,
  id: string,
  input: UpdateDocumentInput,
  actor: ActorContext
): Promise<DocumentEnvelope> {
  const { deps, siteId, entityUid, common, invalidate, mustRow, writeRevision, envelopeFor } = ctx
  const { store, aliases } = deps
  const { entity } = await common(siteId, entityUid)
  const row = await mustRow(id)
  const data = hashPasswordFields(entity, { ...row.data, ...(input.data ?? {}) })
  const validation = validateDocumentData(entity, data, await ctx.componentMap())
  if (!validation.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Donn\u00e9es invalides.', { errors: validation.errors })
  }
  await assertRichtextRefsExist(store, siteId, entity, data)
  await assertUniqueValues(store, entity, siteId, entityUid, row.locale, data, row.id)
  const slug = input.slug !== undefined ? input.slug : row.slug ?? autoSlug(entity, data)
  if (row.status === 'published' && slug && row.slug && slug !== row.slug) {
    if (aliases) {
      await aliases.create({ siteId, sourcePath: `/${entityUid}/${row.slug}`, targetPath: `/${entityUid}/${slug}`, httpCode: 301, entityDocId: row.id })
    }
    const redirects = deps.redirects
    if (redirects) {
      const source = `/${entityUid}/${row.slug}`
      if (!(await redirects.findBySource(siteId, source))) {
        await redirects.create(siteId, { sourcePath: source, targetPath: `/${entityUid}/${slug}`, statusCode: 301 })
      }
    }
  }
  const geo = extractGeo(entity, data)
  const updated = await store.updateDocument(row.id, {
    data,
    slug,
    status: input.status ?? row.status,
    searchText: buildSearchText(entity, data),
    latitude: geo.latitude,
    longitude: geo.longitude,
    version: row.version + 1,
  })
  const finalRow = updated ?? row
  if (input.relations) {
    const current = await store.relationsForDoc(row.id)
    const existing = Object.fromEntries([...new Set(current.map((rel) => rel.fieldName))].map((name) => [name, current.filter((rel) => rel.fieldName === name).map((rel) => rel.targetDocId)]))
    const resolved = await resolveRelations({ store, siteId }, entity, input.relations, existing)
    await syncRelations(store, siteId, finalRow, resolved)
  }
  await writeRevision(finalRow, 'update', actor)
  await invalidate()
  await deps.events?.emit({ type: 'document.updated', siteId, documentId: finalRow.id, entityUid, payload: { status: finalRow.status } })
  if (finalRow.status === 'draft') {
    await deps.events?.emit({ type: 'preview.updated', siteId, documentId: finalRow.id, entityUid })
  }
  return envelopeFor(finalRow)
}

/** Soft-delete avec respect de onDelete ('restrict' bloque, sinon unlink). */
export async function deleteDocument(
  ctx: MutationCtx,
  id: string,
  actor: ActorContext
): Promise<{ id: string; deletedAt: string }> {
  const { deps, siteId, entityUid, common, invalidate, mustRow, writeRevision } = ctx
  const { store } = deps
  const row = await mustRow(id)
  const { byUid } = await common(siteId, entityUid)
  const incoming = await store.relationsForTarget(row.id)
  for (const rel of incoming) {
    const sourceEntity = byUid.get(rel.sourceEntityUid)
    const field = sourceEntity?.fields.find((f) => f.name === rel.fieldName)
    if (field?.relationConfig?.onDelete === 'restrict') {
      throw new ApiError(409, 'DELETE_RESTRICTED', `Suppression refus\u00e9e : li\u00e9 par ${rel.sourceEntityUid}.${rel.fieldName} (onDelete=restrict).`)
    }
  }
  for (const rel of incoming) {
    const remaining = (await store.relationsForDoc(rel.sourceDocId)).filter((r) => r.targetDocId !== row.id)
    await store.replaceRelations(
      rel.sourceDocId,
      remaining.map((r) => ({ fieldName: r.fieldName, targetDocId: r.targetDocId, position: r.position }))
    )
  }
  const deleted = await store.softDeleteDocument(row.id)
  await writeRevision(deleted ?? row, 'delete', actor)
  await invalidate()
  await deps.events?.emit({ type: 'document.deleted', siteId, documentId: row.id, entityUid })
  return { id: row.id, deletedAt: new Date((deleted ?? row).deletedAt ?? new Date()).toISOString() }
}
