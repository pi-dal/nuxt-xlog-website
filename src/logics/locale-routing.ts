import { pendingTranslationPaths, publishedPagePaths } from '../content/content-entries'
import legacyBookSlugs from '../content/legacy-book-slugs.json'

export const supportedLocales = ['zh', 'en', 'ja'] as const
export type SupportedLocale = typeof supportedLocales[number]

const publishedPaths = new Set(publishedPagePaths)
const unpublishedPaths = new Set(pendingTranslationPaths)
const bookAliases: Record<string, string> = legacyBookSlugs

export function getLocaleFromPath(path: string): SupportedLocale | null {
  const locale = path.split(/[?#]/, 1)[0].split('/').filter(Boolean)[0]
  return supportedLocales.includes(locale as SupportedLocale) ? locale as SupportedLocale : null
}

function normalizeLocale(value: string): SupportedLocale | null {
  const language = value.trim().toLowerCase().split('-')[0]
  return supportedLocales.includes(language as SupportedLocale) ? language as SupportedLocale : null
}

export function getLocaleFromCookie(cookie: string): SupportedLocale | null {
  const value = cookie.match(/(?:^|;\s*)locale=([^;]+)/)?.[1]
  return value ? normalizeLocale(value) : null
}

export function getPreferredLocale(acceptLanguage: string): SupportedLocale {
  const candidates = acceptLanguage.split(',').map((entry, index) => {
    const [language, ...params] = entry.trim().split(';')
    const q = params.find(param => /^q=/i.test(param.trim()))
    const quality = q ? Number(q.trim().slice(2)) : 1
    return { locale: normalizeLocale(language), quality, index }
  }).filter(entry => entry.locale && entry.quality > 0 && entry.quality <= 1).sort((a, b) => b.quality - a.quality || a.index - b.index)
  return candidates[0]?.locale || 'zh'
}

export function buildLocaleCookie(path: string): string | null {
  const locale = getLocaleFromPath(path)
  return locale ? `locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax` : null
}

export function hasConcreteRoute(resolution: { matched: Array<{ name?: unknown }> }): boolean {
  return resolution.matched.length > 0 && !resolution.matched.some(record => record.name === '/[...404]')
}

export function localizeBareEntryPath(path: string, locale: SupportedLocale): string | null {
  const normalized = path.replace(/\/+$/, '') || '/'
  if (normalized === '/home')
    return `/${locale}`
  if (/^\/(?:posts|books)(?:\/|$)/.test(normalized) || ['/', '/projects', '/chat', '/about', '/friends'].includes(normalized))
    return `/${locale}${normalized === '/' ? '' : normalized}`
  return null
}

export function isPublishedPath(path: string) {
  return publishedPaths.has(path.replace(/\/+$/, '') || '/')
}

/** Shared by Cloudflare and Vue Router. Only known content gets a fallback. */
export function resolveLocaleRedirect(fullPath: string, preferredLocale: SupportedLocale): string | null {
  const suffixIndex = fullPath.search(/[?#]/)
  const rawPath = suffixIndex < 0 ? fullPath : fullPath.slice(0, suffixIndex)
  const suffix = suffixIndex < 0 ? '' : fullPath.slice(suffixIndex)
  let path: string
  try {
    path = decodeURIComponent(rawPath).replace(/\/+$/, '') || '/'
  }
  catch {
    return null
  }

  path = path.replace(/^\/de(?=\/|$)/, '/zh')
  path = path.replace(/^\/blog(?=\/|$)/, '/posts')
  path = path.replace(/^\/(zh|en|ja)\/links$/, '/$1/friends')
  path = path.replace(/^\/(zh|en|ja)\/(?:search|category(?:\/.*)?|tags(?:\/.*)?)$/, '/$1/posts')
  path = localizeBareEntryPath(path, preferredLocale) || path
  path = path.replace(/^(\/(?:zh|en|ja)\/books\/)([^/]+)$/, (_, prefix, slug) => `${prefix}${bookAliases[slug] || slug}`)

  // A missing translation of a known article resolves to a published variant.
  if (/^\/(?:zh|en|ja)\/(?:posts|books)\/.+/.test(path) && !publishedPaths.has(path)) {
    const original = path.replace(/^\/(?:zh|en|ja)/, '/zh')
    if (publishedPaths.has(original))
      path = original
    else if (unpublishedPaths.has(path))
      return null
  }

  const base = 'https://local.invalid'
  const destination = new URL(path, base)
  if (destination.origin !== base)
    return null
  const sourcePath = new URL(rawPath, base).pathname
  return destination.pathname !== sourcePath ? `${destination.pathname}${suffix}` : null
}

export function getParentPath(path: string): string | null {
  const clean = path.replace(/\/+$/, '') || '/'
  if (clean === '/' || /^\/(?:zh|en|ja)$/.test(clean))
    return null
  return clean.split('/').slice(0, -1).join('/') || '/'
}

export function buildLocaleNavigation<T extends string>(options: {
  currentFullPath: string
  labels: Record<SupportedLocale, T>
  routeExists: (path: string) => boolean
}) {
  const url = new URL(options.currentFullPath, 'https://local.invalid')
  const currentLocale = getLocaleFromPath(url.pathname) || 'zh'
  return supportedLocales.map((locale) => {
    const path = getLocaleFromPath(url.pathname)
      ? url.pathname.replace(/^\/(?:zh|en|ja)(?=\/|$)/, `/${locale}`)
      : `/${locale}${url.pathname === '/' ? '' : url.pathname}`
    return {
      locale,
      label: options.labels[locale],
      active: locale === currentLocale,
      path,
      // Translated headings have different IDs; start the translated page at its top.
      to: `${path}${url.search}${locale === currentLocale ? url.hash : ''}`,
    }
  }).filter(item => !unpublishedPaths.has(item.path) && options.routeExists(item.path)).map(({ path: _path, ...item }) => item)
}

export function getLocaleAlternates(path: string) {
  return buildLocaleNavigation({ currentFullPath: path, labels: { zh: 'zh', en: 'en', ja: 'ja' }, routeExists: isPublishedPath })
    .map(item => ({ lang: item.locale, path: item.to }))
}
