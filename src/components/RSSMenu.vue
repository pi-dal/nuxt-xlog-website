<script setup lang="ts">
import type { SupportedLocale } from '~/logics/locale-routing'
import { getLocaleFromPath } from '~/logics/locale-routing'

const RSSMenuPanel = defineAsyncComponent(() => import('./RSSMenuPanel.vue'))

const TITLES = {
  zh: 'RSS 订阅',
  en: 'RSS feeds',
  ja: 'RSSフィード',
} as const

const route = useRoute()
const locale = computed<SupportedLocale>(() => getLocaleFromPath(route.path) ?? 'zh')
const title = computed(() => TITLES[locale.value])

const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const isOpen = ref(false)

function close(returnFocus = false) {
  isOpen.value = false
  if (returnFocus)
    trigger.value?.focus()
}

onClickOutside(root, () => {
  if (isOpen.value)
    close()
})
onKeyStroke('Escape', () => isOpen.value && close(true))
watch(() => route.path, () => close())
</script>

<template>
  <div ref="root" class="rss">
    <button
      ref="trigger"
      type="button"
      class="rss-trigger"
      :title="title"
      :aria-label="title"
      :aria-expanded="isOpen"
      aria-controls="rss-panel"
      @click="isOpen = !isOpen"
    >
      <div i-ri-rss-line aria-hidden="true" />
    </button>

    <Transition name="rss">
      <RSSMenuPanel v-if="isOpen" :locale="locale" />
    </Transition>
  </div>
</template>

<style scoped>
.rss {
  position: relative;
  display: inline-flex;
}

.rss-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  color: var(--c-fg-muted);
  border-radius: 4px;
  transition: color 0.15s ease;
}

.rss-trigger:hover,
.rss-trigger[aria-expanded='true'] {
  color: var(--c-fg-deep);
}

.rss-enter-active {
  transition:
    opacity 0.18s var(--ease-out),
    transform 0.22s var(--ease-out);
}

.rss-leave-active {
  transition: opacity 0.1s ease-in;
}

.rss-enter-from {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}

.rss-leave-to {
  opacity: 0;
}
</style>
