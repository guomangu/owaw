import type { Hono } from 'hono'; import type { AppDeps } from './app.js'; import { createAdminSchemaRouter } from './routes/cms-admin-schema.js'; import { createAdminSchemaExtraRouter } from './routes/cms-admin-schema-extra.js'; import { createAdminAuditRouter } from './routes/cms-admin-audit.js'; import { createAdminSchemaGroupsRouter } from './routes/cms-admin-schema-groups.js'
import { createMediaFoldersRouter } from './routes/cms-media-folders.js'; import { createMediaDamRouter } from './routes/cms-media-dam.js'; import { createEndUsersRouter } from './routes/cms-end-users.js'
import { createCmsDocumentsRouter } from './routes/cms-documents.js'; import { createCmsDocumentsExtraRouter } from './routes/cms-documents-extra.js'; import { createCmsDocumentsBulkRouter } from './routes/cms-documents-bulk.js'
import { createAdminPresentationRouter } from './routes/cms-admin-presentation.js'; import { createRenderRouter } from './routes/cms-render.js'; import { createSsrRouter } from './routes/cms-ssr.js'
import { createCmsAiRouter } from './routes/cms-ai.js'; import { createAdminTokensRouter } from './routes/cms-admin-tokens.js'; import { createCmsMediaRouter } from './routes/cms-media.js'
import { createInternalTlsRouter } from './routes/internal-tls.js'; import { createRealtimeRouter } from './routes/cms-realtime.js'; import { createAuthRouter } from './routes/cms-auth.js'
import { createCollaborationRouter } from './routes/cms-collaboration.js'; import { createI18nRouter } from './routes/cms-i18n.js'; import { createSeoRouter } from './routes/cms-seo.js'
import { createAdminComponentsRouter } from './routes/cms-admin-components.js'; import { createReleasesRouter } from './routes/cms-releases.js'; import { createSearchRouter } from './routes/cms-search.js'
import { registerPluginRoutes } from './cms/plugins/plugin-registry.js'; import { createPluginsRouter } from './routes/cms-plugins.js'; import { createAdminTaxonomiesRouter } from './routes/cms-admin-taxonomies.js'
import { createAdminCanvasRouter } from './routes/cms-admin-canvas.js'; import { createAdminRecipesRouter } from './routes/cms-admin-recipes.js'; import { createAuditLinksRouter } from './routes/cms-audit-links.js'
import { createRenderFeedsRouter } from './routes/cms-render-feeds.js'; import { createFormsRouter } from './cms/plugins/builtin/forms/forms-routes.js'; import { createCmsNotificationsRouter, type NotificationRouteDeps } from './routes/cms-notifications.js'
import { createCmsBookmarksRouter, type BookmarkRouteDeps } from './routes/cms-bookmarks.js'; import { createCmsSiteHealthRouter } from './routes/cms-site-health.js'; import { mountAdminAppRoutes } from './bootstrap-admin-routes.js'
import { createAnalyticsPublicRouter } from './routes/cms-analytics-public.js'; import { createAnalyticsAdminRouter } from './routes/cms-analytics-admin.js'
import { createCommercePublicRouter } from './routes/cms-commerce-public.js'; import { createCommerceAdminRouter } from './routes/cms-commerce-admin.js'
import { createCrmPublicRouter } from './routes/cms-crm-public.js'; import { createCrmAdminRouter } from './routes/cms-crm-admin.js'
import { createBookingsPublicRouter } from './routes/cms-bookings-public.js'; import { createBookingsAdminRouter } from './routes/cms-bookings-admin.js'; import { createConnectorsPublicRouter } from './routes/cms-connectors-public.js'; import { createConnectorsAdminRouter } from './routes/cms-connectors-admin.js'; import { createAutomationsAdminRouter } from './routes/cms-automations-admin.js'
import { createSubscriptionsRouter } from './routes/cms-subscriptions-routes.js'; import { createCoursesRouter } from './routes/cms-courses-routes.js'; import { createTicketsRouter } from './routes/cms-tickets-routes.js'; import { createEventsRouter } from './routes/cms-events-routes.js'; import { createFlagsRouter } from './routes/cms-flags-routes.js'
import { createAffiliatesRouter } from './routes/cms-affiliates-routes.js'; import { createRoadmapRouter } from './routes/cms-roadmap-routes.js'; import { createJobsRouter } from './routes/cms-jobs-routes.js'; import { createGalleriesRouter } from './routes/cms-galleries-routes.js'; import { createApiKeysRouter } from './routes/cms-apikeys-routes.js'
import { createQuotesRouter } from './routes/cms-quotes-routes.js'; import { createKnowledgeRouter } from './routes/cms-knowledge-routes.js'; import { createDirectoryRouter } from './routes/cms-directory-routes.js'; import { createShortlinksRouter } from './routes/cms-shortlinks-routes.js'; import { createAlertsRouter } from './routes/cms-alerts-routes.js'; import { createSeoAuditRouter } from './routes/cms-seoaudit-routes.js'
import { createGamificationRouter } from './routes/cms-gamification-routes.js'; import { createQaRouter } from './routes/cms-qa-routes.js'; import { createFundraisersRouter } from './routes/cms-fundraisers-routes.js'; import { createChatRouter } from './routes/cms-chat-routes.js'; import { createSchedulerRouter } from './routes/cms-scheduler-routes.js'
import { createSurveysRouter } from './routes/cms-surveys-routes.js'; import { createVaultRouter } from './routes/cms-vault-routes.js'; import { createClassifiedsRouter } from './routes/cms-classifieds-routes.js'; import { createCertificatesRouter } from './routes/cms-certificates-routes.js'
import { createEmailStudioRouter } from './routes/cms-email-studio.js'; import { createEsignRouter } from './routes/cms-esign-routes.js'; import { createRedirectsRouter } from './routes/cms-redirect-routes.js'; import { createLicensesRouter } from './routes/cms-license-routes.js'; import { createPodcastsRouter } from './routes/cms-podcast-routes.js'

