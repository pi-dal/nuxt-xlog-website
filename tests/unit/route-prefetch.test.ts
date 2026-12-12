import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { installRoutePrefetch } from '~/logics/route-prefetch'

const listeners = new Map<string, (event: unknown) => void>()
class Link extends URL {
  closest() { return this }
  hasAttribute() { return false }
  contains(other: unknown) { return this === other }
  isConnected = true
}

function emit(type: string, link: Link, relatedTarget?: Link) {
  listeners.get(type)?.({ type, target: link, relatedTarget, pointerType: 'mouse' })
}

const links = ['a', 'b', 'c'].map(slug => new Link(`https://example.com/${slug}`))
const load = vi.fn(async () => ({ default: { template: '<p />' } }))

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('Element', Link)
  vi.stubGlobal('HTMLAnchorElement', Link)
  vi.stubGlobal('location', new URL('https://example.com/'))
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('document', { addEventListener: (type: string, fn: () => void) => listeners.set(type, fn) })
  const router = createRouter({ history: createMemoryHistory(), routes: links.map(link => ({ path: link.pathname, component: load })) })
  installRoutePrefetch(router)
})

afterEach(() => {
  listeners.clear()
  load.mockClear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('route prefetch', () => {
  it('does not download anything when the pointer crosses the list', async () => {
    for (const link of links) {
      emit('pointerover', link)
      await vi.advanceTimersByTimeAsync(40)
      emit('pointerout', link)
    }
    await vi.runAllTimersAsync()
    expect(load).not.toHaveBeenCalled()
  })

  it('loads a settled hover once and ignores movement within a link', async () => {
    emit('pointerover', links[0])
    await vi.advanceTimersByTimeAsync(80)
    expect(load).not.toHaveBeenCalled()
    emit('pointerout', links[0], links[0])
    await vi.advanceTimersByTimeAsync(80)
    emit('focusin', links[0])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('honors focus and touch immediately but limits parallel work', () => {
    emit('focusin', links[0])
    emit('touchstart', links[1])
    emit('focusin', links[2])
    expect(load).toHaveBeenCalledTimes(2)
  })
})
