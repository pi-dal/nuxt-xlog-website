import { readFileSync } from 'node:fs'
import fg from 'fast-glob'
import { describe, expect, it } from 'vitest'

describe('repository hygiene', () => {
  it('keeps build scripts in TypeScript (except documented exceptions)', () => {
    const allowed = new Set(['scripts/build-fonts.py'])
    const offenders = fg.sync(['scripts/**/*.js', 'scripts/**/*.mjs', 'scripts/**/*.cjs'])
      .filter(file => !allowed.has(file))
    expect(offenders).toEqual([])
  })

  it('keeps real API keys and secrets out of committed files', () => {
    const files = fg.sync(['**/*.{md,ts,js,vue,json,yaml,yml}'], {
      ignore: ['node_modules/**', 'dist/**', 'coverage/**', '.wrangler/**', 'pnpm-lock.yaml', 'eval/**', '.git/**'],
    })
    const offenders = files.filter((file) => {
      const text = readFileSync(file, 'utf8')
      // Match assignments with a concrete-looking credential, not placeholders or env lookups.
      return /CREEM_API_KEY\s*=(?![`'"]?(?:your|xxx|<|\$|process|env))\w{16,}/.test(text)
    })
    expect(offenders).toEqual([])
  })

  it('keeps Vue single-file components script-setup + TypeScript', () => {
    const files = fg.sync('src/**/*.vue')
    const offenders = files.filter((file) => {
      const text = readFileSync(file, 'utf8')
      // Pure-template partials (icons, markers) need no script block at all.
      if (!/<script[\s>]/.test(text))
        return false
      return !/<script setup(?:\s[^>]*)?lang=["']ts["']/.test(text)
    })
    expect(offenders).toEqual([])
  })
})
