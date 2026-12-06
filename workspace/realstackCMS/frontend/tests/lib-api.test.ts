import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClientApiError, requestJson } from '../src/lib/api'
import { resolveApiBaseUrl } from '../src/lib/config'

describe('requestJson', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('renvoie le corps JSON et pose accept: application/json', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const out = await requestJson<{ ok: boolean }>('/x')
    expect(out).toEqual({ ok: true })
    expect(fetchMock.mock.calls[0][1]?.headers.accept).toBe('application/json')
    // cookies de session cross-origin (Studio → API sur un autre port/domaine)
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('include')
  })

  it('mappe une erreur API sur ClientApiError (status + code)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ error: { code: 'FORBIDDEN', message: 'non' } }), { status: 403 }))))
    const err = await requestJson('/x').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ClientApiError)
    expect(err).toMatchObject({ status: 403, code: 'FORBIDDEN' })
  })

  it('réseau coupé -> NETWORK_ERROR status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))
    await expect(requestJson('/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})

describe('resolveApiBaseUrl', () => {
  it('mappe localhost -> 10.0.2.2 sur Android, conserve sinon', () => {
    expect(resolveApiBaseUrl('http://localhost:3000', 'android')).toBe('http://10.0.2.2:3000')
    expect(resolveApiBaseUrl('http://127.0.0.1:3000/', 'android')).toBe('http://10.0.2.2:3000')
    expect(resolveApiBaseUrl('http://localhost:3000/', 'web')).toBe('http://localhost:3000')
    expect(resolveApiBaseUrl(undefined, 'ios')).toBe('http://localhost:3000')
  })
})
