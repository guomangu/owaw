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
import { applyTarget, compileSource, matchRedirect, normalizeRedirectPath, resolveChain, validateRedirectInput } from '../src/cms/seo/redirect-service.js'
import { buildRobots } from '../src/cms/seo/robots.js'
import { buildSeoMeta } from '../src/cms/seo/seo-meta.js'
import type { RedirectDef } from '../src/cms/seo/redirect-store.js'
import { buildSitemap } from '../src/cms/pages/sitemap-builder.js'
import type { Page } from '../src/cms/pages/page-repo.js'
import type { SiteDef } from '../src/cms/registry/registry.types.js'
import { createMemoryRateLimiter, createRateLimiterFromEnv, createRedisRateLimiter, RATE_PROFILES } from '../src/lib/rate-limit.js'
import { incCounter, renderPrometheus } from '../src/lib/metrics.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import { createMemoryPresentationStores } from './helpers/memory-presentation-stores.js'
import { createMemoryRedirectStore } from './helpers/memory-redirect-store.js'

const ACTOR: ActorContext = { type: 'ai', id: 'mcp', scopes: ['*'] }
const SITE_INFO = { domain: 'demo.example.com', defaultLocale: 'fr', locales: ['fr', 'en'], slug: 'demo' }

function red(sourcePath: string, targetPath: string, statusCode = 301, isRegex = false): RedirectDef {
  return { id: `r-${sourcePath}`, siteId: 's1', sourcePath, targetPath, statusCode, isRegex, hitCount: 0, createdAt: new Date().toISOString() }
}

describe('Phase 2 — redirect-service (unitaire)', () => {
  it('normalizeRedirectPath + compileSource (exact, wildcard, regex) + applyTarget', () => {
    assert.equal(normalizeRedirectPath('blog/x/'), '/blog/x')
    assert.equal(normalizeRedirectPath('/'), '/')
    assert.equal(normalizeRedirectPath('a'), '/a')
    assert.ok(compileSource('/blog/*', false).test('/blog/2024/x'))
    assert.ok(!compileSource('/blog/*', false).test('/other'))
    assert.ok(compileSource('^/old-(\\d+)$', true).test('/old-42'))
    const m = compileSource('/blog/*', false).exec('/blog/2024/x')!
    assert.equal(applyTarget('/news/*', m), '/news/2024/x')
  })

  it('matchRedirect : exact prioritaire, wildcard, 410', () => {
    const list = [red('/blog/*', '/news/*'), red('/blog/a', '/exact'), red('/gone', '', 410)]
    assert.equal(matchRedirect(list, '/blog/a')?.target, '/exact')
    assert.equal(matchRedirect(list, '/blog/b')?.target, '/news/b')
    const gone = matchRedirect(list, '/gone')
    assert.equal(gone?.redirect.statusCode, 410)
    assert.equal(gone?.target, '')
    assert.equal(matchRedirect(list, '/nope'), null)
  })

  it('resolveChain : chaîne A→B→final, boucle → 508, 410, compteur de hits', async () => {
    const store = createMemoryRedirectStore()
    await store.create('s1', { sourcePath: '/a', targetPath: '/b', statusCode: 301 })
    await store.create('s1', { sourcePath: '/b', targetPath: '/final', statusCode: 302 })
    const chain = await resolveChain(store, 's1', '/a')
    assert.deepEqual(chain, { statusCode: 302, target: '/final', hops: 2 })
    assert.equal((await store.listBySite('s1')).find((r) => r.sourcePath === '/a')?.hitCount, 1)
    await store.create('s1', { sourcePath: '/loop', targetPath: '/loop', statusCode: 301 })
    await assert.rejects(resolveChain(store, 's1', '/loop'), (e) => e instanceof ApiError && e.status === 508 && e.code === 'REDIRECT_LOOP')
    await store.create('s1', { sourcePath: '/gone', targetPath: '/x', statusCode: 410 })
    assert.deepEqual(await resolveChain(store, 's1', '/gone'), { statusCode: 410, target: '', hops: 0 })
    assert.equal(await resolveChain(store, 's1', '/unknown'), null)
  })

  it('validateRedirectInput : statut et chemins requis', () => {
    assert.throws(() => validateRedirectInput({ sourcePath: '/a', targetPath: '/b', statusCode: 200 }), (e) => e instanceof ApiError && e.status === 400)
    assert.throws(() => validateRedirectInput({ sourcePath: ' ', targetPath: '/b', statusCode: 301 }), (e) => e instanceof ApiError && e.status === 400)
    validateRedirectInput({ sourcePath: '/a', targetPath: '/b', statusCode: 308 })
  })
})

