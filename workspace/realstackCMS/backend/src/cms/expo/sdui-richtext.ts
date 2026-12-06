import { isRichtextDoc, type RichtextDoc, type RichtextNode } from '../richtext/richtext.types.js'
import type { SduiNode } from './sdui-serializer.js'
import { rsSourceOf, type SduiSourceContext } from './sdui-blocks.js'

/** Convertit un AST Rich-Text en nœud SDUI RichTextBlock (rendu natif, sans WebView). */
export function richtextToSdui(field: string, value: unknown, ctx?: SduiSourceContext): SduiNode | null {
  if (!isRichtextDoc(value)) return null
  const source = ctx ? rsSourceOf(ctx, field) : undefined
  return { type: 'RichTextBlock', props: { field, ast: value as RichtextDoc, ...(source ? { 'data-rs-source': source } : {}) } }
}

/** Nœuds SDUI pour tous les champs richtext d'un document. */
export function richtextFieldNodes(data: Record<string, unknown> | undefined, fieldTypes: Record<string, string>): SduiNode[] {
  if (!data) return []
  const nodes: SduiNode[] = []
  for (const [field, type] of Object.entries(fieldTypes)) {
    if (type !== 'richtext') continue
    const node = richtextToSdui(field, data[field])
    if (node) nodes.push(node)
  }
  return nodes
}
