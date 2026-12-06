import { afterEach, describe, expect, it, vi } from 'vitest'
import { cmsGet, cmsSend } from '../src/cms/api/client-base'

describe('client-base CMS', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('cmsGet pose accept: application/json', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"items":[]}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await cmsGet('/api/v1/x')
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/x$/)
    expect(fetchMock.mock.calls[0][1]?.headers.accept).toBe('application/json')
  })

  it('cmsSend sérialise le body, la méthode et le content-type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await cmsSend('POST', '/api/v1/x', { a: 1 })
    const init = fetchMock.mock.calls[0][1]
    expect(init?.method).toBe('POST')
    expect(init?.headers['content-type']).toBe('application/json')
    expect(JSON.parse(String(init?.body))).toEqual({ a: 1 })
  })
})
