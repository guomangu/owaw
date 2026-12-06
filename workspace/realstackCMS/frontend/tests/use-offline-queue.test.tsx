import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useOfflineQueue } from '../src/cms/hooks/use-offline-queue'

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
}

describe('useOfflineQueue (couche 4)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('enqueue dédoublonne par Idempotency-Key et flush envoie la mutation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useOfflineQueue())
    await act(async () => {
      await result.current.enqueue({ id: 'm1', method: 'POST', path: '/api/v1/x', body: { a: 1 }, idempotencyKey: 'key-1' })
      await result.current.enqueue({ id: 'm1b', method: 'POST', path: '/api/v1/x', body: { a: 1 }, idempotencyKey: 'key-1' })
    })
    await settle()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const init = fetchMock.mock.calls[0][1]
    expect(init?.headers['Idempotency-Key']).toBe('key-1')
    expect(init?.method).toBe('POST')
    expect(result.current.pending).toBe(0)
  })

  it('409 -> conflit enregistré et job retiré de la file', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 409 })))
    const { result } = renderHook(() => useOfflineQueue())
    await act(async () => {
      await result.current.enqueue({ id: 'm2', method: 'PATCH', path: '/api/v1/y', body: {}, idempotencyKey: 'key-2' })
    })
    await settle()
    expect(result.current.conflicts).toContain('key-2')
    expect(result.current.pending).toBe(0)
  })
})
