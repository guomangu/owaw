import { and, desc, eq, isNull } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsMedia } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'

export interface MediaRecord {
  id: string
  siteId: string
  filename: string
  mimeType: string
  sizeBytes: number
  storageKey: string
  url: string
  width: number | null
  height: number | null
  focalX: number
  focalY: number
  blurhash: string | null
  altText: string
  variants: Record<string, unknown>
}

export interface MediaInput {
  siteId: string
  filename: string
  mimeType: string
  sizeBytes: number
  storageKey: string
  url: string
  altText?: string
}

export interface MediaStore {
  create: (input: MediaInput) => Promise<MediaRecord>
  findById: (id: string) => Promise<MediaRecord | null>
  findByStorageKey: (key: string) => Promise<MediaRecord | null>
  listBySite: (siteId: string, limit?: number) => Promise<MediaRecord[]>
  softDelete: (id: string) => Promise<void>
  updateProcessed: (id: string, patch: { width: number | null; height: number | null; variants: Record<string, unknown> }) => Promise<void>
  updateFocal: (id: string, focalX: number, focalY: number) => Promise<MediaRecord>
}

const rowToMedia = (r: Record<string, unknown>): MediaRecord => ({
  id: String(r.id),
  siteId: String(r.siteId),
  filename: String(r.filename),
  mimeType: String(r.mimeType),
  sizeBytes: Number(r.sizeBytes),
  storageKey: String(r.storageKey),
  url: String(r.url),
  width: r.width == null ? null : Number(r.width),
  height: r.height == null ? null : Number(r.height),
  focalX: r.focalX == null ? 0.5 : Number(r.focalX),
  focalY: r.focalY == null ? 0.5 : Number(r.focalY),
  blurhash: r.blurhash == null ? null : String(r.blurhash),
  altText: String(r.altText ?? ''),
  variants: (r.variants ?? {}) as Record<string, unknown>,
})

/** MediaStore Drizzle. */
export function createDrizzleMediaStore(): MediaStore {
  const db = () => getDb()
  return {
    create: async (input) => {
      const [row] = await db().insert(cmsMedia).values({ ...input, altText: input.altText ?? '' }).returning()
      return rowToMedia(row)
    },
    findById: async (id) => {
      const [row] = await db().select().from(cmsMedia).where(and(eq(cmsMedia.id, id), isNull(cmsMedia.deletedAt))).limit(1)
      return row ? rowToMedia(row) : null
    },
    findByStorageKey: async (key) => {
      const [row] = await db().select().from(cmsMedia).where(and(eq(cmsMedia.storageKey, key), isNull(cmsMedia.deletedAt))).limit(1)
      return row ? rowToMedia(row) : null
    },
    listBySite: async (siteId, limit = 100) => {
      const rows = await db()
        .select()
        .from(cmsMedia)
        .where(and(eq(cmsMedia.siteId, siteId), isNull(cmsMedia.deletedAt)))
        .orderBy(desc(cmsMedia.createdAt))
        .limit(Math.min(Math.max(1, limit), 500))
      return rows.map((r) => rowToMedia(r))
    },
    softDelete: async (id) => {
      const [row] = await db().update(cmsMedia).set({ deletedAt: new Date() }).where(and(eq(cmsMedia.id, id), isNull(cmsMedia.deletedAt))).returning()
      if (!row) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'M\u00e9dia introuvable.')
    },
    updateProcessed: async (id, patch) => {
      await db().update(cmsMedia).set({ width: patch.width, height: patch.height, variants: patch.variants }).where(eq(cmsMedia.id, id))
    },
    updateFocal: async (id, focalX, focalY) => {
      const [row] = await db().update(cmsMedia).set({ focalX, focalY }).where(and(eq(cmsMedia.id, id), isNull(cmsMedia.deletedAt))).returning()
      if (!row) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Média introuvable.')
      return rowToMedia(row)
    },
  }
}
