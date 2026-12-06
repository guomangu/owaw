import { ApiError } from '../lib/errors.js'
import type { ActorContext } from '../cms/auth/authorizer.js'
import { applyFieldRules } from '../cms/auth/field-row-rules.js'
import { createDocumentService } from '../cms/documents/document-service.js'
import { hybridSearch } from '../cms/ai/hybrid-search.js'
import { diffBlueprints } from '../cms/ai/blueprint-diff.js'
import { BlueprintSchema } from '../cms/ai/blueprint.schema.js'
import { exportSite } from '../cms/ai/blueprint-export.js'
import type { McpDeps } from './cms-mcp-handler.js'

/** Outil MCP cms_semantic_search : recherche hybride RRF (lexicale + pgvector) avec RBAC strict. */
export async function handleSemanticSearchTool(deps: McpDeps, args: Record<string, unknown>, actor: ActorContext): Promise<unknown> {
  const site = await deps.sites.findBySlug(String(args.siteSlug))
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  const service = createDocumentService({ store: deps.docStore, registry: deps.registry, tagCache: deps.tagCache }).documents(site.id, String(args.entityUid))
  const hits = await hybridSearch(
    { service, embeddings: deps.embeddings as never, embedder: deps.embedder as never },
    { siteId: site.id, entityUid: String(args.entityUid), q: String(args.q ?? ''), limit: Number(args.limit ?? 20) }
  )
  return {
    items: hits.map((h) => ({ id: h.doc.id, slug: h.doc.slug, score: Number(h.score.toFixed(4)), lexical: h.lexical, semantic: h.semantic, data: applyFieldRules({ data: h.doc.data }, actor.fieldRules).data })),
  }
}

/** Outil MCP cms_blueprint_diff : diff lisible entre un blueprint local et l'export distant (alertes destructives). */
export async function handleBlueprintDiffTool(deps: McpDeps, args: Record<string, unknown>): Promise<unknown> {
  const site = await deps.sites.findBySlug(String(args.siteSlug))
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  const local = BlueprintSchema.parse(args.blueprint)
  const remote = await exportSite(deps as never, site.id)
  return diffBlueprints(local, remote)
}
