/** Port minimal pour tests : upsert par (site_id, entity_uid, external_source, external_id). */
export interface CmsSinkStore {
  findByExternal: (input: { siteId: string; entityUid: string; externalSource: string; externalId: string }) => Promise<{ id: string } | null>
  insertDoc: (input: CmsSinkInput & { documentId: string }) => Promise<{ id: string }>
  updateDoc: (id: string, input: Partial<CmsSinkInput>) => Promise<void>
  link: (entry: { sourceDocId: string; fieldName: string; targetDocId: string; position: number }) => Promise<void>
}

export interface CmsSinkInput {
  siteId: string
  entityUid: string
  externalSource: string
  externalId: string
  data: Record<string, unknown>
  slug?: string | null
  status?: string
  locale?: string
  searchText?: string
}

export interface CmsSinkResult {
  id: string
  created: boolean
}

/** Upsert idempotent d'un document ingere par un adaptateur externe + liens enfants. */
export async function upsertDocument(store: CmsSinkStore, input: CmsSinkInput): Promise<CmsSinkResult> {
  const existing = await store.findByExternal(input)
  if (existing) {
    await store.updateDoc(existing.id, { data: input.data, slug: input.slug ?? null, status: input.status ?? 'published', searchText: input.searchText ?? '' })
    return { id: existing.id, created: false }
  }
  const row = await store.insertDoc({ ...input, documentId: crypto.randomUUID(), status: input.status ?? 'published' })
  return { id: row.id, created: true }
}

/** Relie des documents enfants a un parent (cms_document_relations). */
export async function linkChildren(
  store: CmsSinkStore,
  parent: { siteId: string; sourceDocId: string; sourceEntityUid: string },
  fieldName: string,
  children: { targetDocId: string; targetEntityUid: string }[]
): Promise<void> {
  for (const [position, child] of children.entries()) {
    await store.link({ sourceDocId: parent.sourceDocId, fieldName, targetDocId: child.targetDocId, position })
  }
  void parent.siteId
  void parent.sourceEntityUid
}
