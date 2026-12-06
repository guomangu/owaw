import type { ActorContext } from '../cms/auth/authorizer.js'
import { applyFieldRules, rowAllowed } from '../cms/auth/field-row-rules.js'
import type { DocumentEnvelope, DocumentPage } from '../cms/documents/document.types.js'

/** Applique les règles ligne/champ de l'acteur sur une page de documents (lecture). */
export function applyActorRules(page: DocumentPage, actor: ActorContext | null): DocumentPage {
  if (!actor || (!actor.fieldRules && !actor.rowRules)) return page
  const a = actor
  const items = page.items
    .filter((doc: DocumentEnvelope) => {
      const authorId = typeof doc.data.authorId === 'string' ? doc.data.authorId : null
      return rowAllowed({ authorId, status: doc.status }, a.rowRules, a.id)
    })
    .map((doc: DocumentEnvelope) => (a.fieldRules ? applyFieldRules(doc, a.fieldRules) : doc))
  return { ...page, items }
}
