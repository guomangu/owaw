import { afterEach, describe, expect, it, vi } from 'vitest'
import { cmsMedia } from '../src/cms/api/cms-media-client'
import { cmsDomains } from '../src/cms/api/cms-domains-client'
import { cmsWebhooks } from '../src/cms/api/cms-webhooks-client'
import { cmsCollab } from '../src/cms/api/cms-collaboration-client'
import { cmsExpo } from '../src/cms/api/cms-expo-client'
import { cmsI18n } from '../src/cms/api/cms-i18n-client'

function ok() {
  return Promise.resolve(new Response('{"items":[],"id":"x","url":"u"}', { status: 200 }))
}

describe('clients CMS typés (chemins et méthodes)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('médias : list, transformUrl, focal', async () => {
    const fetchMock = vi.fn().mockImplementation(ok)
    vi.stubGlobal('fetch', fetchMock)
    await cmsMedia.list('demo', undefined, 50)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/cms\/demo\/media\?limit=50$/)
    const url = cmsMedia.transformUrl('demo', 'm1', { preset: 'thumb', w: 80, format: 'png' })
    expect(url).toContain('/api/v1/cms/demo/media/m1/transform?')
    expect(url).toContain('preset=thumb')
    expect(url).toContain('w=80')
    expect(url).toContain('format=png')
    await cmsMedia.setFocal('demo', 'm1', 0.25, 1)
    const [furl, finit] = fetchMock.mock.calls[1]
    expect(furl).toMatch(/\/media\/m1\/focal$/)
    expect(finit?.method).toBe('PATCH')
    expect(JSON.parse(String(finit?.body))).toEqual({ focalX: 0.25, focalY: 1 })
  })

  it('domaines : verify et setPrimary', async () => {
    const fetchMock = vi.fn().mockImplementation(ok)
    vi.stubGlobal('fetch', fetchMock)
    await cmsDomains.verify('demo', 'd1')
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/domains\/d1\/verify$/)
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST')
    await cmsDomains.setPrimary('demo', 'd1')
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/domains\/d1\/primary$/)
  })

  it('webhooks : test et deliveries', async () => {
    const fetchMock = vi.fn().mockImplementation(ok)
    vi.stubGlobal('fetch', fetchMock)
    await cmsWebhooks.test('demo', 'w1')
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/webhooks\/w1\/test$/)
    await cmsWebhooks.deliveries('demo', 'w1')
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/webhooks\/w1\/deliveries$/)
  })

  it('collaboration : lock, transition, diff, restore', async () => {
    const fetchMock = vi.fn().mockImplementation(ok)
    vi.stubGlobal('fetch', fetchMock)
    await cmsCollab.acquireLock('demo', 'article', 'doc1', 30)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/cms\/demo\/article\/doc1\/lock$/)
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ ttlSec: 30 })
    await cmsCollab.transition('demo', 'article', 'doc1', 'in_review')
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/transition$/)
    await cmsCollab.diffRevisions('demo', 'article', 'doc1', 1, 2)
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/revisions\/1\/diff\/2$/)
    await cmsCollab.restoreRevision('demo', 'article', 'doc1', 1, ['titre'])
    expect(JSON.parse(String(fetchMock.mock.calls[3][1]?.body))).toEqual({ fields: ['titre'] })
    await cmsCollab.presence('demo')
    expect(fetchMock.mock.calls[4][0]).toMatch(/\/api\/v1\/collaboration\/demo\/presence$/)
  })

  it('expo : releases + rollback', async () => {
    const fetchMock = vi.fn().mockImplementation(ok)
    vi.stubGlobal('fetch', fetchMock)
    await cmsExpo.publishRelease('demo', 'myapp', { channel: 'production', version: '1.2.0' })
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/expo\/apps\/myapp\/releases$/)
    await cmsExpo.rollbackRelease('demo', 'myapp', 'r9')
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/releases\/r9\/rollback$/)
  })

  it('i18n : translate POST', async () => {
    const fetchMock = vi.fn().mockImplementation(ok)
    vi.stubGlobal('fetch', fetchMock)
    await cmsI18n.translate('demo', 'article', 'doc1', 'en', { titre: 'Hello' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/cms\/demo\/article\/doc1\/translate$/)
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ targetLocale: 'en', translations: { titre: 'Hello' } })
  })
})
