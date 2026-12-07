import type { AppDeps } from './app.js'; import type { CmsContext } from './cms/cms-context.js'
import { createDocumentService } from './cms/documents/document-service.js'
import { createTokenAuthorizer } from './cms/auth/rbac-middleware.js'
import { createUserAuthorizer, createCompositeAuthorizer } from './cms/auth/user-authorizer.js'
import { buildAuthDeps } from './bootstrap-auth.js'
import { loadEnabledPlugins, subscribePluginEvents } from './cms/plugins/plugin-registry.js'
import { dispatchEvent } from './cms/webhooks/webhook-service.js'
import { enqueueCmsJob } from './lib/queue.js'
import { createDrizzleTaxonomyStore } from './cms/canvas/taxonomy-store.drizzle.js'
import { createStorageDriver } from './cms/media/storage-driver.js'
import { createDrizzleLockStore } from './cms/collaboration/lock-store.drizzle.js'
import { createDrizzleRedirectStore } from './cms/seo/redirect-store.drizzle.js'
import { createDrizzleDlqStore } from './cms/webhooks/dlq-store.drizzle.js'
import { createDrizzleReleaseStore } from './cms/releases/release-store.drizzle.js'
import { getDb } from './db/client.js'
import { createEmbedder } from './cms/ai/embeddings.js'
import { wireEmbeddingIndexer } from './bootstrap-events.js'
import { createDrizzleEmbeddingStore } from './cms/ai/embedding-store.drizzle.js'; import { createDrizzleFormStore } from './cms/plugins/builtin/forms/forms-store.drizzle.js'; import { createEmailService } from './cms/email/email-service.js'; import { createDrizzleNotificationStore } from './cms/events/notification-store.drizzle.js'; import { createDrizzleBookmarkStore } from './cms/events/bookmark-store.drizzle.js'
import { transferDeps, schemaSlugTaken, canvasDeps, recipeDeps, linkAuditDeps } from './bootstrap-deps-parity.js'; import { InMemoryBookingStore } from './cms/bookings/booking-store.js'; import { PgBookingStore } from './cms/bookings/booking-pg-store.js'; import { InMemoryConnectorStore } from './cms/connectors/connector-store.js'; import { PgConnectorStore } from './cms/connectors/connector-pg-store.js'; import { InMemoryAutomationStore } from './cms/automations/automation-store.js'; import { PgAutomationStore } from './cms/automations/automation-pg-store.js'; import { InMemoryCrmStore } from './cms/crm/crm-store.js'; import { PgCrmStore } from './cms/crm/crm-pg-store.js'; import { InMemoryAnalyticsStore } from './cms/analytics/analytics-store.js'; import { PgAnalyticsStore } from './cms/analytics/analytics-pg-store.js'; import { InMemoryCommerceStore } from './cms/commerce/commerce-store.js'; import { PgCommerceStore } from './cms/commerce/commerce-pg-store.js'
export const SCHEDULED_QUEUE = 'cms-scheduled-publish'; const redirects = createDrizzleRedirectStore()
export async function buildAppDeps(cms: CmsContext): Promise<{ appDeps: AppDeps; cmsFull: CmsContext }> {
  wireEmbeddingIndexer(cms)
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
    releases: createDrizzleReleaseStore(),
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
  const renderBase = { sites: cms.sites, pages: cms.pages, aliases: cms.aliases, redirects, views: cms.views, cards: cms.cards, registry: cms.registry, canvas: cms.canvas, taxonomies: createDrizzleTaxonomyStore(), documents: (siteId: string, entityUid: string) => cms.documents.documents(siteId, entityUid), service: cms.documents }
  const formStore = createDrizzleFormStore(), notificationStore = createDrizzleNotificationStore(), bookmarkStore = createDrizzleBookmarkStore(), endUserSecret = process.env.END_USER_JWT_SECRET || process.env.AUTH_SECRET || 'development-end-user-secret'
  const formsDeps = { store: formStore, events: cms.events, notifications: notificationStore, documents: { documents: (siteId: string, entityUid: string) => documents.documents(siteId, entityUid) }, enqueue: enqueueCmsJob, endUserSecret, endUsers: cms.endUsers }
  const documentDeps = { sites: cms.sites, service: documents, registry: cms.registry, tagCache: cms.tagCache, events: cms.events, notifications: notificationStore }
  const appDeps: AppDeps = {
    analytics: (() => { try { return new PgAnalyticsStore(getDb()) } catch { return new InMemoryAnalyticsStore() } })(),
    commerce: (() => { try { return new PgCommerceStore(getDb()) } catch { return new InMemoryCommerceStore() } })(),
    crm: (() => { try { return new PgCrmStore(getDb()) } catch { return new InMemoryCrmStore() } })(), crmEmail: { send: async (input) => email.send(input.to, input.subject, `${input.bodyMarkdown}\nUnsubscribe token: ${input.unsubscribeToken}`) },
    bookings: (() => { try { return new PgBookingStore(getDb()) } catch { return new InMemoryBookingStore() } })(), connectors: (() => { try { return new PgConnectorStore(getDb()) } catch { return new InMemoryConnectorStore() } })(), automations: (() => { try { return new PgAutomationStore(getDb()) } catch { return new InMemoryAutomationStore() } })(),
    ...canvasDeps(cms),
    recipes: { ...recipeDeps(cmsFull), authorizer },
    auditLinks: linkAuditDeps(cmsFull, redirects),
    cms: cmsFull,
    entityGroups: { sites: cms.sites, groups: cms.entityGroups }, mediaFolders: { sites: cms.sites, folders: cms.mediaFolders }, mediaDam: { sites: cms.sites, media: cms.media, dam: cms.mediaDam, storage: createStorageDriver() }, workflows: { sites: cms.sites, workflows: cms.workflows, docs: cms.docStore },
    plugins, roles: cms.roles, email, transfer: transferDeps(cms), endUsers: { sites: cms.sites, users: cms.endUsers, hasher: authDeps.hasher, secret: process.env.END_USER_JWT_SECRET || process.env.AUTH_SECRET || 'development-end-user-secret' },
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
    adminSchema: { sites: cms.sites, service: cms.schemaService, events: cms.events, isSlugTaken: schemaSlugTaken(cms) },
    adminComponents: { sites: cms.sites, components: cms.components },
    releases: { sites: cms.sites, releases: createDrizzleReleaseStore(), docStore: cms.docStore, tagCache: cms.tagCache, events: cms.events, enqueue: enqueueCmsJob, tx: (fn) => getDb().transaction(fn) },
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
      taxonomies: createDrizzleTaxonomyStore(),
      schemaService: cms.schemaService, documents: cms.documents,
      redirects,
      forms: formStore,
    },
  }
  Object.assign(appDeps, { notifications: { sites: cms.sites, store: notificationStore, endUsers: cms.endUsers, endUserSecret, events: cms.events }, bookmarks: { sites: cms.sites, store: bookmarkStore, endUserSecret } }); return { appDeps, cmsFull } }