describe('Phase 2 — robots.txt & métadonnées SEO', () => {
  it('buildRobots : disallow API/studio + sitemap ; staging tout bloqué', () => {
    const txt = buildRobots(SITE_INFO)
    assert.ok(txt.includes('Disallow: /api/'))
    assert.ok(txt.includes('Disallow: /studio'))
    assert.ok(txt.includes('Sitemap: https://demo.example.com/api/v1/render/demo/sitemap.xml'))
    const staging = buildRobots({ ...SITE_INFO, slug: 'staging-demo' })
    assert.ok(staging.includes('Disallow: /'))
    assert.ok(!staging.includes('Allow: /') || staging.indexOf('Disallow: /') > staging.indexOf('Allow: /'))
  })

  it('buildSeoMeta : article (doc) vs page, canonical préfixée, hreflang, JSON-LD', () => {
    const article = buildSeoMeta({ path: '/hello', locale: 'en', site: SITE_INFO, doc: { slug: 'hello', entityUid: 'article', data: { titre: 'Bonjour' } } })
    assert.equal(article.canonical, 'https://demo.example.com/en/hello')
    assert.equal(article.jsonLd['@type'], 'Article')
    assert.equal(article.og['og:type'], 'article')
    assert.equal(article.hreflang.length, 2)
    assert.equal(article.hreflang[1].href, 'https://demo.example.com/en/hello')
    const page = buildSeoMeta({ path: '/', site: SITE_INFO, page: { title: 'Accueil', seo: { description: 'Desc' } } })
    assert.equal(page.jsonLd['@type'], 'WebPage')
    assert.equal(page.og['og:title'], 'Accueil')
    assert.equal(page.description, 'Desc')
    assert.equal(page.twitter['twitter:card'], 'summary')
  })
})

