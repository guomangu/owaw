// Modèle pur de l'AST Rich-Text (D09) : fabriques et transformations immuables.
import type { RichtextDoc, RichtextNode, RichtextText, RichtextMark } from '@/cms/types-richtext';

export const emptyDoc = (): RichtextDoc => ({ type: 'doc', version: 1, nodes: [] });

export const text = (value: string, marks: RichtextMark[] = []): RichtextText => ({ type: 'text', text: value, ...(marks.length ? { marks } : {}) });

export const paragraph = (value = ''): RichtextNode => ({ type: 'paragraph', children: [text(value)] });

export const heading = (level: 1 | 2 | 3, value = ''): RichtextNode => ({ type: 'heading', level, children: [text(value, ['bold'])] });

export const listNode = (ordered: boolean, items: string[]): RichtextNode => ({ type: 'list', ordered, items: items.map((i) => [text(i)]) });

export const linkNode = (href: string, label: string, docRef: { entityUid: string; documentId: string } | null = null): RichtextNode => ({
  type: 'link',
  href,
  docRef,
  children: [text(label, ['link', 'underline'])],
});

export const imageNode = (mediaId: string, alt = ''): RichtextNode => ({ type: 'image', mediaId, alt });

export const appendNode = (doc: RichtextDoc, node: RichtextNode): RichtextDoc => ({ ...doc, nodes: [...doc.nodes, node] });

/** Remplace le texte du dernier bloc éditable (paragraphe/heading) et conserve ses marques. */
export function setLastBlockText(doc: RichtextDoc, value: string): RichtextDoc {
  const nodes = [...doc.nodes]
  const last = nodes[nodes.length - 1] as RichtextNode & { children?: RichtextText[] } | undefined
  if (!last || !Array.isArray(last.children)) return doc
  nodes[nodes.length - 1] = { ...last, children: [text(value, last.children[0]?.marks ?? [])] } as RichtextNode
  return { ...doc, nodes }
}

/** Bascule une marque sur tout le texte du dernier bloc. */
export function toggleMarkLastBlock(doc: RichtextDoc, mark: RichtextMark): RichtextDoc {
  const nodes = [...doc.nodes]
  const last = nodes[nodes.length - 1] as RichtextNode & { children?: RichtextText[] } | undefined
  if (!last || !Array.isArray(last.children) || last.children.length === 0) return doc
  const first = last.children[0]
  const marks = new Set(first.marks ?? [])
  if (marks.has(mark)) marks.delete(mark)
  else marks.add(mark)
  nodes[nodes.length - 1] = { ...last, children: [{ ...first, marks: [...marks] }] } as RichtextNode
  return { ...doc, nodes }
}
