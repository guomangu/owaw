import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { REALTIME_EVENT_TYPES, useCmsRealtime, type RealtimeEvent } from '../src/cms/hooks/use-cms-realtime'

class FakeEventSource {
  static instances: FakeEventSource[] = []
  url: string
  onopen: (() => void) | null = null
  onerror: (() => void) | null = null
  listeners = new Map<string, EventListener[]>()
  closed = false
  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }
  addEventListener(type: string, handler: EventListener) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), handler])
  }
  removeEventListener(type: string, handler: EventListener) {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((h) => h !== handler))
  }
  close() {
    this.closed = true
  }
  emit(type: string, data: unknown) {
    for (const handler of this.listeners.get(type) ?? []) handler({ data: JSON.stringify(data) } as MessageEvent)
  }
}

describe('useCmsRealtime (SSE Live Preview)', () => {
  afterEach(() => {
    FakeEventSource.instances = []
    vi.unstubAllGlobals()
  })

  it('ouvre un EventSource sur /api/v1/realtime/preview et relaie les événements nommés', () => {
    vi.stubGlobal('EventSource', FakeEventSource as unknown as typeof EventSource)
    const events: RealtimeEvent[] = []
    const { result, unmount } = renderHook(() => useCmsRealtime('demo', (e) => events.push(e), 'tok'))
    const es = FakeEventSource.instances[0]
    expect(es.url).toContain('/api/v1/realtime/preview?')
    expect(es.url).toContain('siteSlug=demo')
    expect(es.url).toContain('token=tok')
    for (const type of REALTIME_EVENT_TYPES) expect(es.listeners.has(type)).toBe(true)
    act(() => {
      es.onopen?.()
    })
    expect(result.current).toBe(true)
    act(() => {
      es.emit('document.updated', { documentId: 'd1', entityUid: 'article' })
    })
    expect(events).toEqual([{ type: 'document.updated', documentId: 'd1', entityUid: 'article' }])
    unmount()
    expect(es.closed).toBe(true)
  })
})
