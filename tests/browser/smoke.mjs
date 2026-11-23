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

function parseArgs(argv) {
  const args = { dir: '.bundle', base: '/' }
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index]
    if (value === '--dir') args.dir = argv[++index]
    else if (value === '--base') args.base = argv[++index]
    else if (value === '--help') {
      console.log('Usage: node tests/browser/smoke.mjs [--dir .bundle] [--base /]')
      process.exit(0)
    } else {
      throw new Error(`Unknown argument: ${value}`)
    }
  }
  return args
}

function appBase(base, app) {
  return app.base === 'root' ? base : `${base}${app.slug}/`
}

function normalizeBase(value) {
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

function serve(root, base) {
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

async function visit(browser, url, label, failures, checks = {}) {
  const page = await browser.newPage({ viewport: checks.viewport || { width: 1440, height: 1000 } })
  const consoleErrors = []
  const pageErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  let response
  try {
    response = await page.goto(url, { waitUntil: 'networkidle' })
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
    if (checks.image) {
      const loadedImages = await page.locator('img').evaluateAll((images) =>
        images.filter((image) => image.complete && image.naturalWidth > 0).length
      )
      assert(loadedImages > 0, `${label}: no loaded image`, failures)
    }
    if (checks.backHref) {
      const href = await page.locator('a.back-to-portal').first().getAttribute('href')
      assert(href === checks.backHref, `${label}: back link ${href} != ${checks.backHref}`, failures)
    }
    if (checks.noOverflow) {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      assert(overflow <= 1, `${label}: horizontal overflow ${overflow}px`, failures)
    }
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
  }
  for (const error of consoleErrors) failures.push(`${label}: console.error ${error}`)
  for (const error of pageErrors) failures.push(`${label}: pageerror ${error}`)
  await page.close()
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const root = resolve(repoRoot, args.dir)
  const base = normalizeBase(args.base)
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
      await visit(browser, `${origin}${appPath}`, `${app.slug} home`, failures, {
        selector: (app.browserChecks || {}).homeSelector || 'h1',
        backHref: base,
        noOverflow: true
      })
      const checks = app.browserChecks || {}
      const route = app.representativeRoutes?.[0]
      if (!route) throw new Error(`missing representative route for ${app.slug}`)
      await visit(browser, `${origin}${appPath.replace(/\/$/, '')}${route.path}`, `${app.slug} representative (${route.label})`, failures, {
        selector: checks.representativeSelector || 'h1',
        formula: checks.requireFormula === true,
        image: checks.requireImage === true,
        backHref: base,
        noOverflow: true
      })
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

main().catch((error) => {
  console.error(error.stack || error.message)
  process.exitCode = 1
})
