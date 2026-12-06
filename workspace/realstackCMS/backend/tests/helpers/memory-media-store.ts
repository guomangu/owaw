import type { MediaInput, MediaRecord, MediaStore } from '../../src/cms/media/media-repo.js'

/** MediaStore mémoire pour tests (avec point focal). */
export function createMemoryMediaStore(): MediaStore & { records: Map<string, MediaRecord> } {
  const records = new Map<string, MediaRecord>()
  let seq = 0
  return {
    records,
    create: async (input: MediaInput) => {
      seq += 1
      const record: MediaRecord = {
        id: `media-${seq}`,
        siteId: input.siteId,
        filename: input.filename,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        storageKey: input.storageKey,
        url: input.url,
        width: null,
        height: null,
        focalX: 0.5,
        focalY: 0.5,
        blurhash: null,
        altText: input.altText ?? '',
        variants: {},
      }
      records.set(record.id, record)
      return record
    },
    findById: async (id) => records.get(id) ?? null,
    findByStorageKey: async (key) => [...records.values()].find((r) => r.storageKey === key) ?? null,
    listBySite: async (siteId, limit = 100) => [...records.values()].filter((r) => r.siteId === siteId).slice(0, Math.min(Math.max(1, limit), 500)),
    softDelete: async (id) => {
      records.delete(id)
    },
    updateProcessed: async (id, patch) => {
      const r = records.get(id)
      if (r) records.set(id, { ...r, width: patch.width, height: patch.height, variants: patch.variants })
    },
    updateFocal: async (id, focalX, focalY) => {
      const r = records.get(id)
      if (!r) {
        const err = new Error('MEDIA_NOT_FOUND') as Error & { code: string }
        err.code = 'MEDIA_NOT_FOUND'
        throw err
      }
      const updated = { ...r, focalX, focalY }
      records.set(id, updated)
      return updated
    },
  }
}
