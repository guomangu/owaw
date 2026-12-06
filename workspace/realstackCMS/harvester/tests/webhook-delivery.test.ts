import { test } from 'node:test'
import * as assert from 'node:assert/strict'
import { runWebhookDelivery, retryDelayMs } from '../src/core/webhook-delivery.js'

// Mock pour les tests
const mockDeps = {
  findWebhook: async () => ({ id: 'hook1', url: 'http://example.com/webhook', secret: 'secret', enabled: true, headersJson: {} }),
  recordDelivery: async () => {},
  fetchImpl: async () => new Response('OK', { status: 200 }),
  enqueueRetry: async () => {},
  recordDlq: async () => {}
}

const mockPayload = {
  webhookId: 'hook1',
  event: { type: 'document.created', siteId: 'site1' },
  attempt: 1
}


test('retryDelayMs - backoff exponentiel', () => {
  assert.equal(retryDelayMs(1), 30_000)
  assert.equal(retryDelayMs(2), 60_000)
  assert.equal(retryDelayMs(3), 120_000)
  assert.equal(retryDelayMs(4), 240_000)
  assert.equal(retryDelayMs(5), 480_000) // Plafonné à 15 min
})

test('runWebhookDelivery - DLQ immédiate pour 4xx permanent', async () => {
  const deps = {
    ...mockDeps,
    findWebhook: async () => ({ id: 'hook1', url: 'http://example.com/webhook', secret: 'secret', enabled: true, headersJson: {} }),
    recordDelivery: async () => {},
    fetchImpl: async () => new Response('Not Found', { status: 404 }),
    recordDlq: async (input) => {
      assert.equal(input.eventType, 'document.created')
      assert.equal(input.lastError, 'HTTP 404')
    }
  }
  
  await runWebhookDelivery(deps, mockPayload)
})

test('runWebhookDelivery - erreur réseau non HTTP', async () => {
  const deps = {
    ...mockDeps,
    fetchImpl: async () => { throw new Error('Network error') },
    recordDlq: async (input) => {
      assert.equal(input.eventType, 'document.created')
      assert.equal(input.lastError, 'Network error')
    }
  }
  
  await runWebhookDelivery(deps, mockPayload)
})

test('runWebhookDelivery - enqueueRetry undefined', async () => {
  const deps = {
    ...mockDeps,
    enqueueRetry: undefined,
    fetchImpl: async () => new Response('Not Found', { status: 500 }),
    recordDlq: async (input) => {
      assert.equal(input.eventType, 'document.created')
      assert.equal(input.lastError, 'HTTP 500')
    }
  }
  
  await runWebhookDelivery(deps, mockPayload)
})