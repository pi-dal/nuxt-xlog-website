import type { Router } from 'vue-router'

/**
 * Start loading a route's code as soon as the reader shows intent (hover, focus, touch),
 * so opening an article rarely waits on the network. The browser's module cache makes the
 * router's later import resolve instantly. Skipped when the reader asked to save data.
 */
export function installRoutePrefetch(router: Router) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean, effectiveType?: string } }).connection
  if (connection?.saveData || /2g/.test(connection?.effectiveType ?? ''))
    return

  const seen = new Set<string>()
  const prefetch = (event: Event) => {
    const link = event.target instanceof Element ? event.target.closest('a') : null
    if (!link || link.origin !== location.origin || (link.target && link.target !== '_self') || link.hasAttribute('download') || seen.has(link.pathname))
      return
    seen.add(link.pathname)
    for (const record of router.resolve(link.pathname).matched) {
      for (const component of Object.values(record.components ?? {})) {
        // Lazy route components are bare loader functions; resolved components are objects.
        if (typeof component === 'function' && !('__vccOpts' in component) && !('props' in component) && !('displayName' in component))
          void (component as () => Promise<unknown>)().catch(() => seen.delete(link.pathname))
      }
    }
  }
  for (const type of ['pointerover', 'focusin', 'touchstart'])
    document.addEventListener(type, prefetch, { passive: true, capture: true })
}
