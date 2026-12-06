import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { ClientApiError } from '../src/lib/api'
import { useCmsQuery } from '../src/cms/hooks/use-cms-query'

describe('useCmsQuery — errorCode', () => {
  afterEach(() => cleanup())

  it('expose errorCode=SESSION_EXPIRED quand le fetcher lève une ClientApiError 401', async () => {
    const fetcher = () => Promise.reject(new ClientApiError(401, 'SESSION_EXPIRED', 'Session expirée, reconnexion requise.'))
    const { result } = renderHook(() => useCmsQuery(fetcher, `test:${crypto.randomUUID()}`))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBe('Session expirée, reconnexion requise.')
    expect(result.current.errorCode).toBe('SESSION_EXPIRED')
    expect(result.current.data).toBeNull()
  })

  it('errorCode à null en cas de succès', async () => {
    const fetcher = () => Promise.resolve({ items: [] as unknown[] })
    const { result } = renderHook(() => useCmsQuery(fetcher, `test:${crypto.randomUUID()}`))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBeNull()
    expect(result.current.errorCode).toBeNull()
    expect(result.current.data).toEqual({ items: [] })
  })

  it('errorCode à null pour une erreur non-API (réseau)', async () => {
    const fetcher = () => Promise.reject(new TypeError('fetch failed'))
    const { result } = renderHook(() => useCmsQuery(fetcher, `test:${crypto.randomUUID()}`))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBe('fetch failed')
    expect(result.current.errorCode).toBeNull()
  })
})
