import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createDocumentService } from '../src/cms/documents/document-service.js'
import { createMemoryTagCache } from '../src/cms/cache/tag-cache.js'
import { clampLimit, parseSort } from '../src/cms/documents/sort-pagination.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import type { ActorContext, DocumentEnvelope } from '../src/cms/documents/document.types.js'

const actor: ActorContext = { type: 'user', id: 'tester', scopes: ['*'] }

async function setup() {
  const stores = createMemoryStores()
  const docStore = createMemoryDocStore()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const service0 = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const tagCache = createMemoryTagCache()
  const service = createDocumentService({ store: docStore, registry, tagCache })
  const app = createApp({ documents: { sites: stores.sites, service } })

  const site = await stores.sites.create({ slug: 'demo', name: 'Démo' })
  await service0.createEntity(site.id, { uid: 'categorie', displayName: 'Catégorie', singularName: 'catégorie', pluralName: 'catégories' }, [
    { name: 'nom', label: 'Nom', fieldType: 'string', required: true },
  ])
  await service0.createEntity(site.id, { uid: 'auteur', displayName: 'Auteur', singularName: 'auteur', pluralName: 'auteurs' }, [
    { name: 'nom', label: 'Nom', fieldType: 'string', required: true },
  ])
  await service0.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
    { name: 'publie', label: 'Publié', fieldType: 'boolean' },
    { name: 'prix', label: 'Prix', fieldType: 'number' },
    { name: 'lieu', label: 'Lieu', fieldType: 'geo_point' },
  ])
  await service0.addField(site.id, 'article', { name: 'categorie', label: 'Catégorie', fieldType: 'relation', relationConfig: { targetEntityUid: 'categorie', cardinality: 'manyToOne', inverseField: 'articles' } })
  await service0.addField(site.id, 'article', { name: 'auteur', label: 'Auteur', fieldType: 'relation', relationConfig: { targetEntityUid: 'auteur', cardinality: 'manyToOne', inverseField: 'articles' } })
  // entit\u00e9s cycliques a <-> b pour le test anti-cycle
  await service0.createEntity(site.id, { uid: 'a', displayName: 'A', singularName: 'a', pluralName: 'as' }, [{ name: 'nom', label: 'Nom', fieldType: 'string' }])
  await service0.createEntity(site.id, { uid: 'b', displayName: 'B', singularName: 'b', pluralName: 'bs' }, [{ name: 'nom', label: 'Nom', fieldType: 'string' }])
  await service0.addField(site.id, 'a', { name: 'b', label: 'B', fieldType: 'relation', relationConfig: { targetEntityUid: 'b', cardinality: 'manyToMany', inverseField: 'a' } })
  return { stores, docStore, registry, service, app, site }
}

async function seedArticles(service: ReturnType<typeof createDocumentService>, siteId: string) {
  const docs = service.documents(siteId, 'article')
  const cat = await service.documents(siteId, 'categorie').create({ data: { nom: 'Patrimoine' } }, actor)
  const cat2 = await service.documents(siteId, 'categorie').create({ data: { nom: 'Culture' } }, actor)
  const auteur = await service.documents(siteId, 'auteur').create({ data: { nom: 'Alice Martin' } }, actor)
  const a1 = await docs.create(
    { data: { titre: 'Petite Venise', publie: true, prix: 10, lieu: { lat: 48.0742, lng: 7.3585, label: 'Colmar' } }, relations: { categorie: cat.id, auteur: auteur.id } },
    actor
  )
  const a2 = await docs.create(
    { data: { titre: 'Vignoble', publie: false, prix: 25, lieu: { lat: 48.2, lng: 7.5 } }, relations: { categorie: cat2.id, auteur: auteur.id } },
    actor
  )
  await docs.publish(a1.id, {}, actor)
  await docs.publish(a2.id, {}, actor)
  return { cat, cat2, auteur, a1, a2 }
}

