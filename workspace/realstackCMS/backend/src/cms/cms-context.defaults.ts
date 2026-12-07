import { createDrizzleEntityStore } from './admin/entity-store.drizzle.js'
import { createDrizzleFieldStore } from './admin/field-store.drizzle.js'
import { createDrizzleSiteStore } from './admin/site-store.drizzle.js'
import { createDrizzleDocumentStore } from './documents/document-repo-factory.js'
import { createDrizzleCardStore } from './cards/card-repo.js'
import { createDrizzleViewStore } from './views/view-repo.js'
import { createDrizzlePageStore } from './pages/page-store.drizzle.js'
import { createDrizzleAliasStore } from './pages/alias-store.drizzle.js'
import { createDrizzleTokenStore } from './auth/token-store.js'
import { createDrizzleSnapshotStore } from './ai/snapshot-store.js'
import { createDrizzleAuditStore } from './auth/audit-service.js'
import { createDrizzleMediaStore } from './media/media-repo.js'
import { createDrizzleDomainStore } from './domains/domain-store.drizzle.js'
import { createDrizzleWebhookStore } from './webhooks/webhook-store.drizzle.js'
import { createDrizzleExpoStore } from './expo/expo-store.drizzle.js'
import { createDrizzleUserStore } from './auth/user-store.drizzle.js'
import { createDrizzleMemberStore } from './auth/member-store.drizzle.js'
import { createDrizzleComponentStore } from './registry/component-store.drizzle.js'
import { createDrizzleEntityGroupStore } from './admin/entity-group-store.drizzle.js'
import { createDrizzleMediaFolderStore } from './media/media-folder-store.drizzle.js'
import { createDrizzleMediaDamStore } from './media/media-dam-store.drizzle.js'
import { createDrizzleWorkflowStore } from './collaboration/workflow-store.drizzle.js'
import { createDrizzleRoleStore } from './auth/role-store.drizzle.js'
import { createDrizzleEndUserStore } from './auth/end-user-store.drizzle.js'
import { createDrizzleCanvasStore } from './canvas/canvas-store.drizzle.js'
import { PgEmailTemplateStore } from './emails/email-pg-store.js'; import { InMemoryEmailTemplateStore } from './emails/email-store.js'
import { PgEsignStore } from './esign/esign-pg-store.js'; import { InMemoryEsignStore } from './esign/esign-store.js'
import { PgRedirectStore } from './redirects/redirect-pg-store.js'; import { InMemoryRedirectStore } from './redirects/redirect-store.js'
import { PgLicenseStore } from './licenses/license-pg-store.js'; import { InMemoryLicenseStore } from './licenses/license-store.js'
import { PgPodcastStore } from './podcasts/podcast-pg-store.js'; import { InMemoryPodcastStore } from './podcasts/podcast-store.js'; import { getDb } from '../db/client.js'
import { InMemoryStatusStore } from './status-page/status-store.js'; import { PgStatusStore } from './status-page/status-pg-store.js'
import { InMemoryExperimentStore } from './experiments/experiment-store.js'; import { PgExperimentStore } from './experiments/experiment-pg-store.js'
import { InMemorySocialStore } from './social/social-store.js'; import { PgSocialStore } from './social/social-pg-store.js'
import { InMemoryPortalStore } from './portal/portal-store.js'; import { PgPortalStore } from './portal/portal-pg-store.js'
import { InMemoryInvoiceStore } from './invoices/invoice-store.js'; import { PgInvoiceStore } from './invoices/invoice-pg-store.js'
import { GeoLocatorStore } from './geo-locator/geo-locator-store.js'; import { GeoLocatorPgStore } from './geo-locator/geo-locator-pg-store.js'
import { ConsentStore } from './consent/consent-store.js'; import { ConsentPgStore } from './consent/consent-pg-store.js'
import { FeedbackStore } from './feedback/feedback-store.js'; import { FeedbackPgStore } from './feedback/feedback-pg-store.js'
import { SmartTableStore } from './smart-tables/smart-table-store.js'; import { SmartTablePgStore } from './smart-tables/smart-table-pg-store.js'
import { BrandKitStore } from './brand-kit/brand-kit-store.js'; import { BrandKitPgStore } from './brand-kit/brand-kit-pg-store.js'
import { WebhookPortalStore } from './webhook-portal/webhook-portal-store.js'; import { WebhookPortalPgStore } from './webhook-portal/webhook-portal-pg-store.js'
import { OnboardingStore } from './onboarding/onboarding-store.js'; import { OnboardingPgStore } from './onboarding/onboarding-pg-store.js'
import { TaskRunnerStore } from './task-runner/task-runner-store.js'; import { TaskRunnerPgStore } from './task-runner/task-runner-pg-store.js'
import { LoyaltyStore } from './loyalty/loyalty-store.js'; import { LoyaltyPgStore } from './loyalty/loyalty-pg-store.js'
import { ImporterStore } from './importers/importer-store.js'; import { ImporterPgStore } from './importers/importer-pg-store.js'
import { ApiMappingStore } from './api-mappings/api-mapping-store.js'; import { ApiMappingPgStore } from './api-mappings/api-mapping-pg-store.js'
import { VisualFlowStore } from './visual-flows/visual-flow-store.js'; import { VisualFlowPgStore } from './visual-flows/visual-flow-pg-store.js'; import { InMemoryCraftStore, PgCraftStore } from './admin/craft-stores.js'; import { InMemoryContentPlatformStore, PgContentPlatformStore } from './admin/content-platform-stores.js'
export function createDefaultStores() {
  const hasDb = Boolean(process.env.DATABASE_URL)
  return {
    sites: createDrizzleSiteStore(),
    entities: createDrizzleEntityStore(),
    fields: createDrizzleFieldStore(),
    docStore: createDrizzleDocumentStore(),
    cards: createDrizzleCardStore(),
    views: createDrizzleViewStore(),
    pages: createDrizzlePageStore(),
    aliases: createDrizzleAliasStore(),
    tokens: createDrizzleTokenStore(),
    snapshots: createDrizzleSnapshotStore(),
    audit: createDrizzleAuditStore(),
    media: createDrizzleMediaStore(),
    domains: createDrizzleDomainStore(),
    webhooks: createDrizzleWebhookStore(),
    expo: createDrizzleExpoStore(),
    users: { ...createDrizzleUserStore(), ...createDrizzleMemberStore() },
    components: createDrizzleComponentStore(),
    entityGroups: createDrizzleEntityGroupStore(),
    mediaFolders: createDrizzleMediaFolderStore(),
    mediaDam: createDrizzleMediaDamStore(),
    workflows: createDrizzleWorkflowStore(),
    roles: createDrizzleRoleStore(),
    endUsers: createDrizzleEndUserStore(),
    canvas: createDrizzleCanvasStore(),
    emailTemplates: hasDb ? new PgEmailTemplateStore(getDb()) : new InMemoryEmailTemplateStore(),
    esign: hasDb ? new PgEsignStore(getDb()) : new InMemoryEsignStore(),
    redirects: hasDb ? new PgRedirectStore(getDb()) : new InMemoryRedirectStore(),
    licenses: hasDb ? new PgLicenseStore(getDb()) : new InMemoryLicenseStore(),
    podcasts: hasDb ? new PgPodcastStore(getDb()) : new InMemoryPodcastStore(),
    status: hasDb ? new PgStatusStore(getDb()) : new InMemoryStatusStore(),
    experiments: hasDb ? new PgExperimentStore(getDb()) : new InMemoryExperimentStore(),
    social: hasDb ? new PgSocialStore(getDb()) : new InMemorySocialStore(),
    portal: hasDb ? new PgPortalStore(getDb()) : new InMemoryPortalStore(),
    invoices: hasDb ? new PgInvoiceStore(getDb()) : new InMemoryInvoiceStore(),
    geoLocator: hasDb ? new GeoLocatorPgStore(getDb()) : new GeoLocatorStore(),
    consent: hasDb ? new ConsentPgStore(getDb()) : new ConsentStore(),
    feedback: hasDb ? new FeedbackPgStore(getDb()) : new FeedbackStore(),
    smartTables: hasDb ? new SmartTablePgStore(getDb()) : new SmartTableStore(),
    brandKit: hasDb ? new BrandKitPgStore(getDb()) : new BrandKitStore(),
    webhookPortal: hasDb ? new WebhookPortalPgStore(getDb()) : new WebhookPortalStore(),
    onboarding: hasDb ? new OnboardingPgStore(getDb()) : new OnboardingStore(),
    taskRunner: hasDb ? new TaskRunnerPgStore(getDb()) : new TaskRunnerStore(),
    loyalty: hasDb ? new LoyaltyPgStore(getDb()) : new LoyaltyStore(),
    importers: hasDb ? new ImporterPgStore(getDb()) : new ImporterStore(),
    apiMappings: hasDb ? new ApiMappingPgStore(getDb()) : new ApiMappingStore(),
    visualFlows: hasDb ? new VisualFlowPgStore(getDb()) : new VisualFlowStore(),
    craft: hasDb ? new PgCraftStore(getDb()) : new InMemoryCraftStore(),
    platform: hasDb ? new PgContentPlatformStore(getDb()) : new InMemoryContentPlatformStore(),
  }
}
