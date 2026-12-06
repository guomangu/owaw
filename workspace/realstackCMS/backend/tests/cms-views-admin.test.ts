import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryPresentationStores } from './helpers/memory-presentation-stores.js'

async function setup() {
  const stores = createMemoryStores()
  const pres = createMemoryPresentationStores()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const site = await stores.sites.create({ slug: 'guuv', name: 'Guuv', domain: 'guuv.example' })
  await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
  ])
  const app = createApp({
    presentation: { sites: stores.sites, cards: pres.cards, views: pres.views, pages: pres.pages, registry },
  })
  return { app, site }
}

const post = (app: ReturnType<typeof createApp>, path: string, body: unknown) =>
  app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

describe('POST /api/v1/admin/sites/:slug/views — payload Studio (régression 400)', () => {
  it("accepte cardTemplateUid: '' (aucune carte liée) — payload exact de l'écran Vues", async () => {
    const { app } = await setup()
    const res = await post(app, '/api/v1/admin/sites/guuv/views', {
      uid: 'view-abc123',
      name: 'Liste de Article',
      entityUid: 'article',
      queryConfig: { filters: { field: 'titre', op: '$eq', value: '' }, sort: '', limit: 20 },
      displayMode: 'grid',
      cardTemplateUid: '',
    })
    assert.equal(res.status, 201)
    const body = (await res.json()) as { uid: string; cardTemplateUid: string }
    assert.equal(body.uid, 'view-abc123')
    assert.equal(body.cardTemplateUid, '')
  })

  it('accepte un cardTemplateUid valide (slug de carte)', async () => {
    const { app } = await setup()
    const res = await post(app, '/api/v1/admin/sites/guuv/views', {
      uid: 'view-avec-carte',
      name: 'Liste avec carte',
      entityUid: 'article',
      cardTemplateUid: 'card-article',
    })
    assert.equal(res.status, 201)
  })

  it('rejette toujours un cardTemplateUid invalide (400 VALIDATION_ERROR)', async () => {
    const { app } = await setup()
    const res = await post(app, '/api/v1/admin/sites/guuv/views', {
      uid: 'view-bad',
      name: 'Liste invalide',
      entityUid: 'article',
      cardTemplateUid: 'INVALID_UID!',
    })
    assert.equal(res.status, 400)
    const body = (await res.json()) as { error: { code: string } }
    assert.equal(body.error.code, 'VALIDATION_ERROR')
  })
})
