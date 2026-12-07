import type { ActorContext } from '../cms/auth/authorizer.js'; import type { DocumentQuery } from '../cms/documents/document.types.js'; import type { CardInput } from '../cms/cards/card-repo.js'; import { ApiError } from '../lib/errors.js'; import { createDocumentService } from '../cms/documents/document-service.js'; import { buildCapabilities } from '../cms/ai/capabilities-service.js'; import { applyBlueprint, type ApplierDeps } from '../cms/ai/blueprint-applier.js'; import { rollbackSnapshot, type SnapshotServiceDeps } from '../cms/ai/snapshot-service.js'; import { BlueprintRequestSchema } from '../cms/ai/blueprint.schema.js'; import { createDomain, setPrimaryDomain, verifyDomainNow } from '../cms/domains/domain-service.js'; import { DomainInputSchema } from '../cms/domains/domain.types.js'; import { handleTranslateTool } from './cms-mcp-translate.js'; import { handleBlueprintDiffTool, handleSemanticSearchTool } from './cms-mcp-semantic.js'
import type { McpDeps } from './cms-mcp-handler.js'; import { callCanvasMcp } from './mcp-canvas-tools.js'
import { callFormsMcp } from './mcp-forms-tools.js'; import { callFeatureMcp } from './cms-mcp-feature-tools.js'
import { FEATURE_TOOL_NAMES, callFeatureMcpV2 } from './cms-mcp-feature-tools-v2.js'
import { FEATURE_TOOL_NAMES_V3, callFeatureMcpV3 } from './cms-mcp-feature-tools-v3.js'
import { FEATURE_TOOL_NAMES_V4, callFeatureMcpV4 } from './cms-mcp-feature-tools-v4.js'
import { FEATURE_TOOL_NAMES_V5, callFeatureMcpV5 } from './cms-mcp-feature-tools-v5.js'; import { updateSiteTheme } from './mcp-site-theme.js'; import { CRAFT_PLATFORM_TOOL_NAMES, callCraftPlatformTool } from '../cms/mcp/cms-mcp-feature-tools-v7.js';
export const MCP_TOOL_NAMES = [
  'cms_capabilities',
  'cms_apply_blueprint',
  'cms_query_documents',
  'cms_mutate_document',
  'cms_upsert_card_template',
  'cms_rollback_snapshot',
  'cms_manage_domains',
  'cms_expo_rollback_release',
  'cms_translate_document_blueprint',
  'cms_semantic_search',
  'cms_blueprint_diff',
  'cms_list_canvas_components', 'cms_validate_canvas_tree', 'cms_save_page_tree',
  'cms_apply_recipe', 'cms_generate_canvas_tree', 'cms_audit_links', 'cms_react_document', 'cms_public_search',
  'cms_list_forms', 'cms_upsert_form', 'cms_moderate_form_submission', 'cms_bulk_moderate_submissions',
  'cms_update_site_theme', 'cms_email_templates', 'cms_esign', 'cms_redirects', 'cms_licenses', 'cms_podcasts',
  ...FEATURE_TOOL_NAMES,
  ...FEATURE_TOOL_NAMES_V3,
  ...FEATURE_TOOL_NAMES_V4,
  ...FEATURE_TOOL_NAMES_V5,
  ...CRAFT_PLATFORM_TOOL_NAMES,
] as const
const aiActor: ActorContext = { type: 'ai', id: 'mcp', scopes: ['*'] }
/** Ex\u00e9cute un outil MCP par nom (6 outils pr\u00eats pour tout client MCP). */ export async function callMcpTool(deps: McpDeps, name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case 'cms_update_site_theme': return updateSiteTheme(deps, args)
    case 'cms_capabilities':
      return buildCapabilities(deps, args.siteSlug as string | undefined)
    case 'cms_apply_blueprint':
      return applyBlueprint(deps as ApplierDeps, BlueprintRequestSchema.parse(args), aiActor)
    case 'cms_query_documents': {
      const site = await deps.sites.findBySlug(String(args.siteSlug))
      if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
      const service = createDocumentService({ store: deps.docStore, registry: deps.registry, tagCache: deps.tagCache })
      return service.documents(site.id, String(args.entityUid)).findMany(args.query as DocumentQuery)
    }
    case 'cms_mutate_document': {
      const site = await deps.sites.findBySlug(String(args.siteSlug))
      if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
      const service = createDocumentService({ store: deps.docStore, registry: deps.registry, tagCache: deps.tagCache })
      const api = service.documents(site.id, String(args.entityUid))
      const op = String(args.op)
      if (op === 'create') return api.create(args.input as never, aiActor)
      if (op === 'update') return api.update(String(args.id), args.input as never, aiActor)
      if (op === 'delete') return api.delete(String(args.id), aiActor)
      if (op === 'publish') return api.publish(String(args.id), (args.opts ?? {}) as never, aiActor)
      throw new ApiError(400, 'INVALID_OP', `op inconnu: ${op}`)
    }
    case 'cms_upsert_card_template': {
      const site = await deps.sites.findBySlug(String(args.siteSlug))
      if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
      return deps.cards.upsert(site.id, args.input as CardInput)
    }
    case 'cms_rollback_snapshot':
      return rollbackSnapshot(deps as SnapshotServiceDeps, String(args.snapshotId), aiActor)
    case 'cms_expo_rollback_release': {
      const expo = deps.expo
      if (!expo) throw new ApiError(501, 'EXPO_DISABLED', 'Store Expo non branché.')
      const releaseId = String(args.releaseId)
      const release = await expo.findReleaseById(releaseId)
      if (!release) throw new ApiError(404, 'EXPO_RELEASE_NOT_FOUND', 'Release introuvable.')
      const active = await expo.setActiveRelease(release.appId, releaseId)
      await deps.audit?.log({ siteId: null, actorType: 'ai', actorId: aiActor.id, action: 'expo.release.rollback', resourceType: 'expo_release', resourceId: active.id, diffSummary: { rolledBackTo: active.id } })
      return active
    }
    case 'cms_manage_domains': {
      const site = await deps.sites.findBySlug(String(args.siteSlug))
      if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
      const domains = deps.domains
      if (!domains) throw new ApiError(501, 'DOMAINS_DISABLED', 'Store de domaines non branché.')
      const svc = { sites: deps.sites, domains }
      const action = String(args.action ?? 'list')
      if (action === 'list') return { items: await domains.listBySite(site.id) }
      if (action === 'create') return createDomain(svc, site.slug, DomainInputSchema.parse(args.input ?? args))
      if (action === 'verify') return verifyDomainNow(svc, String(args.domainId))
      if (action === 'setPrimary') return setPrimaryDomain(svc, site.id, String(args.domainId))
      throw new ApiError(400, 'BAD_ACTION', `action inconnue: ${action}`)
    }
    case 'cms_translate_document_blueprint': return handleTranslateTool(deps, args, aiActor)
    case 'cms_semantic_search': return handleSemanticSearchTool(deps, args, aiActor)
    case 'cms_blueprint_diff': return handleBlueprintDiffTool(deps, args)
    case 'cms_list_canvas_components': case 'cms_validate_canvas_tree': case 'cms_save_page_tree': case 'cms_generate_canvas_tree': return callCanvasMcp(deps, name, args)
    case 'cms_apply_recipe': case 'cms_audit_links': case 'cms_react_document': case 'cms_public_search': return callCanvasMcp(deps, name, args)
    case 'cms_list_forms': case 'cms_upsert_form': case 'cms_moderate_form_submission': case 'cms_bulk_moderate_submissions': return callFormsMcp(deps, name, args); case 'cms_email_templates': case 'cms_esign': case 'cms_redirects': case 'cms_licenses': case 'cms_podcasts': return callFeatureMcp(deps, name, args)
    case 'cms_status': case 'cms_experiments': case 'cms_social': case 'cms_portal': case 'cms_invoices': return callFeatureMcpV2(deps, name, args)
    case 'cms_geo_locator': case 'cms_consent': case 'cms_feedback': case 'cms_smart_tables': case 'cms_brand_kit': return callFeatureMcpV3(deps, name, args)
    case 'cms_webhook_portal': case 'cms_onboarding': case 'cms_task_runner': case 'cms_loyalty': case 'cms_importers': return callFeatureMcpV4(deps, name, args)
    case 'cms_api_mappings': case 'cms_visual_flows': return callFeatureMcpV5(deps, name, args)
    case 'cms_graphql': case 'cms_staging': case 'cms_document_comments': case 'cms_media_transform': return callCraftPlatformTool(deps, name, args)
    default:
      throw new ApiError(400, 'UNKNOWN_TOOL', `Outil MCP inconnu : ${name}`)
  }
}
