import type { CmsContext } from './cms/cms-context.js'
import { isEmbeddingEnabled } from './cms/ai/embeddings.js'
import { enqueueCmsJob } from './lib/queue.js'

/** Branche l'indexation vectorielle (D14) sur les événements documentaires si EMBEDDING_PROVIDER != off. */
export function wireEmbeddingIndexer(cms: CmsContext): void {
  if (!isEmbeddingEnabled()) return
  const indexDoc = (event: { siteId?: string | null; documentId?: string | null; entityUid?: string | null }) => {
    if (!event.siteId || !event.documentId || !event.entityUid) return
    void enqueueCmsJob('cms-embedding-index', 'index', { siteId: event.siteId, docRowId: event.documentId, entityUid: event.entityUid }, { jobId: `emb-${event.documentId}` }).catch(() => undefined)
  }
  cms.events.on('document.published', indexDoc)
  cms.events.on('document.updated', indexDoc)
  cms.events.on('document.deleted', (event) => {
    if (event.documentId) void enqueueCmsJob('cms-embedding-index', 'deindex', { docRowId: event.documentId }, { jobId: `emb-del-${event.documentId}` }).catch(() => undefined)
  })
}
