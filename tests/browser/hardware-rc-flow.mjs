#!/usr/bin/env node
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { normalizeBase, serve } from './smoke.mjs'

const RC_CHAPTER = 'basics/capacitor-rc'
const FIRST_CHAPTER = 'basics/voltage-current-power'
const CHAPTER_TITLE = /电容原理与 RC 时间常数/
const LAB_TITLE = /RC 低通实训：从预测到测量/
const READOUTS = ['5.00 V', '2.197 ms', '159.2 Hz', '1.225 Vpp']
const LOADED_READOUTS = ['2.50 V', '1.099 ms', '318.3 Hz', '1.155 Vpp']
const WIDTHS = [1440, 390, 320]

function viewport(width) {
  return { width, height: width === 1440 ? 1000 : 844 }
}

async function visible(locator, message) {
  await locator.waitFor({ state: 'visible' }).catch((error) => {
    throw new Error(message, { cause: error })
  })
}

async function heading(page, name) {
  // The offline wrapper also presents a chapter title above the source H1.
  const locator = page.getByRole('heading', { name, level: 1 }).last()
  await visible(locator, `chapter heading ${name} should be visible`)
  return locator
}

async function noOverflow(page, label) {
  const dimensions = await page.evaluate(() => ({
    available: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }))
  assert.ok(dimensions.document <= dimensions.available + 1,
    `${label} overflows (${dimensions.document}px in ${dimensions.available}px)`)
}

function offlineHash(chapter, fragment) {
  const anchor = `ch-${chapter.replace('/', '--')}-md`
  return fragment ? `#${anchor}!${fragment}` : `#${anchor}`
}

async function goOfflineChapter(page, chapter, fragment) {
  const hash = offlineHash(chapter, fragment)
  await page.evaluate((target) => { location.hash = target }, hash)
  await page.waitForURL((url) => url.hash === hash)
  await page.locator(`section.card.show[data-id="${chapter}.md"]`).waitFor({ state: 'visible' })
}

async function fromPortal(page, origin, base) {
  const response = await page.goto(`${origin}${base}`)
  assert.equal(response?.status(), 200, 'portal bundle is unavailable')
  await page.getByRole('link', { name: /^硬件工程师手册/ }).click()
  await page.waitForURL((url) => url.pathname === `${base}hardware/`)
  await noOverflow(page, 'hardware home')
  const experiment = page.getByRole('link', { name: '动手做 RC', exact: true })
  await visible(experiment, 'the hardware homepage should show a link to 动手做 RC')
  await experiment.click()
  await page.waitForURL((url) => url.pathname === `${base}hardware/${RC_CHAPTER}` && url.hash === '#rc-lab')
  await visible(page.getByRole('heading', { name: LAB_TITLE }), 'the hardware home should land on the RC lab')
}

