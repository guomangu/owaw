import { ApiError } from '../../lib/errors.js'
import { storageKeyFor } from './media-storage.js'
import { validateMediaContent } from './media-validation.js'
import { LocalDiskDriver } from './storage-local.js'
import type { StorageDriver } from './storage-driver.js'
import type { MediaRecord, MediaStore } from './media-repo.js'

export const ALLOWED_MEDIA_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'application/pdf']
export const MAX_MEDIA_BYTES = 10 * 1024 * 1024

export interface UploadInput {
  siteId: string
  filename: string
  mimeType: string
  buffer: Buffer
  altText?: string
}

export interface MediaServiceDeps {
  media: MediaStore
  storage?: StorageDriver
  enqueueProcess?: (mediaId: string) => Promise<void>
}

/** Upload s\u00e9curis\u00e9 : whitelist MIME, plafond 10 Mo, stockage uuid, job BullMQ. */
export async function uploadMedia(deps: MediaServiceDeps, input: UploadInput): Promise<MediaRecord> {
  const storage = deps.storage ?? new LocalDiskDriver()
  if (!ALLOWED_MEDIA_MIMES.includes(input.mimeType)) {
    throw new ApiError(400, 'UNSUPPORTED_MIME', `MIME non autoris\u00e9 : ${input.mimeType}.`)
  }
  if (input.buffer.length === 0) throw new ApiError(400, 'EMPTY_FILE', 'Fichier vide.')
  if (input.buffer.length > MAX_MEDIA_BYTES) {
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE', `Fichier > ${MAX_MEDIA_BYTES / 1024 / 1024} Mo.`, { maxBytes: MAX_MEDIA_BYTES })
  }
  let content: Buffer
  try { content = validateMediaContent(input.mimeType, input.buffer) }
  catch (error) { throw new ApiError(400, 'INVALID_FILE_CONTENT', error instanceof Error ? error.message : 'Invalid file content.') }
  const storageKey = storageKeyFor(input.mimeType, input.filename)
  await storage.put(storageKey, content, input.mimeType)
  const record = await deps.media.create({
    siteId: input.siteId,
    filename: input.filename.slice(0, 255),
    mimeType: input.mimeType,
    sizeBytes: content.length,
    storageKey,
    url: `/api/v1/media/${storageKey}`,
    altText: input.altText?.slice(0, 500),
  })
  await deps.enqueueProcess?.(record.id)
  return record
}
