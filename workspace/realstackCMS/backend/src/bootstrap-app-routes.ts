import type { Hono } from 'hono'
import type { AppDeps } from './app.js'
import { createAdminSitesRouter } from './routes/cms-admin-sites.js'
import { createAdminSchemaRouter } from './routes/cms-admin-schema.js'
import { createAdminSchemaExtraRouter } from './routes/cms-admin-schema-extra.js'
import { createAdminAuditRouter } from './routes/cms-admin-audit.js'
import { createAdminSchemaGroupsRouter } from './routes/cms-admin-schema-groups.js'
import { createMediaFoldersRouter } from './routes/cms-media-folders.js'
import { createMediaDamRouter } from './routes/cms-media-dam.js'
import { createAdminWorkflowsRouter } from './routes/cms-admin-workflows.js'
import { createAdminRolesRouter } from './routes/cms-admin-roles.js'
import { createEndUsersRouter } from './routes/cms-end-users.js'
import { createAdminEmailRouter } from './routes/cms-admin-email.js'
import { createAdminTransferRouter } from './routes/cms-admin-transfer.js'
import { createCmsDocumentsRouter } from './routes/cms-documents.js'
import { createCmsDocumentsExtraRouter } from './routes/cms-documents-extra.js'
import { createCmsDocumentsBulkRouter } from './routes/cms-documents-bulk.js'
import { createAdminPresentationRouter } from './routes/cms-admin-presentation.js'
import { createRenderRouter } from './routes/cms-render.js'
import { createSsrRouter } from './routes/cms-ssr.js'
import { createCmsAiRouter } from './routes/cms-ai.js'
import { createAdminTokensRouter } from './routes/cms-admin-tokens.js'
import { createCmsMediaRouter } from './routes/cms-media.js'
import { createAdminDomainsRouter } from './routes/cms-admin-domains.js'
import { createInternalTlsRouter } from './routes/internal-tls.js'
import { createAdminWebhooksRouter } from './routes/cms-admin-webhooks.js'
import { createRealtimeRouter } from './routes/cms-realtime.js'
import { createExpoRouter } from './routes/cms-expo.js'
import { createAuthRouter } from './routes/cms-auth.js'
import { createCollaborationRouter } from './routes/cms-collaboration.js'
import { createI18nRouter } from './routes/cms-i18n.js'
import { createSeoRouter } from './routes/cms-seo.js'
import { createAdminComponentsRouter } from './routes/cms-admin-components.js'
import { createReleasesRouter } from './routes/cms-releases.js'
import { createSearchRouter } from './routes/cms-search.js'
import { registerPluginRoutes } from './cms/plugins/plugin-registry.js'
import { createPluginsRouter } from './routes/cms-plugins.js'
import { createAdminTaxonomiesRouter } from './routes/cms-admin-taxonomies.js'
import { createAdminCanvasRouter } from './routes/cms-admin-canvas.js'
import { createAdminRecipesRouter } from './routes/cms-admin-recipes.js'
import { createAuditLinksRouter } from './routes/cms-audit-links.js'
import { createRenderFeedsRouter } from './routes/cms-render-feeds.js'
import { createFormsRouter } from './cms/plugins/builtin/forms/forms-routes.js'

