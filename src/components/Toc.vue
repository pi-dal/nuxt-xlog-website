<script setup lang="ts">
import type { TocItem } from '~/types'
import { useLocale } from '~/composables/useLocale'
import { useTocObserver } from '~/composables/useTocObserver'
import TocList from './TocList.vue'

const props = defineProps<{
  items: TocItem[]
}>()

const { labels } = useLocale()
// A single heading needs no index.
const entries = computed(() => props.items.length > 1 ? props.items : [])
const { activeId } = useTocObserver(() => entries.value)

// Native modal dialog: focus containment, Escape, an inert page, and focus returning to the button.
const sheet = ref<HTMLDialogElement>()
const open = ref(false)

function openSheet() {
  open.value = true
  document.documentElement.style.overflow = 'hidden'
  sheet.value?.showModal()
}

function closeSheet() {
  sheet.value?.close()
}

function onSheetClose() {
  open.value = false
  document.documentElement.style.overflow = ''
}

// Clicks on the dialog element itself land on its backdrop.
function onSheetClick(event: MouseEvent) {
  if (event.target === sheet.value)
    closeSheet()
}

onBeforeUnmount(() => {
  if (open.value)
    document.documentElement.style.overflow = ''
})
</script>

<template>
  <template v-if="entries.length > 0">
    <nav class="toc-margin" :aria-label="labels.toc">
      <p class="toc-title" aria-hidden="true">
        {{ labels.toc }}
      </p>
      <div class="toc-scroll">
        <TocList :items="entries" :active-id="activeId" />
      </div>
    </nav>

    <button
      type="button"
      class="toc-open"
      :aria-label="labels.toggleToc"
      :title="labels.toc"
      aria-haspopup="dialog"
      :aria-expanded="open"
      @click="openSheet"
    >
      <span i-ri-list-unordered aria-hidden="true" />
    </button>

    <dialog ref="sheet" class="toc-sheet" aria-labelledby="toc-sheet-title" @close="onSheetClose" @click="onSheetClick">
      <div class="toc-sheet-panel">
        <div class="toc-sheet-head">
          <h2 id="toc-sheet-title" class="toc-title">
            {{ labels.toc }}
          </h2>
          <button type="button" class="toc-close" :aria-label="labels.closeToc" @click="closeSheet">
            <span i-ri-close-line aria-hidden="true" />
          </button>
        </div>
        <nav class="toc-sheet-scroll" :aria-label="labels.toc">
          <TocList v-if="open" :items="entries" :active-id="activeId" @navigate="closeSheet" />
        </nav>
      </div>
    </dialog>
  </template>
</template>

<style scoped>
.toc-title {
  margin: 0;
  color: var(--c-fg-muted);
  font-size: 0.75rem;
  font-weight: 400;
  letter-spacing: 0.08em;
}

/* Wide screens: the index lives in the left margin of the page, beside the column. */
.toc-margin {
  display: none;
}

@media (min-width: 72rem) {
  .toc-margin {
    position: fixed;
    top: 9rem;
    right: calc(50% + var(--column) / 2 + 3rem);
    z-index: 10;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    width: min(14rem, 50vw - var(--column) / 2 - 5rem);
    max-height: calc(100vh - 13rem);
    animation: toc-arrive 0.8s var(--ease-out) both;
  }

  .toc-margin .toc-title {
    padding-left: 1.125rem;
  }

  .toc-scroll {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    mask-image: linear-gradient(to bottom, transparent, #000 0.75rem, #000 calc(100% - 1.5rem), transparent);
    padding-block: 0.75rem;
  }

  .toc-scroll::-webkit-scrollbar {
    display: none;
  }

  .toc-scroll :deep(.toc-link) {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
}

@keyframes toc-arrive {
  from {
    opacity: 0;
    transform: translateX(-6px);
  }
}

/* Narrow screens: a twin of the back-to-top button, stacked just above it, opens the index as a sheet. */
.toc-open {
  position: fixed;
  right: max(1rem, env(safe-area-inset-right, 0px));
  bottom: calc(max(1rem, env(safe-area-inset-bottom, 0px)) + 44px + 0.625rem);
  z-index: 100;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--c-line);
  border-radius: 50%;
  background: var(--c-bg);
  color: var(--c-fg-muted);
  cursor: pointer;
  animation: toc-arrive-up 0.6s var(--ease-out) both;
  transition: color 0.15s ease;
}

.toc-open:hover {
  color: var(--c-fg-deep);
}

@keyframes toc-arrive-up {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}

.toc-sheet {
  width: 100%;
  max-width: 34rem;
  max-height: min(72dvh, 40rem);
  margin: auto auto 0;
  padding: 0;
  border: 0;
  border-radius: 16px 16px 0 0;
  background: var(--c-bg);
  color: var(--c-fg);
  box-shadow: 0 -8px 32px -12px rgb(20 40 30 / 0.25);
}

.toc-sheet[open] {
  animation: sheet-rise 0.45s var(--ease-out);
}

.toc-sheet::backdrop {
  background: color-mix(in oklch, var(--c-fg-deep) 24%, transparent);
  animation: backdrop-in 0.3s var(--ease-out);
}

.toc-sheet-panel {
  display: flex;
  flex-direction: column;
  max-height: inherit;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.toc-sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 1.25rem;
  padding: 0.75rem 0 0.625rem;
  border-bottom: 1px solid var(--c-line);
}

.toc-close {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-right: -0.75rem;
  border: 0;
  border-radius: 10px;
  background: none;
  color: var(--c-fg-muted);
  font-size: 1.125rem;
  cursor: pointer;
}

.toc-close:hover {
  color: var(--c-fg);
}

.toc-sheet-scroll {
  min-height: 0;
  padding: 1rem 1.25rem 1.5rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.toc-sheet-scroll :deep(.toc-link) {
  padding-block: 0.55rem;
  font-size: 0.9375rem;
}

.toc-sheet-scroll :deep(.toc-depth-2 .toc-link) {
  font-size: 0.875rem;
}

@media (min-width: 72rem) {
  .toc-open,
  .toc-sheet {
    display: none;
  }
}

@keyframes sheet-rise {
  from {
    transform: translateY(100%);
  }
}

@keyframes backdrop-in {
  from {
    opacity: 0;
  }
}
</style>
