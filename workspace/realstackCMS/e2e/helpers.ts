// Helpers E2E : seeding via l'API admin (token bootstrap) contre le backend.
import type { Page } from '@playwright/test'

/** Collecte les pageerror (ex. React #418 hydratation) pour assertion en fin de test. */
export function trackPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  return errors
}
export const API = process.env.E2E_API_URL ?? 'http://127.0.0.1:3000'
export const TOKEN = process.env.E2E_BOOTSTRAP_TOKEN ?? 'e2e-token'

/** Réponse fetch enveloppée façon Playwright (`status()` méthode, pas propriété). */
export interface ApiResult {
  status: () => number
  ok: boolean
  json: () => Promise<unknown>
  text: () => Promise<string>
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<ApiResult> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', ...(init.headers as Record<string, string> ?? {}) },
  })
  return { status: () => res.status, ok: res.ok, json: () => res.json(), text: () => res.text() }
}

/** Seed idempotent : site demo (fr/en), entité article, pages /hello (fr+en) + /article/:slug, doc publié. */
export async function seedDemo(): Promise<void> {
  await apiFetch('/api/v1/admin/sites', { method: 'POST', body: JSON.stringify({ slug: 'demo', name: 'Démo', defaultLocale: 'fr', locales: ['fr', 'en'] }) })
  await apiFetch('/api/v1/admin/sites/demo/entity-types', {
    method: 'POST',
    body: JSON.stringify({ uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles', fields: [{ name: 'titre', label: 'Titre', fieldType: 'string', required: true }] }),
  })
  await apiFetch('/api/v1/admin/sites/demo/pages', { method: 'POST', body: JSON.stringify({ slug: 'hello', path: '/hello', title: 'Bonjour', status: 'published', locale: 'fr' }) })
  await apiFetch('/api/v1/admin/sites/demo/pages', { method: 'POST', body: JSON.stringify({ slug: 'hello', path: '/hello', title: 'Hello', status: 'published', locale: 'en' }) })
  await apiFetch('/api/v1/admin/sites/demo/pages', {
    method: 'POST',
    body: JSON.stringify({ slug: 'article', path: '/article/:slug', title: 'Article', pageKind: 'entity_detail', boundEntityUid: 'article', status: 'published', locale: 'fr' }),
  })
  await apiFetch('/api/v1/cms/demo/article', { method: 'POST', body: JSON.stringify({ data: { titre: 'Bonjour le monde' }, status: 'published', slug: 'bonjour', locale: 'fr' }) })
  // idempotent : garantit le statut published même si la création a été devancée (409 slug)
  const doc = await apiFetch('/api/v1/cms/demo/article/bonjour?status=all')
  const docJson = (await doc.json()) as { id?: string }
  if (docJson.id) await apiFetch(`/api/v1/cms/demo/article/${docJson.id}/publish`, { method: 'POST', body: JSON.stringify({}) })
}

export async function registerFirstUser(email = 'e2e@realstack.test', password = 'E2e-Secret-123'): Promise<void> {
  await fetch(`${API}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, displayName: 'E2E' }),
  })
}
