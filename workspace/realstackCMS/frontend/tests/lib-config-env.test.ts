import { afterEach, describe, expect, it } from 'vitest'
import { resolveApiBaseUrl } from '../src/lib/config'

type Win = { __RS_ENV__?: { API_BASE_URL?: string } }

describe('resolveApiBaseUrl — injection runtime web (serve-static.mjs)', () => {
  afterEach(() => {
    delete (window as unknown as Win).__RS_ENV__
  })

  it('préfère window.__RS_ENV__.API_BASE_URL injecté à l’exécution (export statique)', () => {
    ;(window as unknown as Win).__RS_ENV__ = { API_BASE_URL: 'https://api.guuv.fr' }
    expect(resolveApiBaseUrl(undefined, 'web')).toBe('https://api.guuv.fr')
    expect(resolveApiBaseUrl('http://localhost:3004', 'web')).toBe('https://api.guuv.fr')
  })

  it('repli sur EXPO_PUBLIC_API_URL puis sur le défaut localhost:3000', () => {
    expect(resolveApiBaseUrl('http://localhost:3004/', 'web')).toBe('http://localhost:3004')
    expect(resolveApiBaseUrl(undefined, 'web')).toBe('http://localhost:3000')
  })

  it('mappe localhost/127.0.0.1 vers 10.0.2.2 sur émulateur Android', () => {
    expect(resolveApiBaseUrl('http://localhost:3000', 'android')).toBe('http://10.0.2.2:3000')
    expect(resolveApiBaseUrl('http://127.0.0.1:3000', 'android')).toBe('http://10.0.2.2:3000')
  })
})
