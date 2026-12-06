import { ApiError } from '../../lib/errors.js'
import type { EntityTypeDef } from '../registry/registry.types.js'
import type { DocumentStore } from '../documents/document-store.types.js'
import { extractRichtextRefs } from './richtext-extract.js'

/** Vérifie que chaque lien interne richtext (docRef) pointe vers un document existant. */
export async function assertRichtextRefsExist(
  store: DocumentStore,
  siteId: string,
  entity: EntityTypeDef,
  data: Record<string, unknown>
): Promise<void> {
  for (const field of entity.fields) {
    if (field.fieldType !== 'richtext') continue
    const { docRefs } = extractRichtextRefs(data[field.name])
    for (const ref of docRefs) {
      const found = await store.findByIdOrSlug(siteId, ref.entityUid, ref.documentId)
      if (!found) {
        throw new ApiError(400, 'RICHTEXT_DEAD_LINK', `Lien interne mort dans "${field.name}" : ${ref.entityUid}/${ref.documentId} introuvable.`)
      }
    }
  }
}
