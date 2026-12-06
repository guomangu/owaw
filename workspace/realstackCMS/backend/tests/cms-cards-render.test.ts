import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createDocumentService } from '../src/cms/documents/document-service.js'
import { createMemoryTagCache } from '../src/cms/cache/tag-cache.js'
import { validateCardTemplate } from '../src/cms/cards/card-validator.js'
import { extractPopulateFromCard } from '../src/cms/cards/card-populate.js'
import { executeView } from '../src/cms/views/view-executor.js'
import { matchPath } from '../src/cms/pages/route-matcher.js'
import { resolvePath } from '../src/cms/pages/page-renderer.js'
import { buildSitemap } from '../src/cms/pages/sitemap-builder.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import { createMemoryPresentationStores } from './helpers/memory-presentation-stores.js'
import type { ActorContext, DocumentEnvelope } from '../src/cms/documents/document.types.js'
import type { CardTemplate } from '../src/cms/cards/card.types.js'

const actor: ActorContext = { type: 'user', id: 'tester', scopes: ['*'] }

async function setup() {
  const stores = createMemoryStores()
  const pres = createMemoryPresentationStores()
  const docStore = createMemoryDocStore()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const service = createDocumentService({ store: docStore, registry, tagCache: createMemoryTagCache(), aliases: pres.aliases })
  const site = await stores.sites.create({ slug: 'demo', name: 'Démo', domain: 'demo.example' })
  await schemaService.createEntity(site.id, { uid: 'categorie', displayName: 'Catégorie', singularName: 'catégorie', pluralName: 'catégories' }, [
    { name: 'nom', label: 'Nom', fieldType: 'string', required: true },
  ])
  await schemaService.createEntity(site.id, { uid: 'auteur', displayName: 'Auteur', singularName: 'auteur', pluralName: 'auteurs' }, [
    { name: 'nom', label: 'Nom', fieldType: 'string', required: true },
  ])
  await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
    { name: 'publie', label: 'Publié', fieldType: 'boolean' },
  ])
  await schemaService.addField(site.id, 'article', { name: 'categorie', label: 'Catégorie', fieldType: 'relation', relationConfig: { targetEntityUid: 'categorie', cardinality: 'manyToOne', inverseField: 'articles' } })
  await schemaService.addField(site.id, 'article', { name: 'auteur', label: 'Auteur', fieldType: 'relation', relationConfig: { targetEntityUid: 'auteur', cardinality: 'manyToOne', inverseField: 'articles' } })
  await schemaService.addField(site.id, 'categorie', { name: 'equipe', label: 'Équipe', fieldType: 'relation', relationConfig: { targetEntityUid: 'auteur', cardinality: 'manyToMany' } })
  const app = createApp({
    documents: { sites: stores.sites, service },
    presentation: { sites: stores.sites, cards: pres.cards, views: pres.views, pages: pres.pages, registry },
    render: {
      sites: stores.sites,
      pages: pres.pages,
      aliases: pres.aliases,
      views: pres.views,
      cards: pres.cards,
      registry,
      documents: (sid, uid) => service.documents(sid, uid),
      service,
    },
  })
  return { stores, pres, registry, service, app, site }
}

const cardOf = (c: CardTemplate) => c

async function seedCards(pres: ReturnType<typeof createMemoryPresentationStores>, siteId: string) {
  const cat = await pres.cards.upsert(siteId, {
    uid: 'card-categorie', name: 'Carte catégorie', entityUid: 'categorie', defaultDepth: 1,
    slots: { header: [{ id: 'h1', kind: 'field', path: 'nom', widget: 'title' }], children: [{ id: 'c1', kind: 'nested_card', relationField: 'articles', cardTemplateUid: 'card-article', layout: 'grid', maxItems: 6 }] },
  })
  const art = await pres.cards.upsert(siteId, {
    uid: 'card-article', name: 'Carte article', entityUid: 'article', defaultDepth: 2,
    slots: { header: [{ id: 'h2', kind: 'field', path: 'titre', widget: 'title' }], children: [{ id: 'c2', kind: 'nested_card', relationField: 'auteur', cardTemplateUid: 'card-auteur', layout: 'stack' }] },
  })
  const auteur = await pres.cards.upsert(siteId, {
    uid: 'card-auteur', name: 'Carte auteur', entityUid: 'auteur', defaultDepth: 3,
    slots: { header: [{ id: 'h3', kind: 'field', path: 'nom', widget: 'title' }] },
  })
  // 4e niveau : auteur -> equipe (categorie) -> articles => profondeur 4 attendue en warning
  const auteur4 = await pres.cards.upsert(siteId, {
    uid: 'card-auteur-4', name: 'Carte auteur niveau 4', entityUid: 'auteur', defaultDepth: 3,
    slots: { children: [{ id: 'c4', kind: 'nested_card', relationField: 'equipe', cardTemplateUid: 'card-categorie', layout: 'stack' }] },
  })
  return { cat, art, auteur, auteur4 }
}

