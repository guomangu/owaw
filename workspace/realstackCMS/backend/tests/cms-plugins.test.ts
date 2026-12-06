import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { ApiError } from '../src/lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../src/cms/auth/authorizer.js'
import type { CmsContext } from '../src/cms/cms-context.js'
import { createEventBus } from '../src/cms/events/event-bus.js'
import { parseEnabledPlugins, loadEnabledPlugins, collectStudioSlots, collectPluginMcpTools, collectPluginWorkers } from '../src/cms/plugins/plugin-registry.js'
import { formsPlugin } from '../src/cms/plugins/builtin/forms/index.js'
import { createMemoryFormStore } from '../src/cms/plugins/builtin/forms/forms-store.js'
import { submitForm, createIpRateLimiter, validateSubmission } from '../src/cms/plugins/builtin/forms/forms-service.js'
import { handleMcpRequest } from '../src/mcp/cms-mcp-handler.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryAiStores } from './helpers/memory-ai-stores.js'

function fakeCtx() {
  const stores = createMemoryStores()
  const ai = createMemoryAiStores()
  const events = createEventBus()
  const cms = { sites: stores.sites, events, audit: ai.audit, authorizer: allowAllAuthorizer } as unknown as CmsContext
  return { stores, ai, events, cms }
}

describe('Phase 4 lot 4.3 — registre de plugins (D15)', () => {
  it('parseEnabledPlugins + loadEnabledPlugins : builtin forms, inconnu rejeté, path: chargé', async () => {
    assert.deepEqual(parseEnabledPlugins(' forms , path:./x.ts ,'), ['forms', 'path:./x.ts'])
    const { cms } = fakeCtx()
    const plugins = await loadEnabledPlugins('forms', { cms })
    assert.equal(plugins.length, 1)
    assert.equal(plugins[0].name, 'forms')
    await assert.rejects(loadEnabledPlugins('nope', { cms }), /Plugin inconnu/)
    const viaPath = await loadEnabledPlugins('path:./tests/fixtures/sample-plugin.ts', { cms })
    assert.equal(viaPath[0].name, 'sample')
    assert.ok(collectStudioSlots(viaPath, { cms }).some((s) => s.name === 'sample' && s.plugin === 'sample'))
  })

  it('collecteurs : slots Studio, outils MCP, workers du plugin forms', async () => {
    const { cms } = fakeCtx()
    const [plugin] = await loadEnabledPlugins('forms', { cms })
    const slots = collectStudioSlots([plugin], { cms })
    assert.ok(slots.some((s) => s.area === 'tab' && s.name === 'forms' && s.component === 'FormsTab' && s.plugin === 'forms'))
    assert.ok(slots.some((s) => s.area === 'fieldWidget' && s.name === 'form_embed'))
    const tools = collectPluginMcpTools([plugin], { cms })
    assert.deepEqual(tools.map((t) => t.name).sort(), ['cms_forms_list_submissions', 'cms_forms_submit'])
    const workers = collectPluginWorkers([plugin], { cms })
    assert.equal(workers[0].queue, 'forms-notify')
    assert.equal(workers[0].name, 'notify')
  })
})

describe('Phase 4 lot 4.3 — plugin forms (D12) : service anti-spam', () => {
  it('validation, honeypot, rate-limit, soumission valide + événement', async () => {
    const { cms, events } = fakeCtx()
    const store = createMemoryFormStore()
    const emitted: string[] = []
    events.on('form.submitted', (e) => void emitted.push(e.type))
    const enqueued: unknown[] = []
    const deps = { store, events, enqueue: async (q: string, n: string, p: unknown) => void enqueued.push({ q, n, p }) }
    const site = await cms.sites.create({ slug: 'demo', name: 'Démo', domain: 'demo.example.com', defaultLocale: 'fr', locales: ['fr'] })
    await store.upsertForm({ siteId: site.id, uid: 'contact', name: 'Contact', fields: [{ name: 'email', label: 'Email', type: 'email', required: true }] })
    const form = (await store.findFormByUid(site.id, 'contact'))!
    assert.deepEqual(validateSubmission(form, { email: 'bad' }), ['Email invalide : email'])
    assert.deepEqual(validateSubmission(form, {}), ['Champ requis : email'])

    const spam = await submitForm(deps, { siteId: site.id, formUid: 'contact', data: { email: 'a@b.co', website: 'http://spam' }, ip: '1.1.1.1' })
    assert.equal(spam.status, 'spam')
    assert.equal(spam.ok, true, 'le honeypot renvoie ok (anti-énumération)')
    assert.equal((await store.listSubmissions(site.id)).every((s) => s.status === 'spam'), true)

    const invalid = await submitForm(deps, { siteId: site.id, formUid: 'contact', data: { email: 'bad' }, ip: '2.2.2.2' })
    assert.equal(invalid.status, 'invalid')
    assert.ok(invalid.errors!.length > 0)

    const ok = await submitForm(deps, { siteId: site.id, formUid: 'contact', data: { email: 'a@b.co' }, ip: '3.3.3.3' })
    assert.equal(ok.status, 'received')
    assert.equal(emitted.length, 1)
    assert.equal(enqueued.length, 1)

    const limiter = createIpRateLimiter(2, 60_000)
    assert.equal(limiter.check('9.9.9.9'), true)
    assert.equal(limiter.check('9.9.9.9'), true)
    assert.equal(limiter.check('9.9.9.9'), false)
    await assert.rejects(submitForm(deps, { siteId: site.id, formUid: 'contact', data: { email: 'a@b.co' }, ip: '9.9.9.9' }, limiter), (e: unknown) => e instanceof ApiError && e.status === 429)
    await assert.rejects(submitForm(deps, { siteId: site.id, formUid: 'inconnu', data: {}, ip: null }), (e: unknown) => e instanceof ApiError && e.status === 404)
  })
})

