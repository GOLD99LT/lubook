#!/usr/bin/env node
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync, createReadStream } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const repoRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2'
}

export function validateLearningFixture(value) {
  if (!value || value.schemaVersion !== 1 || typeof value.appId !== 'string') {
    throw new Error('learning fixture must contain schemaVersion=1 and appId')
  }
  if (!value.progress || !value.favorites || !value.notes) {
    throw new Error('learning fixture must contain progress, favorites and notes')
  }
  return value
}

function parseArgs(argv) {
  const args = { dir: '.bundle', base: '/', learningFixture: null }
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index]
    if (value === '--dir') args.dir = argv[++index]
    else if (value === '--base') args.base = argv[++index]
    else if (value === '--learning-fixture') args.learningFixture = argv[++index]
    else if (value === '--help') {
      console.log('Usage: node tests/browser/smoke.mjs [--dir .bundle] [--base /] [--learning-fixture fixture.json]')
      process.exit(0)
    } else {
      throw new Error(`Unknown argument: ${value}`)
    }
  }
  return args
}

export function appBase(base, app) {
  return app.base === 'root' ? base : `${base}${app.slug}/`
}

export function normalizeBase(value) {
  let base = value || '/'
  if (!base.startsWith('/')) base = `/${base}`
  if (!base.endsWith('/')) base += '/'
  return base
}

function resolveRequest(root, pathname, base) {
  let relative = decodeURIComponent(pathname)
  if (base !== '/' && relative.startsWith(base)) relative = relative.slice(base.length)
  relative = relative.replace(/^\/+/, '')
  const candidate = normalize(join(root, relative))
  const rootWithSep = root.endsWith(sep) ? root : `${root}${sep}`
  if (candidate !== root && !candidate.startsWith(rootWithSep)) return null

  const options = [candidate]
  if (relative.endsWith('/')) options.unshift(join(candidate, 'index.html'))
  else if (!extname(candidate)) {
    options.unshift(`${candidate}.html`)
    options.unshift(join(candidate, 'index.html'))
  }
  return options.find((path) => existsSync(path) && statSync(path).isFile()) || null
}

export function serve(root, base) {
  const server = createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname
    const file = resolveRequest(root, pathname, base)
    if (!file) {
      response.statusCode = 404
      response.end('Not found')
      return
    }
    response.setHeader('Content-Type', mimeTypes[extname(file).toLowerCase()] || 'application/octet-stream')
    createReadStream(file).pipe(response)
  })
  return new Promise((resolveServer) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      resolveServer({ server, origin: `http://127.0.0.1:${address.port}` })
    })
  })
}

function assert(condition, message, failures) {
  if (!condition) failures.push(message)
}

