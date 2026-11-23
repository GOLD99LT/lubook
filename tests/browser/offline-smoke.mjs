#!/usr/bin/env node
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serve } from './smoke.mjs'

function parseArgs(argv) {
  const args = { dir: 'dist', app: 'embedded' }
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index]
    if (value === '--dir') args.dir = argv[++index]
    else if (value === '--app') args.app = argv[++index]
    else if (value === '--help') {
      console.log('Usage: node tests/browser/offline-smoke.mjs [--dir dist] [--app embedded]')
      process.exit(0)
    } else {
      throw new Error(`Unknown argument: ${value}`)
    }
  }
  return args
}

function assert(condition, message, failures) {
  if (!condition) failures.push(message)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const root = resolve(args.dir)
  const failures = []
  const { server, origin } = await serve(root, '/')
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const consoleErrors = []
  const pageErrors = []
  const requestFailures = []
  const badResponses = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('requestfailed', (request) => requestFailures.push(`${request.method()} ${request.url()}`))
  page.on('response', (response) => {
    if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`)
  })

  try {
    const response = await page.goto(`${origin}/${args.app}.html`, { waitUntil: 'networkidle' })
    assert(response?.status() === 200, `offline page HTTP ${response?.status()}`, failures)
    assert(await page.locator('#routePanel').count() > 0, 'offline route panel missing', failures)
    assert(await page.locator('#routePanel').isVisible(), 'offline route panel is hidden', failures)
    const task = page.locator('[data-route-task]').first()
    assert(await task.count() > 0, 'offline route task missing', failures)
    if (await task.count() > 0) {
      await task.locator('button').click()
      await page.waitForTimeout(80)
      assert((await task.locator('button').innerText()) === '已尝试', 'offline task attempt did not update', failures)
      const saved = await page.evaluate((appId) => JSON.parse(localStorage.getItem(`lubook.v1.${appId}.learning`) || '{}'), args.app)
      assert(saved.tasks && Object.keys(saved.tasks).length > 0, 'offline task state was not persisted', failures)
      await page.reload({ waitUntil: 'networkidle' })
      assert((await page.locator('[data-route-task]').first().locator('button').innerText()) === '已尝试',
        'offline task attempt did not survive refresh', failures)
    }
  } catch (error) {
    failures.push(error.message)
  } finally {
    await page.close()
    await browser.close()
    await new Promise((resolveServer) => server.close(resolveServer))
  }

  for (const error of consoleErrors) failures.push(`console.error ${error}`)
  for (const error of pageErrors) failures.push(`pageerror ${error}`)
  for (const error of requestFailures) failures.push(`requestfailed ${error}`)
  for (const error of badResponses) failures.push(`response ${error}`)

  if (failures.length > 0) {
    console.error(`Offline browser smoke failed with ${failures.length} issue(s)`)
    for (const failure of failures) console.error(`- ${failure}`)
    process.exitCode = 1
  } else {
    console.log(`Offline browser smoke passed for ${args.app}`)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.stack || error.message)
    process.exitCode = 1
  })
}
