import { Hono } from 'hono'; import { createAnalyticsAdminRouter } from './routes/cms-analytics-admin.js'; import { createApiCollectionsRouter } from './routes/cms-api-collections.js'; import { createPublicRateLimiter } from './routes/cms-public-rate-limit.js'
import type { AnalyticsFunnelStore } from './cms/analytics/analytics-funnel-store.js'
import type { CampaignDispatchStore } from './cms/crm/audience-segment-service.js'
import { cors } from 'hono/cors'
import { securityHeaders } from './cms/security/security-headers.js'
import { checkDatabaseHealth } from './db/client.js'
import { parseCorsOrigins } from './lib/env.js'
import { registerErrorHandlers } from './lib/errors.js'
import { requestIdMiddleware } from './lib/request-id.js'
import { checkRedisHealth } from './lib/queue.js'
import { createHealthRouter, type HealthDeps } from './routes/health.js'
import type { AdminSitesDeps } from './routes/cms-admin-sites.js'
import type { AdminSchemaDeps } from './routes/cms-admin-schema.js'
import type { CmsDocumentsDeps } from './routes/cms-documents.js'
import type { PresentationDeps } from './routes/cms-admin-presentation.js'
import type { TaxonomyStore } from './cms/canvas/taxonomy-store.js'
import type { CanvasStore } from './cms/canvas/canvas-store.js'
import type { EntityStore } from './cms/admin/entity-store.types.js'
import type { AuditLinksDeps } from './routes/cms-audit-links.js'
import type { RenderRouterDeps } from './routes/cms-render.js'
import type { SsrRouterDeps } from './routes/cms-ssr.js'
import type { CmsAiDeps } from './routes/cms-ai.js'
import type { AdminTokensDeps } from './routes/cms-admin-tokens.js'
import type { CmsMediaDeps } from './routes/cms-media.js'
import type { AdminDomainsDeps } from './routes/cms-admin-domains.js'
import type { InternalTlsDeps } from './routes/internal-tls.js'
import type { AdminWebhooksDeps } from './routes/cms-admin-webhooks.js'
import type { RealtimeDeps } from './routes/cms-realtime.js'
import type { ExpoDeps } from './routes/cms-expo.js'
import type { AuthDeps } from './routes/cms-auth.js'
import type { CollaborationDeps } from './routes/cms-collaboration.js'
import type { I18nDeps } from './routes/cms-i18n.js'
import type { SeoDeps } from './routes/cms-seo.js'
import type { AdminComponentsDeps } from './routes/cms-admin-components.js'
import type { SearchDeps } from './routes/cms-search.js'
import type { ReleasesDeps } from './routes/cms-releases-helpers.js'
import type { EntityGroupStore } from './cms/admin/entity-group-store.js'
import type { MediaFolderStore } from './cms/media/media-folder-store.js'
import type { MediaDamStore } from './cms/media/media-dam-store.js'
import type { WorkflowStore } from './cms/collaboration/workflow-store.js'
import type { DocumentStore } from './cms/documents/document-store.types.js'
import type { RoleStore } from './cms/auth/role-store.js'
import type { EndUserStore } from './cms/auth/end-user-store.js'
import type { PasswordHasher } from './cms/auth/password-hasher.js'
import type { EmailService } from './cms/email/email-service.js'
import type { TransferDeps } from './cms/transfer/transfer-service.js'
import type { CmsContext } from './cms/cms-context.js'
import type { Authorizer } from './cms/auth/authorizer.js'
import type { BookingStore } from './cms/bookings/booking-store.js'; import type { ConnectorStore } from './cms/connectors/connector-store.js'; import type { AutomationStore } from './cms/automations/automation-store.js'; import type { AnalyticsStore } from './cms/analytics/analytics-store.js'; import type { CommerceStore } from './cms/commerce/commerce-store.js'; import type { CrmStore, EmailService as CrmMail } from './cms/crm/crm-store.js'; import type { SubscriptionStore } from './cms/subscriptions/subscription-store.js'; import type { CourseStore } from './cms/courses/course-store.js'; import type { TicketStore } from './cms/tickets/ticket-store.js'; import type { EventStore } from './cms/events/event-store.js'; import type { FlagStore } from './cms/flags/flag-store.js'; import type { AffiliateStore } from './cms/affiliates/affiliate-store.js'; import type { RoadmapStore } from './cms/roadmap/roadmap-store.js'; import type { JobStore } from './cms/jobs/job-store.js'; import type { GalleryStore } from './cms/galleries/gallery-store.js'; import type { ApiKeyStore } from './cms/apikeys/apikey-store.js'; import type { QuoteStore } from './cms/quotes/quote-store.js'; import type { KnowledgeStore } from './cms/knowledge/knowledge-store.js'; import type { DirectoryStore } from './cms/directory/directory-store.js'; import type { ShortlinkStore } from './cms/shortlinks/shortlink-store.js'; import type { AlertStore } from './cms/alerts/alert-store.js'; import type { SeoAuditStore } from './cms/seoaudit/seoaudit-store.js'; import type { GamificationStore } from './cms/gamification/gamification-store.js'; import type { QaStore } from './cms/qa/qa-store.js'; import type { FundraiserStore } from './cms/fundraisers/fundraiser-store.js'; import type { ChatStore } from './cms/chat/chat-store.js'; import type { SchedulerStore } from './cms/scheduler/scheduler-store.js'; import type { SurveyStore } from './cms/surveys/survey-store.js'; import type { VaultStore } from './cms/vault/vault-store.js'; import type { ClassifiedStore } from './cms/classifieds/classified-store.js'; import type { CertificateStore } from './cms/certificates/certificate-store.js'; import type { EmailTemplateStore } from './cms/emails/email-store.js'; import type { EsignStore } from './cms/esign/esign-store.js'; import type { RedirectStore } from './cms/redirects/redirect-store.js'; import type { LicenseStore } from './cms/licenses/license-store.js'; import type { PodcastStore } from './cms/podcasts/podcast-store.js'
import type { CmsPlugin } from './cms/plugins/plugin.types.js'
import type { FormStore } from './cms/plugins/builtin/forms/forms-store.js'
import { createDomainResolverMiddleware, siteOriginOf } from './cms/domains/domain-resolver.js'
import type { DomainStore } from './cms/domains/domain-store.js'
import { registerCmsAppRoutes } from './bootstrap-app-routes.js'; import { createCmsCpSummaryRouter } from './routes/cms-cp-summary.js'; import { createCmsAuthoringProRouter, resolveCmsShareSecret } from './routes/cms-authoring-pro.js'; import { createCmsCraftProOpsRouter } from './routes/cms-craft-pro-ops.js'; import { createProjectConfigRouter, type ProjectConfigDeps } from './routes/cms-project-config.js'; import { createAdminAuditRouter } from './routes/cms-admin-audit.js'; import type { AuditStore } from './cms/auth/audit-service.js'; import { createApiKeyQuotaMiddleware } from './routes/cms-apikeys-routes.js'
export interface AppDeps {
  health?: HealthDeps; corsOrigins?: string[]; cms?: CmsContext; plugins?: CmsPlugin[]
  domainResolver?: { domains: DomainStore }; internalTls?: InternalTlsDeps
  adminDomains?: AdminDomainsDeps; adminWebhooks?: AdminWebhooksDeps
  realtime?: RealtimeDeps; expo?: ExpoDeps; auth?: AuthDeps; collaboration?: CollaborationDeps
  i18n?: I18nDeps; seo?: SeoDeps; adminComponents?: AdminComponentsDeps; releases?: ReleasesDeps
  search?: SearchDeps; adminSites?: AdminSitesDeps; adminSchema?: AdminSchemaDeps
  documents?: CmsDocumentsDeps; presentation?: PresentationDeps
  render?: RenderRouterDeps; ssr?: SsrRouterDeps; ai?: CmsAiDeps
  tokens?: AdminTokensDeps; media?: CmsMediaDeps; authorizer?: Authorizer
  entityGroups?: { sites: AdminSitesDeps['sites']; groups: EntityGroupStore }
  mediaFolders?: { sites: AdminSitesDeps['sites']; folders: MediaFolderStore }
  mediaDam?: { sites: AdminSitesDeps['sites']; media: CmsMediaDeps['media']; dam: MediaDamStore; storage: NonNullable<CmsMediaDeps['storage']> }
  workflows?: { sites: AdminSitesDeps['sites']; workflows: WorkflowStore; docs: DocumentStore; authorizer?: Authorizer }
  roles?: RoleStore
  endUsers?: { sites: AdminSitesDeps['sites']; users: EndUserStore; hasher: PasswordHasher; secret: string }
  email?: EmailService
  transfer?: TransferDeps & { sites: AdminSitesDeps['sites']; snapshots?: import('./cms/ai/snapshot-store.js').SnapshotStore }
  taxonomies?: { sites: AdminSitesDeps['sites']; store: TaxonomyStore }
  canvas?: { sites: AdminSitesDeps['sites']; store: CanvasStore; entities?: EntityStore; preview?: (siteId: string, props: Record<string, unknown>, context: Record<string, unknown>) => Promise<Record<string, unknown>[]> }
  recipes?: { cms: CmsContext; sites: AdminSitesDeps['sites']; taxonomies: TaxonomyStore; forms?: FormStore; authorizer?: Authorizer }
  forms?: { store: FormStore; documents: NonNullable<import('./cms/plugins/builtin/forms/forms-service.js').FormsServiceDeps['documents']>; enqueue?: NonNullable<import('./cms/plugins/builtin/forms/forms-service.js').FormsServiceDeps['enqueue']>; endUserSecret?: string; endUsers?: EndUserStore }
  auditLinks?: AuditLinksDeps; analytics?: AnalyticsStore; analyticsFunnels?: AnalyticsFunnelStore; commerce?: CommerceStore; crm?: CrmStore; crmEmail?: CrmMail; crmDispatches?: CampaignDispatchStore; bookings?: BookingStore; connectors?: ConnectorStore; automations?: AutomationStore; subscriptions?: SubscriptionStore; courses?: CourseStore; tickets?: TicketStore; events?: EventStore; flags?: FlagStore; affiliates?: AffiliateStore; roadmap?: RoadmapStore; jobs?: JobStore; galleries?: GalleryStore; apiKeys?: ApiKeyStore; quotes?: QuoteStore; knowledge?: KnowledgeStore; directory?: DirectoryStore; shortlinks?: ShortlinkStore; alerts?: AlertStore; seoAudit?: SeoAuditStore; gamification?: GamificationStore; qa?: QaStore; fundraisers?: FundraiserStore; chat?: ChatStore; scheduler?: SchedulerStore; surveys?: SurveyStore; vault?: VaultStore; classifieds?: ClassifiedStore; certificates?: CertificateStore; emailStudio?: EmailTemplateStore; esign?: EsignStore; redirectStore?: RedirectStore; licenses?: LicenseStore; podcasts?: PodcastStore
  status?: CmsContext['status']; experiments?: CmsContext['experiments']; social?: CmsContext['social']; portal?: CmsContext['portal']; invoices?: CmsContext['invoices']
  geoLocator?: CmsContext['geoLocator']; consent?: CmsContext['consent']; feedback?: CmsContext['feedback']; smartTables?: CmsContext['smartTables']; brandKit?: CmsContext['brandKit']
  webhookPortal?: CmsContext['webhookPortal']; onboarding?: CmsContext['onboarding']; taskRunner?: CmsContext['taskRunner']; loyalty?: CmsContext['loyalty']; importers?: CmsContext['importers']
  apiMappings?: CmsContext['apiMappings']; visualFlows?: CmsContext['visualFlows']
  craft?: CmsContext['craft']
  platform?: CmsContext['platform']; projectConfig?: ProjectConfigDeps; pageReleases?: ReleasesDeps['pageReleases']; adminAudit?: { sites: AdminSitesDeps['sites']; audit: AuditStore; authorizer?: Authorizer; replay?: (siteId: string, id: string) => Promise<unknown> }
  apiCollections?: Parameters<typeof createApiCollectionsRouter>[0]
}
/** App Hono : sécurité, résolution de domaine (Host), CORS dynamique, routes cœur CMS, plugins. */ export function createApp(deps: AppDeps = {}): Hono {
  const app = new Hono()
  const configuredOrigins = deps.corsOrigins ?? parseCorsOrigins(process.env.CORS_ORIGINS)
  const allowedOrigins = process.env.NODE_ENV === 'development' ? [...new Set([...configuredOrigins, 'http://localhost:8083', 'http://127.0.0.1:8083'])] : configuredOrigins
  app.use('*', securityHeaders(), requestIdMiddleware()); app.use('*',async(c,next)=>{await next();c.header('Content-Security-Policy',c.res.headers.get('content-security-policy')??"default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");c.header('X-Content-Type-Options','nosniff');c.header('X-Frame-Options','DENY')}); app.use('/api/v1/*',createPublicRateLimiter())
  if (deps.domainResolver) app.use('*', createDomainResolverMiddleware(deps.domainResolver))
  app.use('*', cors({
    origin: (origin, c) => (!origin ? null : allowedOrigins.includes('*') || allowedOrigins.includes(origin) || origin === siteOriginOf(c) ? origin : null),
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Site-Slug', 'Idempotency-Key'],
    credentials: !allowedOrigins.includes('*'),
  }))
  if (deps.apiKeys) app.use('*', createApiKeyQuotaMiddleware(deps.apiKeys)); app.get('/', (c) => c.json({ name: 'universal-stack-api', status: 'running', health: '/health', studio: '/studio', ...(deps.plugins?.length ? { plugins: deps.plugins.map((p) => p.name) } : {}) })); app.route('/', createHealthRouter(deps.health ?? { checkDb: checkDatabaseHealth, checkRedis: checkRedisHealth }))
  if(deps.analytics&&deps.analyticsFunnels&&deps.cms) app.route('/',createAnalyticsAdminRouter({analytics:deps.analytics,analyticsFunnels:deps.analyticsFunnels,sites:deps.cms.sites,authorizer:deps.authorizer})); if(deps.apiCollections) app.route('/',createApiCollectionsRouter(deps.apiCollections)); if (deps.documents && deps.mediaDam) app.route('/', createCmsCraftProOpsRouter({ ...deps.documents, mediaDam: deps.mediaDam, authorizer: deps.documents.authorizer ?? deps.authorizer })); if (deps.documents) app.route('/', createCmsAuthoringProRouter({ ...deps.documents, notifications: deps.documents.notifications, shareSecret: resolveCmsShareSecret(process.env.CMS_SHARE_TOKEN_SECRET, process.env.AUTH_SECRET), authorizer: deps.documents.authorizer ?? deps.authorizer })); if (deps.craft && deps.cms) app.route('/', createCmsCpSummaryRouter({ craft: deps.craft, sites: deps.cms.sites, authorizer: deps.authorizer })); if (deps.projectConfig) app.route('/', createProjectConfigRouter(deps.projectConfig)); if (deps.adminAudit) app.route('/', createAdminAuditRouter(deps.adminAudit)); if (deps.releases && deps.pageReleases) deps.releases.pageReleases = deps.pageReleases; registerCmsAppRoutes(app, deps); registerErrorHandlers(app); return app
}
