import test from 'node:test'
import assert from 'node:assert/strict'
import { appBase, normalizeBase, validateLearningFixture } from './smoke.mjs'

test('browser contract normalizes deployment bases', () => {
  assert.equal(normalizeBase('/lubook'), '/lubook/')
  assert.equal(normalizeBase(''), '/')
  assert.equal(appBase('/lubook/', { slug: 'embedded', base: 'slug' }), '/lubook/embedded/')
  assert.equal(appBase('/', { slug: 'portal', base: 'root' }), '/')
})

test('learning roundtrip fixture has the required import envelope', () => {
  const fixture = validateLearningFixture({
    schemaVersion: 1,
    appId: 'hardware',
    readingStatus: {},
    tasks: {},
    progress: { 'basics/voltage-current-power.md': 'done' },
    favorites: { 'basics/voltage-current-power.md': true },
    notes: { 'basics/voltage-current-power.md': { text: 'ok', updatedAt: '2026-11-24T00:00:00.000Z' } }
  })
  assert.equal(fixture.appId, 'hardware')
  assert.equal(fixture.progress['basics/voltage-current-power.md'], 'done')
})
