import assert from 'node:assert/strict'
import test from 'node:test'
import { validateLearningRoute, validateRouteReferences } from '../src/learning-routes.ts'

const route = {
  schemaVersion: 1,
  routeId: 'r',
  appId: 'embedded',
  title: 'r', description: 'r', audience: 'r', version: '1',
  nodes: [{
    id: 'n', title: 'n', kind: 'concept', chapterIds: ['basics/a.md'], prerequisiteIds: [], outcomes: ['o'], estimatedMinutes: 1,
    tasks: [{ id: 't', title: 't', kind: 'guided-lab', outcomes: ['o'], evidence: [{ id: 'e', level: 'static', description: 'd', expectedArtifacts: [] }] }]
  }]
}

test('route references must resolve against content and examples', () => {
  const parsed = validateLearningRoute(route)
  assert.doesNotThrow(() => validateRouteReferences(parsed, new Set(['basics/a.md']), new Set()))
  assert.throws(() => validateRouteReferences(parsed, new Set(['basics/b.md']), new Set()), /chapter reference/)
})
