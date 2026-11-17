import { describe, expect, it } from 'vitest'
import { getHashId, getInternalNavigationTarget } from '~/logics/anchor-navigation'

const current = 'https://pi-dal.com/zh/posts/example?view=full'

describe('internal link navigation', () => {
  it('preserves encoded query values, repeated parameters, and Unicode heading IDs', () => {
    expect(getInternalNavigationTarget('/en/posts?tag=a&tag=b&q=a%20b#details', current))
      .toBe('/en/posts?tag=a&tag=b&q=a%20b#details')
    expect(getInternalNavigationTarget('#第一节', current))
      .toBe('/zh/posts/example?view=full#%E7%AC%AC%E4%B8%80%E8%8A%82')
    expect(getHashId('#1-intro:notes')).toBe('1-intro:notes')
    expect(getHashId('#%E7%AC%AC%E4%B8%80%E8%8A%82')).toBe('第一节')
    expect(getHashId('#%E0%A4%A')).toBeNull()
  })

  it('leaves other origins and non-HTTP schemes to the browser', () => {
    expect(getInternalNavigationTarget('https://example.com/page', current)).toBeNull()
    expect(getInternalNavigationTarget('mailto:hello@example.com', current)).toBeNull()
  })
})
