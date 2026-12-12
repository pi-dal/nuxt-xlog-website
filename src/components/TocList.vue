<script setup lang="ts">
import type { TocItem } from '~/types'
import { useResizeObserver } from '@vueuse/core'

const props = defineProps<{
  items: TocItem[]
  activeId: string | null
}>()

defineEmits<{ navigate: [] }>()

const body = ref<HTMLElement>()
// Where the ink circle sits (px from the top of the list) and how far the margin line is inked.
const mark = ref<{ y: number, ink: number } | null>(null)

const minLevel = computed(() => Math.min(...props.items.map(item => item.level)))
const depthOf = (item: TocItem) => Math.min(item.level - minLevel.value, 2)

function place() {
  const el = body.value
  const text = props.activeId
    ? el?.querySelector(`[data-toc-id="${CSS.escape(props.activeId)}"] .toc-text`)
    : null
  const line = text?.getClientRects()[0]
  if (!el || !line) {
    mark.value = null
    return
  }
  const y = line.top + line.height / 2 - el.getBoundingClientRect().top
  mark.value = { y, ink: y / el.offsetHeight }

  // Keep the current entry in view when the index itself scrolls.
  const scroller = el.parentElement
  if (scroller && scroller.scrollHeight > scroller.clientHeight) {
    const margin = scroller.clientHeight / 4
    if (y < scroller.scrollTop + margin || y > scroller.scrollTop + scroller.clientHeight - margin)
      scroller.scrollTo({ top: y - scroller.clientHeight / 2, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
}

watch(() => [props.activeId, props.items], () => nextTick(place))
onMounted(place)
useResizeObserver(body, () => place())
</script>

<template>
  <div
    ref="body"
    class="toc-body"
    :class="{ marked: mark }"
    :style="mark ? { '--mark-y': `${mark.y}px`, '--ink': mark.ink } : undefined"
  >
    <span class="toc-line" aria-hidden="true">
      <span class="toc-ink" />
      <span class="toc-circle" />
    </span>
    <ol class="toc-list">
      <li v-for="item in items" :key="item.id" :class="`toc-depth-${depthOf(item)}`">
        <a
          :href="`#${item.id}`"
          :data-toc-id="item.id"
          class="toc-link"
          :class="{ active: activeId === item.id }"
          :aria-current="activeId === item.id ? 'location' : undefined"
          @click="$emit('navigate')"
        ><span class="toc-text">{{ item.text }}</span></a>
      </li>
    </ol>
  </div>
</template>

<style scoped>
/* A planner's margin line: it inks in as you read, and a circle marks where you are. */
.toc-body {
  position: relative;
  padding-left: 1.125rem;
}

.toc-line {
  position: absolute;
  top: 0.25rem;
  bottom: 0.25rem;
  left: 0.25rem;
  width: 1px;
  background: var(--c-line);
}

.toc-ink {
  position: absolute;
  inset: 0;
  background: var(--c-accent);
  transform: scaleY(var(--ink, 0));
  transform-origin: top;
  transition: transform 0.6s var(--ease-out);
}

.toc-circle {
  position: absolute;
  top: -0.25rem;
  left: 0;
  width: 9px;
  height: 9px;
  margin-left: -4px;
  border: 1.5px solid var(--c-accent);
  border-radius: 50%;
  background: var(--c-bg);
  opacity: 0;
  transform: translateY(calc(var(--mark-y, 0px) - 4.5px)) scale(0.4);
  transition:
    transform 0.6s var(--ease-out),
    opacity 0.3s var(--ease-out);
}

.marked .toc-circle {
  opacity: 1;
  transform: translateY(calc(var(--mark-y, 0px) - 4.5px));
}

.toc-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.toc-link {
  display: block;
  padding: 0.3rem 0;
  color: var(--c-fg-muted);
  font-size: 0.8125rem;
  line-height: 1.5;
  text-decoration: none;
  overflow-wrap: anywhere;
  transition: color 0.25s var(--ease-out);
}

.toc-depth-1 .toc-link {
  padding-left: 0.875rem;
}

.toc-depth-2 .toc-link {
  padding-left: 1.75rem;
  font-size: 0.78rem;
}

.toc-link:hover {
  color: var(--c-fg);
}

.toc-link.active {
  color: var(--c-fg-deep);
}

.toc-link:focus-visible {
  outline-offset: 1px;
}
</style>
