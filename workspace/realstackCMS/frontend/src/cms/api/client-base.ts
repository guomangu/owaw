import { API_BASE_URL } from '@/lib/config';
import { ClientApiError, requestJson } from '@/lib/api';

let refreshing: Promise<boolean> | null = null;

/** Événement web émis quand la session est définitivement expirée (refresh impossible). */
export const SESSION_EXPIRED_EVENT = 'rs:session-expired';

function notifySessionExpired(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }
}

/**
 * requestJson avec gestion de session : sur 401, tente un POST /api/v1/auth/refresh
 * (cookies HttpOnly same-origin) puis rejoue la requête une fois ; sinon SESSION_EXPIRED.
 * Les routes /api/v1/auth/* ne déclenchent jamais de refresh (anti-boucle).
 */
export async function requestJsonAuth<T>(path: string, init: RequestInit = {}, timeoutMs = 8_000): Promise<T> {
  try {
    return await requestJson<T>(path, init, timeoutMs);
  } catch (error) {
    if (!(error instanceof ClientApiError) || error.status !== 401 || path.startsWith('/api/v1/auth/')) throw error;
    refreshing ??= requestJson<unknown>('/api/v1/auth/refresh', { method: 'POST' }, timeoutMs)
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
    if (!(await refreshing)) {
      notifySessionExpired();
      throw new ClientApiError(401, 'SESSION_EXPIRED', 'Session expirée, reconnexion requise.');
    }
    return requestJson<T>(path, init, timeoutMs);
  }
}

/** Helpers HTTP CMS au-dessus de requestJsonAuth (timeout 8 s, AbortController). */
export function cmsGet<T>(path: string, signal?: AbortSignal, init?: RequestInit): Promise<T> {
  return requestJsonAuth<T>(path, { ...init, signal, headers: { accept: 'application/json', ...init?.headers } });
}

export function cmsSend<T>(method: string, path: string, body?: unknown, signal?: AbortSignal, headers?: Record<string, string>): Promise<T> {
  return requestJsonAuth<T>(path, {
    method,
    signal,
    headers: { 'content-type': 'application/json', accept: 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** Clé d'idempotence pour la file de mutations hors-ligne (use-offline-queue). */
export function idempotencyKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export { API_BASE_URL };
