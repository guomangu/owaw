import { ApiError } from '../lib/errors.js'
import type { ActorContext } from '../cms/auth/authorizer.js'
import { translateDocumentDraft } from '../cms/i18n/translate-service.js'
import type { McpDeps } from './cms-mcp-handler.js'

/** Outil MCP cms_translate_document_blueprint : brouillon traduit en locale cible. */
export async function handleTranslateTool(deps: McpDeps, args: Record<string, unknown>, actor: ActorContext): Promise<unknown> {
  const site = await deps.sites.findBySlug(String(args.siteSlug))
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  return translateDocumentDraft(
    { sites: deps.sites, docStore: deps.docStore, registry: deps.registry, tagCache: deps.tagCache, events: deps.events },
    site,
    {
      entityUid: String(args.entityUid),
      documentId: String(args.documentId),
      targetLocale: String(args.targetLocale),
      translations: (args.translations ?? {}) as Record<string, unknown>,
    },
    actor
  )
}
