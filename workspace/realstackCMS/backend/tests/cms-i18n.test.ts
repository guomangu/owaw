import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { ApiError } from '../src/lib/errors.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createDocumentService } from '../src/cms/documents/document-service.js'
import { createMemoryTagCache } from '../src/cms/cache/tag-cache.js'
import { createEventBus } from '../src/cms/events/event-bus.js'
import type { ActorContext } from '../src/cms/auth/authorizer.js'
import { enabledLocalesOf, isLocaleEnabled, localeFallbackChain, localePrefixPath, resolveRequestLocale, splitLocalePrefix } from '../src/cms/i18n/locale-service.js'
import { buildTranslatedData, translateDocumentDraft } from '../src/cms/i18n/translate-service.js'
import { callMcpTool } from '../src/mcp/cms-mcp-tools.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import { createMemoryPresentationStores } from './helpers/memory-presentation-stores.js'
import { createMemoryAiStores } from './helpers/memory-ai-stores.js'

const SITE = { defaultLocale: 'fr', locales: ['fr', 'en', 'fr-CH'], localeFallback: { 'fr-CH': 'fr' } }
const ACTOR: ActorContext = { type: 'ai', id: 'mcp', scopes: ['*'] }

describe('Chantier 8 — service de locales', () => {
  it('locales activées, chaîne de fallback (cycle coupé), préfixe de route', () => {
    assert.deepEqual(enabledLocalesOf(SITE), ['fr', 'en', 'fr-CH'])
    assert.ok(isLocaleEnabled(SITE, 'en'))
    assert.ok(!isLocaleEnabled(SITE, 'de'))
    assert.deepEqual(localeFallbackChain(SITE, 'fr-CH'), ['fr'])
    assert.deepEqual(localeFallbackChain(SITE, 'en'), ['fr'])
    assert.deepEqual(localeFallbackChain(SITE, 'fr'), [])
    assert.equal(resolveRequestLocale(SITE, 'en'), 'en')
    assert.equal(resolveRequestLocale(SITE, 'de'), 'fr')
    assert.equal(resolveRequestLocale(SITE, null), 'fr')
    assert.deepEqual(splitLocalePrefix(SITE, '/fr-CH/blog/x'), { locale: 'fr-CH', restPath: '/blog/x' })
    assert.deepEqual(splitLocalePrefix(SITE, '/blog/x'), { locale: null, restPath: '/blog/x' })
    assert.deepEqual(splitLocalePrefix(SITE, '/'), { locale: null, restPath: '/' })
    assert.equal(localePrefixPath('en', '/hello'), '/en/hello')
    const cyclic = { defaultLocale: 'fr', locales: ['fr', 'en'], localeFallback: { fr: 'en', en: 'fr' } }
    assert.deepEqual(localeFallbackChain(cyclic, 'fr'), ['en'])
  })
})

async function setup() {
  const stores = createMemoryStores()
  const pres = createMemoryPresentationStores()
  const ai = createMemoryAiStores()
  const docStore = createMemoryDocStore()
  const events = createEventBus()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const tagCache = createMemoryTagCache()
  const service = createDocumentService({ store: docStore, registry, tagCache, events, siteResolver: (id) => stores.sites.findById(id) })
  const site = await stores.sites.create({ slug: 'demo', name: 'Démo', ...SITE })
  await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true, localized: true },
    { name: 'sku', label: 'SKU', fieldType: 'string' },
  ])
  await pres.pages.upsert(site.id, 'p-fr', { slug: 'hello', path: '/hello', title: 'Bonjour', status: 'published', locale: 'fr' })
  await pres.pages.upsert(site.id, 'p-en', { slug: 'hello', path: '/hello', title: 'Hello', status: 'published', locale: 'en' })
  const app = createApp({
    documents: { sites: stores.sites, service },
    render: { sites: stores.sites, pages: pres.pages, aliases: pres.aliases, views: pres.views, cards: pres.cards, registry, documents: (s, u) => service.documents(s, u), service },
  })
  return { stores, pres, ai, docStore, registry, schemaService, service, app, events, site }
}

