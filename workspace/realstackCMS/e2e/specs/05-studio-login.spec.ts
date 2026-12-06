import { test, expect } from '@playwright/test'
import { registerFirstUser, seedDemo, trackPageErrors } from '../helpers'

test.beforeAll(async () => {
  await registerFirstUser()
  await seedDemo()
})

test('parcours 5 — login Studio via l’UI puis arrivée sur le Studio', async ({ page }) => {
  const pageErrors = trackPageErrors(page)
  await page.goto('/login')
  const input = page.getByPlaceholder('vous@exemple.com')
  await expect(input).toBeVisible({ timeout: 20_000 })
  await input.fill('e2e@realstack.test')
  await page.getByPlaceholder('••••••••').fill('E2e-Secret-123')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/studio/, { timeout: 20_000 })
  expect(pageErrors, `pageerror détectées sur /login→/studio : ${pageErrors.join(' | ')}`).toEqual([])
})
