import type { ContentFrontmatter } from '../types/content'
import MarkdownIt from 'markdown-it'
import { loadContentSources } from './scan'

const markdown = new MarkdownIt({ html: true, breaks: true, linkify: true })

export interface MarkdownContentEntry {
  content: string
  filePath: string
  frontmatter: ContentFrontmatter
  html: string
  url: string
}

export async function loadMarkdownContentEntries(options: {
  baseUrl: string
  patterns: string[]
  rootDir?: string
}): Promise<MarkdownContentEntry[]> {
  const sources = await loadContentSources(options)
  const baseUrl = options.baseUrl.replace(/\/+$/, '')
  return sources.map(({ content, filePath, frontmatter, path }) => ({
    content,
    filePath,
    frontmatter,
    html: markdown.render(content)
      .replace(/src="\/([^"]+)"/g, `src="${baseUrl}/$1"`)
      .replace(/href="\/([^"]+)"/g, `href="${baseUrl}/$1"`),
    url: `${baseUrl}${path}`,
  }))
}
