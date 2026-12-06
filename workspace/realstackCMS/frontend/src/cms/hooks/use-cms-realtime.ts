import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '@/lib/config';

export interface RealtimeEvent {
  type: string;
  documentId?: string | null;
  entityUid?: string | null;
  occurredAt?: string;
  [key: string]: unknown;
}

/** Événements diffusés sur le canal SSE Live Preview (miroir de PREVIEW_EVENTS backend). */
export const REALTIME_EVENT_TYPES = ['preview.updated', 'document.updated', 'schema.updated', 'presence.changed'] as const;

/**
 * Abonnement SSE Live Preview (`GET /api/v1/realtime/preview?siteSlug=...&token=...`).
 * EventSource reconnecte nativement ; `onEvent` est appelé pour chaque événement nommé.
 */
export function useCmsRealtime(siteSlug: string, onEvent: (event: RealtimeEvent) => void, token?: string): boolean {
  const [connected, setConnected] = useState(false);
  const callbackRef = useRef(onEvent);
  useEffect(() => {
    callbackRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!siteSlug) return;
    const query = `siteSlug=${encodeURIComponent(siteSlug)}${token ? `&token=${encodeURIComponent(token)}` : ''}`;
    const source = new EventSource(`${API_BASE_URL}/api/v1/realtime/preview?${query}`);
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    const removers = REALTIME_EVENT_TYPES.map((type) => {
      const handler = (message: MessageEvent) => {
        try {
          callbackRef.current({ type, ...(JSON.parse(message.data) as Record<string, unknown>) });
        } catch {
          callbackRef.current({ type });
        }
      };
      source.addEventListener(type, handler as EventListener);
      return () => source.removeEventListener(type, handler as EventListener);
    });
    return () => {
      removers.forEach((remove) => remove());
      source.close();
      setConnected(false);
    };
  }, [siteSlug, token]);

  return connected;
}
