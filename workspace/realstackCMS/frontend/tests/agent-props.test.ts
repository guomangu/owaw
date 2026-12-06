import { describe, expect, it, vi } from 'vitest'
import { agentProps, emitAgentEvent } from '../src/lib/agent-props'

describe('agent-props (Agent-First Web)', () => {
  it('retourne les attributs data-agent-* et aria-busy sur le web', () => {
    expect(agentProps('open-studio', 'home', true)).toEqual({
      'data-agent-action': 'open-studio',
      'data-agent-context': 'home',
      'aria-busy': true,
    })
    expect(agentProps('save-view')).toEqual({ 'data-agent-action': 'save-view' })
  })

  it('émet un CustomEvent factory:action-status avec détail structuré', () => {
    const spy = vi.fn()
    window.addEventListener('factory:action-status', spy)
    emitAgentEvent('create-domain', 'success', 'demo', 'ok')
    window.removeEventListener('factory:action-status', spy)
    expect(spy).toHaveBeenCalledTimes(1)
    const event = spy.mock.calls[0]?.[0] as CustomEvent
    expect(event.detail).toMatchObject({
      action: 'create-domain',
      status: 'success',
      context: 'demo',
      detail: 'ok',
    })
  })
})
