import type { DocumentRow } from './document-store.types.js'
import { MAX_POPULATE_DEPTH, normalizePopulate, type PopulateContext, type PopulateNode } from './populate-normalize.js'
import type { PopulateInput } from './document.types.js'

function baseEnv(doc: DocumentRow): Record<string, unknown> {
  return {
    id: doc.id,
    documentId: doc.documentId,
    entityUid: doc.entityUid,
    slug: doc.slug,
    locale: doc.locale,
    status: doc.status,
    data: doc.data,
    relations: {},
    computed: {},
    version: doc.version,
  }
}

async function attachLevel(
  parents: DocumentRow[],
  nodes: PopulateNode[],
  ctx: PopulateContext,
  depth: number,
  ancestorChain: Map<string, Set<string>>
): Promise<Map<string, Record<string, unknown>>> {
  const result = new Map<string, Record<string, unknown>>()
  for (const node of nodes) {
    const rels = await ctx.store.relationsForSources(
      parents.map((p) => p.id),
      [node.field]
    )
    const bySource = new Map<string, typeof rels>()
    for (const r of rels) {
      const list = bySource.get(r.sourceDocId) ?? []
      list.push(r)
      bySource.set(r.sourceDocId, list)
    }
    const targets = await ctx.store.docsByIds([...new Set(rels.map((r) => r.targetDocId))])
    const targetById = new Map(targets.map((t) => [t.id, t]))
    const def = ctx.fieldByName.get(node.field)
    const single = def?.relationConfig?.cardinality === 'oneToOne' || def?.relationConfig?.cardinality === 'manyToOne'

    for (const parent of parents) {
      const chain = ancestorChain.get(parent.id) ?? new Set<string>()
      const entries = (bySource.get(parent.id) ?? []).sort((a, b) => a.position - b.position)
      const envs: Record<string, unknown>[] = []
      const childDocs: DocumentRow[] = []
      for (const entry of entries) {
        const target = targetById.get(entry.targetDocId)
        if (!target) continue
        const isCycle = chain.has(target.id)
        envs.push(isCycle ? { id: target.id, slug: target.slug, entityUid: target.entityUid, _circularRef: true } : baseEnv(target))
        childDocs.push(target)
        if (single || envs.length >= (node.spec.limit ?? Infinity)) break
      }
      if (node.children.length > 0 && depth < MAX_POPULATE_DEPTH && childDocs.length > 0) {
        const targetCtx = ctx.resolveRelationTarget(parent.entityUid, node.field)
        if (targetCtx) {
          const childChain = new Map(ancestorChain)
          for (const child of childDocs) {
            childChain.set(child.id, new Set([...(ancestorChain.get(parent.id) ?? new Set<string>()), parent.id]))
          }
          const sub = await attachLevel(childDocs, node.children, targetCtx, depth + 1, childChain)
          for (let i = 0; i < envs.length; i += 1) {
            const env = envs[i] as { relations?: Record<string, unknown> }
            if (env.relations) Object.assign(env.relations, sub.get(childDocs[i].id) ?? {})
          }
        }
      }
      const existing = result.get(parent.id) ?? {}
      existing[node.field] = single ? (envs[0] ?? null) : envs
      result.set(parent.id, existing)
    }
  }
  return result
}

/** BFS batch anti-N+1 + anti-cycle : peuple l'arbre `populate` pour un lot de racines. */
export async function populateDocuments(
  roots: DocumentRow[],
  populate: PopulateInput | undefined,
  ctx: PopulateContext
): Promise<Map<string, Record<string, unknown>>> {
  const nodes = normalizePopulate(populate)
  if (nodes.length === 0) return new Map()
  const chain = new Map(roots.map((r) => [r.id, new Set([r.id])]))
  return attachLevel(roots, nodes, ctx, 0, chain)
}