async function waitForOnlineMath(page) {
  await page.waitForFunction(() => {
    const content = document.querySelector('.vp-doc')
    return content?.querySelector('.math-tex[data-rendered]') &&
      !content.querySelector('.math-tex[data-math]:not([data-rendered])')
  })
  await page.evaluate(async () => {
    await document.fonts.ready
    // Let the next render commit the new formula heights before testing the anchor's position.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  })
}

async function expectLabFocus(page) {
  await page.waitForFunction(() => {
    const heading = document.getElementById('rc-lab')
    if (document.activeElement !== heading) return false
    const bounds = heading.getBoundingClientRect()
    if (bounds.top < 0 || bounds.bottom > innerHeight) return false
    const hit = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2)
    return heading.contains(hit)
  }).catch((error) => {
    throw new Error('opening the lab should scroll to and focus its heading', { cause: error })
  })
}

async function pressRadio(radio) {
  await radio.press('Space')
  assert.ok(await radio.isChecked(), `keyboard did not select ${radio}`)
}

async function readouts(lab, expected) {
  const table = lab.getByRole('table', { name: '当前负载的理论计算值' })
  const actual = await table.evaluate((element) => Array.from(element.querySelectorAll('tbody td'), (cell) => cell.textContent))
  assert.deepEqual(actual, expected)
  return actual
}

async function revealWithTabOrder(page, prediction, reveal) {
  // VitePress can put the section and subsection permalinks in the tab order.
  for (let step = 0; step < 3; step += 1) {
    await page.keyboard.press('Tab')
    const focus = await page.evaluate(() => {
      const element = document.activeElement
      return {
        inLab: Boolean(element?.closest('[data-rc-lab]')),
        heading: element?.classList.contains('header-anchor') ? element.parentElement.textContent : ''
      }
    })
    if (focus.inLab) break
    assert.match(focus.heading, /RC 低通实训：从预测到测量|先预测，再调参/,
      'Tab should advance from the lab heading through local permalinks to the first prediction')
  }
  assert.equal(await prediction.evaluate((input) => document.activeElement === input), true,
    'Tab should focus the first prediction option')
  await page.keyboard.press('Space')
  assert.ok(await prediction.isChecked(), 'Space should choose the focused prediction')
  await page.keyboard.press('Tab')
  assert.equal(await reveal.evaluate((button) => document.activeElement === button), true,
    'the next Tab should focus the reveal button')
  await page.keyboard.press('Enter')
}

async function exerciseLab(page, { withoutChart = false, keyboardFromHeading = false } = {}) {
  const lab = page.locator('[data-rc-lab]')
  const prediction = lab.getByRole('radio', { name: '更低且更快', exact: true })
  const reveal = lab.getByRole('button', { name: '查看波形' })
  await visible(prediction, 'the lab should offer a prediction before revealing the answer')
  assert.equal(await lab.getByRole('table').isVisible(), false, 'the answer should wait for a prediction')
  if (keyboardFromHeading) {
    await revealWithTabOrder(page, prediction, reveal)
  } else {
    await reveal.press('Enter')
    await visible(lab.getByRole('alert').filter({ hasText: '请先选择一项预测' }), 'a missing prediction needs a visible explanation')
    assert.equal(await prediction.evaluate((radio) => document.activeElement === radio), true, 'missing prediction should focus its first option')
    await pressRadio(prediction)
    await reveal.press('Enter')
  }
  await visible(lab.getByRole('status').filter({ hasText: '预测正确' }), 'keyboard submission should reveal feedback')

  const loaded = lab.getByRole('radio', { name: '并联 1 kΩ' })
  const unloaded = lab.getByRole('radio', { name: '无额外负载' })
  await visible(lab.getByRole('status').filter({ hasText: '50 Hz 方波的第一个上升沿' }), 'step mode should describe its result')
  await pressRadio(lab.getByRole('radio', { name: '1 kHz PWM' }))
  await visible(lab.getByRole('status').filter({ hasText: /1 kHz.*50%.*稳态输出/ }), 'PWM mode should update the text description')
  const open = await readouts(lab, READOUTS)
  await pressRadio(loaded)
  const withLoad = await readouts(lab, LOADED_READOUTS)
  await pressRadio(unloaded)
  await readouts(lab, READOUTS)
  if (withoutChart) {
    await visible(lab.getByRole('status').filter({ hasText: '波形图无法显示' }), 'chart failure should leave an explanation beside the calculation table')
    await readouts(lab, READOUTS)
  } else {
    const canvas = lab.locator('[data-rc-chart] canvas')
    await visible(canvas.first(), 'the lab should render a waveform')
  }
  return { open, withLoad }
}

async function simulateUnavailableChart(context) {
  await context.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      // Deny the renderer canvas while leaving charts' detached text-measurement canvas alone.
      if (kind === '2d' && this.closest('[data-rc-chart]')) throw new Error('RC chart renderer unavailable')
      return getContext.call(this, kind, ...args)
    }
  })
}

async function downloadNetlist(page, expected) {
  const link = page.getByRole('link', { name: /下载.*(?:网表|\.cir)/i })
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
  assert.equal(download.suggestedFilename(), 'rc-low-pass.cir')
  const file = await download.path()
  assert.ok(file, `download failed: ${await download.failure()}`)
  const actual = await readFile(file)
  assert.deepEqual(actual, expected, 'the download should contain the repository netlist bytes')
  return actual
}

async function checkChapterIntro(page) {
  const title = await heading(page, CHAPTER_TITLE)
  const link = page.getByRole('link', { name: '跳到实训', exact: true })
  await visible(link, 'the RC chapter introduction should have a lab link')
  const beforeFirstSection = await title.evaluate((element) => {
    for (let block = element.nextElementSibling; block && block.tagName !== 'H2'; block = block.nextElementSibling) {
      if (block.textContent.includes('跳到实训')) return true
    }
    return false
  })
  assert.ok(beforeFirstSection, 'the lab introduction belongs between the RC chapter title and first section')
}

