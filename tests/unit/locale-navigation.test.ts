import { describe, expect, it } from 'vitest'
import legacySlugs from '~/content/legacy-book-slugs.json'
import {
  buildLocaleCookie,
  buildLocaleNavigation,
  getLocaleFromCookie,
  getLocaleFromPath,
  getParentPath,
  getPreferredLocale,
  hasConcreteRoute,
  isPublishedPath,
  localizeBareEntryPath,
  resolveLocaleRedirect,
} from '~/logics/locale-routing'

const labels = { zh: 'ZH', en: 'EN', ja: 'JA' } as const

describe('locale navigation', () => {
  it('offers real published translations, never metadata-only book pages', () => {
    const book = buildLocaleNavigation({ currentFullPath: '/zh/books/na-wa-er-bao-dian', labels, routeExists: isPublishedPath })
    expect(book.map(item => item.locale)).toEqual(['zh'])
    const post = buildLocaleNavigation({ currentFullPath: '/zh/posts/knowledge-flow', labels, routeExists: isPublishedPath })
    expect(post.map(item => item.locale)).toEqual(['zh', 'en', 'ja'])
  })

  it('does not offer language navigation on an unlocalized page', () => {
    expect(buildLocaleNavigation({ currentFullPath: '/embeds', labels, routeExists: path => path === '/embeds' })).toEqual([])
  })

  it('preserves query parameters and keeps a heading hash only in the same language', () => {
    const items = buildLocaleNavigation({ currentFullPath: '/zh/posts/example?tag=a&tag=b#details', labels, routeExists: () => true })
    expect(items.find(item => item.locale === 'zh')?.to).toBe('/zh/posts/example?tag=a&tag=b#details')
    expect(items.find(item => item.locale === 'en')?.to).toBe('/en/posts/example?tag=a&tag=b')
  })

  it('parses cookie boundaries and normalizes regional language preferences', () => {
    expect(getLocaleFromCookie('other_locale=ja')).toBeNull()
    expect(getLocaleFromCookie('theme=dark; locale=en-US')).toBe('en')
    expect(getLocaleFromCookie('locale=de')).toBeNull()
    expect(getPreferredLocale('en;q=0.4,zh;q=0,JA-jp;q=1')).toBe('ja')
    expect(getPreferredLocale('de,ZH-hans;q=0.5')).toBe('zh')
    expect(getLocaleFromPath('/ja/books/example')).toBe('ja')
    expect(buildLocaleCookie('/en/posts/example')).toContain('locale=en')
    expect(buildLocaleCookie('/embeds')).toBeNull()
  })

  it('does not count a catch-all 404 record as an existing route', () => {
    expect(hasConcreteRoute({ matched: [{ name: '/[...404]' }] })).toBe(false)
    expect(hasConcreteRoute({ matched: [{}, { name: '/[...404]' }] })).toBe(false)
    expect(hasConcreteRoute({ matched: [] })).toBe(false)
    expect(hasConcreteRoute({ matched: [{ name: '/zh/posts/example' }] })).toBe(true)
  })

  it('normalizes bare entries and aliases without losing query or hash', () => {
    expect(localizeBareEntryPath('/home/', 'en')).toBe('/en')
    expect(resolveLocaleRedirect('/posts?tag=a&tag=b#intro', 'en')).toBe('/en/posts?tag=a&tag=b#intro')
    expect(resolveLocaleRedirect('/home?from=old', 'ja')).toBe('/ja?from=old')
    expect(resolveLocaleRedirect('/zh/links/', 'en')).toBe('/zh/friends')
    expect(resolveLocaleRedirect('/blog/knowledge-flow', 'ja')).toBe('/ja/posts/knowledge-flow')
    expect(resolveLocaleRedirect('/zh/posts/knowledge-flow', 'en')).toBeNull()
    expect(resolveLocaleRedirect('/en/posts/not-a-real-post', 'en')).toBeNull()
    expect(resolveLocaleRedirect('/photos', 'en')).toBeNull()
    expect(resolveLocaleRedirect('/%E0%A4%A', 'en')).toBeNull()
    expect(resolveLocaleRedirect(`/zh/books/${encodeURIComponent('不存在')}`, 'en')).toBeNull()
    expect(resolveLocaleRedirect('/%2Fexample.com/path', 'en')).toBeNull()
  })

  it('recovers every migrated book URL and avoids redirect loops', () => {
    expect(Object.keys(legacySlugs).length).toBeGreaterThan(80)
    for (const [oldSlug, slug] of Object.entries(legacySlugs)) {
      for (const prefix of ['/books', '/zh/books', '/en/books', '/ja/books']) {
        const destination = resolveLocaleRedirect(`${prefix}/${encodeURIComponent(oldSlug)}?q=a%20b#section`, 'en')
        expect(destination).toBe(`/zh/books/${slug}?q=a%20b#section`)
        expect(isPublishedPath(`/zh/books/${slug}`)).toBe(true)
        expect(resolveLocaleRedirect(destination!, 'en')).toBeNull()
      }
    }
  })

  it('falls back only for known missing translations and finds real parents', () => {
    expect(resolveLocaleRedirect('/en/books/na-wa-er-bao-dian', 'en')).toBe('/zh/books/na-wa-er-bao-dian')
    expect(getParentPath('/en/about')).toBe('/en')
    expect(getParentPath('/ja/books/example/')).toBe('/ja/books')
    expect(getParentPath('/zh/books')).toBe('/zh')
    expect(getParentPath('/en')).toBeNull()
    expect(getParentPath('/')).toBeNull()
  })
})
