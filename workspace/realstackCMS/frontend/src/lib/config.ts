import { Platform } from 'react-native';

const DEFAULT_API_URL = 'http://localhost:3000';

/**
 * Env injecté à l'exécution sur web statique par scripts/serve-static.mjs
 * (RS_API_BASE_URL) : l'export statique n'inline PAS EXPO_PUBLIC_API_URL, donc le
 * serveur injecte <script>window.__RS_ENV__=...</script> dans le HTML servi.
 */
function injectedApiUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { __RS_ENV__?: { API_BASE_URL?: string } }
  return w.__RS_ENV__?.API_BASE_URL
}

/**
 * Résout l'URL de l'API : injection runtime (web) > EXPO_PUBLIC_API_URL > défaut.
 * Sur émulateur Android, localhost désigne l'émulateur : on le mappe vers 10.0.2.2.
 */
export function resolveApiBaseUrl(
  rawUrl = process.env.EXPO_PUBLIC_API_URL,
  os = Platform.OS
): string {
  const base = (injectedApiUrl()?.trim() || rawUrl?.trim() || DEFAULT_API_URL).replace(/\/+$/, '');
  if (os === 'android') {
    return base.replace(/^http:\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/, 'http://10.0.2.2');
  }
  return base;
}

export const API_BASE_URL = resolveApiBaseUrl();