const CORRECTIONS = [
  { chapter: RC_CHAPTER, title: '勘误：电容储能与电源做功', original: '储能', nearby: /电容储存的能量|储能按|相同容值|电压翻倍/ },
  { chapter: 'practice/oscilloscope', title: '勘误：带宽与上升时间的推导', original: '带宽', nearby: /2\.3 探头：1X 与 10X/ },
  { chapter: 'appendix/breadboard-experiments', title: '勘误：补全 PWM 条件并核对纹波', original: '实验 6', nearby: /实验 7：BJT 三极管开关/ }
]

async function checkCorrection(page, correction) {
  const title = page.locator('.vp-doc .hh-c-title, .card.show .b-title')
    .filter({ hasText: correction.title })
  await visible(title, `missing ${correction.title}`)
  const neighbors = await title.evaluate((element) => {
    const alert = element.closest('.hh-container, .custom-block, .block, aside')
    return {
      previous: alert?.previousElementSibling?.textContent ?? '',
      next: alert?.nextElementSibling?.textContent ?? '',
      chapter: alert?.closest('main, article, .vp-doc')?.textContent ?? ''
    }
  })
  assert.ok(neighbors.chapter.includes(correction.original), `wrong chapter for ${correction.title}`)
  assert.ok(correction.nearby.test(neighbors.previous) || correction.nearby.test(neighbors.next),
    `${correction.title} should appear next to the text it corrects`)
}

async function waitForCurrentCharts(page, count) {
  await page.waitForFunction((expected) => {
    const nodes = Array.from(document.querySelectorAll('[_echarts_instance_]'))
    const live = nodes.filter((node) => window.echarts?.getInstanceByDom(node))
    return live.length === expected && live.every((chart) => chart.closest('.card.show'))
  }, count).catch((error) => {
    throw new Error(`the offline page should have ${count} chart instance(s), all in the visible chapter`, { cause: error })
  })
}

async function searchForRcChapter(page, { resizeWhileSearching = false } = {}) {
  await page.getByPlaceholder(/搜索知识点/).fill('电容原理与 RC 时间常数')
  if (resizeWhileSearching) {
    await page.locator('#reader').waitFor({ state: 'hidden' })
    await page.setViewportSize(viewport(390))
    await page.waitForFunction(() => innerWidth === 390)
  }
  const result = page.locator(`#searchPanel.show .s-result[data-id="${RC_CHAPTER}.md"]`)
  await result.click()
  await page.waitForURL((url) => url.hash === offlineHash(RC_CHAPTER))
  const activeChapter = page.locator(`#reader .card.show[data-id="${RC_CHAPTER}.md"]`)
  await visible(activeChapter, 'selecting a search result should show the RC chapter in the reader')
  await visible(activeChapter.getByRole('heading', { name: CHAPTER_TITLE, level: 1 }).last(),
    'the reopened RC chapter should show its heading')
}

async function checkOnlineLearning(page, firstChapter, rcPath) {
  assert.equal((await page.goto(firstChapter))?.status(), 200)
  await page.getByRole('button', { name: '搜索文档' }).click()
  await page.getByRole('searchbox').fill('电容原理与 RC 时间常数')
  const result = page.getByRole('listbox').getByRole('link', { name: CHAPTER_TITLE })
    .and(page.locator(`a[href*="${RC_CHAPTER}"]`)).first()
  await result.click()
  await page.waitForURL((url) => url.pathname === rcPath)
  await heading(page, CHAPTER_TITLE)
  await page.getByRole('button', { name: '收藏本章', exact: true }).click()
  const saved = page.getByRole('button', { name: '已收藏', exact: true, pressed: true })
  await visible(saved, 'online favorite should update')
  const noteText = '在线实训记录。对照空载和带载。'
  const note = page.getByRole('textbox', { name: '我的笔记' })
  await note.fill(noteText)
  await visible(page.getByRole('status').filter({ hasText: /^已保存$/ }), 'online note should save before reload')
  await page.reload()
  await visible(saved, 'online favorite should survive a reload')
  assert.equal(await note.inputValue(), noteText, 'online note should survive a reload')
}

