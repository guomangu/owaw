import type { Hono } from 'hono'
import type { CmsPlugin, PluginContext } from '../../plugin.types.js'
import { enqueueCmsJob } from '../../../../lib/queue.js'
import { createDrizzleFormStore } from './forms-store.drizzle.js'
import { createFormsRouter } from './forms-routes.js'
import { FORMS_NOTIFY_QUEUE, submitForm } from './forms-service.js'
import type { FormStore } from './forms-store.js'

export const FORMS_PLUGIN_NAME = 'forms'

/**
 * Plugin officiel `forms` (D12) : formulaires administrables, soumissions publiques
 * anti-spam (honeypot + rate-limit), événement `form.submitted`, outil MCP, onglet Studio,
 * worker `forms-notify`. Activé via `ENABLED_PLUGINS=forms`.
 */
export function formsPlugin(
  ctx: PluginContext,
  store: FormStore = createDrizzleFormStore(),
  enqueue: (queue: string, name: string, payload: unknown) => Promise<unknown> = async (queue, name, payload) => enqueueCmsJob(queue, name, payload as never)
): CmsPlugin {
  const deps = { store, events: ctx.cms?.events, enqueue, documents: ctx.cms ? { documents: (siteId: string, entityUid: string) => ctx.cms!.documents.documents(siteId, entityUid) } : undefined }
  return {
    name: FORMS_PLUGIN_NAME,
    version: '1.0.0',
    registerRoutes(app: Hono, pluginCtx: PluginContext) {
      app.route('/', createFormsRouter({ ...deps, sites: pluginCtx.cms?.sites ?? ctx.cms!.sites, authorizer: pluginCtx.cms?.authorizer ?? ctx.cms?.authorizer }))
    },
    registerMcpTools(addTool) {
      addTool({
        name: 'cms_forms_list_submissions',
        description: 'Liste les soumissions d’un formulaire (plugin forms).',
        inputSchema: { type: 'object', properties: { siteSlug: { type: 'string' }, formUid: { type: 'string' }, limit: { type: 'number' } } },
        handler: async (args) => {
          const site = await ctx.cms!.sites.findBySlug(String(args.siteSlug))
          if (!site) throw new Error('SITE_NOT_FOUND')
          const form = await store.findFormByUid(site.id, String(args.formUid))
          if (!form) throw new Error('FORM_NOT_FOUND')
          return { items: await store.listSubmissions(site.id, form.id, Number(args.limit ?? 100)) }
        },
      })
      addTool({
        name: 'cms_forms_submit',
        description: 'Soumet un formulaire (plugin forms, anti-spam inclus).',
        inputSchema: { type: 'object', properties: { siteSlug: { type: 'string' }, formUid: { type: 'string' }, data: { type: 'object' } } },
        handler: async (args) => {
          const site = await ctx.cms!.sites.findBySlug(String(args.siteSlug))
          if (!site) throw new Error('SITE_NOT_FOUND')
          return submitForm(deps, { siteId: site.id, formUid: String(args.formUid), data: (args.data ?? {}) as Record<string, unknown>, ip: null })
        },
      })
    },
    registerStudioSlots(addSlot) {
      addSlot({ area: 'tab', name: 'forms', label: 'Formulaires', component: 'FormsTab', route: '/studio/[siteSlug]/plugin/forms' })
      addSlot({ area: 'fieldWidget', name: 'form_embed', label: 'Formulaire embarqué', component: 'FormEmbedWidget' })
    },
    registerWorkers(addWorker) {
      addWorker({
        queue: FORMS_NOTIFY_QUEUE,
        name: 'notify',
        concurrency: 2,
        handler: async (payload) => {
          const p = payload as { siteId: string; formUid: string; submissionId: string }
          await ctx.cms?.audit?.log({ siteId: p.siteId, actorType: 'system', actorId: 'forms', action: 'form.submitted', resourceType: 'form_submission', resourceId: p.submissionId, diffSummary: { formUid: p.formUid } })
        },
      })
    },
  }
}
