import assert from 'node:assert/strict'
import test from 'node:test'

test('learning route contract has a browser-safe package export', async () => {
  const module = await import('@lubook/content-core/learning-routes')
  assert.equal(typeof module.validateLearningRoute, 'function')
  assert.equal(module.ROUTE_SCHEMA_VERSION, 1)
})
