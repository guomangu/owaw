import { API_BASE_URL } from './config';

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  checks: { database: 'ok' | 'down'; redis: 'ok' | 'down' };
  timestamp: string;
}

export class ClientApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ClientApiError';
  }
}

export async function requestJson<T>(path: string, init: RequestInit = {}, timeoutMs = 8_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = init.signal;
  const onAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      // Cookies de session (HttpOnly) indispensables en cross-origin (guuv.fr → api.guuv.fr,
      // ou localhost:8081 → localhost:3000) : sans 'include', le navigateur ne les envoie pas.
      credentials: 'include',
      headers: { accept: 'application/json', ...init.headers },
    });
    const body = (await response.json().catch(() => null)) as
      | { error?: { code?: string; message?: string } }
      | null;
    if (!response.ok) {
      throw new ClientApiError(
        response.status,
        body?.error?.code ?? 'HTTP_ERROR',
        body?.error?.message ?? `Erreur serveur (${response.status}).`
      );
    }
    return body as T;
  } catch (error) {
    if (error instanceof ClientApiError) throw error;
    if (controller.signal.aborted && externalSignal?.aborted) throw error;
    throw new ClientApiError(0, 'NETWORK_ERROR', 'Serveur inaccessible. Vérifiez la connexion.');
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onAbort);
  }
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/health', { signal });
}

