<script setup lang="ts">
import type { SupportedLocale } from '~/logics/locale-routing'
import { feedHref, feedKinds } from '~/logics/feeds'
import { getLocaleFromPath, supportedLocales } from '~/logics/locale-routing'

/**
 * Every feed is one choice of content × language, so they sit in a small planner grid:
 * rows say what to follow, columns say in which language. A click copies the address,
 * which is what a feed reader needs; modified clicks still open the feed itself.
 */
const LABELS = {
  zh: { title: 'RSS 订阅', all: '全部', posts: '文章', books: '读书', hint: '点按复制订阅地址', copied: '已复制，粘贴到阅读器即可' },
  en: { title: 'RSS feeds', all: 'All', posts: 'Posts', books: 'Books', hint: 'Click to copy a feed address', copied: 'Copied. Paste it into your reader' },
  ja: { title: 'RSSフィード', all: 'すべて', posts: '記事', books: '読書', hint: 'クリックでフィードのURLをコピー', copied: 'コピーしました。リーダーに貼り付けてください' },
} as const
const LANGUAGE = {
  zh: { code: 'ZH', name: '中文' },
  en: { code: 'EN', name: 'English' },
  ja: { code: 'JA', name: '日本語' },
} as const

const route = useRoute()
const locale = computed<SupportedLocale>(() => getLocaleFromPath(route.path) ?? 'zh')
const labels = computed(() => LABELS[locale.value])

const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const isOpen = ref(false)
const copied = ref<string | null>(null)
let copiedTimer: ReturnType<typeof setTimeout> | undefined

function close(returnFocus = false) {
  isOpen.value = false
  if (returnFocus)
    trigger.value?.focus()
}

onClickOutside(root, () => close())
onKeyStroke('Escape', () => isOpen.value && close(true))
watch(() => route.path, () => close())

async function copy(event: MouseEvent, href: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return
  event.preventDefault()
  try {
    await navigator.clipboard.writeText(new URL(href, location.origin).href)
    copied.value = href
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => copied.value = null, 2400)
  }
  catch {
    window.open(href, '_blank', 'noopener')
  }
}
</script>

<template>
  <div ref="root" class="rss">
    <button
      ref="trigger"
      type="button"
      class="rss-trigger"
      :title="labels.title"
      :aria-label="labels.title"
      :aria-expanded="isOpen"
      aria-controls="rss-panel"
      @click="isOpen = !isOpen"
    >
      <div i-ri-rss-line aria-hidden="true" />
    </button>

    <Transition name="rss">
      <div v-if="isOpen" id="rss-panel" class="rss-panel" role="group" :aria-label="labels.title">
        <p class="rss-title">
          {{ labels.title }}
        </p>
        <table class="rss-grid">
          <tbody>
            <tr v-for="feed in feedKinds" :key="feed.key">
              <th scope="row">
                {{ labels[feed.key] }}
              </th>
              <td v-for="lang in supportedLocales" :key="lang">
                <a
                  :href="feedHref(lang, feed.key)"
                  class="rss-code"
                  :class="{ current: lang === locale }"
                  :lang="lang"
                  :hreflang="lang"
                  type="application/rss+xml"
                  target="_blank"
                  :aria-label="`${labels[feed.key]} · ${LANGUAGE[lang].name}`"
                  @click="copy($event, feedHref(lang, feed.key))"
                >
                  <span :class="{ invisible: copied === feedHref(lang, feed.key) }">{{ LANGUAGE[lang].code }}</span>
                  <span v-if="copied === feedHref(lang, feed.key)" class="rss-check" i-ri-check-line aria-hidden="true" />
                </a>
              </td>
            </tr>
          </tbody>
        </table>
        <p class="rss-hint" aria-live="polite">
          {{ copied ? labels.copied : labels.hint }}
        </p>
      </div>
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

.rss-panel {
  position: absolute;
  top: calc(100% + 0.375rem);
  right: -0.25rem;
  z-index: 1000;
  width: max-content;
  padding: 0.875rem 1rem 0.75rem;
  background: var(--c-bg);
  border: 1px solid var(--c-line);
  border-radius: 6px;
  box-shadow: 0 10px 28px -12px oklch(25% 0.03 160 / 0.22);
  transform-origin: top right;
}

.rss-title {
  margin: 0 0 0.375rem;
  color: var(--c-fg-muted);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
}

.rss-grid {
  border-collapse: collapse;
  font-size: 0.875rem;
}

.rss-grid tr + tr {
  border-top: 1px solid var(--c-rule);
}

.rss-grid th {
  padding: 0 1.25rem 0 0;
  color: var(--c-fg-deep);
  font-weight: 400;
  text-align: left;
  white-space: nowrap;
}

.rss-grid td {
  padding: 0;
}

.rss-code {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  min-height: 36px;
  color: var(--c-fg-muted);
  font-size: 0.8125rem;
  letter-spacing: 0.06em;
  text-decoration: none;
  border-radius: 4px;
  transition: color 0.15s ease;
}

.rss-code:hover,
.rss-code:focus-visible {
  color: var(--c-fg-deep);
}

.rss-code.current {
  color: var(--c-fg-deep);
}

.rss-check {
  position: absolute;
  color: var(--c-accent);
  font-size: 1rem;
  animation: rss-ink 0.35s var(--ease-out) both;
}

.rss-hint {
  margin: 0.375rem 0 0;
  max-width: 16rem;
  color: var(--c-fg-muted);
  font-size: 0.75rem;
}

@keyframes rss-ink {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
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
