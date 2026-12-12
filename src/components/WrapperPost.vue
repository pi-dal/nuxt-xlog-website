<script setup lang='ts'>
import type { TocItem as TocItemType } from '~/types'
import { useHead } from '@unhead/vue'
import { useMutationObserver } from '@vueuse/core'
import { useLocale } from '~/composables/useLocale'
import { toPlannerDate } from '~/logics/content-list'
import { getParentPath } from '~/logics/locale-routing'
import { buildAbsoluteUrl, buildContentPageHead, resolveSiteUrl } from '~/logics/site-meta'
import { extractTocItems } from '~/logics/toc'

const { frontmatter } = defineProps({
  frontmatter: {
    type: Object,
    required: true,
  },
})

const Toc = defineAsyncComponent(() => import('./Toc.vue'))

const { locale, labels } = useLocale()
const route = useRoute()
const content = ref<HTMLDivElement>()
const tocItems = shallowRef<TocItemType[]>([])
const headingSelector = 'h1, h2, h3, h4'
const videoSelector = 'video[data-autoplay-video]'
const siteUrl = resolveSiteUrl()
const pageImage = computed(() => frontmatter.image || buildAbsoluteUrl(siteUrl, `/og/${frontmatter.slug}.png`))
const pageDescription = computed(() => frontmatter.description || frontmatter.summary || '')

useHead(() => buildContentPageHead({
  date: frontmatter.date,
  description: pageDescription.value,
  image: pageImage.value,
  lang: frontmatter.lang,
  path: route.path,
  title: frontmatter.title,
  type: frontmatter.type,
}))

function syncTocItems() {
  const next = extractTocItems(content.value?.querySelectorAll(headingSelector) || [])
  const current = tocItems.value
  if (next.length !== current.length || next.some(({ id, text, level }, i) => id !== current[i].id || text !== current[i].text || level !== current[i].level))
    tocItems.value = next
}

let tocFrame = 0
function queueTocSync() {
  tocFrame ||= requestAnimationFrame(() => {
    tocFrame = 0
    syncTocItems()
  })
}

function ensureKatexStyles() {
  if (content.value?.querySelector('.katex'))
    void import('katex/dist/katex.min.css')
}

let videoObserver: IntersectionObserver | undefined
function observeVideo(video: HTMLVideoElement) {
  if (typeof IntersectionObserver === 'undefined')
    return
  videoObserver ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const video = entry.target as HTMLVideoElement
      if (entry.isIntersecting) {
        const source = video.querySelector<HTMLSourceElement>('source[data-src]')
        if (source?.dataset.src) {
          source.src = source.dataset.src
          delete source.dataset.src
          video.load()
        }
        void video.play().catch(() => {})
      }
      else if (!video.paused) {
        video.pause()
      }
    }
  }, { rootMargin: '300px 0px' })

  videoObserver.observe(video)
}

onMounted(() => {
  syncTocItems()
  ensureKatexStyles()
  content.value?.querySelectorAll<HTMLVideoElement>(videoSelector).forEach(observeVideo)
})

// Check only the changed subtrees. Code animations never need a document-wide rescan.
function inspectNodes(nodes: NodeList, added: boolean) {
  const visit = (video: HTMLVideoElement) => added ? observeVideo(video) : videoObserver?.unobserve(video)
  nodes.forEach((node) => {
    if (!(node instanceof Element))
      return
    if (!tocFrame && (node.matches(headingSelector) || (node.childElementCount && node.querySelector(headingSelector))))
      queueTocSync()
    if (node instanceof HTMLVideoElement && node.matches(videoSelector))
      visit(node)
    if (node.childElementCount)
      node.querySelectorAll<HTMLVideoElement>(videoSelector).forEach(visit)
  })
}

useMutationObserver(content, (records) => {
  for (const record of records) {
    if (!tocFrame && record.target instanceof Element && record.target.closest(headingSelector))
      queueTocSync()
    inspectNodes(record.removedNodes, false)
    inspectNodes(record.addedNodes, true)
  }
}, { childList: true, subtree: true })

onBeforeUnmount(() => {
  cancelAnimationFrame(tocFrame)
  videoObserver?.disconnect()
})

const parentRoute = computed(() => getParentPath(route.path))
const entryDate = computed(() => toPlannerDate(frontmatter.date, frontmatter.lang || locale.value))

