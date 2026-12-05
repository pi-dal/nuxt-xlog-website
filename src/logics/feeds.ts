import type { SupportedLocale } from './locale-routing'

/** Each locale publishes these feeds (see scripts/rss.ts); every feed is one kind × one language. */
export const feedKinds = [
  { key: 'all', file: 'feed.xml' },
  { key: 'posts', file: 'blog-feed.xml' },
  { key: 'books', file: 'books-feed.xml' },
] as const

export type FeedKind = typeof feedKinds[number]['key']

export function feedHref(locale: SupportedLocale, kind: FeedKind) {
  return `/${locale}/${feedKinds.find(feed => feed.key === kind)!.file}`
}
