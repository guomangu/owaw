import { test, expect } from '@playwright/test'
import { API, seedDemo } from '../helpers'

test.beforeAll(async () => {
  await seedDemo()
})

test('parcours 3 — sitemap.xml hreflang + robots.txt public', async ({ request }) => {
  const sm = await request.get(`${API}/api/v1/render/demo/sitemap.xml`)
  expect(sm.status()).toBe(200)
  const xml = await sm.text()
  expect(xml).toContain('xmlns:xhtml')
  expect(xml).toContain('hreflang="en"')
  expect(xml).toContain('/hello')
  const robots = await request.get(`${API}/api/v1/seo/demo/robots.txt`)
  expect(robots.status()).toBe(200)
  const txt = await robots.text()
  expect(txt).toContain('Disallow: /api/')
  expect(txt).toContain('Sitemap:')
})
