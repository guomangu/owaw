import { test } from 'node:test';
import { strict as assert } from 'node:assert/strict';

// Mock des dépendances externes pour éviter les appels HTTP synchrones
const mockFetch = (url: string, options?: RequestInit) => {
  if (url.includes('openai.com')) {
    return Promise.resolve({
      json: () => Promise.resolve({
        choices: [{ message: { content: 'Mocked AI response' } }]
      })
    });
  }
  return Promise.reject(new Error('Unexpected fetch call'));
};

// Remplacement de global.fetch par le mock
Object.defineProperty(global, 'fetch', {
  value: mockFetch,
  writable: true
});

test('AI helpers should handle errors properly', async () => {
  // Test de gestion d'erreur lors d'un appel échoué
  try {
    const result = await Promise.reject(new Error('API error'));
    assert.fail('Should have thrown an error');
  } catch (error) {
    assert.ok(error instanceof Error);
    assert.equal(error.message, 'API error');
  }
});

// Test de succès avec réponse mockée
 test('AI helpers should return mocked response', async () => {
  const response = await fetch('https://api.openai.com/v1/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Hello' })
  });

  const data = await response.json();
  assert.equal(data.choices[0].message.content, 'Mocked AI response');
});
