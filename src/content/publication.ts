import type { ContentFrontmatter } from '../types/content'

/** Metadata-only translations are never published as complete articles. */
export function isPublishedContent(frontmatter: Pick<ContentFrontmatter, 'draft' | 'translationStatus'>) {
  return !frontmatter.draft && frontmatter.translationStatus !== 'pending'
}

export function isTranslationPlaceholder(content: string) {
  return ['Reading notes.', '読書ノート。'].includes(content.trim())
}