describe('Phase 3 — cartes récursives', () => {
  it('valide 3 cartes imbriquées (categorie→article→auteur) et warn DEPTH_FALLBACK_TO_CHIP au 4e niveau', async () => {
    const { pres, registry, site } = await setup()
    const { cat, auteur4 } = await seedCards(pres, site.id)
    const schema = await registry.getSchema(site.id)
    const cardsByUid = new Map((await pres.cards.listBySite(site.id)).map((c) => [c.uid, c]))
    const ctx = { entityByUid: new Map(schema.entityTypes.map((e) => [e.uid, e])), cardByUid: cardsByUid }
    const ok = validateCardTemplate(cat, ctx)
    assert.equal(ok.valid, true)
    const deep = validateCardTemplate(auteur4, ctx)
    assert.ok(deep.warnings.some((w) => w.includes('DEPTH_FALLBACK_TO_CHIP')), `warnings: ${deep.warnings}`)
  })

  it('extractPopulateFromCard génère l\u2019arbre PopulateInput depuis les nested_card', async () => {
    const { pres, site } = await setup()
    await seedCards(pres, site.id)
    const cardsByUid = new Map((await pres.cards.listBySite(site.id)).map((c) => [c.uid, c]))
    const populate = extractPopulateFromCard('card-categorie', cardsByUid) as Record<string, { limit?: number; populate?: unknown }>
    assert.ok(populate.articles, 'relation articles peuplée')
    assert.equal(populate.articles.limit, 6)
    const nested = populate.articles.populate as Record<string, unknown>
    assert.ok(nested.auteur, 'auteur peuplé au niveau 2')
  })
})

describe('Phase 3 — vues, pages, render', () => {
  it('executeView fusionne query_config + filtres exposés (rejette un filtre non exposé)', async () => {
    const { pres, service, site } = await setup()
    const cat = await service.documents(site.id, 'categorie').create({ data: { nom: 'Patrimoine' } }, actor)
    const art = await service.documents(site.id, 'article').create({ data: { titre: 'A', publie: true }, relations: { categorie: cat.id } }, actor)
    await service.documents(site.id, 'article').publish(art.id, {}, actor)
    const view = await pres.views.upsert(site.id, {
      uid: 'actus', name: 'Actus', entityUid: 'article', cardTemplateUid: 'card-article',
      queryConfig: { sort: 'createdAt:desc', limit: 10 },
      exposedFilters: [{ field: 'publie', type: 'boolean' }],
      displayMode: 'grid',
    })
    const page = await executeView(view, { filters: { publie: true } }, service.documents(site.id, 'article'))
    assert.equal(page.items.length, 1)
    await assert.rejects(
      () => executeView(view, { filters: { titre: { $eq: 'A' } } }, service.documents(site.id, 'article')),
      (err: unknown) => (err as { code: string }).code === 'INVALID_QUERY_FIELD'
    )
  })

  it('matchPath supporte les chemins statiques et paramétrés', () => {
    assert.deepEqual(matchPath('/blog/:slug', '/blog/mon-article'), { slug: 'mon-article' })
    assert.equal(matchPath('/blog/:slug', '/blog'), null)
    assert.deepEqual(matchPath('/', '/'), {})
  })

  it('resolve: page statique, entity_detail, alias 301, ETag/304, sitemap.xml', async () => {
    const { pres, service, app, site } = await setup()
    await seedCards(pres, site.id)
    const cat = await service.documents(site.id, 'categorie').create({ data: { nom: 'Patrimoine' } }, actor)
    const art = await service.documents(site.id, 'article').create({ data: { titre: 'Petite Venise', publie: true }, relations: { categorie: cat.id } }, actor)
    await service.documents(site.id, 'article').publish(art.id, {}, actor)
    await pres.views.upsert(site.id, { uid: 'liste', name: 'Liste', entityUid: 'article', cardTemplateUid: 'card-article', queryConfig: { status: 'published' }, displayMode: 'grid' })
    await pres.pages.upsert(site.id, null, { slug: 'accueil', path: '/', title: 'Accueil', status: 'published', blocks: [{ type: 'view', viewUid: 'liste' }] })
    await pres.pages.upsert(site.id, null, { slug: 'article-detail', path: '/articles/:slug', title: 'Article', pageKind: 'entity_detail', boundEntityUid: 'article', status: 'published' })
    await pres.aliases.create({ siteId: site.id, sourcePath: '/old', targetPath: '/', httpCode: 301 })

    const home = await app.request('/api/v1/render/demo/resolve?path=/')
    assert.equal(home.status, 200)
    const homeJson = (await home.json()) as { page: { id: string }; viewsData: Record<string, { items: DocumentEnvelope[] }>; etag: string }
    assert.ok(homeJson.page.id)
    assert.equal(homeJson.viewsData.liste.items.length, 1)
    const etag = home.headers.get('etag')
    assert.equal(etag, homeJson.etag)
    const notModified = await app.request('/api/v1/render/demo/resolve?path=/', { headers: { 'if-none-match': etag! } })
    assert.equal(notModified.status, 304)

    const detail = await app.request('/api/v1/render/demo/resolve?path=/articles/petite-venise')
    assert.equal(detail.status, 200)
    const detailJson = (await detail.json()) as { entity: DocumentEnvelope | null; routeParams: { slug: string } }
    assert.equal(detailJson.routeParams.slug, 'petite-venise')
    assert.equal(detailJson.entity?.id, art.id)

    const redirect = await app.request('/api/v1/render/demo/resolve?path=/old')
    assert.equal(redirect.status, 301)
    assert.equal(redirect.headers.get('location'), '/')

    const sitemap = await app.request('/api/v1/render/demo/sitemap.xml')
    assert.equal(sitemap.status, 200)
    const xml = await sitemap.text()
    assert.ok(xml.includes('<urlset'))
    assert.ok(xml.includes('https://demo.example/'))
    assert.ok(!xml.includes(':slug'), 'les patterns paramétrés sont exclus du sitemap')
    assert.ok(buildSitemap({ ...site, domain: null }, []).includes('<urlset'))
  })
})