describe('Phase 2 — Document Service Engine', () => {
  it('reproduit la requ\u00eate Strapi findMany avec filtres, tri, limit et populate', async () => {
    const { service, site } = await setup()
    const { a1 } = await seedArticles(service, site.id)
    const docs = service.documents(site.id, 'article')
    const page = await docs.findMany({
      filters: { publie: true },
      sort: 'createdAt:desc',
      limit: 10,
      populate: ['auteur', 'categorie'],
    })
    assert.equal(page.items.length, 1)
    assert.equal(page.items[0].id, a1.id)
    const rel = page.items[0].relations as Record<string, DocumentEnvelope>
    assert.equal((rel.auteur.data as { nom: string }).nom, 'Alice Martin')
    assert.equal((rel.categorie.data as { nom: string }).nom, 'Patrimoine')
  })

  it('filtres compos\u00e9s $or + filtre sur relation imbriqu\u00e9e', async () => {
    const { service, site } = await setup()
    await seedArticles(service, site.id)
    const docs = service.documents(site.id, 'article')
    const orPage = await docs.findMany({ filters: { $or: [{ prix: { $gte: 20 } }, { publie: { $eq: true } }] }, status: 'all' })
    assert.equal(orPage.items.length, 2)
    const nested = await docs.findMany({ filters: { categorie: { nom: { $eq: 'Patrimoine' } } }, status: 'all' })
    assert.equal(nested.items.length, 1)
    assert.equal((nested.items[0].data as { titre: string }).titre, 'Petite Venise')
  })

  it('filtre g\u00e9ospatial $near (filtre) + param near (tri par distance, ordre lng,lat)', async () => {
    const { service, site } = await setup()
    await seedArticles(service, site.id)
    const docs = service.documents(site.id, 'article')
    const filtered = await docs.findMany({ filters: { lieu: { $near: { lat: 48.08, lng: 7.36, radiusKm: 25 } } }, status: 'all' })
    assert.equal(filtered.items.length, 2)
    const near = await docs.findMany({ near: { lat: 48.08, lng: 7.36, radiusKm: 25 }, status: 'all' })
    assert.equal(near.items.length, 2)
    assert.equal((near.items[0].data as { titre: string }).titre, 'Petite Venise')
  })

  it('populate profond 3 niveaux + anti-cycle _circularRef sur graphe A<->B', async () => {
    const { service, site } = await setup()
    const { cat, a1 } = await seedArticles(service, site.id)
    const cats = service.documents(site.id, 'categorie')
    const deep = await cats.findMany({ populate: { articles: { populate: ['auteur'] } }, status: 'all' })
    const catEnv = deep.items.find((i) => i.id === cat.id)!
    const articles = catEnv.relations.articles as DocumentEnvelope[]
    assert.ok(Array.isArray(articles) && articles.length >= 1)
    const withAuteur = articles.find((a) => a.id === a1.id)!
    assert.equal((withAuteur.relations.auteur as DocumentEnvelope).data.nom, 'Alice Martin')

    const aDocs = service.documents(site.id, 'a')
    const bDocs = service.documents(site.id, 'b')
    const aDoc = await aDocs.create({ data: { nom: 'A1' } }, actor)
    const bDoc = await bDocs.create({ data: { nom: 'B1' } }, actor)
    await aDocs.update(aDoc.id, { relations: { b: bDoc.id } }, actor)
    const cyc = await aDocs.findMany({ populate: { b: { populate: ['a'] } }, status: 'all' })
    const bEnv = (cyc.items[0].relations as Record<string, DocumentEnvelope>).b as DocumentEnvelope[]
    const back = (bEnv[0].relations.a as DocumentEnvelope[])[0]
    assert.equal(back._circularRef, true)
    assert.equal(back.id, aDoc.id)
  })

  it('plafonne limit 999 \u00e0 200 et rejette un champ de filtre inconnu (400 INVALID_QUERY_FIELD)', async () => {
    const { service, app, site } = await setup()
    await seedArticles(service, site.id)
    assert.equal(clampLimit(999), 200)
    const docs = service.documents(site.id, 'article')
    const page = await docs.findMany({ limit: 999, status: 'all' })
    assert.equal(page.limit, 200)
    const bad = await app.request(`/api/v1/cms/demo/article?filters=${encodeURIComponent(JSON.stringify({ champ_inconnu: 1 }))}`)
    assert.equal(bad.status, 400)
    const body = (await bad.json()) as { error: { code: string } }
    assert.equal(body.error.code, 'INVALID_QUERY_FIELD')
  })

  it('tri : accepte "-champ" (desc), "champ" (asc) et "champ:dir" (regression 400 sur "-age")', async () => {
    const { service, app, site } = await setup()
    await seedArticles(service, site.id)
    assert.deepEqual(parseSort('-age'), [{ field: 'age', dir: 'desc' }])
    assert.deepEqual(parseSort('prix'), [{ field: 'prix', dir: 'asc' }])
    assert.deepEqual(parseSort('+prix'), [{ field: 'prix', dir: 'asc' }])
    assert.deepEqual(parseSort(['prix:asc', '-createdAt']), [
      { field: 'prix', dir: 'asc' },
      { field: 'createdAt', dir: 'desc' },
    ])
    assert.deepEqual(parseSort(undefined), [{ field: 'createdAt', dir: 'desc' }])
    const docs = service.documents(site.id, 'article')
    const desc = await docs.findMany({ sort: '-prix', status: 'all' })
    assert.deepEqual(desc.items.map((i) => (i.data as { prix: number }).prix), [25, 10])
    const asc = await docs.findMany({ sort: 'prix', status: 'all' })
    assert.deepEqual(asc.items.map((i) => (i.data as { prix: number }).prix), [10, 25])
    const viaApi = await app.request('/api/v1/cms/demo/article/query', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sort: '-prix', status: 'all' }),
    })
    assert.equal(viaApi.status, 200)
    const body = (await viaApi.json()) as { items: { data: { prix: number } }[] }
    assert.deepEqual(body.items.map((i) => i.data.prix), [25, 10])
  })

  it('r\u00e9vision immuable + rollback v1 + soft-delete via l\u2019API REST', async () => {
    const { service, app, site } = await setup()
    const docs = service.documents(site.id, 'article')
    const created = await docs.create({ data: { titre: 'V1', publie: false } }, actor)
    await docs.update(created.id, { data: { titre: 'V2' } }, actor)
    const revisions = await docs.listRevisions(created.id)
    assert.equal(revisions.length, 2)
    const rolled = await docs.rollbackRevision(created.id, 1, actor)
    assert.equal((rolled.data as { titre: string }).titre, 'V1')
    assert.equal(rolled.version, 3)

    const del = await app.request(`/api/v1/cms/demo/article/${created.id}`, { method: 'DELETE' })
    assert.equal(del.status, 200)
    const gone = await docs.findOne(created.id, { status: 'all' })
    assert.equal(gone, null)
    const listRes = await app.request('/api/v1/cms/demo/article?status=all')
    assert.equal(listRes.status, 200)
  })
})
