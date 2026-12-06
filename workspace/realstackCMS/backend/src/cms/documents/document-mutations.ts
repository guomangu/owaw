import { createMutationCtx, type Common } from './document-mutation-helpers.js'
import { createDocument } from './document-create.js'
import { deleteDocument, updateDocument } from './document-update.js'
import { listRevisions, publishDocument, rollbackRevision } from './document-lifecycle.js'
import { transitionDocument } from './document-workflow.js'
import { unpublishDocument } from './document-extra.js'
import type { DocumentServiceDeps } from './document-service.js'
import type { ActorContext, CreateDocumentInput, DocumentEnvelope, DocumentRevision, UpdateDocumentInput } from './document.types.js'

export interface DocumentMutations {
  create: (input: CreateDocumentInput, actor: ActorContext) => Promise<DocumentEnvelope>
  update: (id: string, input: UpdateDocumentInput, actor: ActorContext) => Promise<DocumentEnvelope>
  delete: (id: string, actor: ActorContext) => Promise<{ id: string; deletedAt: string }>
  publish: (id: string, opts: { scheduledAt?: string }, actor: ActorContext) => Promise<DocumentEnvelope>
  unpublish: (id: string, actor: ActorContext) => Promise<DocumentEnvelope>
  transition: (id: string, to: string, actor: ActorContext) => Promise<DocumentEnvelope>
  listRevisions: (id: string, limit?: number) => Promise<DocumentRevision[]>
  rollbackRevision: (id: string, version: number, actor: ActorContext) => Promise<DocumentEnvelope>
}

/** Compose toutes les mutations du Document Service pour (siteId, entityUid). */
export function createDocumentMutations(
  deps: DocumentServiceDeps,
  siteId: string,
  entityUid: string,
  common: Common
): DocumentMutations {
  const ctx = createMutationCtx(deps, siteId, entityUid, common)
  return {
    create: (input, actor) => createDocument(ctx, input, actor),
    update: (id, input, actor) => updateDocument(ctx, id, input, actor),
    delete: (id, actor) => deleteDocument(ctx, id, actor),
    publish: (id, opts, actor) => publishDocument(ctx, id, opts, actor),
    unpublish: (id, actor) => unpublishDocument(ctx, id, actor),
    transition: (id, to, actor) => transitionDocument(ctx, id, to, actor),
    listRevisions: (id, limit) => listRevisions(ctx, id, limit),
    rollbackRevision: (id, version, actor) => rollbackRevision(ctx, id, version, actor),
  }
}
