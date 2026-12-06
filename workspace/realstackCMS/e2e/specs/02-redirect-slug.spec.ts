import { test, expect } from '@playwright/test'
import { API, TOKEN, apiFetch, seedDemo } from '../helpers'

test.beforeAll(async () => {
  await seedDemo()
})

test('parcours 2 — redirection 301 déclarée + 301 auto sur changement de slug publié', async ({ request }) => {
  const created = await apiFetch('/api/v1/admin/sites/demo/redirects', { method: 'POST', body: JSON.stringify({ sourcePath: '/old', targetPath: '/hello', statusCode: 301 }) })
  expect(created.status()).toBe(201)
  const res = await request.get(`${API}/s/demo/old`, { maxRedirects: 0 })
  expect(res.status()).toBe(301)
  expect(res.headers()['location']).toBe('/s/demo/hello')

  // Changement de slug d'un document publié → 301 auto vers la nouvelle URL
  const docRes = await apiFetch('/api/v1/cms/demo/article/bonjour')
  const doc = (await docRes.json()) as { id: string }
  const patch = await apiFetch(`/api/v1/cms/demo/article/${doc.id}`, { method: 'PATCH', body: JSON.stringify({ slug: 'bonjour-2' }) })
  expect(patch.status()).toBe(200)
  const oldUrl = await request.get(`${API}/s/demo/article/bonjour`, { maxRedirects: 0 })
  expect(oldUrl.status()).toBe(301)
  expect(oldUrl.headers()['location']).toBe('/s/demo/article/bonjour-2')
  void TOKEN
})
