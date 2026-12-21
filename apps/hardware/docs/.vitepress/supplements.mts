// Render-only chapter additions for the hardware pilot (ADR-0022).
import { readFileSync } from 'node:fs'

const rcChapter = 'basics/capacitor-rc.md'
const labRoot = '<div class="rc-lab" data-rc-lab></div>'
const supplement = (name: string) => new URL(`../../supplements/${name}`, import.meta.url)
const docs = (name: string) => new URL(`../${name}`, import.meta.url)
const text = (url: URL) => readFileSync(url, 'utf8').replace(/\r\n?/g, '\n')
const dataUri = (name: string, mime: string) =>
  `data:${mime};base64,${readFileSync(supplement(name)).toString('base64')}`

interface Placement {
  anchor: string
  position: 'before' | 'after'
  fragment: string
}

function insertFragments(source: string, placements: Placement[], chapter: string) {
  const lines = source.split('\n')
  const insertions = new Map<number, string>()
  for (const { anchor, position, fragment } of placements) {
    const matches = lines.flatMap((line, index) => line === anchor ? [index] : [])
    if (matches.length !== 1) {
      throw new Error(`${chapter}: ${position} ${JSON.stringify(anchor)} matched ${matches.length} lines, expected 1`)
    }
    const index = matches[0] + Number(position === 'after')
    if (insertions.has(index)) throw new Error(`${chapter}: conflicting placements at line ${index + 1}`)
    insertions.set(index, fragment)
  }
  for (const [index, fragment] of [...insertions].sort(([a], [b]) => b - a)) {
    const leading = lines[index - 1]?.trim() ? [''] : []
    const trailing = lines[index]?.trim() ? [''] : []
    lines.splice(index, 0, ...leading, fragment, ...trailing)
  }
  return lines.join('\n')
}

function loadPlacements() {
  const rows = JSON.parse(text(supplement('placements.json')))
  if (!Array.isArray(rows) || !rows.length) throw new Error('hardware placements must be a non-empty list')
  const grouped = new Map<string, Placement[]>()
  for (const row of rows) {
    if (!row || typeof row !== 'object') throw new Error('hardware placement must be an object')
    const position = 'before' in row ? 'before' : 'after'
    const { chapter, fragment } = row
    const anchor = row[position]
    if (Object.keys(row).length !== 3
        || typeof chapter !== 'string' || !/^(?:[a-z0-9-]+\/)+[a-z0-9-]+\.md$/.test(chapter)
        || typeof fragment !== 'string' || !/^[a-z0-9-]+\.md$/.test(fragment)
        || typeof anchor !== 'string' || !anchor.trim() || /[\r\n]/.test(anchor)) {
      throw new Error(`invalid hardware placement: ${JSON.stringify(row)}`)
    }
    const content = text(supplement(fragment)).trim()
    if (!content) throw new Error(`empty hardware supplement: ${fragment}`)
    const placements = grouped.get(chapter) ?? []
    placements.push({ anchor, position, fragment: content })
    grouped.set(chapter, placements)
  }
  if (!grouped.has(rcChapter)) throw new Error(`hardware placements must include ${rcChapter}`)
  for (const [chapter, placements] of grouped) insertFragments(text(docs(chapter)), placements, chapter)
  return grouped
}

// Run at config load as well so a missing source chapter fails before pages are enumerated.
const placements = loadPlacements()
const wiringUri = dataUri('rc-wiring.svg', 'image/svg+xml')
const netlistUri = dataUri('rc-low-pass.cir', 'text/plain')
const wiring = `<figure class="rc-wiring"><img width="720" height="400" alt="方波经串联电阻到输出节点，电容与可选负载接到公共地，CH1 测输入，CH2 测输出" src="${wiringUri}"></figure>`
const download = `<p><a class="rc-download" download="rc-low-pass.cir" href="${netlistUri}">下载 SPICE 网表（.cir）</a></p>`

export function configureHardwareSupplements(md: import('vitepress').MarkdownRenderer) {
  md.core.ruler.before('hh_details', 'hardware_supplements', (state) => {
    if (state.env?.__innerBlock) return
    const chapter = state.env?.relativePath
    if (chapter === 'index.md') {
      state.src = state.src.replace('<RcWiring />', wiring.replace(/^<figure[^>]+>(.*)<\/figure>$/, '$1'))
    }
    const additions = placements.get(chapter)
    if (!additions) return
    state.src = insertFragments(state.src, additions, chapter)
    if (chapter !== rcChapter) return
    for (const [marker, markup] of [
      ['<!-- RC_WIRING -->', wiring],
      ['<!-- RC_NETLIST -->', download],
      [labRoot, '<HardwareRcLab />'],
    ]) {
      if (state.src.split(marker).length !== 2) throw new Error(`${chapter}: expected exactly one ${marker}`)
      state.src = state.src.replace(marker, markup)
    }
  })
}
