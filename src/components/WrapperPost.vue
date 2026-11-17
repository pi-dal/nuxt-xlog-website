<script setup lang='ts'>
import type { TocItem as TocItemType } from '~/types'
import { useHead } from '@unhead/vue'
import { useMutationObserver } from '@vueuse/core'
import { useLocale } from '~/composables/useLocale'
import { formatDate } from '~/logics'
import { getParentPath } from '~/logics/locale-routing'
import { buildAbsoluteUrl, buildContentPageHead, resolveSiteUrl } from '~/logics/site-meta'
import { extractTocItems } from '~/logics/toc'
import Toc from './Toc.vue'

const { frontmatter } = defineProps({
  frontmatter: {
    type: Object,
    required: true,
  },
})

const { locale, labels } = useLocale()
const route = useRoute()
const content = ref<HTMLDivElement>()
const tocItems = ref<TocItemType[]>([])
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
  tocItems.value = extractTocItems(content.value?.querySelectorAll('h1, h2, h3, h4') || [])
}

onMounted(() => nextTick(syncTocItems))
useMutationObserver(content, syncTocItems, { childList: true, subtree: true })

watch(() => route.fullPath, async () => {
  await nextTick()
  syncTocItems()
})

const parentRoute = computed(() => getParentPath(route.path))
</script>

<template>
  <div>
    <div
      v-if="frontmatter.display ?? frontmatter.title"
      class="prose m-auto mb-8"
      :lang="frontmatter.lang"
      :class="[frontmatter.wrapperClass]"
    >
      <h1 class="mb-0 slide-enter-50">
        {{ frontmatter.display ?? frontmatter.title }}
      </h1>
      <p
        v-if="frontmatter.date"
        class="opacity-50 !-mt-6 slide-enter-50"
      >
        {{ formatDate(frontmatter.date, false, locale) }} <span v-if="frontmatter.duration">· {{ frontmatter.duration }}</span>
      </p>

      <LocaleSwitcher class="slide-enter" />

      <p v-if="frontmatter.place" class="mt--4!">
        <span op50>{{ labels.at }}</span>
        <a v-if="frontmatter.placeLink" :href="frontmatter.placeLink" target="_blank">
          {{ frontmatter.place }}
        </a>
        <span v-else font-bold>
          {{ frontmatter.place }}
        </span>
      </p>
      <p
        v-if="frontmatter.subtitle"
        class="opacity-50 !-mt-6 italic slide-enter"
      >
        {{ frontmatter.subtitle }}
      </p>
      <p
        v-if="frontmatter.draft"
        class="slide-enter" bg-orange-4:10 text-orange-4 border="l-3 orange-4" px4 py2
      >
        {{ labels.draft }}
      </p>
    </div>
    <Toc :items="tocItems" />
    <article
      ref="content"
      :lang="frontmatter.lang"
      :class="[frontmatter.tocAlwaysOn ? 'toc-always-on' : '', frontmatter.class]"
    >
      <slot />
    </article>

    <!-- Navigation back -->
    <PageBackLink v-if="parentRoute" :to="parentRoute" wrapper-class="prose m-auto mt-8 mb-8 slide-enter animate-delay-500 print:hidden" />
  </div>
</template>
