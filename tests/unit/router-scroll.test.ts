import type { RouteLocationNormalized } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { scrollToRoute } from '~/logics/router-scroll'

let height: number
let heading: HTMLElement | null
let notifyMutation: () => void
const disconnect = vi.fn()
const route = (hash = '') => ({ fullPath: `/zh/posts/example${hash}`, hash, path: '/zh/posts/example', matched: [] }) as unknown as RouteLocationNormalized

beforeEach(() => {
  vi.useFakeTimers()
  height = 200
  heading = null
  disconnect.mockClear()
  vi.stubGlobal('location', { origin: 'https://pi-dal.com', href: 'https://pi-dal.com/zh/posts/example' })
  vi.stubGlobal('window', { innerHeight: 800 })
  vi.stubGlobal('document', {
    documentElement: { get scrollHeight() { return height } },
    body: {},
    querySelector: () => ({}),
    getElementById: () => heading,
  })
  vi.stubGlobal('MutationObserver', class {
    disconnect = disconnect
    constructor(callback: () => void) { notifyMutation = callback }
    observe() {}
  })
  vi.stubGlobal('ResizeObserver', undefined)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('route scroll restoration', () => {
  it('waits for async content to provide enough height before restoring history position', async () => {
    const saved = { left: 0, top: 6000 }
    let settled = false
    const result = Promise.resolve(scrollToRoute(route(), route(), saved)).then((value) => {
      settled = true
      return value
    })
    await nextTick()
    expect(settled).toBe(false)
    height = 12000
    notifyMutation()
    expect(await result).toEqual(saved)
    expect(disconnect).toHaveBeenCalled()
  })

  it('ignores an old heading lookup even if a newer navigation has returned to the same URL', async () => {
    location.href += '#later'
    const old = scrollToRoute(route('#later'), route(), null)
    await nextTick()
    const notifyOld = notifyMutation
    height = 12000
    const current = scrollToRoute(route('#later'), route(), { left: 0, top: 5000 })
    expect(await current).toEqual({ left: 0, top: 5000 })
    heading = {} as HTMLElement
    notifyOld()
    expect(await old).toBe(false)
  })

  it('allows browser clamping when resized content never reaches the saved height', async () => {
    const saved = { left: 0, top: 6000 }
    const result = scrollToRoute(route(), route(), saved)
    await nextTick()
    await vi.advanceTimersByTimeAsync(3000)
    expect(await result).toEqual(saved)
    expect(disconnect).toHaveBeenCalled()
  })
})
