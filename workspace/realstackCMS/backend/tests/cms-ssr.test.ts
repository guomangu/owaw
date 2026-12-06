import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createDocumentService } from '../src/cms/documents/document-service.js'
import { createMemoryTagCache } from '../src/cms/cache/tag-cache.js'
import { createEventBus } from '../src/cms/events/event-bus.js'
import type { ActorContext } from '../src/cms/auth/authorizer.js'
import { renderNotFoundHtml, renderPageHtml } from '../src/cms/pages/ssr-html.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import { createMemoryPresentationStores } from './helpers/memory-presentation-stores.js'
import { createMemoryRedirectStore } from './helpers/memory-redirect-store.js'

const ACTOR: ActorContext = { type: 'ai', id: 'mcp', scopes: ['*'] }

async function setup() {
  const stores = createMemoryStores()
  const pres = createMemoryPresentationStores()
  const docStore = createMemoryDocStore()
  const events = createEventBus()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const redirects = createMemoryRedirectStore()
  const tagCache = createMemoryTagCache()
  const service = createDocumentService({ store: docStore, registry, tagCache, events, redirects, siteResolver: (id) => stores.sites.findById(id) })
  const site = await stores.sites.create({ slug: 'demo', name: 'Démo', domain: 'demo.example.com', defaultLocale: 'fr', locales: ['fr', 'en'] })
  await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
  ])
  await pres.pages.upsert(site.id, 'p1', { slug: 'hello', path: '/hello', title: 'Bonjour', status: 'published', locale: 'fr' })
  await pres.pages.upsert(site.id, 'p-en', { slug: 'hello', path: '/hello', title: 'Hello', status: 'published', locale: 'en' })
  await pres.pages.upsert(site.id, 'p2', { slug: 'article', path: '/article/:slug', title: 'Article', pageKind: 'entity_detail', boundEntityUid: 'article', status: 'published', locale: 'fr' })
  await service.documents(site.id, 'article').create({ data: { titre: 'Bonjour le monde' }, locale: 'fr', status: 'published', slug: 'bonjour' }, ACTOR)
  const renderBase = { sites: stores.sites, pages: pres.pages, aliases: pres.aliases, views: pres.views, cards: pres.cards, registry, redirects, documents: (s: string, u: string) => service.documents(s, u), service }
  const app = createApp({ ssr: { ...renderBase, tagCache }, render: renderBase })
  return { stores, pres, redirects, tagCache, service, app, site }
}

describe('Phase 2 lot 2.1 — SSR/ISR HTML (D06)', () => {
  it('GET /s/demo/hello renvoie un HTML complet SEO (title, meta, OG, canonical, hreflang, JSON-LD, __rs-data)', async () => {
    const { app } = await setup()
    const res = await app.request('/s/demo/hello')
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type') ?? '', /text\/html/)
    const html = await res.text()
    assert.ok(html.includes('<title>Bonjour</title>'))
    assert.ok(html.includes('name="description"'))
    assert.ok(html.includes('property="og:title"'))
    assert.ok(html.includes('rel="canonical" href="https://demo.example.com/fr/hello"'))
    assert.ok(html.includes('rel="alternate" hreflang="en"'))
    assert.ok(html.includes('application/ld+json'))
    assert.ok(html.includes('"@type":"WebPage"'))
    assert.ok(html.includes('id="__rs-data"'))
    assert.ok(html.includes('<h1>Bonjour</h1>'))
    assert.ok(res.headers.get('etag'))
  })

  it('page entity_detail : contenu sémantique + JSON-LD Article', async () => {
    const { app } = await setup()
    const res = await app.request('/s/demo/article/bonjour')
    assert.equal(res.status, 200)
    const html = await res.text()
    assert.ok(html.includes('Bonjour le monde'))
    assert.ok(html.includes('"@type":"Article"'))
  })

  it('ISR : cache HTML servi, puis invalidé par tag site (re-rendu)', async () => {
    const { app, pres, tagCache, site } = await setup()
    const first = await (await app.request('/s/demo/hello')).text()
    assert.ok(first.includes('<title>Bonjour</title>'))
    await pres.pages.upsert(site.id, 'p1', { slug: 'hello', path: '/hello', title: 'Salut', status: 'published', locale: 'fr' })
    const cached = await (await app.request('/s/demo/hello')).text()
    assert.ok(cached.includes('<title>Bonjour</title>'), 'cache ISR servi tant que le tag site n\'est pas invalidé')
    await tagCache.invalidateTags([`site:${site.id}`])
    const fresh = await (await app.request('/s/demo/hello')).text()
    assert.ok(fresh.includes('<title>Salut</title>'), 'invalidation par tag → re-rendu')
  })

  it('ETag/304, redirection 301 sur /s/*, 404 HTML, préfixe de locale', async () => {
    const { app, site, redirects } = await setup()
    const res = await app.request('/s/demo/hello')
    const etag = res.headers.get('etag') as string
    const notMod = await app.request('/s/demo/hello', { headers: { 'if-none-match': etag } })
    assert.equal(notMod.status, 304)
    await redirects.create(site.id, { sourcePath: '/old', targetPath: '/hello', statusCode: 301 })
    const red = await app.request('/s/demo/old')
    assert.equal(red.status, 301)
    assert.equal(red.headers.get('location'), '/s/demo/hello')
    const nf = await app.request('/s/demo/nope')
    assert.equal(nf.status, 404)
    assert.ok((await nf.text()).includes('<title>404'))
    const en = await app.request('/s/demo/en/hello')
    assert.equal(en.status, 200)
    const html = await en.text()
    assert.ok(html.includes('href="https://demo.example.com/en/hello"'))
  })

  it('renderPageHtml/renderNotFoundHtml unitaires (échappement HTML)', () => {
    const { } = {} as never
    const fake = { site: { domain: 'x.test', defaultLocale: 'fr', locales: ['fr'], slug: 'x' }, path: '/a', page: null, entity: null, routeParams: {}, views: [], viewsData: {}, cardTemplates: [], seo: {}, etag: '"e"' } as never
    const html = renderPageHtml({ rendered: fake, locale: 'fr', payload: { a: '<b>' } })
    assert.ok(html.includes('\\u003c'))
    const nf = renderNotFoundHtml(fake, 'fr')
    assert.ok(nf.includes('404') || nf.includes('<title>'))
  })
})
