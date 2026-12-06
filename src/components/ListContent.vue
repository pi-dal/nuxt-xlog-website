<script setup lang="ts">
import type { StaticContentEntry } from '~/content/content-entries'
import { useHead } from '@unhead/vue'
import { useRoute } from 'vue-router'
import { useFilteredContentRoutes } from '~/composables/useFilteredContentRoutes'
import { useLocale } from '~/composables/useLocale'
import { getYearHeadingClassNames, groupContentEntriesByYear, toPlannerDate } from '~/logics/content-list'
import { buildCollectionPageHead } from '~/logics/site-meta'

interface Props {
  collection: 'books' | 'posts'
  description: string
  emptyMessage?: string
  lang?: string
  path?: string
  sourceEntries?: StaticContentEntry[]
  title: string
}

const props = withDefaults(defineProps<Props>(), {
  emptyMessage: undefined,
  lang: undefined,
  path: undefined,
  sourceEntries: () => [],
})

const { locale, labels } = useLocale()
const entries = useFilteredContentRoutes(props.sourceEntries, () => ({ collection: props.collection, lang: props.lang || locale.value }))
const route = useRoute()
const groups = computed(() => groupContentEntriesByYear(entries.value))
const yearHeadingClassNames = getYearHeadingClassNames()

const collectionPath = computed(() => props.path || route.path)

const datedGroups = computed(() => {
  const lang = props.lang || locale.value
  return groups.value.map(group => ({
    label: group.label,
    items: group.entries.map(entry => ({ entry, date: toPlannerDate(entry.date, lang) })),
  }))
})

useHead(() => buildCollectionPageHead({
  collection: props.collection,
  description: props.description,
  path: collectionPath.value,
  title: props.title,
}))
</script>

<template>
  <div class="column">
    <header class="page-head">
      <h1 class="page-title">
        {{ title }}
      </h1>
      <p class="page-lede">
        {{ description }}
      </p>
      <LocaleSwitcher />
    </header>

    <div v-if="entries.length" class="slide-enter">
      <section
        v-for="group in datedGroups"
        :key="group.label"
        class="year-group"
        :aria-label="group.label"
      >
        <h2 :class="yearHeadingClassNames">
          {{ group.label }}
        </h2>

        <ol class="entries">
          <li v-for="{ entry, date } in group.items" :key="entry.path">
            <RouterLink :to="entry.path" class="entry">
              <time v-if="date" :datetime="entry.date" class="entry-date">
                <span class="entry-day">{{ date.day }}</span>
                <span class="entry-weekday" :class="`tone-${date.tone}`">{{ date.weekday }}</span>
              </time>
              <span v-else class="entry-date" aria-hidden="true" />
              <span class="entry-body">
                <span class="entry-title">{{ entry.title }}</span>
                <span v-if="entry.summary" class="entry-summary">{{ entry.summary }}</span>
              </span>
            </RouterLink>
          </li>
        </ol>
      </section>
    </div>

    <div v-else class="empty">
      <p>{{ emptyMessage || (locale !== 'zh' ? labels.untranslated : labels.empty) }}</p>
      <RouterLink v-if="locale !== 'zh'" :to="`/zh/${collection}`">
        {{ labels.original }}
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.page-head {
  margin-bottom: clamp(2.5rem, 6vw, 4rem);
}

.page-title {
  margin: 0;
  color: var(--c-fg-deep);
  font-size: clamp(1.875rem, 1.4rem + 2vw, 2.5rem);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.2;
  text-wrap: balance;
}

.page-lede {
  margin: 0.75rem 0 0;
  max-width: 34em;
  color: var(--c-fg-muted);
  font-size: 1.0625rem;
  line-height: 1.7;
}

.year-group + .year-group {
  margin-top: clamp(2.5rem, 6vw, 3.5rem);
}

/* The year: an almanac running head, set in numerals only */
.year-heading {
  margin: 0 0 0.75rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--c-line);
  color: var(--c-fg-muted);
  font-size: 0.875rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums lining-nums;
}

.entries {
  margin: 0;
  padding: 0;
  list-style: none;
}

.entries > li {
  margin: 0;
  padding: 0;
  content-visibility: auto;
  contain-intrinsic-size: auto 4.5rem;
}

.entries > li::before {
  content: none;
}

.entry {
  display: grid;
  grid-template-columns: 3.75rem 1fr;
  gap: 1rem;
  align-items: baseline;
  padding: 0.7rem 0;
  color: inherit;
  text-decoration: none;
}

.entry-date {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  color: var(--c-fg-muted);
  font-size: 0.875rem;
  line-height: 1.3;
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: 0.02em;
}

.entry-weekday {
  font-size: 0.75rem;
  letter-spacing: 0.04em;
}

.entry-body {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.entry-title {
  color: var(--c-fg-deep);
  font-size: 1.125rem;
  line-height: 1.45;
  text-wrap: pretty;
  transition: color 0.15s ease;
}

.entry:hover .entry-title,
.entry:focus-visible .entry-title {
  color: var(--c-accent);
}

.entry-summary {
  color: var(--c-fg-muted);
  font-size: 0.9375rem;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.empty {
  color: var(--c-fg-muted);
}

@media (max-width: 479px) {
  .entry {
    grid-template-columns: 3rem 1fr;
    gap: 0.75rem;
  }

  .entry-title {
    font-size: 1.0625rem;
  }
}
</style>
