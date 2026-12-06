import { test } from 'node:test'
import * as assert from 'node:assert/strict'
import { calculateBackoffDelay, classifyHttpStatus, shouldRetry } from '../src/core/job-backoff.js'

test('calculateBackoffDelay - backoff exponentiel avec jitter deterministe et plafond final', () => {
  const config = { random: () => 0.5 }
  assert.equal(calculateBackoffDelay(1, config), 30_000)
  assert.equal(calculateBackoffDelay(2, config), 60_000)
  assert.equal(calculateBackoffDelay(3, config), 120_000)

  // Le jitter varie de +/- 10%; il ne garantit pas que deux tirages successifs doublent.
  assert.equal(calculateBackoffDelay(3, { random: () => 0 }), 108_000)
  assert.equal(calculateBackoffDelay(3, { random: () => 1 }), 132_000)

  // Le plafond s'applique apres le jitter, y compris au tirage maximal.
  assert.equal(calculateBackoffDelay(9, { random: () => 1 }), 15 * 60_000)
  assert.equal(calculateBackoffDelay(0, config), 0)
})

test('classifyHttpStatus - classification HTTP', () => {
  // 4xx permanent
  assert.equal(classifyHttpStatus(400), 'permanent')
  assert.equal(classifyHttpStatus(404), 'permanent')
  assert.equal(classifyHttpStatus(429), 'retryable') // 429 est retryable
  
  // 5xx retryable
  assert.equal(classifyHttpStatus(500), 'retryable')
  assert.equal(classifyHttpStatus(503), 'retryable')
  
  // Autres codes
  assert.equal(classifyHttpStatus(200), 'fatal')
  assert.equal(classifyHttpStatus(301), 'fatal')
})

test('shouldRetry - détermine si un job doit être retenté', () => {
  // Retryable status
  assert.ok(shouldRetry(new Error(), 500))
  assert.ok(shouldRetry(new Error(), 429))
  
  // Permanent status
  assert.ok(!shouldRetry(new Error(), 400))
  assert.ok(!shouldRetry(new Error(), 404))
  
  // No status
  assert.ok(!shouldRetry(new Error()))
})
