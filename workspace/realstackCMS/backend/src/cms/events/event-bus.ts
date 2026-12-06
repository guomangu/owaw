import type { CmsPluginEvent } from '../plugins/plugin.types.js'

export const CMS_EVENT_TYPES = [
  'document.created',
  'document.updated',
  'document.published',
  'document.unpublished',
  'document.deleted',
  'document.translated',
  'document.transitioned',
  'schema.updated',
  'blueprint.applied',
  'domain.verified',
  'expo.release.published',
  'preview.updated',
  'presence.changed',
  'webhook.test',
] as const

export interface CmsEvent extends CmsPluginEvent {
  type: string
  occurredAt: string
}

export type EventHandler = (event: CmsEvent) => void | Promise<void>

export interface EventBus {
  on: (type: string, handler: EventHandler) => () => void
  emit: (event: Omit<CmsEvent, 'occurredAt'> & { occurredAt?: string }) => Promise<CmsEvent>
  handlerCount: (type: string) => number
}

/**
 * Bus d'événements typé : handlers chaînés (wildcard `*` supporté), erreurs journalisées
 * sans jamais casser l'émetteur (pas de catch silencieux).
 */
export function createEventBus(): EventBus {
  const handlers = new Map<string, Set<EventHandler>>()
  return {
    on: (type, handler) => {
      const set = handlers.get(type) ?? new Set<EventHandler>()
      set.add(handler)
      handlers.set(type, set)
      return () => {
        set.delete(handler)
      }
    },
    emit: async (event) => {
      const full: CmsEvent = { occurredAt: new Date().toISOString(), ...event }
      const all = [...(handlers.get(full.type) ?? []), ...(handlers.get('*') ?? [])]
      for (const handler of all) {
        try {
          await handler(full)
        } catch (error) {
          console.error(`[event-bus] handler "${full.type}" :`, error)
        }
      }
      return full
    },
    handlerCount: (type) => (handlers.get(type)?.size ?? 0) + (handlers.get('*')?.size ?? 0),
  }
}