/** Monte l'ensemble des routeurs CMS, RBAC et plugins selon les dépendances injectées. */
export function registerCmsAppRoutes(app: Hono, deps: AppDeps): void {
  const authorizer = deps.authorizer ?? deps.cms?.authorizer
  if (deps.analytics && deps.cms) { app.route('/', createAnalyticsPublicRouter({ analytics: deps.analytics, sites: deps.cms.sites })); app.route('/', createAnalyticsAdminRouter({ analytics: deps.analytics, sites: deps.cms.sites, authorizer })) }
  if (deps.commerce && deps.cms) { app.route('/', createCommercePublicRouter({ commerce: deps.commerce, sites: deps.cms.sites })); app.route('/', createCommerceAdminRouter({ commerce: deps.commerce, sites: deps.cms.sites, authorizer })) }
  if (deps.crm && deps.cms) { app.route('/', createCrmPublicRouter({ crm: deps.crm, sites: deps.cms.sites })); app.route('/', createCrmAdminRouter({ crm: deps.crm, sites: deps.cms.sites, authorizer, email: deps.crmEmail })) }
  if (deps.bookings && deps.cms) { app.route('/', createBookingsPublicRouter({ bookings: deps.bookings, sites: deps.cms.sites })); app.route('/', createBookingsAdminRouter({ bookings: deps.bookings, sites: deps.cms.sites, authorizer })) }
  if (deps.connectors && deps.cms) { app.route('/', createConnectorsPublicRouter({ connectors: deps.connectors, sites: deps.cms.sites })); app.route('/', createConnectorsAdminRouter({ connectors: deps.connectors, sites: deps.cms.sites, authorizer })) }
  if (deps.automations && deps.cms) app.route('/', createAutomationsAdminRouter({ automations: deps.automations, sites: deps.cms.sites, authorizer }))
  if(deps.subscriptions&&deps.cms)app.route('/',createSubscriptionsRouter({store:deps.subscriptions,sites:deps.cms.sites,authorizer}));if(deps.courses&&deps.cms)app.route('/',createCoursesRouter({store:deps.courses,sites:deps.cms.sites,authorizer}));if(deps.tickets&&deps.cms)app.route('/',createTicketsRouter({store:deps.tickets,sites:deps.cms.sites,authorizer}));if(deps.events&&deps.cms)app.route('/',createEventsRouter({store:deps.events,sites:deps.cms.sites,authorizer}));if(deps.flags&&deps.cms)app.route('/',createFlagsRouter({store:deps.flags,sites:deps.cms.sites,authorizer}))
  if(deps.affiliates&&deps.cms)app.route('/',createAffiliatesRouter({store:deps.affiliates,sites:deps.cms.sites,authorizer}));if(deps.roadmap&&deps.cms)app.route('/',createRoadmapRouter({store:deps.roadmap,sites:deps.cms.sites,authorizer}));if(deps.jobs&&deps.cms)app.route('/',createJobsRouter({store:deps.jobs,sites:deps.cms.sites,authorizer}));if(deps.galleries&&deps.cms)app.route('/',createGalleriesRouter({store:deps.galleries,sites:deps.cms.sites,authorizer}));if(deps.apiKeys&&deps.cms)app.route('/',createApiKeysRouter({store:deps.apiKeys,sites:deps.cms.sites,authorizer}))
  if(deps.quotes&&deps.cms)app.route('/',createQuotesRouter({store:deps.quotes,sites:deps.cms.sites,authorizer}));if(deps.knowledge&&deps.cms)app.route('/',createKnowledgeRouter({store:deps.knowledge,sites:deps.cms.sites,authorizer}));if(deps.directory&&deps.cms)app.route('/',createDirectoryRouter({store:deps.directory,sites:deps.cms.sites,authorizer}));if(deps.shortlinks&&deps.cms)app.route('/',createShortlinksRouter({store:deps.shortlinks,sites:deps.cms.sites,authorizer}));if(deps.alerts&&deps.cms)app.route('/',createAlertsRouter({store:deps.alerts,sites:deps.cms.sites,authorizer}));if(deps.seoAudit&&deps.cms)app.route('/',createSeoAuditRouter({store:deps.seoAudit,sites:deps.cms.sites,authorizer}))
  if(deps.gamification&&deps.cms)app.route('/',createGamificationRouter({store:deps.gamification,sites:deps.cms.sites,authorizer}));if(deps.qa&&deps.cms)app.route('/',createQaRouter({store:deps.qa,sites:deps.cms.sites,authorizer}));if(deps.fundraisers&&deps.cms)app.route('/',createFundraisersRouter({store:deps.fundraisers,sites:deps.cms.sites,authorizer}));if(deps.chat&&deps.cms)app.route('/',createChatRouter({store:deps.chat,sites:deps.cms.sites,authorizer}));if(deps.scheduler&&deps.cms)app.route('/',createSchedulerRouter({store:deps.scheduler,sites:deps.cms.sites,authorizer}))
  if(deps.surveys&&deps.cms)app.route('/',createSurveysRouter({store:deps.surveys,sites:deps.cms.sites,authorizer}));if(deps.vault&&deps.cms)app.route('/',createVaultRouter({store:deps.vault,sites:deps.cms.sites,authorizer}));if(deps.classifieds&&deps.cms)app.route('/',createClassifiedsRouter({store:deps.classifieds,sites:deps.cms.sites,authorizer}));if(deps.certificates&&deps.cms)app.route('/',createCertificatesRouter({store:deps.certificates,sites:deps.cms.sites,authorizer}))
  if(deps.emailStudio&&deps.cms)app.route('/',createEmailStudioRouter({store:deps.emailStudio,sites:deps.cms.sites,email:deps.email,authorizer}));if(deps.esign&&deps.cms)app.route('/',createEsignRouter({store:deps.esign,sites:deps.cms.sites,authorizer}));if(deps.redirectStore&&deps.cms)app.route('/',createRedirectsRouter({store:deps.redirectStore,sites:deps.cms.sites,authorizer}));if(deps.licenses&&deps.cms)app.route('/',createLicensesRouter({store:deps.licenses,sites:deps.cms.sites,authorizer}));if(deps.podcasts&&deps.cms)app.route('/',createPodcastsRouter({store:deps.podcasts,sites:deps.cms.sites,authorizer}))
  const notificationDeps = (deps as AppDeps & { notifications?: NotificationRouteDeps }).notifications; if (notificationDeps) app.route('/', createCmsNotificationsRouter(notificationDeps))
  const bookmarkDeps = (deps as AppDeps & { bookmarks?: BookmarkRouteDeps }).bookmarks; if (bookmarkDeps) app.route('/', createCmsBookmarksRouter(bookmarkDeps))
  if (deps.realtime) app.route('/', createRealtimeRouter({ authorizer, ...deps.realtime }))
  if (deps.forms && deps.cms) app.route('/', createFormsRouter({ ...deps.forms, sites: deps.cms.sites, endUsers: deps.forms.endUsers ?? deps.cms.endUsers, authorizer }))
  mountAdminAppRoutes(app, deps, authorizer, 'sites')
  if (deps.recipes) app.route('/', createAdminRecipesRouter({ ...deps.recipes, authorizer }))
  if (deps.auditLinks) app.route('/', createAuditLinksRouter({ ...deps.auditLinks, authorizer }))
  if (deps.adminSites && deps.cms) app.route('/', createAdminAuditRouter({ sites: deps.adminSites.sites, audit: deps.cms.audit, authorizer }))
  if (deps.taxonomies) app.route('/', createAdminTaxonomiesRouter({ sites: deps.taxonomies.sites, taxonomies: deps.taxonomies.store, authorizer }))
  if (deps.canvas) app.route('/', createAdminCanvasRouter({ sites: deps.canvas.sites, canvas: deps.canvas.store, entities: deps.canvas.entities, authorizer, preview: deps.canvas.preview }))
  if (deps.adminSchema) { app.route('/', createAdminSchemaRouter({ authorizer, ...deps.adminSchema })); app.route('/', createAdminSchemaExtraRouter({ authorizer, ...deps.adminSchema })) }
  if (deps.entityGroups) app.route('/', createAdminSchemaGroupsRouter({ authorizer, ...deps.entityGroups }))
  // AVANT le routeur documents : sinon `/api/v1/cms/:siteSlug/:entityUid` capture `/media` (404).
  if (deps.mediaDam) app.route('/', createMediaDamRouter({ authorizer, ...deps.mediaDam }))
  if (deps.media) app.route('/', createCmsMediaRouter({ authorizer, ...deps.media }))
  if (deps.mediaFolders) app.route('/', createMediaFoldersRouter({ authorizer, ...deps.mediaFolders }))
  mountAdminAppRoutes(app, deps, authorizer, 'workflows')
  if (deps.endUsers) app.route('/', createEndUsersRouter({ authorizer, ...deps.endUsers }))
  mountAdminAppRoutes(app, deps, authorizer, 'users')
  if (deps.documents) app.route('/', createCmsDocumentsBulkRouter({ authorizer, ...deps.documents }))
  if (deps.documents) app.route('/', createCmsDocumentsExtraRouter({ authorizer, ...deps.documents }))
  if (deps.documents) app.route('/', createCmsDocumentsRouter({ authorizer, ...deps.documents }))
  if (deps.presentation) app.route('/', createAdminPresentationRouter({ authorizer, ...deps.presentation }))
  if (deps.render) app.route('/', createRenderRouter({ authorizer, ...deps.render }))
  if (deps.render) app.route('/', createCmsSiteHealthRouter({ sites: deps.render.sites, registry: deps.render.registry, service: deps.render.service, pages: deps.render.pages, forms: (deps.forms as any)?.forms ?? deps.forms?.store, webhooks: deps.adminWebhooks?.webhooks, authorizer }))
  if (deps.render) app.route('/', createRenderFeedsRouter({ sites: deps.render.sites, registry: deps.render.registry, service: deps.render.service }))
  if (deps.ssr) app.route('/', createSsrRouter(deps.ssr))
  if (deps.ai) app.route('/', createCmsAiRouter({ authorizer, ...deps.ai }))
  if (deps.tokens) app.route('/', createAdminTokensRouter({ authorizer, ...deps.tokens }))
  mountAdminAppRoutes(app, deps, authorizer, 'platform')
  if (deps.auth) app.route('/', createAuthRouter(deps.auth))
  if (deps.collaboration) app.route('/', createCollaborationRouter({ authorizer, ...deps.collaboration }))
  if (deps.i18n) app.route('/', createI18nRouter({ authorizer, ...deps.i18n }))
  if (deps.seo) app.route('/', createSeoRouter({ authorizer, ...deps.seo }))
  if (deps.adminComponents) app.route('/', createAdminComponentsRouter({ authorizer, ...deps.adminComponents }))
  if (deps.releases) app.route('/', createReleasesRouter({ authorizer, ...deps.releases }))
  if (deps.search) app.route('/', createSearchRouter({ authorizer, ...deps.search }))
  if (deps.internalTls) app.route('/', createInternalTlsRouter(deps.internalTls))
  if (deps.plugins?.length) registerPluginRoutes(app, deps.plugins, { cms: deps.cms })
  if (deps.plugins || deps.cms) app.route('/', createPluginsRouter({ plugins: deps.plugins ?? [], ctx: { cms: deps.cms }, authorizer }))
}
