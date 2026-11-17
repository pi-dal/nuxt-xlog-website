import type { ContentFrontmatter } from '../types/content'
import { readFile } from 'node:fs/promises'
import { basename, dirname, relative, resolve } from 'node:path'
import fg from 'fast-glob'
import matter from 'gray-matter'
import { resolveMarkdownRoutePath, resolvePathBasedRoutePath } from '../logics/content-route-path'
import { isPublishedContent, isTranslationPlaceholder } from './publication'

export const collectionPatterns = [
  'pages/{zh,en,ja}/{posts,books}/*.{md,vue}',
  // Compatibility for import fixtures and older exports; locale files win.
  'pages/{posts,books}/*.{md,vue}',
]

export interface ContentSource {
  filePath: string
  path: string
  content: string
  frontmatter: ContentFrontmatter
  collection?: 'posts' | 'books'
}

export function parseContentSource(raw: string) {
  if (raw.trimStart().startsWith('---')) {
    const { data, content } = matter(raw)
    if (isTranslationPlaceholder(content))
      data.translationStatus = 'pending'
    return { frontmatter: data as Partial<ContentFrontmatter>, content, vue: false }
  }
  const yaml = raw.match(/<route\s+lang=["']yaml["']>([\s\S]*?)<\/route>/)?.[1]
  const data = yaml ? matter(`---\n${yaml}\n---`).data : {}
  return { frontmatter: (data.meta?.frontmatter || {}) as Partial<ContentFrontmatter>, content: '', vue: true }
}

export async function readContentSource(filePath: string, rootDir = process.cwd()): Promise<ContentSource> {
  const raw = await readFile(filePath, 'utf8')
  const parsed = parseContentSource(raw)
  const relativePath = relative(resolve(rootDir, 'pages'), filePath).replaceAll('\\', '/')
  const segments = relativePath.split('/')
  const locale = ['zh', 'en', 'ja'].includes(segments[0]) ? segments.shift()! : 'zh'
  const collection = ['posts', 'books'].includes(segments[0]) ? segments[0] as 'posts' | 'books' : undefined
  const frontmatter: ContentFrontmatter = {
    title: parsed.frontmatter.title || basename(filePath).replace(/\.(?:md|vue)$/, ''),
    slug: parsed.frontmatter.slug || basename(filePath).replace(/\.(?:md|vue)$/, ''),
    type: collection === 'books' ? 'book' : collection === 'posts' ? 'post' : 'page',
    ...parsed.frontmatter,
    lang: parsed.frontmatter.lang || locale,
  }
  if (['zh', 'en', 'ja'].includes(relativePath.split('/')[0]) && frontmatter.lang !== locale)
    throw new Error(`Content language does not match its directory: ${filePath}`)
  const date: unknown = frontmatter.date
  if (date instanceof Date)
    frontmatter.date = date.toISOString()
  if (isTranslationPlaceholder(parsed.content))
    frontmatter.translationStatus = 'pending'

  const path = parsed.vue
    ? resolvePathBasedRoutePath({ filePath, frontmatter, rootDir }).replace(/\/index$/, '')
    : resolveMarkdownRoutePath({ filePath, frontmatter, rootDir })

  let content = parsed.content
  if (parsed.vue) {
    const imports = [...raw.matchAll(/import\(['"]([^'"]+\.md)['"]\)/g)]
    const chunks = await Promise.all(imports.map(async ([, specifier]) => {
      const chunkPath = specifier.startsWith('~/')
        ? resolve(rootDir, 'src', specifier.slice(2))
        : resolve(dirname(filePath), specifier)
      return matter(await readFile(chunkPath, 'utf8')).content
    }))
    // Vue-only articles still have a useful feed entry linking to the full page.
    content = chunks.length ? chunks.join('\n\n') : frontmatter.summary || frontmatter.title
  }

  return { filePath, path, content, frontmatter, collection }
}

export async function loadContentSources(options: {
  rootDir?: string
  patterns?: string[]
  includeUnpublished?: boolean
} = {}) {
  const rootDir = options.rootDir || process.cwd()
  const files = await fg(options.patterns || collectionPatterns, { cwd: rootDir, absolute: true })
  const sources = await Promise.all(files.sort().filter(file => !file.includes('[')).map(file => readContentSource(file, rootDir)))
  const byPath = new Map<string, ContentSource>()
  for (const source of sources) {
    const existing = byPath.get(source.path)
    const localized = /\/pages\/(?:zh|en|ja)\//.test(source.filePath.replaceAll('\\', '/'))
    if (!existing || localized)
      byPath.set(source.path, source)
  }
  return [...byPath.values()]
    .filter(source => source.path === '/' || !byPath.has(`/zh${source.path}`))
    .filter(source => options.includeUnpublished || isPublishedContent(source.frontmatter))
    .sort((a, b) => a.path.localeCompare(b.path))
}
