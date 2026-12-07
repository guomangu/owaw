import { allowAllAuthorizer, type Authorizer } from './auth/authorizer.js'; import { createSchemaLoader } from './admin/schema-loader.js'
import { createDefaultStores } from './cms-context.defaults.js'
import { createSchemaService, type SchemaService } from './admin/schema-service.js'
import type { EntityStore, FieldStore } from './admin/entity-store.types.js'
import type { SiteStore } from './admin/site-store.js'
import { createTagCache, type TagCache } from './cache/tag-cache.js'
import { createDocumentService } from './documents/document-service.js'
import type { DocumentServiceDeps } from './documents/document-service.js'
import type { DocumentStore } from './documents/document-store.types.js'
import { createSchemaRegistry, type SchemaRegistry } from './registry/schema-registry.js'
import type { CardStore } from './cards/card-repo.js'
import type { ViewStore } from './views/view-repo.js'
import type { AliasStore, PageStore } from './pages/page-repo.js'
import type { TokenStore } from './auth/token-store.js'
import type { SnapshotStore } from './ai/snapshot-store.js'
import type { AuditStore } from './auth/audit-service.js'
import type { DomainStore } from './domains/domain-store.js'
import { createEventBus, type EventBus } from './events/event-bus.js'
import type { WebhookStore } from './webhooks/webhook-store.js'
import type { ExpoStore } from './expo/expo-store.js'
import type { AuthStore } from './auth/member-store.js'
import type { MediaStore } from './media/media-repo.js'
import type { ComponentStore } from './registry/component-store.js'
import type { EntityGroupStore } from './admin/entity-group-store.js'
import type { MediaFolderStore } from './media/media-folder-store.js'
import type { MediaDamStore } from './media/media-dam-store.js'
import type { WorkflowStore } from './collaboration/workflow-store.js'
import type { RoleStore } from './auth/role-store.js'
import type { EndUserStore } from './auth/end-user-store.js'
import type { CanvasStore } from './canvas/canvas-store.js'
import type { EmailTemplateStore } from './emails/email-store.js'; import type { EsignStore } from './esign/esign-store.js'; import type { RedirectStore } from './redirects/redirect-store.js'; import type { LicenseStore } from './licenses/license-store.js'; import type { PodcastStore } from './podcasts/podcast-store.js'; import type { PlatformStore } from './admin/content-platform-stores.js'
import type { StatusStore } from './status-page/status-store.js'; import type { ExperimentStore } from './experiments/experiment-store.js'; import type { SocialStore } from './social/social-store.js'; import type { PortalStore } from './portal/portal-store.js'; import type { InvoiceStore } from './invoices/invoice-store.js'; import type { GeoLocatorStore } from './geo-locator/geo-locator-store.js'; import type { ConsentStore } from './consent/consent-store.js'
import type { FeedbackStore } from './feedback/feedback-store.js'; import type { SmartTableStore } from './smart-tables/smart-table-store.js'; import type { BrandKitStore } from './brand-kit/brand-kit-store.js'
import type { WebhookPortalStore } from './webhook-portal/webhook-portal-store.js'; import type { OnboardingStore } from './onboarding/onboarding-store.js'; import type { TaskRunnerStore } from './task-runner/task-runner-store.js'; import type { LoyaltyStore } from './loyalty/loyalty-store.js'; import type { ImporterStore } from './importers/importer-store.js'; import type { ApiMappingStore } from './api-mappings/api-mapping-store.js'; import type { VisualFlowStore } from './visual-flows/visual-flow-store.js'
import type { CraftStore } from './admin/craft-store-types.js'
export interface CmsContext {
  sites: SiteStore; entities: EntityStore
  fields: FieldStore; registry: SchemaRegistry
  schemaService: SchemaService
  docStore: DocumentStore
  documents: ReturnType<typeof createDocumentService>
  tagCache: TagCache
  authorizer: Authorizer
  cards: CardStore; views: ViewStore
  pages: PageStore; aliases: AliasStore
  tokens: TokenStore; snapshots: SnapshotStore
  audit: AuditStore; media: MediaStore
  domains: DomainStore; events: EventBus
  webhooks: WebhookStore; expo: ExpoStore
  users: AuthStore; endUsers: EndUserStore
  components: ComponentStore; entityGroups: EntityGroupStore
  mediaFolders: MediaFolderStore; mediaDam: MediaDamStore
  workflows: WorkflowStore; roles: RoleStore
  canvas: CanvasStore
  emailTemplates: EmailTemplateStore; esign: EsignStore; redirects: RedirectStore; licenses: LicenseStore; podcasts: PodcastStore
  status: StatusStore; experiments: ExperimentStore; social: SocialStore; portal: PortalStore; invoices: InvoiceStore
  geoLocator: GeoLocatorStore; consent: ConsentStore; feedback: FeedbackStore; smartTables: SmartTableStore; brandKit: BrandKitStore
  webhookPortal: WebhookPortalStore; onboarding: OnboardingStore; taskRunner: TaskRunnerStore; loyalty: LoyaltyStore; importers: ImporterStore
  apiMappings: ApiMappingStore; visualFlows: VisualFlowStore
  craft: CraftStore
  platform: PlatformStore
}
/** Construit le contexte CMS par d\u00e9faut (Drizzle/Postgres) avec surcharges de test possibles. */
export function createCmsContext(overrides: Partial<CmsContext> = {}): CmsContext {
  const d = createDefaultStores()
  const sites = overrides.sites ?? d.sites
  const entities = overrides.entities ?? d.entities
  const fields = overrides.fields ?? d.fields
  const registry = overrides.registry ?? createSchemaRegistry({ load: createSchemaLoader(sites, entities) })
  const schemaService = overrides.schemaService ?? createSchemaService({ entities, fields, registry })
  const docStore = overrides.docStore ?? d.docStore
  const tagCache = overrides.tagCache ?? createTagCache()
  const events = overrides.events ?? createEventBus()
  const components = overrides.components ?? d.components
  const entityGroups = overrides.entityGroups ?? d.entityGroups
  const mediaFolders = overrides.mediaFolders ?? d.mediaFolders
  const mediaDam = overrides.mediaDam ?? d.mediaDam
  const workflows = overrides.workflows ?? d.workflows
  const roles = overrides.roles ?? d.roles
  const endUsers = overrides.endUsers ?? d.endUsers
  const canvas = overrides.canvas ?? d.canvas
  const documentDeps: DocumentServiceDeps = { store: docStore, registry, tagCache, aliases: d.aliases, events, components }
  return {
    sites, entities, fields, registry, schemaService, docStore,
    documents: overrides.documents ?? createDocumentService(documentDeps), tagCache,
    authorizer: overrides.authorizer ?? allowAllAuthorizer,
    cards: overrides.cards ?? d.cards, views: overrides.views ?? d.views, pages: overrides.pages ?? d.pages,
    aliases: overrides.aliases ?? d.aliases, tokens: overrides.tokens ?? d.tokens, snapshots: overrides.snapshots ?? d.snapshots,
    audit: overrides.audit ?? d.audit, media: overrides.media ?? d.media, domains: overrides.domains ?? d.domains, events,
    webhooks: overrides.webhooks ?? d.webhooks, expo: overrides.expo ?? d.expo, users: overrides.users ?? d.users,
    components, entityGroups, mediaFolders, mediaDam, workflows, roles, endUsers, canvas,
    emailTemplates: overrides.emailTemplates ?? d.emailTemplates, esign: overrides.esign ?? d.esign, redirects: overrides.redirects ?? d.redirects, licenses: overrides.licenses ?? d.licenses, podcasts: overrides.podcasts ?? d.podcasts,
    status: overrides.status ?? d.status, experiments: overrides.experiments ?? d.experiments, social: overrides.social ?? d.social, portal: overrides.portal ?? d.portal, invoices: overrides.invoices ?? d.invoices,
    geoLocator: overrides.geoLocator ?? d.geoLocator, consent: overrides.consent ?? d.consent, feedback: overrides.feedback ?? d.feedback, smartTables: overrides.smartTables ?? d.smartTables, brandKit: overrides.brandKit ?? d.brandKit,
    webhookPortal: overrides.webhookPortal ?? d.webhookPortal, onboarding: overrides.onboarding ?? d.onboarding, taskRunner: overrides.taskRunner ?? d.taskRunner, loyalty: overrides.loyalty ?? d.loyalty, importers: overrides.importers ?? d.importers,
    apiMappings: overrides.apiMappings ?? d.apiMappings, visualFlows: overrides.visualFlows ?? d.visualFlows,
    craft: overrides.craft ?? d.craft,
    platform: overrides.platform ?? d.platform,
  }
}
