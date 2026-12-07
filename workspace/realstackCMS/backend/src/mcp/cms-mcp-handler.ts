import type { SiteStore } from '../cms/admin/site-store.js'; import type { SchemaRegistry } from '../cms/registry/schema-registry.js'; import type { CardStore } from '../cms/cards/card-repo.js'; import type { ViewStore } from '../cms/views/view-repo.js'; import type { PageStore } from '../cms/pages/page-repo.js'; import type { DocumentStore } from '../cms/documents/document-store.types.js'
import type { SnapshotStore } from '../cms/ai/snapshot-store.js'
import type { AuditStore } from '../cms/auth/audit-service.js'
import type { TagCache } from '../cms/cache/tag-cache.js'
import type { DomainStore } from '../cms/domains/domain-store.js'
import type { ExpoStore } from '../cms/expo/expo-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import type { EntityStore, FieldStore } from '../cms/admin/entity-store.types.js'
import { MCP_TOOL_NAMES, callMcpTool } from './cms-mcp-tools.js'
import type { EmbeddingStore } from '../cms/ai/embedding-store.js'
import type { Embedder } from '../cms/ai/embeddings.js'
import type { CmsPlugin } from '../cms/plugins/plugin.types.js'
import type { CanvasStore } from '../cms/canvas/canvas-store.js'
import type { TaxonomyStore } from '../cms/canvas/taxonomy-store.js'
import type { SchemaService } from '../cms/admin/schema-service.js'
import type { createDocumentService } from '../cms/documents/document-service.js'
import type { PlatformStore } from '../cms/admin/content-platform-stores.js'; import type { RedirectStore } from '../cms/seo/redirect-store.js'; import type { FormStore } from '../cms/plugins/builtin/forms/forms-store.js'; import type { EmailTemplateStore } from '../cms/emails/email-store.js'; import type { EsignStore } from '../cms/esign/esign-store.js'; import type { RedirectStore as CmsRedirectStore } from '../cms/redirects/redirect-store.js'; import type { LicenseStore } from '../cms/licenses/license-store.js'; import type { PodcastStore } from '../cms/podcasts/podcast-store.js'
import type { StatusStore } from '../cms/status-page/status-store.js'; import type { ExperimentStore } from '../cms/experiments/experiment-store.js'; import type { SocialStore } from '../cms/social/social-store.js'; import type { PortalStore } from '../cms/portal/portal-store.js'; import type { InvoiceStore } from '../cms/invoices/invoice-store.js'
import type { GeoLocatorStore } from '../cms/geo-locator/geo-locator-store.js'; import type { ConsentStore } from '../cms/consent/consent-store.js'; import type { FeedbackStore } from '../cms/feedback/feedback-store.js'; import type { SmartTableStore } from '../cms/smart-tables/smart-table-store.js'; import type { BrandKitStore } from '../cms/brand-kit/brand-kit-store.js'
import type { WebhookPortalStore } from '../cms/webhook-portal/webhook-portal-store.js'; import type { OnboardingStore } from '../cms/onboarding/onboarding-store.js'; import type { TaskRunnerStore } from '../cms/task-runner/task-runner-store.js'; import type { LoyaltyStore } from '../cms/loyalty/loyalty-store.js'; import type { ImporterStore } from '../cms/importers/importer-store.js'
import type { ApiMappingStore } from '../cms/api-mappings/api-mapping-store.js'; import type { VisualFlowStore } from '../cms/visual-flows/visual-flow-store.js'
import { collectPluginMcpTools } from '../cms/plugins/plugin-registry.js'; import { ApiError } from '../lib/errors.js'
export interface McpDeps {
  sites: SiteStore
  registry: SchemaRegistry
  cards: CardStore
  views: ViewStore
  pages: PageStore
  docStore: DocumentStore
  entities: EntityStore
  fields: FieldStore
  snapshots: SnapshotStore
  audit: AuditStore
  tagCache?: TagCache
  domains?: DomainStore
  expo?: ExpoStore
  events?: EventBus
  embeddings?: EmbeddingStore
  embedder?: Embedder
  plugins?: CmsPlugin[]
  canvas?: CanvasStore
  taxonomies: TaxonomyStore
  schemaService: SchemaService
  documents: ReturnType<typeof createDocumentService>
  redirects?: RedirectStore
  forms?: FormStore
  emailStudio?: EmailTemplateStore; esign?: EsignStore; redirectStore?: CmsRedirectStore; licenses?: LicenseStore; podcasts?: PodcastStore
  status?: StatusStore; experiments?: ExperimentStore; social?: SocialStore; portal?: PortalStore; invoices?: InvoiceStore
  geoLocator?: GeoLocatorStore; consent?: ConsentStore; feedback?: FeedbackStore; smartTables?: SmartTableStore; brandKit?: BrandKitStore
  webhookPortal?: WebhookPortalStore; onboarding?: OnboardingStore; taskRunner?: TaskRunnerStore; loyalty?: LoyaltyStore; importers?: ImporterStore
  apiMappings?: ApiMappingStore; visualFlows?: VisualFlowStore
  platform?: PlatformStore
}
interface JsonRpcRequest {
  jsonrpc: '2.0'
  id: string | number | null
  method: string
  params?: Record<string, unknown>
}
/** Dispatcher JSON-RPC 2.0 MCP (tools/list + tools/call), batch support\u00e9. */
export async function handleMcpRequest(deps: McpDeps, body: Record<string, unknown> | Record<string, unknown>[]) {
  const requests = Array.isArray(body) ? body : [body]
  const responses = []
  for (const raw of requests) {
    const req = raw as unknown as JsonRpcRequest
    try {
      const pluginTools = deps.plugins?.length ? collectPluginMcpTools(deps.plugins, {}) : []
      if (req.method === 'tools/list') {
        responses.push({
          jsonrpc: '2.0',
          id: req.id ?? null,
          result: {
            tools: [
              ...MCP_TOOL_NAMES.map((name) => ({ name, description: name, inputSchema: { type: 'object', properties: {} } })),
              ...pluginTools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
            ],
          },
        })
      } else if (req.method === 'tools/call') {
        const name = String(req.params?.name)
        const args = (req.params?.arguments ?? {}) as Record<string, unknown>
        let result: unknown
        try {
          result = await callMcpTool(deps, name, args)
        } catch (error) {
          const pluginTool = pluginTools.find((t) => t.name === name)
          if (!(error instanceof ApiError && error.code === 'UNKNOWN_TOOL') || !pluginTool) throw error
          result = await pluginTool.handler(args, {})
        }
        responses.push({ jsonrpc: '2.0', id: req.id ?? null, result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] } })
      } else {
        responses.push({ jsonrpc: '2.0', id: req.id ?? null, error: { code: -32601, message: `M\u00e9thode inconnue: ${req.method}` } })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      responses.push({ jsonrpc: '2.0', id: req.id ?? null, error: { code: -32000, message } })
    }
  }
  return Array.isArray(body) ? responses : responses[0]
}
