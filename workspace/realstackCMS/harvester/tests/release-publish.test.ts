import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { runReleasePublish, type ReleasePublishDeps } from '../src/core/release-publish.js'

function fakeDeps(state: {
  release: { id: string; siteId: string; status: string } | null
  items: { id: string; docRowId: string; snapshot: Record<string, unknown> }[]
  docs: Record<string, { id: string; data: Record<string, unknown>; slug: string | null; status: string; version: number }>
  saved: Record<string, Record<string, unknown>>
}): ReleasePublishDeps & { txCalls: number } {
  const calls = { txCalls: 0 }
  return {
    get txCalls() {
      return calls.txCalls
    },
    findRelease: async () => state.release,
    listItems: async () => state.items,
    findDoc: async (id) => state.docs[id] ?? null,
    savePrevious: async (itemId, snapshot) => {
      state.saved[itemId] = snapshot
    },
    applySnapshot: async (docRowId, snapshot, previous) => {
      const doc = state.docs[docRowId]
      doc.data = (snapshot.data as Record<string, unknown>) ?? previous.data
      doc.slug = (snapshot.slug as string | null) ?? previous.slug
      doc.status = 'published'
      doc.version = previous.version + 1
    },
    setReleasePublished: async () => {
      if (state.release) state.release.status = 'published'
    },
    tx: async <T>(fn: () => Promise<T>) => {
      calls.txCalls += 1
      return fn()
    },
  } as never
}

describe('release-publish (D11, worker harvester)', () => {
  it('publie atomiquement : previous sauvegardé, snapshots appliqués, release publiée, 1 transaction', async () => {
    const state = {
      release: { id: 'r1', siteId: 's1', status: 'scheduled' },
      items: [
        { id: 'i1', docRowId: 'd1', snapshot: { data: { titre: 'v2' }, slug: 'a' } },
        { id: 'i2', docRowId: 'd2', snapshot: { data: { titre: 'w2' }, slug: 'b' } },
      ],
      docs: {
        d1: { id: 'd1', data: { titre: 'v1' }, slug: 'a', status: 'draft', version: 3 },
        d2: { id: 'd2', data: { titre: 'w1' }, slug: 'b', status: 'draft', version: 1 },
      },
      saved: {} as Record<string, Record<string, unknown>>,
    }
    const deps = fakeDeps(state)
    const result = await runReleasePublish(deps, { releaseId: 'r1', siteId: 's1' })
    assert.deepEqual(result.published, ['d1', 'd2'])
    assert.equal(deps.txCalls, 1, 'une seule transaction')
    assert.equal(state.release?.status, 'published')
    assert.equal((state.docs.d1.data as { titre: string }).titre, 'v2')
    assert.equal(state.docs.d1.status, 'published')
    assert.equal(state.docs.d1.version, 4)
    assert.equal((state.saved.i1 as { data: { titre: string } }).data.titre, 'v1', 'previous = état avant publish')
  })

  it('no-op si release déjà publiée, site mismatch ou introuvable', async () => {
    const mk = (release: { id: string; siteId: string; status: string } | null) =>
      fakeDeps({ release, items: [], docs: {}, saved: {} })
    assert.deepEqual(await runReleasePublish(mk({ id: 'r1', siteId: 's1', status: 'published' }), { releaseId: 'r1', siteId: 's1' }), { published: [] })
    assert.deepEqual(await runReleasePublish(mk({ id: 'r1', siteId: 's1', status: 'draft' }), { releaseId: 'r1', siteId: 'autre' }), { published: [] })
    assert.deepEqual(await runReleasePublish(mk(null), { releaseId: 'rX', siteId: 's1' }), { published: [] })
  })
})
