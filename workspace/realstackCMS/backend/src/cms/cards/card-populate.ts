import type { PopulateInput, PopulateSpec } from '../documents/document.types.js'
import { MAX_VISUAL_CARD_DEPTH, type CardTemplate } from './card.types.js'

type NestedBinding = Extract<import('./card.types.js').CardSlotBinding, { kind: 'nested_card' }>

function buildSpec(card: CardTemplate, cardsByUid: Map<string, CardTemplate>, depth: number, visited: Set<string>): PopulateInput {
  if (depth >= MAX_VISUAL_CARD_DEPTH || visited.has(card.uid)) return {}
  const nextVisited = new Set(visited)
  nextVisited.add(card.uid)
  const children = (card.slots.children ?? []).filter((b): b is NestedBinding => b.kind === 'nested_card')
  const spec: Record<string, PopulateSpec> = {}
  for (const child of children) {
    const target = cardsByUid.get(child.cardTemplateUid)
    if (!target) continue
    spec[child.relationField] = {
      ...(child.maxItems ? { limit: Math.min(child.maxItems, 24) } : {}),
      ...(child.sort ? { sort: child.sort } : {}),
      populate: buildSpec(target, cardsByUid, depth + 1, nextVisited),
    } satisfies PopulateSpec
  }
  for (const slot of ['tags', 'metrics'] as const) {
    for (const b of card.slots[slot] ?? []) {
      if (b.kind === 'computed' && /^count\((.+)\)$/.test(b.expression)) {
        const field = /^count\((.+)\)$/.exec(b.expression)![1]
        spec[field] = { ...(spec[field] as object ?? {}), populate: {} }
      }
      if (b.kind === 'field' && b.widget === 'relation_chips') {
        spec[b.path] = { ...(spec[b.path] as object ?? {}), populate: {} }
      }
    }
  }
  return spec
}

/** Extrait automatiquement le PopulateInput depuis l'arbre de cartes (anti-boucle, profondeur 3). */
export function extractPopulateFromCard(rootCardUid: string, cardsByUid: Map<string, CardTemplate>): PopulateInput {
  const root = cardsByUid.get(rootCardUid)
  if (!root) return {}
  return buildSpec(root, cardsByUid, 0, new Set())
}