describe('Phase 4 lot 4.3 — routes + MCP + listing plugins (D15/D12)', () => {
  it('soumission publique 201, admin forms CRUD, /api/v1/plugins, MCP plugin tools', async () => {
    const { stores, cms } = fakeCtx()
    const store = createMemoryFormStore()
    const strict: Authorizer = {
      authorize: async (c, scope) => {
        if (c.req.header('authorization') !== 'Bearer ok') throw new ApiError(401, 'UNAUTHORIZED', 'Auth requise.')
        if (!['site:read', 'site:write', 'content:read'].includes(scope)) throw new ApiError(403, 'FORBIDDEN', 'Scope insuffisant.')
        return { type: 'user', id: 'u1', scopes: ['*'] }
      },
    }
    ;(cms as unknown as { authorizer: Authorizer }).authorizer = strict
    const plugin = formsPlugin({ cms }, store, async () => ({}))
    const app = createApp({ authorizer: strict, cms, plugins: [plugin] })
    const site = await stores.sites.create({ slug: 'demo', name: 'Démo', domain: 'demo.example.com', defaultLocale: 'fr', locales: ['fr'] })
    void site

    const created = await app.request('/api/v1/admin/sites/demo/forms', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ok' }, body: JSON.stringify({ uid: 'contact', name: 'Contact', fields: [{ name: 'email', label: 'Email', type: 'email', required: true }] }) })
    assert.equal(created.status, 201)
    const noAuth = await app.request('/api/v1/admin/sites/demo/forms')
    assert.equal(noAuth.status, 401)

    const sub = await app.request('/api/v1/forms/demo/contact/submissions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: { email: 'a@b.co' } }) })
    assert.equal(sub.status, 201)
    const subBody = (await sub.json()) as { ok: boolean; status: string }
    assert.equal(subBody.ok, true)
    assert.equal(subBody.status, 'received')
    const bad = await app.request('/api/v1/forms/demo/contact/submissions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: { email: 'nope' } }) })
    assert.equal(bad.status, 400)

    const subs = await app.request('/api/v1/admin/sites/demo/forms/contact/submissions', { headers: { authorization: 'Bearer ok' } })
    assert.equal(((await subs.json()) as { items: unknown[] }).items.length, 1)

    const list = await app.request('/api/v1/plugins', { headers: { authorization: 'Bearer ok' } })
    assert.equal(list.status, 200)
    const pluginsJson = (await list.json()) as { items: { name: string }[]; slots: { name: string }[]; mcpTools: { name: string }[]; workers: { queue: string }[] }
    assert.deepEqual(pluginsJson.items.map((p) => p.name), ['forms'])
    assert.ok(pluginsJson.slots.some((s) => s.name === 'forms'))
    assert.ok(pluginsJson.mcpTools.some((t) => t.name === 'cms_forms_submit'))
    assert.ok(pluginsJson.workers.some((w) => w.queue === 'forms-notify'))

    const mcpDeps = { sites: stores.sites, plugins: [plugin], ...({} as object) } as never
    const listRes = (await handleMcpRequest(mcpDeps, { jsonrpc: '2.0', id: 1, method: 'tools/list' })) as { result: { tools: { name: string }[] } }
    assert.ok(listRes.result.tools.some((t) => t.name === 'cms_forms_submit'))
    const callRes = (await handleMcpRequest(mcpDeps, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'cms_forms_submit', arguments: { siteSlug: 'demo', formUid: 'contact', data: { email: 'x@y.zz' } } } })) as { result: { content: { text: string }[] } }
    const payload = JSON.parse(callRes.result.content[0].text) as { status: string }
    assert.equal(payload.status, 'received')
    const unknown = (await handleMcpRequest(mcpDeps, { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'cms_inexistant', arguments: {} } })) as { error?: { message: string } }
    assert.ok(unknown.error)
  })
})
