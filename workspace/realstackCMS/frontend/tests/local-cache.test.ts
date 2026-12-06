import { describe, expect, it } from 'vitest'
import { cacheGet, cacheInvalidate, cacheKey, cacheSet } from '../src/services/local-cache'

describe('local-cache (couche 2)', () => {
  it('set/get avec TTL valide', async () => {
    await cacheSet('k1', { a: 1 }, 60)
    expect(await cacheGet('k1')).toEqual({ a: 1 })
  })

  it('entrée expirée -> null', async () => {
    await cacheSet('old', 'x', -1)
    expect(await cacheGet('old')).toBeNull()
  })

  it('cacheInvalidate ne supprime que les clés correspondantes', async () => {
    await cacheSet('site:1', 1, 60)
    await cacheSet('doc:1', 2, 60)
    await cacheInvalidate('site:')
    expect(await cacheGet('site:1')).toBeNull()
    expect(await cacheGet('doc:1')).toBe(2)
  })

  it('cacheKey est déterministe', () => {
    expect(cacheKey('a', 1, { b: 2 })).toBe(cacheKey('a', 1, { b: 2 }))
  })
})
