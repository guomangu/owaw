import { Platform } from 'react-native';

/**
 * Abstraction de stockage persistant sans secret :
 * localStorage sur Web, m\u00e9moire process sur natif (pas de d\u00e9pendance ajout\u00e9e).
 */
const memory = new Map<string, string>();

export async function storageGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    return localStorage.getItem(key);
  }
  return memory.get(key) ?? null;
}

export async function storageSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(key, value);
    return;
  }
  memory.set(key, value);
}

export async function storageRemove(key: string): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.removeItem(key);
    return;
  }
  memory.delete(key);
}
