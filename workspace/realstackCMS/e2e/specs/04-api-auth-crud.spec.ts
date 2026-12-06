import { test, expect } from '@playwright/test'
import { API, apiFetch, registerFirstUser, seedDemo } from '../helpers'

test.beforeAll(async () => {
  await registerFirstUser()
  await seedDemo()
})

test('parcours 4 — register/login/me + CRUD document via API (token bootstrap)', async ({ request }) => {
  const login = await request.post(`${API}/api/v1/auth/login`, {
    data: { email: 'e2e@realstack.test', password: 'E2e-Secret-123' },
  })
  expect(login.status()).toBe(200)
  expect(login.headers()['set-cookie']).toContain('rsk_acc_')
  const me = await request.get(`${API}/api/v1/auth/me`, { headers: { cookie: (login.headers()['set-cookie'] ?? '').split(';')[0] } })
  expect(me.status()).toBe(200)

  const created = await apiFetch('/api/v1/cms/demo/article', { method: 'POST', body: JSON.stringify({ data: { titre: 'Doc E2E' }, status: 'draft', slug: 'doc-e2e', locale: 'fr' }) })
  expect(created.status()).toBe(201)
  const doc = (await created.json()) as { id: string }
  const published = await apiFetch(`/api/v1/cms/demo/article/${doc.id}/publish`, { method: 'POST', body: JSON.stringify({}) })
  expect(published.status()).toBe(200)
  const list = await apiFetch('/api/v1/cms/demo/article?status=published&limit=10')
  const page = (await list.json()) as { items: { slug: string }[] }
  expect(page.items.some((i) => i.slug === 'doc-e2e')).toBe(true)
})
