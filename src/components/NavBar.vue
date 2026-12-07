<script setup lang="ts">
import { useLocale } from '~/composables/useLocale'
import { getLocaleFromPath } from '~/logics/locale-routing'

const route = useRoute()
const { labels } = useLocale()

const LOCALE_LABELS = {
  en: {
    blog: 'Blog',
    books: 'Books',
    chat: 'Chat',
    home: '/en',
    projects: 'Projects',
  },
  ja: {
    blog: '記事',
    books: '読書',
    chat: '連絡',
    home: '/ja',
    projects: '制作',
  },
  zh: {
    blog: '文章',
    books: '读书',
    chat: '联系',
    home: '/zh',
    projects: '项目',
  },
} as const

const currentLocale = computed(() => getLocaleFromPath(route.path) ?? 'zh')
const currentLabels = computed(() => LOCALE_LABELS[currentLocale.value])

const links = computed(() => {
  const prefix = `/${currentLocale.value}`
  const l = currentLabels.value
  return [
    { to: `${prefix}/posts`, label: l.blog },
    { to: `${prefix}/books`, label: l.books },
    { to: `${prefix}/projects`, label: l.projects },
    { to: `${prefix}/chat`, label: l.chat },
  ]
})

function toTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const showToTop = ref(false)

function updateToTop() {
  const next = window.scrollY > 600
  if (next !== showToTop.value)
    showToTop.value = next
}

useEventListener('scroll', updateToTop, { passive: true })
onMounted(updateToTop)
</script>

<template>
  <header class="site-header column print:hidden">
    <RouterLink class="wordmark" :to="currentLabels.home">
      pi-dal
    </RouterLink>

    <nav class="site-nav" aria-label="Primary">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="nav-link"
      >
        {{ link.label }}
      </RouterLink>
      <span class="nav-tools">
        <RSSMenu />
        <ToggleTheme class="nav-icon" />
      </span>
    </nav>

    <button
      type="button"
      class="to-top"
      :class="{ visible: showToTop }"
      :title="labels.top"
      :aria-label="labels.top"
      :tabindex="showToTop ? 0 : -1"
      @click="toTop()"
    >
      <div i-ri-arrow-up-line aria-hidden="true" />
    </button>
  </header>
</template>

<style scoped>
.site-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem 1.5rem;
  padding: clamp(1.5rem, 4vw, 2.75rem) 0 0;
}

.wordmark {
  position: relative;
  color: var(--c-fg-deep);
  font-size: 1.125rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  text-decoration: none;
  padding-block: 0.5rem;
}

.site-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.25rem;
  margin-right: -0.5rem;
  font-size: 0.9375rem;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 0.5rem;
  color: var(--c-fg-muted);
  text-decoration: none;
  border-radius: 4px;
  transition: color 0.15s ease;
}

.nav-link:hover {
  color: var(--c-fg-deep);
}

.nav-link.router-link-active {
  color: var(--c-fg-deep);
  text-decoration: underline;
  text-decoration-color: var(--c-accent);
  text-decoration-thickness: 1.5px;
  text-underline-offset: 0.5em;
}

.nav-tools {
  display: inline-flex;
  align-items: center;
  margin-left: 0.25rem;
}

.nav-tools :deep(button),
.nav-tools :deep(.rss-trigger) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  color: var(--c-fg-muted);
  border-radius: 4px;
  transition: color 0.15s ease;
}

.nav-tools :deep(button:hover) {
  color: var(--c-fg-deep);
}

.to-top {
  position: fixed;
  right: max(1rem, env(safe-area-inset-right, 0px));
  bottom: max(1rem, env(safe-area-inset-bottom, 0px));
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  color: var(--c-fg-muted);
  background: var(--c-bg);
  border: 1px solid var(--c-line);
  opacity: 0;
  pointer-events: none;
  transform: translateY(8px);
  transition:
    opacity 0.25s var(--ease-out),
    transform 0.25s var(--ease-out),
    color 0.15s ease;
}

.to-top.visible {
  opacity: 1;
  pointer-events: auto;
  transform: none;
}

.to-top:hover {
  color: var(--c-fg-deep);
}

@media (max-width: 479px) {
  .site-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
  }

  .site-nav {
    margin-left: -0.5rem;
    margin-right: 0;
    width: calc(100% + 0.5rem);
  }

  .nav-tools {
    margin-left: auto;
  }
}
</style>
