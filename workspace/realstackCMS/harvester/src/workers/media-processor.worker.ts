import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Worker, type Job } from 'bullmq'
import { redisConnection } from '../config/redis.js'
import { imageSize } from '../core/image-size.js'
import { getDb } from '../db/client.js'
import { cmsMedia } from '../db/schema.js'
import { eq } from 'drizzle-orm'

export const MEDIA_QUEUE = 'cms-media-process'

export interface MediaJobPayload {
  mediaId: string
}

export interface MediaProcessorDeps {
  readFileBytes: (storageKey: string) => Promise<Buffer>
  findMedia: (mediaId: string) => Promise<{ id: string; storageKey: string; deletedAt: Date | null; variants: Record<string, unknown> } | null>
  updateMedia: (mediaId: string, patch: { width: number | null; height: number | null; variants: Record<string, unknown> }) => Promise<void>
}

/** Traite un m\u00e9dia : dimensions + variantes ; idempotent (jobId = media-<id>). */
export async function processMediaJob(deps: MediaProcessorDeps, payload: MediaJobPayload): Promise<void> {
  const record = await deps.findMedia(payload.mediaId)
  if (!record || record.deletedAt) return
  const buffer = await deps.readFileBytes(record.storageKey)
  const { width, height } = imageSize(buffer)
  await deps.updateMedia(payload.mediaId, {
    width,
    height,
    variants: { ...record.variants, aspectRatio: width && height ? width / height : null, original: { sizeBytes: buffer.length, width, height }, thumbnail: { width: Math.min(width ?? 0, 320), height: Math.min(height ?? 0, 320) }, small: { width: Math.min(width ?? 0, 640), height: Math.min(height ?? 0, 640) }, medium: { width: Math.min(width ?? 0, 1024), height: Math.min(height ?? 0, 1024) } },
  })
}

/** Drizzle/FS r\u00e9els pour la production. */
export function createRealMediaProcessorDeps(): MediaProcessorDeps {
  const dir = () => path.resolve(process.env.CMS_MEDIA_DIR || 'data/media')
  return {
    readFileBytes: async (key) => {
      const base = dir()
      const resolved = path.resolve(base, key)
      if (!resolved.startsWith(base + path.sep)) throw new Error('PATH_TRAVERSAL')
      return readFile(resolved)
    },
    findMedia: async (mediaId) => {
      const [row] = await getDb().select().from(cmsMedia).where(eq(cmsMedia.id, mediaId)).limit(1)
      if (!row) return null
      return { id: row.id, storageKey: row.storageKey, deletedAt: row.deletedAt, variants: (row.variants ?? {}) as Record<string, unknown> }
    },
    updateMedia: async (mediaId, patch) => {
      await getDb().update(cmsMedia).set({ width: patch.width, height: patch.height, variants: patch.variants }).where(eq(cmsMedia.id, mediaId))
    },
  }
}

/** D\u00e9marre le worker BullMQ cms-media-process. */
export function startMediaProcessorWorker(): Worker<MediaJobPayload> {
  const deps = createRealMediaProcessorDeps()
  const worker = new Worker<MediaJobPayload>(
    MEDIA_QUEUE,
    async (job: Job<MediaJobPayload>) => {
      await processMediaJob(deps, job.data)
    },
    { connection: redisConnection(), concurrency: 2 }
  )
  worker.on('completed', (job) => console.log(`\u2705 media ${job.data.mediaId}`))
  worker.on('failed', (job, error) => console.error(`\u274c media ${job?.data.mediaId ?? '?'} :`, error.message))
  return worker
}