async function checkOfflineLearning(page) {
  const chapter = page.locator('.card.show')
  await chapter.getByRole('button', { name: '收藏', exact: true }).click()
  await visible(chapter.getByRole('button', { name: '已收藏', exact: true }), 'offline favorite should update')
  const note = chapter.getByPlaceholder('记录理解、疑问、实验现象…')
  await note.fill('实训记录：已比较两种负载。')
  await visible(chapter.getByText(/^已自动保存/), 'offline note should save before reload')
  await page.reload()
  await visible(chapter.getByRole('button', { name: '已收藏', exact: true }), 'offline favorite should survive a reload')
  assert.equal(await note.inputValue(), '实训记录：已比较两种负载。', 'offline note should survive a reload')
}

async function main() {
  const { values: args } = parseArgs({ options: {
    dir: { type: 'string', default: '.bundle' },
    base: { type: 'string', default: '/lubook/' },
    offline: { type: 'string', default: 'dist/hardware.html' },
    screenshots: { type: 'boolean', default: false }
  } })
  const base = normalizeBase(args.base)
  const offline = pathToFileURL(resolve(args.offline)).href
  const netlist = await readFile(new URL('../../apps/hardware/supplements/rc-low-pass.cir', import.meta.url))
  const shots = resolve('.shots/hardware-rc-flow')
  if (args.screenshots) await mkdir(shots, { recursive: true })
  const browser = await chromium.launch()
  const { server, origin } = await serve(resolve(args.dir), base)
  const onlineChapter = (chapter) => `${origin}${base}hardware/${chapter}`
  const failures = []

  async function scenario(name, options, verify) {
    const context = await browser.newContext(options)
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    page.setDefaultNavigationTimeout(45000)
    try {
      await verify(page, context)
      console.log(`PASS ${name}`)
    } catch (error) {
      failures.push(name)
      console.error(`FAIL ${name}`, error)
    } finally {
      await context.close()
    }
  }

  let onlineReadouts
  let onlineNetlist
  try {
    for (const width of WIDTHS) {
      await scenario(`online RC lab at ${width}px`, { viewport: viewport(width) }, async (page) => {
        const pageErrors = []
        page.on('pageerror', (error) => pageErrors.push(error.message))
        await fromPortal(page, origin, base)
        await checkChapterIntro(page)
        if (width === WIDTHS[0]) await waitForOnlineMath(page)
        await expectLabFocus(page)
        if (width === WIDTHS[0]) {
          const labUrl = page.url()
          await page.getByRole('link', { name: '跳到实训', exact: true }).press('Enter')
          await expectLabFocus(page)
          assert.equal(page.url(), labUrl, 'the same-section link should preserve the current URL')
        }
        const values = await exerciseLab(page, { keyboardFromHeading: width === WIDTHS[0] })
        await noOverflow(page, 'online RC lab')
        if (width === WIDTHS[0]) {
          onlineReadouts = values
          onlineNetlist = await downloadNetlist(page, netlist)
        }
        if (args.screenshots) await captureLab(page, `online-${width}`)
        assert.deepEqual(pageErrors, [], 'the online flow emitted a runtime error')
      })
    }

    await scenario('online errata beside the original text', { viewport: viewport(1440) }, async (page) => {
      for (const correction of CORRECTIONS) {
        assert.equal((await page.goto(onlineChapter(correction.chapter)))?.status(), 200)
        await checkCorrection(page, correction)
      }
    })

    await scenario('online search, favorites and notes', { viewport: viewport(1440) }, async (page) => {
      await checkOnlineLearning(page, onlineChapter(FIRST_CHAPTER), `${base}hardware/${RC_CHAPTER}`)
    })

    await scenario('offline file, RC lab and chart lifecycle', { viewport: viewport(1440), offline: true }, async (page, context) => {
      const external = []
      const pageErrors = []
      context.on('request', (request) => {
        if (/^https?:/i.test(request.url())) external.push(request.url())
      })
      page.on('pageerror', (error) => pageErrors.push(error.message))
      await page.goto(`${offline}${offlineHash(FIRST_CHAPTER)}`)
      assert.equal(await page.evaluate(() => navigator.onLine), false, 'the local file should be exercised without a network')
      await heading(page, /电压、电流、电阻与功率/)
      await waitForCurrentCharts(page, 0)
      const toolbarLink = page.getByRole('link', { name: 'RC 实训', exact: true })
      await toolbarLink.click()
      await page.waitForURL((url) => url.hash === offlineHash(RC_CHAPTER, 'rc-lab'))
      await visible(page.getByRole('heading', { name: LAB_TITLE }), 'the offline toolbar should reach the RC lab')
      await expectLabFocus(page)
      await waitForCurrentCharts(page, 1)
      await checkChapterIntro(page)
      const offlineReadouts = await exerciseLab(page)
      await waitForCurrentCharts(page, 2)
      const labUrl = page.url()
      await toolbarLink.press('Enter')
      await expectLabFocus(page)
      assert.equal(page.url(), labUrl, 'repeat offline navigation should preserve the current fragment URL')
      await waitForCurrentCharts(page, 2)
      await readouts(page.locator('[data-rc-lab]'), READOUTS)
      const offlineNetlist = await downloadNetlist(page, netlist)
      if (onlineReadouts) assert.deepEqual(offlineReadouts, onlineReadouts, 'online and offline readouts should agree')
      if (onlineNetlist) assert.deepEqual(offlineNetlist, onlineNetlist, 'online and offline netlists should agree')
      for (const width of WIDTHS) {
        await page.setViewportSize(viewport(width))
        await noOverflow(page, `offline RC lab at ${width}px`)
        if (args.screenshots) await captureLab(page, `offline-${width}`)
      }
      await page.setViewportSize(viewport(1440))
      await goOfflineChapter(page, FIRST_CHAPTER)
      await waitForCurrentCharts(page, 0)
      assert.deepEqual(external, [], 'the local file attempted an external request')
      assert.deepEqual(pageErrors, [], 'the offline lab emitted a runtime error')
    })

    await scenario('offline search, errata, favorites and notes', { viewport: viewport(1440), offline: true }, async (page) => {
      await page.goto(`${offline}${offlineHash(FIRST_CHAPTER)}`)
      await heading(page, /电压、电流、电阻与功率/)
      await waitForCurrentCharts(page, 0)
      await searchForRcChapter(page)
      await waitForCurrentCharts(page, 1)
      assert.equal(await page.getByRole('button', { name: '查看波形', exact: true }).count(), 1,
        'returning through search should mount a single lab')
      await searchForRcChapter(page, { resizeWhileSearching: true })
      await page.waitForFunction(() => {
        const box = document.querySelector('.card.show .chart-box')
        const canvas = box?.querySelector('canvas')
        return canvas && box.clientWidth > 0 && Math.abs(box.clientWidth - canvas.getBoundingClientRect().width) <= 2
      }).catch((error) => {
        throw new Error('the chapter waveform should fit the viewport after resizing with the search results open', { cause: error })
      })
      await page.setViewportSize(viewport(1440))
      await checkOfflineLearning(page)
      for (const correction of CORRECTIONS) {
        await goOfflineChapter(page, correction.chapter)
        await checkCorrection(page, correction)
      }
      await goOfflineChapter(page, FIRST_CHAPTER)
      await waitForCurrentCharts(page, 0)
    })

    for (const [name, url, options] of [
      ['online', `${onlineChapter(RC_CHAPTER)}#rc-lab`, { viewport: viewport(390) }],
      ['offline', `${offline}${offlineHash(RC_CHAPTER, 'rc-lab')}`, { viewport: viewport(390), offline: true }]
    ]) {
      await scenario(`${name} readouts with an unavailable renderer`, options, async (page, context) => {
        await simulateUnavailableChart(context)
        await page.goto(url)
        await expectLabFocus(page)
        await exerciseLab(page, { withoutChart: true })
      })
    }
  } finally {
    await browser.close()
    await new Promise((done) => server.close(done))
  }

  assert.deepEqual(failures, [], `${failures.length} hardware RC browser scenario(s) failed`)

  async function captureLab(page, name) {
    await page.locator('[data-rc-lab]').evaluate((lab) => lab.scrollIntoView({ block: 'start' }))
    await page.screenshot({ path: resolve(shots, `${name}.png`), animations: 'disabled' })
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
