import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { chunkText, deindexDocument, indexDocument, type IndexerDeps } from '../src/core/embedding-indexer.js'
import { runEmbeddingJob } from '../src/workers/embedding-indexer.worker.js'
import { cosine, mockEmbed } from '../src/core/embed-mock.js'

interface FakeDoc {
  id: string
  siteId: string
  entityUid: string
  status: string
  data: Record<string, unknown>
  searchText: string | null
}

function fakeDeps(doc: FakeDoc | null) {
  const upserted: { docRowId: string; chunk: string; embedding: number[] }[] = []
  const deleted: string[] = []
  const deps: IndexerDeps = {
    embed: async (texts) => texts.map((t) => mockEmbed(t, 16)),
    upsertChunk: async (input) => void upserted.push(input),
    deleteForDoc: async (docRowId) => void deleted.push(docRowId),
    findDoc: async () => doc,
  }
  return { deps, upserted, deleted }
}

const DOC: FakeDoc = { id: 'doc-1', siteId: 'site-1', entityUid: 'article', status: 'published', data: { titre: 'Château' }, searchText: 'visite château chambord jardins' }

describe('embed-mock', () => {
  it('déterministe, normé, cosinus(v,v) = 1', () => {
    const v = mockEmbed('château visite', 32)
    assert.deepEqual(v, mockEmbed('château visite', 32))
    assert.ok(Math.abs(cosine(v, v) - 1) < 1e-9)
    assert.ok(cosine(mockEmbed('château visite', 32), mockEmbed('château fort', 32)) > cosine(mockEmbed('château visite', 32), mockEmbed('jardin hiver', 32)))
  })
})

describe('chunkText', () => {
  it('découpe par mots selon la taille, texte court inchangé', () => {
    assert.deepEqual(chunkText('hello world', 5), ['hello', 'world'])
    assert.deepEqual(chunkText('petit', 800), ['petit'])
    const long = chunkText('un deux trois quatre cinq six sept huit', 12)
    assert.ok(long.length > 1)
    assert.ok(long.every((c) => c.length <= 12 + 4), 'chunks bornés')
  })
})

describe('indexDocument / deindexDocument', () => {
  it('indexe les chunks d’un document publié (delete puis upsert)', async () => {
    const { deps, upserted, deleted } = fakeDeps(DOC)
    const res = await indexDocument(deps, { siteId: 'site-1', docRowId: 'doc-1', entityUid: 'article' })
    assert.equal(res.chunks, upserted.length)
    assert.ok(upserted.length >= 1)
    assert.deepEqual(deleted, ['doc-1'], 'réindexation = suppression préalable')
    assert.ok(upserted.every((u) => u.embedding.length === 16))
  })

  it('ignore un brouillon ou un site incohérent', async () => {
    const draft = fakeDeps({ ...DOC, status: 'draft' })
    assert.deepEqual(await indexDocument(draft.deps, { siteId: 'site-1', docRowId: 'doc-1', entityUid: 'article' }), { chunks: 0 })
    assert.equal(draft.upserted.length, 0)
    const wrongSite = fakeDeps(DOC)
    assert.deepEqual(await indexDocument(wrongSite.deps, { siteId: 'autre', docRowId: 'doc-1', entityUid: 'article' }), { chunks: 0 })
    const missing = fakeDeps(null)
    assert.deepEqual(await indexDocument(missing.deps, { siteId: 'site-1', docRowId: 'x', entityUid: 'article' }), { chunks: 0 })
  })

  it('deindexDocument supprime les chunks du document', async () => {
    const { deps, deleted } = fakeDeps(DOC)
    await deindexDocument(deps, { docRowId: 'doc-1' })
    assert.deepEqual(deleted, ['doc-1'])
  })
})

describe('runEmbeddingJob (worker cms-embedding-index)', () => {
  it('dispatch index / deindex selon le nom du job', async () => {
    const { deps, upserted, deleted } = fakeDeps(DOC)
    const indexed = await runEmbeddingJob(deps, { name: 'index', data: { action: 'index', siteId: 'site-1', docRowId: 'doc-1', entityUid: 'article' } })
    assert.ok((indexed.chunks ?? 0) >= 1)
    assert.ok(upserted.length >= 1)
    await runEmbeddingJob(deps, { name: 'deindex', data: { action: 'deindex', docRowId: 'doc-1' } })
    assert.deepEqual(deleted, ['doc-1', 'doc-1'])
  })
})
