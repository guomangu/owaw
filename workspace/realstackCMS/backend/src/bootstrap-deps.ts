import type { AppDeps } from './app.js'; import type { CmsContext } from './cms/cms-context.js'
import { createDocumentService } from './cms/documents/document-service.js'; import { createTokenAuthorizer } from './cms/auth/rbac-middleware.js'; import { createUserAuthorizer, createCompositeAuthorizer } from './cms/auth/user-authorizer.js'
import { buildAuthDeps } from './bootstrap-auth.js'; import { resolveEndUserSecret } from './cms/auth/end-user-secret.js'
import { loadEnabledPlugins, subscribePluginEvents } from './cms/plugins/plugin-registry.js'; import { dispatchEvent } from './cms/webhooks/webhook-service.js'; import { enqueueCmsJob } from './lib/queue.js'
import { createDrizzleTaxonomyStore } from './cms/canvas/taxonomy-store.drizzle.js'
import { createProjectConfigStores } from './cms/project-config-stores.js'
import { createProjectConfigDiffService, type ProjectConfigSnapshot } from './cms/project-config-diff.js'
import { createStorageDriver } from './cms/media/storage-driver.js'; import { createDrizzleLockStore } from './cms/collaboration/lock-store.drizzle.js'; import { createDrizzleRedirectStore } from './cms/seo/redirect-store.drizzle.js'; import { createDrizzleDlqStore } from './cms/webhooks/dlq-store.drizzle.js'
import { createDrizzleReleaseStore } from './cms/releases/release-store.drizzle.js'; import { getDb } from './db/client.js'; import { createEmbedder } from './cms/ai/embeddings.js'; import { wireEmbeddingIndexer } from './bootstrap-events.js'
import { createDrizzleEmbeddingStore } from './cms/ai/embedding-store.drizzle.js'; import { createDrizzleFormStore } from './cms/plugins/builtin/forms/forms-store.drizzle.js'; import { createEmailService } from './cms/email/email-service.js'; import { createDrizzleNotificationStore } from './cms/events/notification-store.drizzle.js'; import { createDrizzleBookmarkStore } from './cms/events/bookmark-store.drizzle.js'
import { transferDeps, schemaSlugTaken, canvasDeps, recipeDeps, linkAuditDeps, featureStoreDeps, pageReleaseDeps, apiCollectionsDeps, analyticsFunnelDeps, campaignDispatchDeps } from './bootstrap-deps-parity.js'; import { InMemorySubscriptionStore } from './cms/subscriptions/subscription-store.js'; import { PgSubscriptionStore } from './cms/subscriptions/subscription-pg-store.js'; import { InMemoryCourseStore } from './cms/courses/course-store.js'; import { PgCourseStore } from './cms/courses/course-pg-store.js'; import { InMemoryTicketStore } from './cms/tickets/ticket-store.js'; import { PgTicketStore } from './cms/tickets/ticket-pg-store.js'; import { InMemoryEventStore } from './cms/events/event-store.js'; import { PgEventStore } from './cms/events/event-pg-store.js'; import { InMemoryFlagStore } from './cms/flags/flag-store.js'; import { PgFlagStore } from './cms/flags/flag-pg-store.js'; import { InMemoryBookingStore } from './cms/bookings/booking-store.js'; import { PgBookingStore } from './cms/bookings/booking-pg-store.js'; import { InMemoryConnectorStore } from './cms/connectors/connector-store.js'; import { PgConnectorStore } from './cms/connectors/connector-pg-store.js'; import { InMemoryAutomationStore } from './cms/automations/automation-store.js'; import { PgAutomationStore } from './cms/automations/automation-pg-store.js'; import { InMemoryCrmStore } from './cms/crm/crm-store.js'; import { PgCrmStore } from './cms/crm/crm-pg-store.js'; import { InMemoryAnalyticsStore } from './cms/analytics/analytics-store.js'; import { PgAnalyticsStore } from './cms/analytics/analytics-pg-store.js'; import { InMemoryCommerceStore } from './cms/commerce/commerce-store.js'; import { PgCommerceStore } from './cms/commerce/commerce-pg-store.js'; import { InMemoryAffiliateStore } from './cms/affiliates/affiliate-store.js'; import { PgAffiliateStore } from './cms/affiliates/affiliate-pg-store.js'; import { InMemoryRoadmapStore } from './cms/roadmap/roadmap-store.js'; import { PgRoadmapStore } from './cms/roadmap/roadmap-pg-store.js'; import { InMemoryJobStore } from './cms/jobs/job-store.js'; import { PgJobStore } from './cms/jobs/job-pg-store.js'; import { InMemoryGalleryStore } from './cms/galleries/gallery-store.js'; import { PgGalleryStore } from './cms/galleries/gallery-pg-store.js'; import { InMemoryApiKeyStore } from './cms/apikeys/apikey-store.js'; import { PgApiKeyStore } from './cms/apikeys/apikey-pg-store.js'; import { InMemoryQuoteStore } from './cms/quotes/quote-store.js'; import { PgQuoteStore } from './cms/quotes/quote-pg-store.js'; import { InMemoryKnowledgeStore } from './cms/knowledge/knowledge-store.js'; import { PgKnowledgeStore } from './cms/knowledge/knowledge-pg-store.js'; import { InMemoryDirectoryStore } from './cms/directory/directory-store.js'; import { PgDirectoryStore } from './cms/directory/directory-pg-store.js'; import { InMemoryShortlinkStore } from './cms/shortlinks/shortlink-store.js'; import { PgShortlinkStore } from './cms/shortlinks/shortlink-pg-store.js'; import { InMemoryAlertStore } from './cms/alerts/alert-store.js'; import { PgAlertStore } from './cms/alerts/alert-pg-store.js'; import { InMemorySeoAuditStore } from './cms/seoaudit/seoaudit-store.js'; import { PgSeoAuditStore } from './cms/seoaudit/seoaudit-pg-store.js'; import { InMemoryGamificationStore } from './cms/gamification/gamification-store.js'; import { PgGamificationStore } from './cms/gamification/gamification-pg-store.js'; import { InMemoryQaStore } from './cms/qa/qa-store.js'; import { PgQaStore } from './cms/qa/qa-pg-store.js'; import { InMemoryFundraiserStore } from './cms/fundraisers/fundraiser-store.js'; import { PgFundraiserStore } from './cms/fundraisers/fundraiser-pg-store.js'; import { InMemoryChatStore } from './cms/chat/chat-store.js'; import { PgChatStore } from './cms/chat/chat-pg-store.js'; import { InMemorySchedulerStore } from './cms/scheduler/scheduler-store.js'; import { PgSchedulerStore } from './cms/scheduler/scheduler-pg-store.js'; import { InMemorySurveyStore } from './cms/surveys/survey-store.js'; import { PgSurveyStore } from './cms/surveys/survey-pg-store.js'; import { InMemoryVaultStore } from './cms/vault/vault-store.js'; import { PgVaultStore } from './cms/vault/vault-pg-store.js'; import { InMemoryClassifiedStore } from './cms/classifieds/classified-store.js'; import { PgClassifiedStore } from './cms/classifieds/classified-pg-store.js'; import { InMemoryCertificateStore } from './cms/certificates/certificate-store.js'; import { PgCertificateStore } from './cms/certificates/certificate-pg-store.js'
export const SCHEDULED_QUEUE = 'cms-scheduled-publish'; const redirects = createDrizzleRedirectStore(), releaseStore = createDrizzleReleaseStore()
export async function buildAppDeps(cms: CmsContext): Promise<{ appDeps: AppDeps; cmsFull: CmsContext }> {
  const endUserSecret = resolveEndUserSecret(); wireEmbeddingIndexer(cms)
  const plugins = await loadEnabledPlugins(process.env.ENABLED_PLUGINS, { cms })
  subscribePluginEvents(cms.events, plugins)
  cms.events.on('*', (event) =>
    void dispatchEvent({ webhooks: cms.webhooks, enqueue: enqueueCmsJob }, event).catch((error) => console.error('[webhooks] dispatch:', error))
  )
  const documents = createDocumentService({
    store: cms.docStore,
    registry: cms.registry,
    tagCache: cms.tagCache,
    aliases: cms.aliases,
    redirects,
    releases: releaseStore,
    workflows: cms.workflows,
    events: cms.events,
    enqueueScheduledPublish: async (docId, at) => void enqueueCmsJob(SCHEDULED_QUEUE, 'publish', { docId, action: 'publish' }, { jobId: `sched-${docId}-publish`, delay: Math.max(at.getTime() - Date.now(), 0) }),
    enqueueScheduledTransition: async (docId, at, action) => void enqueueCmsJob(SCHEDULED_QUEUE, action, { docId, action }, { jobId: `sched-${docId}-${action}`, delay: Math.max(at.getTime() - Date.now(), 0) }),
    siteResolver: (siteId) => cms.sites.findById(siteId),
  })
  const cmsFull: CmsContext = { ...cms, documents }, email = createEmailService(), authDeps = Object.assign(buildAuthDeps(cms), { email })
  const tokenAuth = process.env.CMS_BOOTSTRAP_ADMIN_TOKEN ? createTokenAuthorizer({ tokens: cms.tokens, bootstrapToken: process.env.CMS_BOOTSTRAP_ADMIN_TOKEN }) : null
  const userAuth = createUserAuthorizer({ users: cms.users, sites: cms.sites })
  const authorizer = createCompositeAuthorizer([...(tokenAuth ? [tokenAuth] : []), userAuth])
  const taxonomyStore = createDrizzleTaxonomyStore()
  const renderBase = { sites: cms.sites, pages: cms.pages, aliases: cms.aliases, redirects, views: cms.views, cards: cms.cards, registry: cms.registry, canvas: cms.canvas, taxonomies: taxonomyStore, documents: (siteId: string, entityUid: string) => cms.documents.documents(siteId, entityUid), service: cms.documents }
  const formStore = createDrizzleFormStore(), notificationStore = createDrizzleNotificationStore(), bookmarkStore = createDrizzleBookmarkStore()
  const formsDeps = { store: formStore, events: cms.events, notifications: notificationStore, documents: { documents: (siteId: string, entityUid: string) => documents.documents(siteId, entityUid) }, enqueue: enqueueCmsJob, endUserSecret, endUsers: cms.endUsers }
  const documentDeps = { sites: cms.sites, service: documents, registry: cms.registry, tagCache: cms.tagCache, events: cms.events, notifications: notificationStore }
  const appDeps: AppDeps = {
    ...featureStoreDeps(cms),
    analytics: (() => { try { return new PgAnalyticsStore(getDb()) } catch { return new InMemoryAnalyticsStore() } })(),
    analyticsFunnels: analyticsFunnelDeps(),
    commerce: (() => { try { return new PgCommerceStore(getDb()) } catch { return new InMemoryCommerceStore() } })(),
    crm: (() => { try { return new PgCrmStore(getDb()) } catch { return new InMemoryCrmStore() } })(), crmDispatches: campaignDispatchDeps(), crmEmail: { send: async (input) => email.send(input.to, input.subject, `${input.bodyMarkdown}\nUnsubscribe token: ${input.unsubscribeToken}`) },
    bookings: (() => { try { return new PgBookingStore(getDb()) } catch { return new InMemoryBookingStore() } })(), connectors: (() => { try { return new PgConnectorStore(getDb()) } catch { return new InMemoryConnectorStore() } })(), automations: (() => { try { return new PgAutomationStore(getDb()) } catch { return new InMemoryAutomationStore() } })(), subscriptions: (() => { try { return new PgSubscriptionStore(getDb()) } catch { return new InMemorySubscriptionStore() } })(), courses: (() => { try { return new PgCourseStore(getDb()) } catch { return new InMemoryCourseStore() } })(), tickets: (() => { try { return new PgTicketStore(getDb()) } catch { return new InMemoryTicketStore() } })(), events: (() => { try { return new PgEventStore(getDb()) } catch { return new InMemoryEventStore() } })(), flags: (() => { try { return new PgFlagStore(getDb()) } catch { return new InMemoryFlagStore() } })(), affiliates: (() => { try { return new PgAffiliateStore(getDb()) } catch { return new InMemoryAffiliateStore() } })(), roadmap: (() => { try { return new PgRoadmapStore(getDb()) } catch { return new InMemoryRoadmapStore() } })(), jobs: (() => { try { return new PgJobStore(getDb()) } catch { return new InMemoryJobStore() } })(), galleries: (() => { try { return new PgGalleryStore(getDb()) } catch { return new InMemoryGalleryStore() } })(), apiKeys: (() => { try { return new PgApiKeyStore(getDb()) } catch { return new InMemoryApiKeyStore() } })(), quotes: (() => { try { return new PgQuoteStore(getDb()) } catch { return new InMemoryQuoteStore() } })(), knowledge: (() => { try { return new PgKnowledgeStore(getDb()) } catch { return new InMemoryKnowledgeStore() } })() as never, directory: (() => { try { return new PgDirectoryStore(getDb()) } catch { return new InMemoryDirectoryStore() } })(), shortlinks: (() => { try { return new PgShortlinkStore(getDb()) } catch { return new InMemoryShortlinkStore() } })(), alerts: (() => { try { return new PgAlertStore(getDb()) } catch { return new InMemoryAlertStore() } })(), seoAudit: (() => { try { return new PgSeoAuditStore(getDb()) } catch { return new InMemorySeoAuditStore() } })(), gamification: (() => { try { return new PgGamificationStore(getDb()) } catch { return new InMemoryGamificationStore() } })(), qa: (() => { try { return new PgQaStore(getDb()) } catch { return new InMemoryQaStore() } })(), fundraisers: (() => { try { return new PgFundraiserStore(getDb()) } catch { return new InMemoryFundraiserStore() } })(), chat: (() => { try { return new PgChatStore(getDb()) } catch { return new InMemoryChatStore() } })(), scheduler: (() => { try { return new PgSchedulerStore(getDb()) } catch { return new InMemorySchedulerStore() } })(), surveys: (() => { try { return new PgSurveyStore(getDb()) } catch { return new InMemorySurveyStore() } })(), vault: (() => { try { return new PgVaultStore(getDb()) } catch { return new InMemoryVaultStore() } })(), classifieds: (() => { try { return new PgClassifiedStore(getDb()) } catch { return new InMemoryClassifiedStore() } })(), certificates: (() => { try { return new PgCertificateStore(getDb()) } catch { return new InMemoryCertificateStore() } })(),
    ...canvasDeps(cms), taxonomies: { sites: cms.sites, store: taxonomyStore },
    recipes: { cms: cmsFull, sites: cms.sites, taxonomies: taxonomyStore, forms: formStore, authorizer },
    auditLinks: linkAuditDeps(cmsFull, redirects), adminAudit: { sites: cms.sites, audit: cms.audit, authorizer, replay: async (siteId: string, id: string) => { const service = cms.audit as typeof cms.audit & { replay?: (siteId: string, id: string) => Promise<unknown> }; return service.replay ? service.replay(siteId, id) : { replayed: false, siteId, id } } },
    cms: cmsFull,
    entityGroups: { sites: cms.sites, groups: cms.entityGroups }, mediaFolders: { sites: cms.sites, folders: cms.mediaFolders }, mediaDam: { sites: cms.sites, media: cms.media, dam: cms.mediaDam, storage: createStorageDriver() }, workflows: { sites: cms.sites, workflows: cms.workflows, docs: cms.docStore },
    plugins, roles: cms.roles, email, transfer: { ...transferDeps(cms), snapshots: cms.snapshots }, endUsers: { sites: cms.sites, users: cms.endUsers, hasher: authDeps.hasher, secret: endUserSecret },
    forms: formsDeps,
    authorizer,
    tokens: { tokens: cms.tokens },
    media: {
      sites: cms.sites,
      media: cms.media,
      storage: createStorageDriver(),
      enqueueProcess: async (mediaId) => void enqueueCmsJob('cms-media-process', 'process', { mediaId }, { jobId: `media-${mediaId}` }),
    },
    domainResolver: { domains: cms.domains },
    internalTls: { domains: cms.domains, secret: process.env.CMS_INTERNAL_SECRET || undefined },
    adminDomains: { sites: cms.sites, domains: cms.domains, tagCache: cms.tagCache, cnameTarget: process.env.CMS_PUBLIC_CNAME_TARGET || undefined },
    adminSites: { sites: cms.sites },
    apiCollections: apiCollectionsDeps(cms, authorizer),
    adminSchema: { sites: cms.sites, service: cms.schemaService, events: cms.events, isSlugTaken: schemaSlugTaken(cms) },
    adminComponents: { sites: cms.sites, components: cms.components },
    releases: { sites: cms.sites, releases: releaseStore, docStore: cms.docStore, tagCache: cms.tagCache, events: cms.events, enqueue: enqueueCmsJob, tx: (fn) => getDb().transaction(fn) }, pageReleases: pageReleaseDeps(cms, releaseStore, (fn) => getDb().transaction(fn)),
    search: (process.env.EMBEDDING_PROVIDER ?? 'mock') !== 'off' ? { sites: cms.sites, service: documents, embeddings: createDrizzleEmbeddingStore(), embedder: createEmbedder() } : undefined,
    documents: documentDeps,
    adminWebhooks: { sites: cms.sites, webhooks: cms.webhooks, enqueue: enqueueCmsJob, dlq: createDrizzleDlqStore() },
    auth: authDeps,
    collaboration: { sites: cms.sites, service: documents, docStore: cms.docStore, locks: createDrizzleLockStore(), events: cms.events, audit: cms.audit },
    i18n: { sites: cms.sites, service: documents, docStore: cms.docStore, registry: cms.registry, events: cms.events },
    seo: { sites: cms.sites, redirects },
    realtime: { sites: cms.sites, events: cms.events, previewToken: process.env.CMS_PREVIEW_TOKEN || undefined },
    expo: { sites: cms.sites, expo: cms.expo, domains: cms.domains, events: cms.events, audit: cms.audit, baseUrl: process.env.API_BASE_URL || undefined, previewSecret: process.env.CMS_PREVIEW_TOKEN || undefined },
    presentation: { sites: cms.sites, cards: cms.cards, views: cms.views, pages: cms.pages, registry: cms.registry },
    render: { ...renderBase, previewToken: process.env.CMS_PREVIEW_TOKEN || undefined },
    ssr: { ...renderBase, previewToken: process.env.CMS_PREVIEW_TOKEN || undefined, tagCache: cms.tagCache, cacheTtlSec: Number(process.env.SSR_CACHE_TTL_SEC || 300), appScripts: (process.env.SSR_APP_SCRIPTS ?? '').split(',').map((s) => s.trim()).filter(Boolean) },
    ai: {
      sites: cms.sites, registry: cms.registry, cards: cms.cards, views: cms.views, pages: cms.pages,
      docStore: cms.docStore, entities: cms.entities, fields: cms.fields, snapshots: cms.snapshots,
      audit: cms.audit, tagCache: cms.tagCache, domains: cms.domains, expo: cms.expo, events: cms.events,
      embeddings: createDrizzleEmbeddingStore(), embedder: createEmbedder(), plugins, canvas: cms.canvas,
      taxonomies: taxonomyStore, schemaService: cms.schemaService, documents: cms.documents,
      status: cms.status, experiments: cms.experiments, social: cms.social, portal: cms.portal, invoices: cms.invoices, geoLocator: cms.geoLocator, consent: cms.consent, feedback: cms.feedback, smartTables: cms.smartTables, brandKit: cms.brandKit, webhookPortal: cms.webhookPortal, onboarding: cms.onboarding, taskRunner: cms.taskRunner, loyalty: cms.loyalty, importers: cms.importers, apiMappings: cms.apiMappings, visualFlows: cms.visualFlows, platform: cms.platform,
      redirects,
      forms: formStore, emailStudio: cms.emailTemplates, esign: cms.esign, redirectStore: cms.redirects, licenses: cms.licenses, podcasts: cms.podcasts,
    },
  }
  const configService = createProjectConfigDiffService(createProjectConfigStores({ entities: cms.entities, fields: cms.fields, pages: cms.pages, taxonomies: taxonomyStore })); appDeps.projectConfig = { sites: cms.sites, authorizer, config: { snapshot: configService.export, diff: async (siteId, target) => configService.diff(await configService.export(siteId), target as unknown as ProjectConfigSnapshot), apply: (siteId, target) => configService.apply(siteId, target as unknown as ProjectConfigSnapshot) } }
  Object.assign(appDeps, { notifications: { sites: cms.sites, store: notificationStore, endUsers: cms.endUsers, endUserSecret, events: cms.events }, bookmarks: { sites: cms.sites, store: bookmarkStore, endUserSecret } }); return { appDeps, cmsFull } }
