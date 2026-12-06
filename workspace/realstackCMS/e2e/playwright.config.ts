import { defineConfig } from '@playwright/test'

// E2E CI-only : backend sur E2E_API_URL (défaut :3000), SPA statique sur E2E_BASE_URL (défaut :8081).
// En cas d'échec, test-results/ contient error-context.md + capture + trace (uploadés en artifact CI).
export default defineConfig({
  testDir: './specs',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:8081',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
})
