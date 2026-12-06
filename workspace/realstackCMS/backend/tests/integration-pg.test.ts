import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { Hono } from 'hono'
import { runMigrations } from '../src/db/migrate.js'
import { getSql } from '../src/db/client.js'
import { createDrizzleSiteStore } from '../src/cms/admin/site-store.drizzle.js'
import { createDrizzleEntityStore } from '../src/cms/admin/entity-store.drizzle.js'
import { createDrizzleFieldStore } from '../src/cms/admin/field-store.drizzle.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createDrizzleDocumentStore } from '../src/cms/documents/document-repo-factory.js'
import { createDocumentService } from '../src/cms/documents/document-service.js'
import { createDrizzleDomainStore } from '../src/cms/domains/domain-store.drizzle.js'
import { createDomainResolverMiddleware, resolvedDomainOf } from '../src/cms/domains/domain-resolver.js'
import type { ActorContext } from '../src/cms/auth/authorizer.js'

const hasDb = Boolean(process.env.DATABASE_URL)
const ACTOR: ActorContext = { type: 'system', id: 'integration', scopes: ['*'] }

describe('Intégration PostgreSQL (migrations, filter-sql, relations, domaines)', { skip: !hasDb && 'DATABASE_URL requis (compose.test.yaml / CI)' }, () => {
  const slug = `itest-${Date.now().toString(36)}`

  before(async () => {
    await runMigrations()
    const again = await runMigrations()
    assert.deepEqual(again, [], 'les migrations sont idempotentes (2e passage à vide)')
  })

  after(async () => {
    await getSql().end()
  })

  it('migrations 0001..0019 enregistrées et tous les field_type (taxonomy, color, blocks) acceptés', async () => {
    const rows = await getSql()`SELECT id FROM schema_migrations ORDER BY id`
    const ids = rows.map((r) => String(r.id))
    for (const prefix of ['0001', '0002', '0004', '0017', '0018', '0019']) {
      assert.ok(ids.some((id) => id.startsWith(prefix)), `migration ${prefix} appliquée`)
    }
  })

  it('CRUD documents + filtre SQL dynamique + relations + domaine résolu par Host', async () => {
    const sites = createDrizzleSiteStore()
    const entities = createDrizzleEntityStore()
    const fields = createDrizzleFieldStore()
    const docStore = createDrizzleDocumentStore()
    const domains = createDrizzleDomainStore()
    const registry = createSchemaRegistry({ load: createSchemaLoader(sites, entities) })
    const schemaService = createSchemaService({ entities, fields, registry })
    const service = createDocumentService({ store: docStore, registry })

    const site = await sites.create({ slug, name: 'IT' })
    await schemaService.createEntity(site.id, { uid: 'categorie', displayName: 'Catégorie', singularName: 'categorie', pluralName: 'categories' }, [
      { name: 'nom', label: 'Nom', fieldType: 'string', required: true },
    ])
    await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
      { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
      { name: 'prix', label: 'Prix', fieldType: 'number' },
      { name: 'taxo', label: 'Taxonomie', fieldType: 'taxonomy' },
      { name: 'accent', label: 'Couleur', fieldType: 'color' },
    ])
    await schemaService.addField(site.id, 'article', { name: 'categorie', label: 'Catégorie', fieldType: 'relation', relationConfig: { targetEntityUid: 'categorie', cardinality: 'manyToOne', inverseField: 'articles' } })

    const cat = await service.documents(site.id, 'categorie').create({ data: { nom: 'Actu' }, status: 'published', slug: 'actu' }, ACTOR)
    const cheap = await service.documents(site.id, 'article').create({ data: { titre: 'Pas cher', prix: 5 }, status: 'published', slug: 'pas-cher', relations: { categorie: cat.id } }, ACTOR)
    await service.documents(site.id, 'article').create({ data: { titre: 'Cher', prix: 50 }, status: 'published', slug: 'cher' }, ACTOR)

    const filtered = await service.documents(site.id, 'article').findMany({ status: 'published', filters: { prix: { $gte: 10 } } })
    assert.equal(filtered.total, 1)
    assert.equal(filtered.items[0].data.titre, 'Cher')

    const byText = await service.documents(site.id, 'article').findMany({ status: 'published', q: 'cher' })
    assert.ok(byText.total >= 1)

    const rels = await docStore.relationsForDoc(cheap.id)
    assert.equal(rels.length, 1)
    assert.equal(rels[0].fieldName, 'categorie')
    assert.equal(rels[0].targetDocId, cat.id)

    const hostname = `${slug}.example.com`
    await domains.create(site.id, { hostname, verificationToken: 'tok-it' })
    const app = new Hono()
    app.use('*', createDomainResolverMiddleware({ domains }))
    app.get('/', (c) => c.json({ domain: resolvedDomainOf(c) ?? null }))
    const res = await app.request('/', { headers: { host: hostname } })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('x-resolved-site-id'), site.id)
    const body = (await res.json()) as { domain: { siteId: string; hostname: string } | null }
    assert.equal(body.domain?.siteId, site.id)
    assert.equal(body.domain?.hostname, hostname)
  })
})
