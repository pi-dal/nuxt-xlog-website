import { existsSync, readFileSync } from 'node:fs'
import fg from 'fast-glob'
import { describe, expect, it } from 'vitest'

describe('typeScript source ownership', () => {
  it('has no emitted JavaScript siblings that can shadow source or tests', () => {
    const sources = fg.sync(['src/**/*.ts', 'scripts/**/*.ts', 'tests/**/*.ts', '*.config.ts'])
    expect(sources.filter(file => existsSync(file.replace(/\.ts$/, '.js')))).toEqual([])
    expect(JSON.parse(readFileSync('tsconfig.json', 'utf8')).compilerOptions.noEmit).toBe(true)
  })
})
