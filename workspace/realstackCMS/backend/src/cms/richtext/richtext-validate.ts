import { isRichtextDoc, type RichtextDoc, type RichtextNode } from './richtext.types.js'

export interface AstIssue {
  path: string
  message: string
}

export interface AstValidation {
  success: boolean
  errors: AstIssue[]
}

const MARKS = new Set(['bold', 'italic', 'underline', 'code', 'link'])
const BLOCKS = new Set(['paragraph', 'heading', 'quote', 'code', 'callout'])

function validateInline(node: unknown, path: string, errors: AstIssue[]): void {
  const n = (node ?? {}) as { type?: unknown; text?: unknown; marks?: unknown }
  if (n.type !== 'text' || typeof n.text !== 'string') {
    errors.push({ path, message: 'Nœud inline attendu : { type: "text", text }.' })
    return
  }
  if (n.marks !== undefined) {
    if (!Array.isArray(n.marks) || n.marks.some((m) => !MARKS.has(String(m)))) {
      errors.push({ path: `${path}.marks`, message: `Marque inconnue (autorisées : ${[...MARKS].join(', ')}).` })
    }
  }
}

function validateNode(node: unknown, path: string, errors: AstIssue[]): void {
  if (!node || typeof node !== 'object') {
    errors.push({ path, message: 'Nœud invalide.' })
    return
  }
  const n = node as RichtextNode & { children?: unknown; items?: unknown }
  if (n.type === 'link') {
    const link = n as { href?: unknown; docRef?: unknown; children?: unknown }
    if (typeof link.href !== 'string' || !link.href) errors.push({ path: `${path}.href`, message: 'Lien sans href.' })
    const ref = link.docRef as { entityUid?: unknown; documentId?: unknown } | null
    if (ref && (typeof ref.entityUid !== 'string' || typeof ref.documentId !== 'string')) {
      errors.push({ path: `${path}.docRef`, message: 'docRef attendu : { entityUid, documentId }.' })
    }
    ;(Array.isArray(link.children) ? link.children : []).forEach((c, i) => validateInline(c, `${path}.children[${i}]`, errors))
    return
  }
  if (n.type === 'image') {
    const img = n as { mediaId?: unknown }
    if (typeof img.mediaId !== 'string' || !/^[0-9a-f-]{36}$/i.test(img.mediaId)) errors.push({ path: `${path}.mediaId`, message: 'mediaId (uuid) requis.' })
    return
  }
  if (n.type === 'list') {
    const list = n as { ordered?: unknown; items?: unknown }
    if (typeof list.ordered !== 'boolean') errors.push({ path: `${path}.ordered`, message: 'ordered (booléen) requis.' })
    if (!Array.isArray(list.items) || list.items.some((it) => !Array.isArray(it))) {
      errors.push({ path: `${path}.items`, message: 'items : tableau de tableaux d\'inlines.' })
      return
    }
    list.items.forEach((item, i) => (item as unknown[]).forEach((c, j) => validateInline(c, `${path}.items[${i}][${j}]`, errors)))
    return
  }
  if (BLOCKS.has(String(n.type))) {
    const block = n as { level?: unknown; lang?: unknown; children?: unknown }
    if (n.type === 'heading' && ![1, 2, 3].includes(Number(block.level))) errors.push({ path: `${path}.level`, message: 'heading level ∈ {1,2,3}.' })
    if (!Array.isArray(block.children)) {
      errors.push({ path: `${path}.children`, message: 'children requis (tableau d\'inlines).' })
      return
    }
    block.children.forEach((c, i) => validateInline(c, `${path}.children[${i}]`, errors))
    return
  }
  errors.push({ path, message: `Type de nœud inconnu : "${String(n.type)}".` })
}

/** Valide un AST Rich-Text (doc v1) : structure, marques, niveaux, refs. */
export function validateRichtextAst(value: unknown): AstValidation {
  const errors: AstIssue[] = []
  if (!isRichtextDoc(value)) {
    return { success: false, errors: [{ path: '', message: 'Document attendu : { type: "doc", version: 1, nodes: [] }.' }] }
  }
  const doc = value as RichtextDoc
  if (doc.version !== 1) errors.push({ path: 'version', message: 'version attendue : 1.' })
  if (doc.nodes.length > 500) errors.push({ path: 'nodes', message: '500 nœuds maximum.' })
  doc.nodes.forEach((node, i) => validateNode(node, `nodes[${i}]`, errors))
  return { success: errors.length === 0, errors }
}

export { extractRichtextRefs } from './richtext-extract.js'
