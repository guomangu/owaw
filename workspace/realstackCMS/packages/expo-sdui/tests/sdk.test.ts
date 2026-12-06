import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createSduiClient } from '../src/client.js'
import { createSduiRegistry } from '../src/registry.js'
import { collectSources, toViewModel, visibleFor } from '../src/view-model.js'
import { formatRsSource, parseRsSource } from '../src/visual-edit.js'
import type { SduiNode } from '../src/types.js'

describe('expo-sdui — visual-edit protocol', () => {
  it('format/parse data-rs-source', () => {
    assert.equal(formatRsSource({ entityUid: 'article', docId: 'd1', field: 'titre', locale: 'fr' }), 'article:d1:titre:fr')
    assert.deepEqual(parseRsSource('article:d1:titre:fr'), { entityUid: 'article', docId: 'd1', field: 'titre', locale: 'fr' })
    assert.equal(parseRsSource('bad'), null)
  })
})

describe('expo-sdui — view-model', () => {
  const tree: SduiNode = {
    type: 'Screen',
    props: { title: 'A' },
    children: [
      { type: 'HeroCard', props: { title: 'Hi' }, platforms: ['ios'] },
      { type: 'DetailBlock', props: { entityUid: 'article', 'data-rs-source': 'article:d1::fr' }, platforms: ['ios', 'android'] },
      { type: 'RichTextBlock', props: { field: 'contenu', 'data-rs-source': 'article:d1:contenu:fr' } },
      { type: 'ListView', props: { items: [] }, platforms: ['android'] },
    ],
  }

  it('filtre les plateformes et extrait les sources', () => {
    const ios = toViewModel(tree, ['ios'])!
    assert.equal(ios.children.length, 3, 'ListView android exclu sur ios')
    assert.deepEqual(collectSources(tree).map(formatRsSource), ['article:d1::fr', 'article:d1:contenu:fr'])
    const android = toViewModel(tree, ['android'])!
    assert.equal(android.children.length, 3, 'HeroCard ios exclu sur android')
    assert.equal(visibleFor(undefined, ['ios']), true)
    assert.equal(visibleFor(['web'], ['ios']), false)
  })
})

describe('expo-sdui — registry', () => {
  it('register/resolve/has + knownTypes inclut les défauts', () => {
    const registry = createSduiRegistry()
    const fake = (() => null) as never
    registry.register('Custom', fake)
    assert.equal(registry.resolve({ type: 'Custom', props: {} }), fake)
    assert.equal(registry.resolve({ type: 'Inconnu', props: {} }), null)
    assert.ok(registry.has('Custom'))
    assert.ok(registry.knownTypes().includes('HeroCard'))
  })
})

describe('expo-sdui — client SDUI', () => {
  it('getPage construit l’URL target=expo + sourceMap et propage les headers', async () => {
    let seen: { url: string; headers: Record<string, string> } | null = null
    const client = createSduiClient({
      baseUrl: 'http://api.test/',
      previewToken: 'tok',
      fetchImpl: (async (url: string | URL, init?: RequestInit) => {
        seen = { url: String(url), headers: (init?.headers ?? {}) as Record<string, string> }
        return new Response(JSON.stringify({ type: 'Screen', props: {} }), { status: 200 })
      }) as typeof fetch,
    })
    const screen = await client.getPage('demo', '/article/a', { platforms: ['ios'], sourceMap: true })
    assert.equal(screen.type, 'Screen')
    assert.ok(seen!.url.startsWith('http://api.test/api/v1/render/demo/resolve?'))
    assert.ok(seen!.url.includes('target=expo'))
    assert.ok(seen!.url.includes('sourceMap=1'))
    assert.ok(seen!.url.includes('platforms=ios'))
    assert.equal(seen!.headers['x-preview-token'], 'tok')
  })

  it('erreur HTTP avec status', async () => {
    const client = createSduiClient({ baseUrl: 'http://api.test', fetchImpl: (async () => new Response('nope', { status: 401 })) as typeof fetch })
    await assert.rejects(client.getPage('demo', '/'), (err: Error & { status?: number }) => err.status === 401)
  })
})