describe('Phase 2 — sitemap hreflang', () => {
  const site = { domain: 'demo.example.com' } as unknown as SiteDef
  const pages = [
    { path: '/a', status: 'published' },
    { path: '/b', status: 'draft' },
  ] as unknown as Page[]
  const hreflangFor = (path: string) => [
    { locale: 'fr', href: `https://demo.example.com${path}` },
    { locale: 'en', href: `https://demo.example.com/en${path}` },
  ]

  it('avec hreflangFor : xmlns:xhtml + xhtml:link, brouillon exclu', () => {
    const xml = buildSitemap(site, pages, [], hreflangFor)
    assert.ok(xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'))
    assert.ok(xml.includes('<xhtml:link rel="alternate" hreflang="en" href="https://demo.example.com/en/a"/>'))
    assert.ok(xml.includes('<loc>https://demo.example.com/a</loc>'))
    assert.ok(!xml.includes('/b'))
  })

  it('sans hreflangFor : pas de xhtml', () => {
    const xml = buildSitemap(site, pages)
    assert.ok(!xml.includes('xhtml'))
    assert.ok(xml.includes('<loc>https://demo.example.com/a</loc>'))
  })
})

describe('Phase 2 — rate-limit v2 & métriques Prometheus', () => {
  it('mémoire : fenêtre glissante puis blocage avec retryAfterSec ; env sans REDIS_URL → mémoire', async () => {
    const rl = createMemoryRateLimiter({ windowMs: 60_000, max: 2 })
    assert.equal((await rl.check('k')).allowed, true)
    assert.equal((await rl.check('k')).allowed, true)
    const third = await rl.check('k')
    assert.equal(third.allowed, false)
    assert.equal(third.retryAfterSec >= 1, true)
    const fromEnv = createRateLimiterFromEnv({ windowMs: 1000, max: 1 }, {})
    assert.equal((await fromEnv.check('x')).allowed, true)
    assert.equal((await fromEnv.check('x')).allowed, false)
    assert.ok(RATE_PROFILES.auth.max < RATE_PROFILES.admin.max)
  })

  it('redis (Lua) via client factice + profils', async () => {
    const calls: unknown[][] = []
    const fake = { eval: async (...args: unknown[]) => (calls.push(args), [1, 4, 0]) }
    const rl = createRedisRateLimiter({ windowMs: 1000, max: 5 }, fake)
    const res = await rl.check('ip-1')
    assert.equal(res.allowed, true)
    assert.equal(res.remaining, 4)
    assert.ok(String(calls[0]?.[2]).startsWith('ratelimit:'))
    const blocked = createRedisRateLimiter({ windowMs: 1000, max: 5 }, { eval: async () => [0, 0, 7] })
    const out = await blocked.check('ip-1')
    assert.equal(out.allowed, false)
    assert.equal(out.retryAfterSec, 7)
  })

  it('métriques : compteur + rendu Prometheus', () => {
    incCounter('cms_test_counter', 'Compteur de test', 'site', 'demo')
    const out = renderPrometheus()
    assert.ok(out.includes('# TYPE cms_test_counter counter'))
    assert.ok(out.includes('cms_test_counter{site=demo} 1'))
    assert.ok(out.includes('process_uptime_seconds'))
  })
})

async function setup() {
  const stores = createMemoryStores()
  const pres = createMemoryPresentationStores()
  const docStore = createMemoryDocStore()
  const events = createEventBus()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const redirects = createMemoryRedirectStore()
  const service = createDocumentService({ store: docStore, registry, tagCache: createMemoryTagCache(), events, redirects, siteResolver: (id) => stores.sites.findById(id) })
  const site = await stores.sites.create({ slug: 'demo', name: 'Démo', domain: 'demo.example.com', defaultLocale: 'fr', locales: ['fr', 'en'] })
  await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
  ])
  await pres.pages.upsert(site.id, 'p1', { slug: 'hello', path: '/hello', title: 'Bonjour', status: 'published', locale: 'fr' })
  const app = createApp({
    health: { checkDb: async () => true, checkRedis: async () => false },
    seo: { sites: stores.sites, redirects },
    render: { sites: stores.sites, pages: pres.pages, aliases: pres.aliases, views: pres.views, cards: pres.cards, registry, redirects, documents: (s, u) => service.documents(s, u), service },
  })
  return { stores, pres, redirects, service, app, site }
}

