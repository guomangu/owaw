import { queryDocuments } from './document-repo.js'
import { createDrizzleDocumentFinders } from './document-repo-finders.js'
import { createDrizzleDocumentWrites } from './document-repo-writes.js'
import { createDrizzleRelationWrites } from './document-repo-relations.js'
import { createDrizzleRevisionWrites } from './document-repo-revisions.js'
import type { DocumentStore } from './document-store.types.js'

/** Assemble le DocumentStore Drizzle complet (requ\u00eates + finders + \u00e9critures). */
export function createDrizzleDocumentStore(): DocumentStore {
  return {
    queryDocuments,
    ...createDrizzleDocumentFinders(),
    ...createDrizzleDocumentWrites(),
    ...createDrizzleRelationWrites(),
    ...createDrizzleRevisionWrites(),
  }
}
