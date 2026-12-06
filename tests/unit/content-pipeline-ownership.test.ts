import { readFileSync } from 'node:fs'
import fg from 'fast-glob'
import { describe, expect, it } from 'vitest'

/**
 * Failure mode from the agent-text audit (2026-12-06): agents computing content
 * metadata in scripts/generate-content-entries.ts instead of src/content/scan.ts,
 * so it never reached RSS, routing, or runtime loaders. scan.ts is the canonical
 * content pipeline; generation scripts must consume its output, not re-derive it.
 */
describe('content pipeline ownership', () => {
  it('keeps markdown body parsing out of generation scripts', () => {
    const offenders = fg.sync('scripts/*.ts')
      // Translators rewrite frontmatter in place; they do not produce site content metadata.
      .filter(file => !file.includes('translate-'))
      .filter(file => /gray-matter/.test(readFileSync(file, 'utf8')))
    expect(offenders).toEqual([])
  })

  it('generate-content-entries consumes scan output instead of re-reading page files', () => {
    const script = readFileSync('scripts/generate-content-entries.ts', 'utf8')
    expect(script).toContain('loadContentSources')
    // No independent frontmatter/content extraction: entries must inherit scan-computed metadata.
    expect(script).not.toMatch(/matter\(|parseContentSource|estimateReadingMinutes\s*\(\)/)
  })
})
