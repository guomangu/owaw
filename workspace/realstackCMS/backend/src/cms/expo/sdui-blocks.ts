import type { SduiNode } from './sdui-serializer.js'

export interface SduiSourceContext {
  entityUid: string
  docId: string
  locale: string
}

/** Marqueur de visual editing (D10) : `entityUid:docId:field:locale` exposé en `data-rs-source`. */
export function rsSourceOf(ctx: SduiSourceContext, field: string): string {
  return `${ctx.entityUid}:${ctx.docId}:${field}:${ctx.locale}`
}

/** Sérialise les champs `blocks`/`component` d'un document en nœuds SDUI ComponentBlock. */
export function dataComponentNodes(data: Record<string, unknown> | undefined, ctx?: SduiSourceContext): SduiNode[] {
  if (!data) return []
  const nodes: SduiNode[] = []
  for (const [field, value] of Object.entries(data)) {
    const source = ctx ? rsSourceOf(ctx, field) : undefined
    if (Array.isArray(value) && value.every((v) => v && typeof v === 'object' && '_type' in v)) {
      for (const block of value as { _type: string }[]) {
        nodes.push({ type: 'ComponentBlock', props: { field, componentUid: block._type, data: block, ...(source ? { 'data-rs-source': source } : {}) } })
      }
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      nodes.push({ type: 'ComponentBlock', props: { field, componentUid: '', data: value, ...(source ? { 'data-rs-source': source } : {}) } })
    }
  }
  return nodes
}
