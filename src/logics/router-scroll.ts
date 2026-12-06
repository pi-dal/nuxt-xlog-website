import type { RouterScrollBehavior } from 'vue-router'
import { nextTick } from 'vue'
import { getHashId } from './anchor-navigation'

/** Chapters and images can change page height after the route has mounted. */
function waitForLayout<T>(read: () => T | null): Promise<T | null> {
  const existing = read()
  if (existing !== null)
    return Promise.resolve(existing)
  return new Promise((resolve) => {
    let observer: MutationObserver
    let resizeObserver: ResizeObserver | undefined
    let timeout: ReturnType<typeof setTimeout>
    const finish = (value: T | null) => {
      observer.disconnect()
      resizeObserver?.disconnect()
      clearTimeout(timeout)
      resolve(value)
    }
    const check = () => {
      const value = read()
      if (value !== null)
        finish(value)
    }
    observer = new MutationObserver(check)
    observer.observe(document.querySelector('main')!, { childList: true, subtree: true })
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(check)
      resizeObserver.observe(document.body)
    }
    timeout = setTimeout(() => finish(null), 3000)
  })
}

/**
 * Off-screen article blocks skip layout (`content-visibility`) and stand in at an estimated height,
 * so a jump into the page would land by the estimates. While the target is found, every block is
 * laid out; after one frame the browser remembers their real heights, and the jump lands exactly.
 */
async function withFullLayout<T>(find: () => Promise<T>): Promise<T> {
  const style = document.createElement('style')
  style.textContent = 'article .prose * { content-visibility: visible !important }'
  document.head.append(style)
  try {
    const found = await find()
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 100) // hidden tabs get no frames
      requestAnimationFrame(() => requestAnimationFrame(() => {
        clearTimeout(timeout)
        resolve()
      }))
    })
    return found
  }
  finally {
    style.remove()
  }
}

let scrollRequest = 0

export const scrollToRoute: RouterScrollBehavior = async (to, from, savedPosition) => {
  const request = ++scrollRequest
  const isCurrent = () => request === scrollRequest && new URL(to.fullPath, location.origin).href === location.href
  await nextTick()
  if (from.matched.length && to.path !== from.path) {
    await new Promise<void>((resolve) => {
      let timeout: ReturnType<typeof setTimeout>
      const finish = () => {
        window.removeEventListener('page-rendered', finish)
        clearTimeout(timeout)
        resolve()
      }
      timeout = setTimeout(finish, 1000)
      window.addEventListener('page-rendered', finish, { once: true })
    })
  }
  if (!isCurrent())
    return false
  if (savedPosition) {
    await withFullLayout(() => waitForLayout(() => document.documentElement.scrollHeight >= savedPosition.top + window.innerHeight - 1 ? true : null))
    return isCurrent() ? savedPosition : false
  }
  const id = getHashId(to.hash)
  if (id) {
    const element = await withFullLayout(() => waitForLayout(() => document.getElementById(id)))
    if (!isCurrent())
      return false
    if (element)
      return { el: element, top: 80, behavior: 'auto' }
  }
  return { top: 0 }
}
