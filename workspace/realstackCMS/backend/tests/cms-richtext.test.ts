import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ApiError } from '../src/lib/errors.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createDocumentService } from '../src/cms/documents/document-service.js'
import { createMemoryTagCache } from '../src/cms/cache/tag-cache.js'
import { createEventBus } from '../src/cms/events/event-bus.js'
import { extractRichtextRefs, validateRichtextAst } from '../src/cms/richtext/richtext-validate.js'
import { richtextToSdui } from '../src/cms/expo/sdui-richtext.js'
import type { ActorContext } from '../src/cms/auth/authorizer.js'
import type { RichtextDoc } from '../src/cms/richtext/richtext.types.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'

const ACTOR: ActorContext = { type: 'ai', id: 'mcp', scopes: ['*'] }

const DOC_OK: RichtextDoc = {
  type: 'doc',
  version: 1,
  nodes: [
    { type: 'heading', level: 2, children: [{ type: 'text', text: 'Titre', marks: ['bold'] }] },
    { type: 'paragraph', children: [{ type: 'text', text: 'Voir ' }, { type: 'text', text: 'ce doc', marks: ['link'] }] },
    { type: 'list', ordered: false, items: [[{ type: 'text', text: 'item 1' }]] },
    { type: 'image', mediaId: '123e4567-e89b-42d3-a456-426614174000', alt: 'schéma' },
  ],
}

describe('Phase 3 lot 3.2 — Rich-Text AST (D09)', () => {
  it('validateRichtextAst : doc valide, marques/niveaux/refs contrôlés', () => {
    assert.equal(validateRichtextAst(DOC_OK).success, true)
    assert.equal(validateRichtextAst({ type: 'doc', version: 1, nodes: [{ type: 'heading', level: 9, children: [] }] }).success, false)
    assert.equal(validateRichtextAst({ type: 'doc', version: 1, nodes: [{ type: 'paragraph', children: [{ type: 'text', text: 'x', marks: ['rainbow'] }] }] }).success, false)
    assert.equal(validateRichtextAst({ type: 'doc', version: 1, nodes: [{ type: 'image', mediaId: 'nope' }] }).success, false)
    assert.equal(validateRichtextAst({ type: 'doc', version: 1, nodes: [{ type: 'video' }] }).success, false)
    assert.equal(validateRichtextAst('du html brut').success, false)
  })

  it('extractRichtextRefs : docRef interne + mediaId image', () => {
    const doc: RichtextDoc = { type: 'doc', version: 1, nodes: [{ type: 'link', href: '/article/x', docRef: { entityUid: 'article', documentId: 'd1' }, children: [{ type: 'text', text: 'lien' }] }, { type: 'image', mediaId: '123e4567-e89b-42d3-a456-426614174000' }] }
    const refs = extractRichtextRefs(doc)
    assert.deepEqual(refs.docRefs, [{ entityUid: 'article', documentId: 'd1' }])
    assert.equal(refs.mediaIds.length, 1)
    assert.deepEqual(extractRichtextRefs('pas un doc'), { docRefs: [], mediaIds: [] })
  })

  it('richtextToSdui : AST → nœud SDUI RichTextBlock, sinon null', () => {
    const node = richtextToSdui('corps', DOC_OK)
    assert.equal(node?.type, 'RichTextBlock')
    assert.equal((node?.props as { ast: RichtextDoc }).ast.nodes.length, 4)
    assert.equal(richtextToSdui('corps', 'texte brut'), null)
  })

  it('service documents : AST valide accepté, AST invalide et lien mort rejetés', async () => {
    const stores = createMemoryStores()
    const docStore = createMemoryDocStore()
    const events = createEventBus()
    const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
    const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
    const service = createDocumentService({ store: docStore, registry, tagCache: createMemoryTagCache(), events, siteResolver: (id) => stores.sites.findById(id) })
    const site = await stores.sites.create({ slug: 'demo', name: 'Démo' })
    await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
      { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
      { name: 'corps', label: 'Corps', fieldType: 'richtext', required: false },
    ])
    const target = await service.documents(site.id, 'article').create({ data: { titre: 'Cible' }, status: 'published', slug: 'cible' }, ACTOR)
    const withLink: RichtextDoc = { type: 'doc', version: 1, nodes: [{ type: 'link', href: '/article/cible', docRef: { entityUid: 'article', documentId: target.id }, children: [{ type: 'text', text: 'voir' }] }] }
    const ok = await service.documents(site.id, 'article').create({ data: { titre: 'A', corps: withLink }, status: 'draft', slug: 'a' }, ACTOR)
    assert.ok(ok.id)
    await assert.rejects(
      service.documents(site.id, 'article').create({ data: { titre: 'B', corps: { ...DOC_OK, nodes: [{ type: 'link', href: '/x', docRef: { entityUid: 'article', documentId: 'inexistant' }, children: [{ type: 'text', text: 'mort' }] }] } }, status: 'draft', slug: 'b' }, ACTOR),
      (e) => e instanceof ApiError && e.code === 'RICHTEXT_DEAD_LINK'
    )
    await assert.rejects(
      service.documents(site.id, 'article').create({ data: { titre: 'C', corps: 'html brut <b>x</b>' }, status: 'draft', slug: 'c' }, ACTOR),
      (e) => e instanceof ApiError && e.code === 'VALIDATION_ERROR'
    )
  })
})
