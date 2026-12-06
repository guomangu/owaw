import { isRichtextDoc, type RichtextDoc, type RichtextNode } from './richtext.types.js'

/** Extrait les références internes (documents liés) et médias embarqués d'un AST. */
export function extractRichtextRefs(doc: unknown): { docRefs: { entityUid: string; documentId: string }[]; mediaIds: string[] } {
  const docRefs: { entityUid: string; documentId: string }[] = []
  const mediaIds: string[] = []
  if (!isRichtextDoc(doc)) return { docRefs, mediaIds }
  const walkInline = (nodes: unknown[]): void => {
    for (const n of nodes) {
      const link = n as { type?: string; docRef?: { entityUid: string; documentId: string } | null }
      if (link.type === 'link' && link.docRef) docRefs.push(link.docRef)
    }
  }
  for (const node of (doc as RichtextDoc).nodes) {
    const n = node as RichtextNode & { children?: unknown[]; items?: unknown[][]; docRef?: { entityUid: string; documentId: string } | null; mediaId?: string }
    if (n.type === 'image' && n.mediaId) mediaIds.push(n.mediaId)
    if (n.type === 'link' && n.docRef) docRefs.push(n.docRef)
    if (Array.isArray(n.children)) walkInline(n.children)
    if (Array.isArray(n.items)) for (const item of n.items) if (Array.isArray(item)) walkInline(item)
  }
  return { docRefs, mediaIds }
}