async function visit(browser, url, label, failures, checks = {}, setupPage) {
  const page = await browser.newPage({ viewport: checks.viewport || { width: 1440, height: 1000 } })
  const consoleErrors = []
  const pageErrors = []
  const requestFailures = []
  const badResponses = []
  const appWarnings = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
    if (message.type() === 'warning' && message.text().startsWith('[lubook/')) appWarnings.push(message.text())
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('requestfailed', (request) => requestFailures.push(`${request.method()} ${request.url()} ${request.failure()?.errorText || 'request failed'}`))
  page.on('response', (response) => {
    if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`)
  })
  let response
  try {
    response = await page.goto(url, { waitUntil: 'networkidle' })
    if (setupPage) {
      await setupPage(page)
      response = await page.reload({ waitUntil: 'networkidle' })
    }
    await page.waitForTimeout(250)
    const status = response?.status() || 0
    assert(status === 200, `${label}: HTTP ${status} at ${url}`, failures)
    if (checks.selector) {
      assert(await page.locator(checks.selector).count() > 0,
        `${label}: missing selector ${checks.selector}`, failures)
    }
    if (checks.formula) {
      const formulaCount = await page.locator('.katex').count()
      assert(formulaCount > 0, `${label}: no rendered KaTeX formula`, failures)
    }
    const katexErrors = await page.locator('.katex-error').count()
    assert(katexErrors === 0, `${label}: ${katexErrors} KaTeX rendering errors`, failures)
    if (checks.image) {
      const images = await page.locator('img').evaluateAll((items) => items.map((image) => ({
        complete: image.complete,
        width: image.naturalWidth,
        src: image.currentSrc || image.src
      })))
      assert(images.length > 0 && images.every((image) => image.complete && image.width > 0),
        `${label}: one or more images failed to load`, failures)
    }
    if (checks.backHref) {
      const href = await page.locator('a.back-to-portal').first().getAttribute('href')
      assert(href === checks.backHref, `${label}: back link ${href} != ${checks.backHref}`, failures)
    }
    if (checks.learning) {
      assert(await page.locator('.hh-learning-chapter').count() > 0,
        `${label}: missing chapter learning controls`, failures)
      assert(await page.locator('.hh-ls-btn.active').filter({ hasText: '已学' }).count() > 0,
        `${label}: learning fixture did not restore done status`, failures)
    }
    if (checks.homeProgress) {
      assert(await page.locator('.hh-home-panel').count() > 0,
        `${label}: missing home learning panel`, failures)
      assert((await page.locator('.hh-home-panel').innerText()).includes('已学 1'),
        `${label}: learning fixture progress not visible`, failures)
    }
    if (checks.learningRouteSelector) {
      assert(await page.locator(checks.learningRouteSelector).count() > 0,
        `${label}: missing learning route ${checks.learningRouteSelector}`, failures)
      if (checks.learningTaskSelector) {
        const taskSelector = checks.learningTaskSelector
        assert(await page.locator(taskSelector).count() > 0,
          `${label}: missing learning task ${taskSelector}`, failures)
        const details = page.locator('.hh-route-node-details').first()
        if (await details.count() > 0) await details.locator(':scope > summary').click()
        const taskButton = page.locator(`${taskSelector} button`).first()
        if (await taskButton.count() > 0) {
          await taskButton.click()
          await page.waitForTimeout(80)
          assert(await page.locator(`${taskSelector} .hh-task-status.is-attempted`).count() > 0,
            `${label}: task attempt did not update`, failures)
          await page.reload({ waitUntil: 'networkidle' })
          assert(await page.locator(`${taskSelector} .hh-task-status.is-attempted`).count() > 0,
            `${label}: task attempt did not survive refresh`, failures)
        }
      }
    }
    if (checks.noOverflow) {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      assert(overflow <= 1, `${label}: horizontal overflow ${overflow}px`, failures)
    }
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
  }
  for (const error of consoleErrors) failures.push(`${label}: console.error ${error}`)
  for (const warning of appWarnings) failures.push(`${label}: app warning ${warning}`)
  for (const error of pageErrors) failures.push(`${label}: pageerror ${error}`)
  for (const error of requestFailures) failures.push(`${label}: requestfailed ${error}`)
  for (const error of badResponses) failures.push(`${label}: response ${error}`)
  await page.close()
}

async function clickAndAssert(page, selector, expectedUrlPart, label, failures) {
  try {
    await page.locator(selector).first().click()
    await page.waitForLoadState('networkidle')
    assert(page.url().includes(expectedUrlPart), `${label}: URL ${page.url()} misses ${expectedUrlPart}`, failures)
    assert(!(await page.locator('body').innerText()).includes('PAGE NOT FOUND'), `${label}: arrived at 404 page`, failures)
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const root = resolve(repoRoot, args.dir)
  const base = normalizeBase(args.base)
  const fixture = args.learningFixture ? validateLearningFixture(JSON.parse(readFileSync(resolve(repoRoot, args.learningFixture), 'utf8'))) : null
  if (!existsSync(root)) throw new Error(`bundle directory does not exist: ${root}`)

  const registry = JSON.parse(readFileSync(join(repoRoot, 'apps', 'registry.json'), 'utf8'))
  const contentApps = registry.apps.filter((app) => app.content)
  const failures = []
  const { server, origin } = await serve(root, base)
  const browser = await chromium.launch({ headless: true })
  try {
    const portalUrl = `${origin}${base}`
    await visit(browser, portalUrl, 'portal desktop', failures, {
      selector: '.portal-home',
      noOverflow: true
    })
    await visit(browser, portalUrl, 'portal mobile', failures, {
      selector: '.portal-home',
      noOverflow: true,
      viewport: { width: 390, height: 844 }
    })

    for (const app of contentApps) {
      const appPath = appBase(base, app)
      const checks = app.browserChecks || {}
      const route = app.representativeRoutes?.[0]
      if (!route) throw new Error(`missing representative route for ${app.slug}`)
      const installFixture = fixture && app.slug === fixture.appId
        ? async (page) => page.evaluate((data) => {
            localStorage.setItem(`lubook.v1.${data.appId}.learning`, JSON.stringify(data))
          }, fixture)
        : undefined
      await visit(browser, `${origin}${appPath}`, `${app.slug} home`, failures, {
        selector: checks.homeSelector || 'h1',
        backHref: base,
        homeProgress: Boolean(installFixture),
        learningRouteSelector: checks.learningRouteSelector,
        learningTaskSelector: checks.learningTaskSelector,
        noOverflow: true,
        viewport: { width: 1440, height: 1000 }
      }, installFixture)
      await visit(browser, `${origin}${appPath.replace(/\/$/, '')}${route.path}`, `${app.slug} representative (${route.label})`, failures, {
        selector: checks.representativeSelector || 'h1',
        formula: checks.requireFormula === true,
        image: checks.requireImage === true,
        backHref: base,
        learning: Boolean(installFixture),
        noOverflow: true,
        viewport: { width: 390, height: 844 }
      }, installFixture)

      const navigationPage = await browser.newPage({ viewport: { width: 390, height: 844 } })
      try {
        await navigationPage.goto(portalUrl, { waitUntil: 'networkidle' })
        await clickAndAssert(navigationPage, `a.card[href*="/${app.slug}/"]`, `/${app.slug}/`, `${app.slug} portal click`, failures)
        await clickAndAssert(navigationPage, 'a.back-to-portal', base, `${app.slug} back click`, failures)
      } finally {
        await navigationPage.close()
      }
    }
  } finally {
    await browser.close()
    await new Promise((resolveServer) => server.close(resolveServer))
  }

  if (failures.length > 0) {
    console.error(`Browser smoke failed with ${failures.length} issue(s)`)
    for (const failure of failures) console.error(`- ${failure}`)
    process.exitCode = 1
  } else {
    console.log(`Browser smoke passed for portal and ${contentApps.length} content apps`)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.stack || error.message)
    process.exitCode = 1
  })
}