/** Monte l'ensemble des routeurs CMS, RBAC et plugins selon les dépendances injectées. */
export function registerCmsAppRoutes(app: Hono, deps: AppDeps): void {
  const authorizer = deps.authorizer ?? deps.cms?.authorizer
  if (deps.forms && deps.cms) app.route('/', createFormsRouter({ ...deps.forms, sites: deps.cms.sites, authorizer }))
  if (deps.adminSites) app.route('/', createAdminSitesRouter({ authorizer, ...deps.adminSites }))
  if (deps.recipes) app.route('/', createAdminRecipesRouter({ ...deps.recipes, authorizer }))
  if (deps.auditLinks) app.route('/', createAuditLinksRouter({ ...deps.auditLinks, authorizer }))
  if (deps.adminSites && deps.cms) app.route('/', createAdminAuditRouter({ sites: deps.adminSites.sites, audit: deps.cms.audit, authorizer }))
  if (deps.taxonomies) app.route('/', createAdminTaxonomiesRouter({ sites: deps.taxonomies.sites, taxonomies: deps.taxonomies.store, authorizer }))
  if (deps.canvas) app.route('/', createAdminCanvasRouter({ sites: deps.canvas.sites, canvas: deps.canvas.store, entities: deps.canvas.entities, authorizer, preview: deps.canvas.preview }))
  if (deps.adminSchema) app.route('/', createAdminSchemaRouter({ authorizer, ...deps.adminSchema }))
  if (deps.adminSchema) app.route('/', createAdminSchemaExtraRouter({ authorizer, ...deps.adminSchema }))
  if (deps.entityGroups) app.route('/', createAdminSchemaGroupsRouter({ authorizer, ...deps.entityGroups }))
  // AVANT le routeur documents : sinon `/api/v1/cms/:siteSlug/:entityUid` capture `/media` (404).
  if (deps.mediaDam) app.route('/', createMediaDamRouter({ authorizer, ...deps.mediaDam }))
  if (deps.media) app.route('/', createCmsMediaRouter({ authorizer, ...deps.media }))
  if (deps.mediaFolders) app.route('/', createMediaFoldersRouter({ authorizer, ...deps.mediaFolders }))
  if (deps.workflows) app.route('/', createAdminWorkflowsRouter({ authorizer, ...deps.workflows }))
  if (deps.roles) app.route('/', createAdminRolesRouter({ authorizer, roles: deps.roles }))
  if (deps.endUsers) app.route('/', createEndUsersRouter({ authorizer, ...deps.endUsers }))
  if (deps.email) app.route('/', createAdminEmailRouter({ authorizer, email: deps.email }))
  if (deps.transfer) app.route('/', createAdminTransferRouter({ authorizer, ...deps.transfer }))
  if (deps.documents) app.route('/', createCmsDocumentsBulkRouter({ authorizer, ...deps.documents }))
  if (deps.documents) app.route('/', createCmsDocumentsExtraRouter({ authorizer, ...deps.documents }))
  if (deps.documents) app.route('/', createCmsDocumentsRouter({ authorizer, ...deps.documents }))
  if (deps.presentation) app.route('/', createAdminPresentationRouter({ authorizer, ...deps.presentation }))
  if (deps.render) app.route('/', createRenderRouter({ authorizer, ...deps.render }))
  if (deps.render) app.route('/', createRenderFeedsRouter({ sites: deps.render.sites, registry: deps.render.registry, service: deps.render.service }))
  if (deps.ssr) app.route('/', createSsrRouter(deps.ssr))
  if (deps.ai) app.route('/', createCmsAiRouter({ authorizer, ...deps.ai }))
  if (deps.tokens) app.route('/', createAdminTokensRouter({ authorizer, ...deps.tokens }))
  if (deps.adminDomains) app.route('/', createAdminDomainsRouter({ authorizer, ...deps.adminDomains }))
  if (deps.adminWebhooks) app.route('/', createAdminWebhooksRouter({ authorizer, ...deps.adminWebhooks }))
  if (deps.realtime) app.route('/', createRealtimeRouter(deps.realtime))
  if (deps.expo) app.route('/', createExpoRouter({ authorizer, ...deps.expo }))
  if (deps.auth) app.route('/', createAuthRouter(deps.auth))
  if (deps.collaboration) app.route('/', createCollaborationRouter({ authorizer, ...deps.collaboration }))
  if (deps.i18n) app.route('/', createI18nRouter({ authorizer, ...deps.i18n }))
  if (deps.seo) app.route('/', createSeoRouter({ authorizer, ...deps.seo }))
  if (deps.adminComponents) app.route('/', createAdminComponentsRouter({ authorizer, ...deps.adminComponents }))
  if (deps.releases) app.route('/', createReleasesRouter({ authorizer, ...deps.releases }))
  if (deps.search) app.route('/', createSearchRouter({ authorizer, ...deps.search }))
  if (deps.internalTls) app.route('/', createInternalTlsRouter(deps.internalTls))
  if (deps.plugins?.length) {
    registerPluginRoutes(app, deps.plugins, { cms: deps.cms })
    app.route('/', createPluginsRouter({ plugins: deps.plugins, ctx: { cms: deps.cms }, authorizer }))
  }
}
