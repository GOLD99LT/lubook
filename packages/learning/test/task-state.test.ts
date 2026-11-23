import assert from 'node:assert/strict'
import test from 'node:test'
import { createLearningRepository } from '../src/index.ts'

class MemoryStorage implements Storage {
  private values = new Map<string, string>()
  get length() { return this.values.size }
  clear() { this.values.clear() }
  getItem(key: string) { return this.values.get(key) ?? null }
  key(index: number) { return Array.from(this.values.keys())[index] ?? null }
  removeItem(key: string) { this.values.delete(key) }
  setItem(key: string, value: string) { this.values.set(key, value) }
}

test('learning repository stores reading and task evidence state', () => {
  const storage = new MemoryStorage()
  const repository = createLearningRepository({ appId: 'embedded', totalChapters: 1, knownIds: ['basics/gpio.md'], storage })
  assert.equal(repository.setReadingStatus('basics/gpio.md', 'attempted').ok, true)
  assert.equal(repository.setTask('basics/gpio.md', 'gpio-build', { status: 'verified', attempts: 2, verifiedAt: '2026-11-24T00:00:00.000Z', evidenceRef: 'build-report', evidence: { level: 'build', command: 'cmake --build build', artifacts: ['build/firmware.elf'] } }).ok, true)
  const chapter = repository.getChapter('basics/gpio.md')
  assert.equal(chapter.readingStatus, 'verified')
  assert.equal(chapter.tasks?.['gpio-build']?.attempts, 2)
  assert.equal(chapter.tasks?.['gpio-build']?.evidence?.level, 'build')
  const exported = repository.export()
  assert.equal(exported.readingStatus?.['basics/gpio.md'], 'verified')
  assert.equal(exported.tasks?.['basics/gpio.md']?.['gpio-build']?.status, 'verified')
})

test('legacy chapter progress migrates to reading status', () => {
  const storage = new MemoryStorage()
  storage.setItem('lubook.v1.embedded.learning', JSON.stringify({ schemaVersion: 1, appId: 'embedded', progress: { 'basics/gpio.md': 'done' }, favorites: {}, notes: {} }))
  const repository = createLearningRepository({ appId: 'embedded', totalChapters: 1, knownIds: ['basics/gpio.md'], storage })
  assert.equal(repository.getChapter('basics/gpio.md').readingStatus, 'read')
})
