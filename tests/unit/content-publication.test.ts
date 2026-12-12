import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import fs from 'fs-extra'
import { afterEach, describe, expect, it } from 'vitest'
import { contentEntries, pendingTranslationPaths, publishedPagePaths } from '~/content/content-entries'
import { loadMarkdownContentEntries } from '~/content/files'
import { isPublishedContent } from '~/content/publication'
import { loadContentSources } from '~/content/scan'
import { collectCanonicalRouteEntries } from '~/logics/agent-readiness-build'
import { generateContentEntries } from '../../scripts/generate-content-entries'

const temporaryDirectories: string[] = []
afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map(path => rm(path, { recursive: true, force: true })))
})

async function fixture() {
  const rootDir = await mkdtemp(join(tmpdir(), 'content-publication-'))
  temporaryDirectories.push(rootDir)
  return rootDir
}

const article = (title: string, extra = '', body = 'Complete article body.') => `---\ntitle: ${title}\nslug: example\ntype: post\n${extra}\n---\n${body}\n`

describe('canonical publishing pipeline', () => {
  it('uses locale content instead of its legacy duplicate, even when the locale version is unpublished', async () => {
    const rootDir = await fixture()
    await fs.outputFile(join(rootDir, 'pages/posts/example.md'), article('Old version'))
    await fs.outputFile(join(rootDir, 'pages/zh/posts/example.md'), article('Current version'))
    let sources = await loadContentSources({ rootDir })
    expect(sources).toHaveLength(1)
    expect(sources[0].frontmatter.title).toBe('Current version')
    await fs.outputFile(join(rootDir, 'pages/zh/posts/example.md'), article('Private version', 'draft: true'))
    sources = await loadContentSources({ rootDir })
    expect(sources).toEqual([])
  })

  it('excludes pending translations from feeds, sitemap, and public manifests', async () => {
    const rootDir = await fixture()
    await fs.outputFile(join(rootDir, 'pages/zh/posts/example.md'), article('Original', 'lang: zh'))
    await fs.outputFile(join(rootDir, 'pages/en/posts/example.md'), article('Pending', 'lang: en\ntranslationStatus: pending'))
    await fs.outputFile(join(rootDir, 'pages/ja/posts/example.md'), article('Placeholder', 'lang: ja', '読書ノート。'))
    await fs.outputFile(join(rootDir, 'pages/en/posts/private.md'), article('Private title', 'lang: en\ndraft: true').replace('slug: example', 'slug: private'))
    const feed = await loadMarkdownContentEntries({ rootDir, baseUrl: 'https://example.com', patterns: ['pages/**/*.md'] })
    expect(feed.map(entry => entry.url)).toEqual(['https://example.com/zh/posts/example'])
    expect((await collectCanonicalRouteEntries({ rootDir })).map(entry => entry.path)).toEqual(['/zh/posts/example'])
    await fs.ensureDir(join(rootDir, 'src/content'))
    await generateContentEntries(rootDir)
    const readManifest = async () => (await Promise.all(['content-entries.ts', 'content-paths.ts'].map(file => readFile(join(rootDir, 'src/content', file), 'utf8')))).join('\n')
    const manifest = await readManifest()
    const listing = (locale: string) => readFile(join(rootDir, 'src/content', `content-posts.${locale}.ts`), 'utf8')
    expect(await listing('zh')).toContain('Original')
    expect(await listing('en')).not.toMatch(/Original|Pending|Private title/)
    expect(manifest).not.toContain('"title": "Pending"')
    expect(manifest).not.toContain('Private title')
    expect(manifest).not.toContain('/en/posts/private')
    expect(JSON.parse(manifest.match(/publishedPagePaths: string\[\] = (\[[\s\S]*?\])/u)![1])).not.toContain('/en/posts/example')
    await fs.outputFile(join(rootDir, 'pages/en/posts/example.md'), article('Finished translation', 'lang: en\ntranslationStatus: complete'))
    await generateContentEntries(rootDir)
    const updated = await readManifest()
    expect(await listing('en')).toContain('Finished translation')
    expect(await listing('zh')).not.toContain('Finished translation')
    expect(JSON.parse(updated.match(/publishedPagePaths: string\[\] = (\[[\s\S]*?\])/u)![1])).toContain('/en/posts/example')
  })

  it('publishes real Vue chapter content exactly once and excludes placeholders in this repository', async () => {
    const entries = await loadMarkdownContentEntries({ baseUrl: 'https://pi-dal.com', patterns: ['pages/{zh,en,ja}/{posts,books}/*.{md,vue}'] })
    expect(new Set(entries.map(entry => entry.url)).size).toBe(entries.length)
    const physics = entries.find(entry => entry.url === 'https://pi-dal.com/zh/posts/STR-Four-Vector-Basic-Transformation')
    expect(physics?.content.length).toBeGreaterThan(1000)
    expect(physics?.html).toContain('<h2>')
    expect(entries.some(entry => ['Reading notes.', '読書ノート。'].includes(entry.content.trim()))).toBe(false)
    expect(pendingTranslationPaths).toHaveLength(176)
    expect(contentEntries.every(isPublishedContent)).toBe(true)
    expect(pendingTranslationPaths.some(path => publishedPagePaths.includes(path) || contentEntries.some(entry => entry.path === path))).toBe(false)
  })
})