/** Comments live on X: open a new post that quotes this article and mentions the author. */
const discussUrl = computed(() => {
  if (!frontmatter.date || frontmatter.type === 'page')
    return null
  const params = new URLSearchParams({
    text: `“${frontmatter.title}”`,
    url: buildAbsoluteUrl(siteUrl, route.path),
    via: 'pidal20',
  })
  return `https://x.com/intent/post?${params}`
})
</script>

<template>
  <div>
    <div
      v-if="frontmatter.display ?? frontmatter.title"
      class="journal-leaf prose m-auto mb-10 post-head"
      :lang="frontmatter.lang"
      :class="[frontmatter.wrapperClass]"
    >
      <p v-if="entryDate" class="post-date">
        <time :datetime="String(frontmatter.date)">{{ entryDate.full }}</time>
        <span :class="`tone-${entryDate.tone}`">{{ entryDate.weekday }}</span>
        <span v-if="frontmatter.duration" class="post-duration">{{ frontmatter.duration }}</span>
      </p>
      <h1 class="post-title">
        {{ frontmatter.display ?? frontmatter.title }}
      </h1>
      <p
        v-if="frontmatter.subtitle"
        class="post-subtitle"
      >
        {{ frontmatter.subtitle }}
      </p>
      <LocaleSwitcher />

      <p v-if="frontmatter.place" class="post-meta">
        <span>{{ labels.at }}</span>
        <a v-if="frontmatter.placeLink" :href="frontmatter.placeLink" target="_blank">
          {{ frontmatter.place }}
        </a>
        <span v-else font-bold>
          {{ frontmatter.place }}
        </span>
      </p>
      <p
        v-if="frontmatter.draft"
        class="post-draft"
      >
        {{ labels.draft }}
      </p>
    </div>
    <Toc v-if="tocItems.length > 1" :items="tocItems" />
    <article
      ref="content"
      :lang="frontmatter.lang"
      class="journal-leaf"
      :class="frontmatter.class"
    >
      <slot />
    </article>

    <div v-if="discussUrl" class="journal-leaf prose m-auto discuss print:hidden">
      <a :href="discussUrl" target="_blank" rel="noopener" class="discuss-link">
        <span i-ri-twitter-x-line aria-hidden="true" />
        {{ labels.discuss }}
        <span i-ri-arrow-right-up-line class="discuss-arrow" aria-hidden="true" />
      </a>
    </div>

    <!-- Navigation back -->
    <PageBackLink v-if="parentRoute" :to="parentRoute" wrapper-class="prose m-auto mt-6 print:hidden" />
  </div>
</template>

<style scoped>
.post-head {
  margin-bottom: clamp(2rem, 5vw, 3rem);
}

/* Diary heading: the date comes first, then what happened */
.post-date {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.6em;
  margin: 0 0 0.75rem;
  padding-bottom: 0.6rem;
  border-bottom: 1px solid var(--c-line);
  color: var(--c-fg-muted);
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: 0.04em;
}

.post-duration {
  margin-left: auto;
}

.post-title {
  margin-bottom: 0;
}

.post-subtitle {
  margin: 0.5rem 0 0;
  color: var(--c-fg-muted);
  font-size: 1.125em;
  font-style: italic;
  line-height: 1.5;
}

.post-meta {
  margin: 0.875rem 0 0;
  color: var(--c-fg-muted);
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: 0.02em;
}

.post-meta + .post-meta {
  margin-top: 0.25rem;
}

.discuss {
  margin-top: 4rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--c-line);
}

.prose .discuss-link {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  color: var(--c-fg-deep);
  font-size: 1rem;
  text-decoration: none;
}

.discuss-link:hover {
  color: var(--c-accent);
}

.discuss-arrow {
  color: var(--c-fg-muted);
  transition: transform 0.2s var(--ease-out);
}

.discuss-link:hover .discuss-arrow {
  color: inherit;
  transform: translate(2px, -2px);
}

.post-draft {
  margin: 1.25rem 0 0;
  padding: 0.625rem 0.875rem;
  border-radius: 8px;
  background: color-mix(in oklch, var(--c-accent) 10%, transparent);
  color: var(--c-fg-deep);
  font-size: 0.9375rem;
}
</style>
