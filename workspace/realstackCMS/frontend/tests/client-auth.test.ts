import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClientApiError } from '../src/lib/api'
import { cmsGet, idempotencyKey, requestJsonAuth } from '../src/cms/api/client-base'
import { cmsAuth } from '../src/cms/api/cms-auth-client'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

describe('requestJsonAuth (intercepteur 401)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('401 -> refresh -> rejoue la requête une fois (succès)', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        calls.push(url)
        if (url.endsWith('/api/v1/data')) return Promise.resolve(jsonResponse({ error: { code: 'UNAUTHORIZED' } }, 401))
        if (url.endsWith('/api/v1/auth/refresh')) return Promise.resolve(jsonResponse({ ok: true }))
        return Promise.resolve(jsonResponse({ ok: true }))
      })
    )
    // 2e appel de /api/v1/data : succès après refresh
    let dataCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        calls.push(url)
        if (url.endsWith('/api/v1/data')) {
          dataCalls += 1
          return Promise.resolve(dataCalls === 1 ? jsonResponse({ error: { code: 'UNAUTHORIZED' } }, 401) : jsonResponse({ ok: true }))
        }
        return Promise.resolve(jsonResponse({ ok: true }))
      })
    )
    const out = await requestJsonAuth<{ ok: boolean }>('/api/v1/data')
    expect(out).toEqual({ ok: true })
    expect(calls.filter((u) => u.endsWith('/api/v1/auth/refresh'))).toHaveLength(1)
    expect(dataCalls).toBe(2)
  })

  it('refresh en échec -> SESSION_EXPIRED', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) =>
        Promise.resolve(url.endsWith('/api/v1/auth/refresh') ? jsonResponse({ error: { code: 'REFRESH_INVALID' } }, 401) : jsonResponse({ error: { code: 'UNAUTHORIZED' } }, 401))
      )
    )
    const err = await requestJsonAuth('/api/v1/data').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ClientApiError)
    expect(err).toMatchObject({ status: 401, code: 'SESSION_EXPIRED' })
  })

  it('les routes /api/v1/auth/* ne déclenchent pas de refresh (anti-boucle)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: { code: 'INVALID_CREDENTIALS' } }, 401))
    vi.stubGlobal('fetch', fetchMock)
    const err = await cmsGet('/api/v1/auth/me').catch((e: unknown) => e)
    expect(err).toMatchObject({ code: 'INVALID_CREDENTIALS' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('idempotencyKey est unique et non vide', () => {
    expect(idempotencyKey()).not.toBe(idempotencyKey())
  })
})

describe('cmsAuth', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('login POSTe email/password sur /api/v1/auth/login', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ user: { id: 'u1' }, accessToken: 'a' }))
    vi.stubGlobal('fetch', fetchMock)
    await cmsAuth.login('a@b.c', 'secret123')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/v1\/auth\/login$/)
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'a@b.c', password: 'secret123' })
  })

  it('status expose l’ouverture de l’inscription du 1er admin et l’état OIDC', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ hasUsers: false, registrationOpen: true, oidcConfigured: false }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(cmsAuth.status()).resolves.toEqual({ hasUsers: false, registrationOpen: true, oidcConfigured: false })
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/auth\/status$/)
  })

  it('session renvoie 200 non authentifié sans déclencher de refresh', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ authenticated: false, user: null }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(cmsAuth.session()).resolves.toEqual({ authenticated: false, user: null })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