describe('Chantier 8 — routage par préfixe de locale', () => {
  it('render resolve : /en/hello, ?locale=en et défaut fr', async () => {
    const { app } = await setup()
    const def = await app.request('/api/v1/render/demo/resolve?path=/hello')
    assert.equal(def.status, 200)
    assert.equal(((await def.json()) as { page: { title: string } }).page.title, 'Bonjour')
    const prefixed = await app.request('/api/v1/render/demo/resolve?path=/en/hello')
    assert.equal(prefixed.status, 200)
    assert.equal(((await prefixed.json()) as { page: { title: string } }).page.title, 'Hello')
    const explicit = await app.request('/api/v1/render/demo/resolve?path=/hello&locale=en')
    assert.equal(((await explicit.json()) as { page: { title: string } }).page.title, 'Hello')
  })

  it('findOne repli sur la chaîne de fallback (en -> fr), locale non activée -> null', async () => {
    const { service, site } = await setup()
    await service.documents(site.id, 'article').create({ data: { titre: 'Unique FR', sku: 'X' }, locale: 'fr', status: 'published', slug: 'uniq' }, ACTOR)
    const en = await service.documents(site.id, 'article').findOne('uniq', { locale: 'en' })
    assert.ok(en)
    assert.equal(en.locale, 'fr')
    const de = await service.documents(site.id, 'article').findOne('uniq', { locale: 'de' })
    assert.equal(de, null)
  })
})

describe('Chantier 8 — traduction (MCP cms_translate_document_blueprint)', () => {
  it('buildTranslatedData : localisés remplacés, non localisés partagés', async () => {
    const { registry, site } = await setup()
    const entity = await registry.entity(site.id, 'article')
    const data = buildTranslatedData(entity, { titre: 'Bonjour', sku: 'SKU-1' }, { titre: 'Hello' })
    assert.deepEqual(data, { titre: 'Hello', sku: 'SKU-1' })
  })

  it('translateDocumentDraft crée un brouillon en locale cible + émet document.translated', async () => {
    const { stores, docStore, registry, events, service, site } = await setup()
    const src = await service.documents(site.id, 'article').create({ data: { titre: 'Bonjour', sku: 'SKU-1' }, locale: 'fr', status: 'published', slug: 'bonjour' }, ACTOR)
    const seen: string[] = []
    events.on('document.translated', (e) => void seen.push(e.type))
    const draft = await translateDocumentDraft({ sites: stores.sites, docStore, registry, events }, site, { entityUid: 'article', documentId: src.id, targetLocale: 'en', translations: { titre: 'Hello' } }, ACTOR)
    assert.equal(draft.locale, 'en')
    assert.equal(draft.status, 'draft')
    assert.equal(draft.data.titre, 'Hello')
    assert.equal(draft.data.sku, 'SKU-1')
    assert.equal(draft.slug, 'bonjour-en')
    assert.deepEqual(seen, ['document.translated'])
    await assert.rejects(
      () => translateDocumentDraft({ sites: stores.sites, docStore, registry }, site, { entityUid: 'article', documentId: src.id, targetLocale: 'de' }, ACTOR),
      (e: unknown) => e instanceof ApiError && e.code === 'LOCALE_NOT_ENABLED'
    )
  })

  it('appel via callMcpTool (outil enregistré)', async () => {
    const { stores, pres, ai, docStore, registry, events, service, site } = await setup()
    const src = await service.documents(site.id, 'article').create({ data: { titre: 'Salut', sku: 'S-9' }, locale: 'fr', status: 'published', slug: 'salut' }, ACTOR)
    const out = (await callMcpTool(
      { sites: stores.sites, registry, cards: pres.cards, views: pres.views, pages: pres.pages, docStore, entities: stores.entities, fields: stores.fields, snapshots: ai.snapshots, audit: ai.audit, tagCache: createMemoryTagCache(), events },
      'cms_translate_document_blueprint',
      { siteSlug: 'demo', entityUid: 'article', documentId: src.id, targetLocale: 'en', translations: { titre: 'Hi' } }
    )) as { locale: string; status: string; data: Record<string, unknown> }
    assert.equal(out.locale, 'en')
    assert.equal(out.status, 'draft')
    assert.equal(out.data.titre, 'Hi')
    assert.equal(out.data.sku, 'S-9')
  })
})

describe('Chantier 8 — route REST translate', () => {
  it('POST /translate crée un brouillon en locale cible (201), 400 si locale non activée', async () => {
    const ctx = await setup()
    const src = await ctx.service.documents(ctx.site.id, 'article').create({ data: { titre: 'Bonjour', sku: 'S' }, locale: 'fr', status: 'published', slug: 'b' }, ACTOR)
    const app = createApp({ i18n: { sites: ctx.stores.sites, service: ctx.service, docStore: ctx.docStore, registry: ctx.registry, events: ctx.events } })
    const ok = await app.request(`/api/v1/cms/demo/article/${src.id}/translate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ targetLocale: 'en', translations: { titre: 'Hello' } }),
    })
    assert.equal(ok.status, 201)
    const draft = (await ok.json()) as { locale: string; status: string; data: Record<string, unknown> }
    assert.equal(draft.locale, 'en')
    assert.equal(draft.status, 'draft')
    assert.equal(draft.data.titre, 'Hello')
    const bad = await app.request(`/api/v1/cms/demo/article/${src.id}/translate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ targetLocale: 'de' }),
    })
    assert.equal(bad.status, 400)
  })
})
