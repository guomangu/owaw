import { Worker, type Job } from 'bullmq'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { redisConnection } from '../config/redis.js'
import { getDb } from '../db/client.js'
import { cmsDocumentRevisions, cmsDocuments } from '../db/schema.js'
import { createRealReleasePublishDeps, runReleasePublish } from '../core/release-publish.js'
export const SCHEDULED_PUBLISH_QUEUE = 'cms-scheduled-publish'


export interface ScheduledPublishPayload {
  docId: string
  siteId: string
  action?: 'publish' | 'unpublish'
}

export interface ScheduledPublishDeps {
  findDoc: (docId: string) => Promise<{ id: string; status: string; deletedAt: Date | null; version: number; data: Record<string, unknown> } | null>
  publish: (docId: string) => Promise<void>
  unpublish: (docId: string) => Promise<void>
  addRevision: (rev: { docRowId: string; version: number; status: string; data: Record<string, unknown> }) => Promise<void>
  onPublished?: (siteId: string) => Promise<void>
}

/** Publie un document programm\u00e9 (passe en published + r\u00e9vision syst\u00e8me + invalidation). */
export async function runScheduledPublish(deps: ScheduledPublishDeps, payload: ScheduledPublishPayload): Promise<void> {
  const action = payload.action ?? 'publish'
  const doc = await deps.findDoc(payload.docId)
  if (!doc || doc.deletedAt) return
  if (action === 'publish') {
    if (doc.status !== 'scheduled') return
    await deps.publish(doc.id)
    await deps.addRevision({ docRowId: doc.id, version: doc.version + 1, status: 'published', data: doc.data })
  } else {
    if (doc.status === 'draft' || doc.status === 'archived') return
    await deps.unpublish(doc.id)
    await deps.addRevision({ docRowId: doc.id, version: doc.version + 1, status: 'draft', data: doc.data })
  }
  await deps.onPublished?.(payload.siteId)
}

/** D\u00e9ps r\u00e9els Drizzle. */
export function createRealScheduledPublishDeps(): ScheduledPublishDeps {
  return {
    findDoc: async (docId) => {
      const [row] = await getDb().select().from(cmsDocuments).where(eq(cmsDocuments.id, docId)).limit(1)
      if (!row) return null
      return {
        id: row.id,
        status: row.status,
        deletedAt: row.deletedAt,
        version: row.version,
        data: (row.data ?? {}) as Record<string, unknown>,
      }
    },
    publish: async (docId) => {
      await getDb()
        .update(cmsDocuments)
        .set({ status: 'published', publishedAt: new Date(), scheduledAt: null, updatedAt: new Date(), version: sql`${cmsDocuments.version} + 1` })
        .where(and(eq(cmsDocuments.id, docId), isNull(cmsDocuments.deletedAt)))
    },
    unpublish: async (docId) => {
      await getDb()
        .update(cmsDocuments)
        .set({ status: 'draft', publishedAt: null, scheduledUnpublishAt: null, updatedAt: new Date(), version: sql`${cmsDocuments.version} + 1` })
        .where(and(eq(cmsDocuments.id, docId), isNull(cmsDocuments.deletedAt)))
    },
    addRevision: async (rev) => {
      await getDb().insert(cmsDocumentRevisions).values({
        docRowId: rev.docRowId,
        version: rev.version,
        status: rev.status,
        data: rev.data,
        actorType: 'system',
        changeSummary: 'scheduled publish',
      })
    },
    onPublished: async () => {
      // invalidation des caches tags gérée côté backend via cms:tag:* ; hook extensible ici
    },
  }
}

/** D\u00e9marre le worker BullMQ cms-scheduled-publish (jobs diff\u00e9r\u00e9s). */
export function startScheduledPublishWorker(): Worker<ScheduledPublishPayload> {
  const deps = createRealScheduledPublishDeps()
  const worker = new Worker<ScheduledPublishPayload>(
    SCHEDULED_PUBLISH_QUEUE,
    async (job: Job<ScheduledPublishPayload>) => {
      const data = job.data as unknown as { action?: string; releaseId?: string; siteId: string }; if (data.action === 'release.publish' && data.releaseId) {
        await runReleasePublish(createRealReleasePublishDeps(), { releaseId: data.releaseId, siteId: data.siteId })
        return
      }
      await runScheduledPublish(deps, job.data)
    },
    { connection: redisConnection(), concurrency: 2 }
  )
  worker.on('completed', (job) => console.log(`\u2705 publication programm\u00e9e ${job.data.docId}`))
  worker.on('failed', (job, error) => console.error(`\u274c publish ${job?.data.docId ?? '?'} :`, error.message))
  return worker
}
