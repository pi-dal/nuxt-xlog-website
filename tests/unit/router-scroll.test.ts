import type { RouteLocationNormalized } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { scrollToRoute } from '~/logics/router-scroll'

let height: number
let heading: HTMLElement | null
let notifyMutation: () => void
let fullLayout: boolean
const disconnect = vi.fn()
const route = (hash = '') => ({ fullPath: `/zh/posts/example${hash}`, hash, path: '/zh/posts/example', matched: [] }) as unknown as RouteLocationNormalized

beforeEach(() => {
  vi.useFakeTimers()
  height = 200
  heading = null
  fullLayout = false
  disconnect.mockClear()
  vi.stubGlobal('location', { origin: 'https://pi-dal.com', href: 'https://pi-dal.com/zh/posts/example' })
  vi.stubGlobal('window', { innerHeight: 800 })
  vi.stubGlobal('document', {
    documentElement: { get scrollHeight() { return height } },
    body: {},
    head: { append: () => { fullLayout = true } },
    createElement: () => ({ remove: () => { fullLayout = false } }),
    querySelector: () => ({}),
    getElementById: () => heading,
  })
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => setTimeout(callback, 16))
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
  it('scrolls the mounted page without waiting for a transition or a timeout', async () => {
    const from = { ...route(), path: '/zh/posts', matched: [{}] } as RouteLocationNormalized
    expect(await scrollToRoute(route(), from, null)).toEqual({ top: 0 })
  })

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
    await vi.advanceTimersByTimeAsync(100) // one frame of full layout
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
    await vi.advanceTimersByTimeAsync(100)
    expect(await current).toEqual({ left: 0, top: 5000 })
    heading = {} as HTMLElement
    notifyOld()
    await vi.advanceTimersByTimeAsync(100)
    expect(await old).toBe(false)
  })

  it('allows browser clamping when resized content never reaches the saved height', async () => {
    const saved = { left: 0, top: 6000 }
    const result = scrollToRoute(route(), route(), saved)
    await nextTick()
    await vi.advanceTimersByTimeAsync(3100)
    expect(await result).toEqual(saved)
    expect(disconnect).toHaveBeenCalled()
  })

  it('lays out off-screen blocks while finding a heading, then lets them skip again', async () => {
    location.href += '#later'
    heading = {} as HTMLElement
    let layoutWhenFound = false
    const result = Promise.resolve(scrollToRoute(route('#later'), route(), null)).then((value) => {
      layoutWhenFound = fullLayout
      return value
    })
    await nextTick()
    // Estimated heights would misplace the heading, so every block is laid out first.
    expect(fullLayout).toBe(true)
    await vi.advanceTimersByTimeAsync(100)
    expect(await result).toEqual({ el: heading, top: 80, behavior: 'auto' })
    expect(layoutWhenFound).toBe(false)
  })
})
