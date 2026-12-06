import { randomUUID } from 'node:crypto'
import { ApiError } from '../../lib/errors.js'
import { validateDocumentData } from '../registry/zod-compiler.js'
import { autoSlug, buildSearchText, extractGeo } from './search-indexer.js'
import { resolveRelations, syncRelations } from './relation-sync.js'
import type { MutationCtx } from './document-mutation-helpers.js'
import { assertRichtextRefsExist } from '../richtext/richtext-refs.js'
import type { ActorContext, CreateDocumentInput, DocumentEnvelope } from './document.types.js'
import { assertUniqueValues } from './document-unique.js'
import { hashPasswordFields } from './document-password.js'

/** Cr\u00e9ation d'un document : validation Zod dynamique, indexation, relations, r\u00e9vision v1. */
export async function createDocument(
  ctx: MutationCtx,
  input: CreateDocumentInput,
  actor: ActorContext
): Promise<DocumentEnvelope> {
  const { deps, siteId, entityUid, common, invalidate, writeRevision, envelopeFor } = ctx
  const { store } = deps
  const { entity } = await common(siteId, entityUid)
  const data = hashPasswordFields(entity, input.data)
  const validation = validateDocumentData(entity, data, await ctx.componentMap())
  if (!validation.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Donn\u00e9es invalides.', { errors: validation.errors })
  }
  await assertRichtextRefsExist(store, siteId, entity, data)
  await assertUniqueValues(store, entity, siteId, entityUid, input.locale ?? 'fr', data)
  const resolved = input.relations ? await resolveRelations({ store, siteId }, entity, input.relations) : []
  const slug = input.slug ?? autoSlug(entity, data)
  const geo = extractGeo(entity, data)
  const row = await store.insertDocument({
    documentId: randomUUID(),
    siteId,
    entityTypeId: entity.id,
    entityUid,
    slug,
    locale: input.locale ?? 'fr',
    status: input.status ?? 'draft',
    data,
    searchText: buildSearchText(entity, data),
    latitude: geo.latitude,
    longitude: geo.longitude,
    externalSource: null,
    externalId: null,
    authorId: actor.id,
    publishedAt: null,
    scheduledAt: null,
    scheduledUnpublishAt: null,
    version: 1,
    deletedAt: null,
  })
  await syncRelations(store, siteId, row, resolved)
  await writeRevision(row, 'create', actor)
  await invalidate()
  await deps.events?.emit({ type: 'document.created', siteId, documentId: row.id, entityUid, payload: { status: row.status, slug: row.slug } })
  return envelopeFor(row)
}
