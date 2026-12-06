import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const rootDir = resolve(__dirname, '../..')

/** Guards the invariant that content-paths/content-entries are generated artifacts, never hand-edited. */
describe('generated content artifacts', () => {
  it('match the output of scripts/generate-content-entries.ts', () => {
    const copy = mkdtempSync(join(tmpdir(), 'content-entries-'))
    try {
      execFileSync('cp', ['src/content/content-paths.ts', 'src/content/content-entries.ts', copy], { cwd: rootDir })
      execFileSync('pnpm', ['exec', 'tsx', 'scripts/generate-content-entries.ts'], { cwd: rootDir, stdio: 'pipe' })
      for (const file of ['content-paths.ts', 'content-entries.ts']) {
        expect(readFileSync(join(rootDir, 'src/content', file), 'utf8'), file)
          .toBe(readFileSync(join(copy, file), 'utf8'))
      }
    }
    finally {
      for (const file of ['content-paths.ts', 'content-entries.ts'])
        execFileSync('cp', [join(copy, file), join(rootDir, 'src/content', file)])
      rmSync(copy, { recursive: true, force: true })
    }
  }, 30000)
})
