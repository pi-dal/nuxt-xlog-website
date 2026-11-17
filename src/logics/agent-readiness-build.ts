import { loadContentSources } from '../content/scan'
import { buildAbsoluteUrl } from './site-meta'

export interface CanonicalRouteEntry {
  path: string
  title?: string
  description?: string
  type: 'content' | 'page' | 'route'
}

interface ContentScanOptions {
  rootDir?: string
}

export async function collectCanonicalRouteEntries(options: ContentScanOptions = {}): Promise<CanonicalRouteEntry[]> {
  const sources = await loadContentSources({ ...options, patterns: ['pages/**/*.{md,vue}'] })
  return sources.map(({ path, frontmatter }) => ({
    path,
    title: frontmatter.title,
    description: frontmatter.summary,
    type: ['book', 'post'].includes(frontmatter.type) ? 'content' : 'page',
  }))
}

export async function collectCanonicalUrls(baseUrl: string, options: ContentScanOptions = {}): Promise<string[]> {
  const entries = await collectCanonicalRouteEntries(options)
  const urls = new Set<string>([buildAbsoluteUrl(baseUrl, '/')])
  for (const entry of entries) {
    urls.add(buildAbsoluteUrl(baseUrl, entry.path))
    const segments = entry.path.split('/').filter(Boolean)
    if (segments.length >= 2 && ['zh', 'en', 'ja'].includes(segments[0])) {
      urls.add(buildAbsoluteUrl(baseUrl, `/${segments[0]}/`))
      if (['posts', 'books'].includes(segments[1]))
        urls.add(buildAbsoluteUrl(baseUrl, `/${segments[0]}/${segments[1]}`))
    }
  }
  return [...urls]
}
