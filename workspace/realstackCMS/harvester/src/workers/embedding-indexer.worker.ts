import { Worker, type Job } from 'bullmq'
import { redisConnection } from '../config/redis.js'
import { createRealIndexerDeps, deindexDocument, EMBEDDING_QUEUE, indexDocument, type IndexerDeps } from '../core/embedding-indexer.js'

export interface EmbeddingJobPayload {
  action: 'index' | 'deindex'
  siteId?: string
  docRowId: string
  entityUid?: string
}

/** Exécute un job de la file cms-embedding-index (index ou deindex). */
export async function runEmbeddingJob(deps: IndexerDeps, job: { name: string; data: EmbeddingJobPayload }): Promise<{ chunks?: number }> {
  if (job.name === 'deindex' || job.data.action === 'deindex') {
    await deindexDocument(deps, { docRowId: job.data.docRowId })
    return {}
  }
  const siteId = job.data.siteId
  const entityUid = job.data.entityUid
  if (!siteId || !entityUid) return {}
  return indexDocument(deps, { siteId, docRowId: job.data.docRowId, entityUid })
}

/** Démarre le worker BullMQ cms-embedding-index (RAG pgvector, D14). */
export function startEmbeddingIndexerWorker(): Worker<EmbeddingJobPayload> {
  const deps = createRealIndexerDeps()
  const worker = new Worker<EmbeddingJobPayload>(
    EMBEDDING_QUEUE,
    async (job: Job<EmbeddingJobPayload>) => {
      await runEmbeddingJob(deps, job)
    },
    { connection: redisConnection(), concurrency: 2 }
  )
  worker.on('failed', (job, error) => console.error(`❌ embedding ${job?.data.docRowId ?? '?'} :`, error.message))
  return worker
}
