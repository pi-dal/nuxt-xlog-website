import { describe, expect, it } from 'vitest'
import { listShellChildren, resolveShellPath } from '~/logics/console-shell'

describe('console shell: cd', () => {
  it('climbs one level with ..', () => {
    expect(resolveShellPath('/zh/posts/knowledge-flow', '..')).toBe('/zh/posts')
    expect(resolveShellPath('/zh/posts', '..')).toBe('/zh')
  })

  it('stays at the locale root when there is nowhere higher to go', () => {
    expect(resolveShellPath('/zh', '..')).toBe('/zh')
    expect(resolveShellPath('/en/posts', '../../..')).toBe('/en')
  })

  it('goes home with ~, / or nothing', () => {
    expect(resolveShellPath('/ja/books/x', '~')).toBe('/ja')
    expect(resolveShellPath('/ja/books/x', '/')).toBe('/ja')
    expect(resolveShellPath('/en/posts', '')).toBe('/en')
  })

  it('resolves relative and home-relative paths', () => {
    expect(resolveShellPath('/zh', 'posts')).toBe('/zh/posts')
    expect(resolveShellPath('/zh/posts', './knowledge-flow')).toBe('/zh/posts/knowledge-flow')
    expect(resolveShellPath('/zh/posts/a', '../../books')).toBe('/zh/books')
    expect(resolveShellPath('/en/posts/a', '~/projects')).toBe('/en/projects')
  })

  it('localizes bare absolute paths and keeps locale-prefixed ones', () => {
    expect(resolveShellPath('/ja/posts', '/books')).toBe('/ja/books')
    expect(resolveShellPath('/ja/posts', '/zh/chat')).toBe('/zh/chat')
  })

  it('ignores query strings and trailing slashes in the current path', () => {
    expect(resolveShellPath('/zh/posts/?q=1#top', '..')).toBe('/zh')
  })
})

describe('console shell: list', () => {
  const routes = ['/zh', '/zh/posts', '/zh/posts/a', '/zh/posts/b', '/zh/posts/b/extra', '/zh/books', '/en/posts', '/zh/:all(.*)']
  const meta = new Map([
    ['/zh/posts/a', { title: 'A', date: '2025-01-01' }],
    ['/zh/posts/b', { title: 'B', date: '2026-01-01' }],
  ])

  it('lists only direct children, newest first', () => {
    expect(listShellChildren('/zh/posts', routes, meta).map(child => child.name)).toEqual(['b', 'a'])
  })

  it('lists sections under the locale root and skips dynamic routes', () => {
    expect(listShellChildren('/zh', routes, meta).map(child => child.path)).toEqual(['/zh/books', '/zh/posts'])
  })

  it('returns nothing for a leaf page', () => {
    expect(listShellChildren('/zh/posts/a', routes, meta)).toEqual([])
  })
})
