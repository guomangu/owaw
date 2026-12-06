import { test, expect } from '@playwright/test'
import { API, seedDemo } from '../helpers'

test.beforeAll(async () => {
  await seedDemo()
})

test('parcours 1 — page publique SSR : HTML complet (title, OG, JSON-LD, __rs-data)', async ({ request }) => {
  const res = await request.get(`${API}/s/demo/hello`)
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toContain('text/html')
  const html = await res.text()
  expect(html).toContain('<title>Bonjour</title>')
  expect(html).toContain('name="description"')
  expect(html).toContain('property="og:title"')
  expect(html).toContain('rel="alternate" hreflang="en"')
  expect(html).toContain('application/ld+json')
  expect(html).toContain('id="__rs-data"')
  expect(html).toContain('<h1>Bonjour</h1>')
})

test('parcours 1b — page détail entité : contenu sémantique + JSON-LD Article', async ({ request }) => {
  const res = await request.get(`${API}/s/demo/article/bonjour`)
  expect(res.status()).toBe(200)
  const html = await res.text()
  expect(html).toContain('Bonjour le monde')
  expect(html).toContain('"@type":"Article"')
})
