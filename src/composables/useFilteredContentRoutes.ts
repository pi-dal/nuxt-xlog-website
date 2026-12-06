import type { StaticContentEntry } from '~/content/content-entries'
import type { ContentType } from '~/types/content'
import { computed, toValue } from 'vue'
import { isPublishedContent } from '~/content/publication'
import { normalizeContentType } from '~/types/content'

export interface ContentRouteEntry {
  date?: string
  draft: boolean
  image?: string
  lang?: string
  path: string
  slug: string
  summary?: string
  tags: string[]
  title: string
  type: ContentType
}

export interface ExtractOptions {
  collection?: 'books' | 'posts'
  lang?: string
  type?: ContentType
}

export function useFilteredContentRoutes(
  sourceEntries: StaticContentEntry[],
  input: ExtractOptions | (() => ExtractOptions) = {},
): import('vue').ComputedRef<ContentRouteEntry[]> {
  return computed(() => {
    const options = toValue(input)
    const all = sourceEntries
      .filter(entry => !options.collection || entry.collection === options.collection)
      .filter(entry => !options.lang || entry.lang === options.lang)
      .filter(isPublishedContent)
      .map(entry => ({
        path: entry.path,
        title: entry.title,
        slug: entry.slug,
        lang: entry.lang,
        date: entry.date,
        summary: entry.summary,
        type: normalizeContentType(entry.type),
        tags: [] as string[],
        draft: false,
      }))

    const bySlug = new Map<string, ContentRouteEntry>()
    for (const entry of all) {
      const existing = bySlug.get(entry.slug)
      if (!existing) {
        bySlug.set(entry.slug, entry)
      }
      else {
        const entryHasLocale = entry.path.split('/').filter(Boolean).length >= 2 && ['en', 'zh', 'ja'].includes(entry.path.split('/').filter(Boolean)[0])
        const existingHasLocale = existing.path.split('/').filter(Boolean).length >= 2 && ['en', 'zh', 'ja'].includes(existing.path.split('/').filter(Boolean)[0])
        if (entryHasLocale && !existingHasLocale)
          bySlug.set(entry.slug, entry)
      }
    }

    return [...bySlug.values()]
      .sort((a, b) => {
        if (!a.date && !b.date)
          return a.title.localeCompare(b.title)
        if (!a.date)
          return 1
        if (!b.date)
          return -1
        return +new Date(b.date) - +new Date(a.date)
      }) as ContentRouteEntry[]
  })
}
