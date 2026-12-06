import type { TocItem } from '~/types'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { findActiveHeading } from '~/logics/toc'

/** A heading becomes current once its top passes this line (px from the viewport top). */
const READING_LINE = 120

/** Tracks the heading being read: one rect read per binary-search step, at most once per frame. */
export function useTocObserver(items: () => TocItem[]) {
  const activeId = ref<string | null>(null)
  let headings: HTMLElement[] = []
  let frame = 0

  function collect() {
    headings = items()
      .map(item => document.getElementById(item.id))
      .filter((el): el is HTMLElement => !!el)
  }

  function update() {
    frame = 0
    if (headings.length > 0 && !headings[0].isConnected)
      collect()
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
    const index = atBottom
      ? headings.length - 1
      : findActiveHeading(headings.length, i => headings[i].getBoundingClientRect().top, READING_LINE)
    activeId.value = index >= 0 ? headings[index].id : null
  }

  function schedule() {
    frame ||= requestAnimationFrame(update)
  }

  watch(items, () => {
    collect()
    schedule()
  })

  onMounted(() => {
    collect()
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
  })

  onBeforeUnmount(() => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    cancelAnimationFrame(frame)
  })

  return { activeId }
}