describe('Phase 2 — routes SEO, health & auto-301', () => {
  it('CRUD admin redirects + validation 400', async () => {
    const { app } = await setup()
    const created = await app.request('/api/v1/admin/sites/demo/redirects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sourcePath: 'old', targetPath: '/new', statusCode: 301 }) })
    assert.equal(created.status, 201)
    const item = (await created.json()) as RedirectDef
    assert.equal(item.sourcePath, '/old')
    const list = await app.request('/api/v1/admin/sites/demo/redirects')
    assert.equal(((await list.json()) as { items: RedirectDef[] }).items.length, 1)
    const bad = await app.request('/api/v1/admin/sites/demo/redirects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sourcePath: '/a', targetPath: '/b', statusCode: 200 }) })
    assert.equal(bad.status, 400)
    const del = await app.request(`/api/v1/admin/sites/demo/redirects/${item.id}`, { method: 'DELETE' })
    assert.equal(del.status, 200)
    const after = await app.request('/api/v1/admin/sites/demo/redirects')
    assert.equal(((await after.json()) as { items: unknown[] }).items.length, 0)
  })

  it('PATCH admin redirect : met à jour cible/statut, normalise les chemins, 400 si statut invalide', async () => {
    const { app } = await setup()
    const created = await app.request('/api/v1/admin/sites/demo/redirects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sourcePath: '/old', targetPath: '/new', statusCode: 301 }) })
    const item = (await created.json()) as RedirectDef
    const patched = await app.request(`/api/v1/admin/sites/demo/redirects/${item.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ targetPath: 'new-place', statusCode: 308 }) })
    assert.equal(patched.status, 200)
    const updated = (await patched.json()) as RedirectDef
    assert.equal(updated.targetPath, '/new-place')
    assert.equal(updated.statusCode, 308)
    assert.equal(updated.sourcePath, '/old')
    const bad = await app.request(`/api/v1/admin/sites/demo/redirects/${item.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ statusCode: 200 }) })
    assert.equal(bad.status, 400)
    const missing = await app.request('/api/v1/admin/sites/demo/redirects/00000000-0000-0000-0000-000000000000', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ targetPath: '/x' }) })
    assert.equal(missing.status, 404)
  })

  it('robots.txt public + résolution /redirect (301 Location, 410, null)', async () => {
    const { app, site, redirects } = await setup()
    const robots = await app.request('/api/v1/seo/demo/robots.txt')
    assert.equal(robots.status, 200)
    assert.ok((await robots.text()).includes('Sitemap: https://demo.example.com/api/v1/render/demo/sitemap.xml'))
    await redirects.create(site.id, { sourcePath: '/old', targetPath: '/new', statusCode: 301 })
    await redirects.create(site.id, { sourcePath: '/gone', targetPath: '/x', statusCode: 410 })
    const gone = await app.request('/api/v1/seo/demo/redirect?path=/gone')
    assert.equal(gone.status, 410)
    const r = await app.request('/api/v1/seo/demo/redirect?path=/old')
    assert.equal(r.status, 200)
    assert.equal(r.headers.get('location'), '/new')
    assert.equal(((await r.json()) as { redirect: { statusCode: number } }).redirect.statusCode, 301)
    assert.deepEqual(await (await app.request('/api/v1/seo/demo/redirect?path=/nope')).json(), { redirect: null })
  })

  it('render resolve suit la redirection + sitemap.xml hreflang + sondes health/metrics', async () => {
    const { app, site, redirects } = await setup()
    await redirects.create(site.id, { sourcePath: '/old', targetPath: '/hello', statusCode: 301 })
    const res = await app.request('/api/v1/render/demo/resolve?path=/old')
    assert.equal(res.status, 301)
    assert.equal(res.headers.get('location'), '/hello')
    const sm = await app.request('/api/v1/render/demo/sitemap.xml')
    assert.equal(sm.status, 200)
    const xml = await sm.text()
    assert.ok(xml.includes('xmlns:xhtml') && xml.includes('hreflang="en"'))
    assert.equal((await app.request('/health')).status, 503)
    assert.equal(((await (await app.request('/health/live')).json()) as { status: string }).status, 'alive')
    assert.equal((await app.request('/health/ready')).status, 503)
    const metrics = await app.request('/metrics')
    assert.equal(metrics.status, 200)
    assert.ok((await metrics.text()).includes('process_uptime_seconds'))
  })

  it('changement de slug publié → redirection 301 auto (sans doublon)', async () => {
    const { service, site, redirects } = await setup()
    const doc = await service.documents(site.id, 'article').create({ data: { titre: 'X' }, locale: 'fr', status: 'published', slug: 'old-slug' }, ACTOR)
    await service.documents(site.id, 'article').update(doc.id, { slug: 'new-slug' }, ACTOR)
    let list = await redirects.listBySite(site.id)
    const r1 = list.find((r) => r.sourcePath === '/article/old-slug')
    assert.ok(r1)
    assert.equal(r1?.targetPath, '/article/new-slug')
    assert.equal(r1?.statusCode, 301)
    await service.documents(site.id, 'article').update(doc.id, { slug: 'new-slug-2' }, ACTOR)
    list = await redirects.listBySite(site.id)
    assert.equal(list.filter((r) => r.sourcePath === '/article/old-slug').length, 1)
    assert.ok(list.find((r) => r.sourcePath === '/article/new-slug' && r.targetPath === '/article/new-slug-2'))
  })
})
