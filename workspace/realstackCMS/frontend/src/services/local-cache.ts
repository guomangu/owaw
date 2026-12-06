import { Platform } from 'react-native';

import { storageGet, storageRemove, storageSet } from './storage-adapter';

/** Couche 2 : cache local persistant (cl\u00e9s cms:cache:*, jamais de secrets). */
const PREFIX = 'cms:cache:';
const memoryLayer = new Map<string, { value: unknown; expiresAt: number }>();

export async function cacheGet<T>(key: string): Promise<T | null> {
  const mem = memoryLayer.get(key);
  if (mem && mem.expiresAt > Date.now()) return mem.value as T;
  const raw = await storageGet(PREFIX + key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { value: T; expiresAt: number };
    if (parsed.expiresAt > Date.now()) {
      memoryLayer.set(key, parsed);
      return parsed.value;
    }
    await storageRemove(PREFIX + key);
  } catch {
    await storageRemove(PREFIX + key).catch(() => {});
  }
  return null;
}

export async function cacheSet<T>(key: string, value: T, ttlSec = 300): Promise<void> {
  const entry = { value, expiresAt: Date.now() + ttlSec * 1000 };
  memoryLayer.set(key, entry);
  await storageSet(PREFIX + key, JSON.stringify(entry)).catch(() => {});
}

export async function cacheInvalidate(match: string): Promise<void> {
  for (const key of [...memoryLayer.keys()]) {
    if (key.includes(match)) memoryLayer.delete(key);
  }
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    for (const storageKey of Object.keys(localStorage)) {
      if (storageKey.startsWith(PREFIX) && storageKey.slice(PREFIX.length).includes(match)) {
        localStorage.removeItem(storageKey)
      }
    }
  }
}

/** Cl\u00e9 d\u00e9terministe pour une requ\u00eate CMS. */
export function cacheKey(...parts: unknown[]): string {
  return JSON.stringify(parts);
}
