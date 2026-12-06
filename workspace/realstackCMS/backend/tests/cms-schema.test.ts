import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { validateDocumentData } from '../src/cms/registry/zod-compiler.js'
import { UID_REGEX } from '../src/cms/registry/registry.types.js'
import { createMemoryStores } from './helpers/memory-stores.js'

function setup() {
  const stores = createMemoryStores()
  const loader = createSchemaLoader(stores.sites, stores.entities)
  const registry = createSchemaRegistry({ load: loader })
  const service = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const app = createApp({
    adminSites: { sites: stores.sites },
    adminSchema: { sites: stores.sites, service },
  })
  return { stores, registry, service, app }
}

describe('Phase 1 — admin sites & schema (routes HTTP)', () => {
  it('crée un site puis 3 entités reliées avec champ inverse auto (categorie.articles)', async () => {
    const { app } = setup()
    const post = (path: string, body: unknown) =>
      app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

    const siteRes = await post('/api/v1/admin/sites', { slug: 'demo', name: 'Site Démo' })
    assert.equal(siteRes.status, 201)
    const site = (await siteRes.json()) as { id: string; slug: string }
    assert.equal(site.slug, 'demo')

    const catRes = await post('/api/v1/admin/sites/demo/entity-types', {
      uid: 'categorie', displayName: 'Catégorie', singularName: 'catégorie', pluralName: 'catégories',
      fields: [{ name: 'nom', label: 'Nom', fieldType: 'string', required: true }],
    })
    assert.equal(catRes.status, 201)
    await post('/api/v1/admin/sites/demo/entity-types', {
      uid: 'auteur', displayName: 'Auteur', singularName: 'auteur', pluralName: 'auteurs',
      fields: [{ name: 'nom', label: 'Nom', fieldType: 'string', required: true }],
    })
    const artRes = await post('/api/v1/admin/sites/demo/entity-types', {
      uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles',
      fields: [
        { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
        { name: 'publie', label: 'Publié', fieldType: 'boolean' },
        { name: 'lieu', label: 'Lieu', fieldType: 'geo_point' },
      ],
    })
    assert.equal(artRes.status, 201)

    const relRes = await post('/api/v1/admin/sites/demo/entity-types/article/fields', {
      name: 'categorie', label: 'Catégorie', fieldType: 'relation',
      relationConfig: { targetEntityUid: 'categorie', cardinality: 'manyToOne', inverseField: 'articles', onDelete: 'unlink' },
    })
    assert.equal(relRes.status, 201)
    const rel = (await relRes.json()) as { field: { name: string }; inverseField?: { name: string; relationConfig: { cardinality: string } } }
    assert.equal(rel.field.name, 'categorie')
    assert.equal(rel.inverseField?.name, 'articles')
    assert.equal(rel.inverseField?.relationConfig.cardinality, 'oneToMany')

    const catDetail = await app.request('/api/v1/admin/sites/demo/entity-types/categorie')
    const cat = (await catDetail.json()) as { fields: { name: string }[] }
    assert.ok(cat.fields.some((f) => f.name === 'articles'), 'champ inverse articles présent sur categorie')

    const badUid = await post('/api/v1/admin/sites/demo/entity-types', {
      uid: 'Invalide_UID', displayName: 'x', singularName: 'x', pluralName: 'x',
    })
    assert.equal(badUid.status, 400)
  })
})

describe('Phase 1 — compilation Zod dynamique', () => {
  it('accepte un payload valide, rejette champ requis manquant, geo hors bornes, uid invalide', async () => {
    const { stores, registry, service } = setup()
    const site = await stores.sites.create({ slug: 'zod', name: 'Zod' })
    await service.createEntity(site.id, {
      uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles',
    }, [
      { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
      { name: 'prix', label: 'Prix', fieldType: 'number', validationRules: { min: 0, max: 10000 } },
      { name: 'lieu', label: 'Lieu', fieldType: 'geo_point' },
      { name: 'etiquette', label: 'Étiquette', fieldType: 'enum', validationRules: { options: [{ value: 'a' }, { value: 'b' }] } },
    ])
    const entity = await registry.entity(site.id, 'article')

    const ok = validateDocumentData(entity, { titre: 'Hello', prix: 12.5, lieu: { lat: 48.85, lng: 2.35 }, etiquette: 'a' })
    assert.equal(ok.success, true)

    const missing = validateDocumentData(entity, { prix: 1 })
    assert.equal(missing.success, false)
    assert.ok(missing.errors.some((e) => e.path === 'titre'))

    const badGeo = validateDocumentData(entity, { titre: 'x', lieu: { lat: 91, lng: 0 } })
    assert.equal(badGeo.success, false)

    const badEnum = validateDocumentData(entity, { titre: 'x', etiquette: 'zzz' })
    assert.equal(badEnum.success, false)

    assert.equal(UID_REGEX.test('article'), true)
    assert.equal(UID_REGEX.test('9bad'), false)
  })

  it('invalide le cache SchemaRegistry après ajout d\u2019un champ', async () => {
    const { stores, registry, service } = setup()
    const site = await stores.sites.create({ slug: 'cache', name: 'Cache' })
    await service.createEntity(site.id, { uid: 'page', displayName: 'Page', singularName: 'page', pluralName: 'pages' }, [])
    const before = await registry.entity(site.id, 'page')
    assert.equal(before.fields.length, 0)
    await service.addField(site.id, 'page', { name: 'corps', label: 'Corps', fieldType: 'text' })
    const after = await registry.entity(site.id, 'page')
    assert.equal(after.fields.length, 1)
    assert.equal(after.fields[0].name, 'corps')
  })
})
