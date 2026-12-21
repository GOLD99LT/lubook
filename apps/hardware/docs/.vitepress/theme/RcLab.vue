<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useData } from 'vitepress'
import { loadECharts } from '@lubook/theme'
import { mountRcLab } from '../../../supplements/rc-lab.mjs'

const root = ref<HTMLDivElement | null>(null)
const { isDark } = useData()
const labHash = '#rc-lab'
let dispose: (() => void) | undefined
let focusFrame: number | undefined
let stopWatchingMath: (() => void) | undefined

function watchForMathLayout(article: Element, heading: HTMLElement) {
  stopWatchingMath?.()
  if (!article.querySelector('.math-tex[data-math]:not([data-rendered])')) return

  const input = new AbortController()
  let alignFrame: number | undefined
  const observer = new MutationObserver(() => {
    observer.disconnect()
    alignFrame = requestAnimationFrame(() => {
      stop()
      if (location.hash === labHash && document.activeElement === heading) {
        heading.scrollIntoView({ block: 'start' })
      }
    })
  })
  function stop() {
    observer.disconnect()
    input.abort()
    if (alignFrame !== undefined) cancelAnimationFrame(alignFrame)
    stopWatchingMath = undefined
  }
  stopWatchingMath = stop
  // KaTeX expands the material above the target after VitePress has scrolled.
  observer.observe(article, { subtree: true, attributes: true, attributeFilter: ['data-rendered'] })
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(event, stop, { passive: true, capture: true, signal: input.signal })
  }
}

function focusLabHeading() {
  if (location.hash !== labHash || focusFrame !== undefined) return
  // Let the VitePress route announcement run before focusing the requested section.
  focusFrame = requestAnimationFrame(() => {
    focusFrame = undefined
    if (location.hash !== labHash) return
    const article = root.value?.closest('.vp-doc')
    const heading = article?.querySelector<HTMLElement>(labHash)
    if (!article || !heading) return
    heading.focus({ preventScroll: true })
    const bounds = heading.getBoundingClientRect()
    if (bounds.top < 64 || bounds.bottom > innerHeight) heading.scrollIntoView({ block: 'start' })
    watchForMathLayout(article, heading)
  })
}

function onLabLinkClick(event: MouseEvent) {
  if (event.button !== 0 || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return
  if (!(event.target instanceof Element)) return
  const link = event.target.closest<HTMLAnchorElement>('a[href]')
  if (!link || link.target || link.hasAttribute('download') || link.hash !== labHash) return
  // The router still scrolls a repeated link, but skips hashchange for the same URL.
  if (link.origin === location.origin && link.pathname === location.pathname && link.search === location.search) {
    focusLabHeading()
  }
}

onMounted(() => {
  if (root.value) dispose = mountRcLab(root.value, { loadECharts, isDark: () => isDark.value })
  window.addEventListener('hashchange', focusLabHeading)
  document.addEventListener('click', onLabLinkClick)
  focusLabHeading()
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', focusLabHeading)
  document.removeEventListener('click', onLabLinkClick)
  if (focusFrame !== undefined) cancelAnimationFrame(focusFrame)
  stopWatchingMath?.()
  dispose?.()
})
</script>

<template>
  <div ref="root" class="rc-lab" data-rc-lab></div>
</template>
