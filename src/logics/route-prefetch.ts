import type { Router } from 'vue-router'
import { loadRouteLocation } from 'vue-router'
import { hasConcreteRoute } from './locale-routing'

/** A pointer crossing a list is not a request for every entry it passes. */
export function installRoutePrefetch(router: Router) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean, effectiveType?: string } }).connection
  if (connection?.saveData || /2g/.test(connection?.effectiveType ?? ''))
    return

  const pending = new Set<string>()
  let hover: ReturnType<typeof setTimeout> | undefined

  function load(link: HTMLAnchorElement) {
    const path = link.pathname
    if (!link.isConnected || path === location.pathname || pending.size >= 2 || pending.has(path))
      return
    const target = router.resolve(path)
    if (!hasConcreteRoute(target))
      return
    pending.add(path)
    // Vue Router caches resolved components. A failed prefetch can retry on navigation.
    void loadRouteLocation(target).catch(() => {}).finally(() => pending.delete(path))
  }

  function intent(event: Event) {
    const link = event.target instanceof Element ? event.target.closest('a') : null
    if (!link || link.origin !== location.origin || (link.target && link.target !== '_self') || link.hasAttribute('download'))
      return
    if (event.type === 'pointerover' || event.type === 'pointerout') {
      const { pointerType, relatedTarget } = event as PointerEvent
      if (pointerType === 'touch' || (relatedTarget instanceof Element && link.contains(relatedTarget)))
        return
      clearTimeout(hover)
      if (event.type === 'pointerover')
        hover = setTimeout(() => load(link), 120)
      return
    }
    clearTimeout(hover)
    load(link)
  }
  for (const type of ['pointerover', 'pointerout', 'focusin', 'touchstart'])
    document.addEventListener(type, intent, { passive: true, capture: true })
}
