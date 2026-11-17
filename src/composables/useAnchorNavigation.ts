import { useEventListener } from '@vueuse/core'
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getInternalNavigationTarget } from '~/logics/anchor-navigation'
import { getLocaleFromPath, hasConcreteRoute, resolveLocaleRedirect } from '~/logics/locale-routing'

/** One delegated handler for prose links, heading anchors, and the TOC. */
export function useAnchorNavigation(options: { contentSelector: string }) {
  const router = useRouter()

  onMounted(() => {
    const content = document.querySelector(options.contentSelector)
    if (!content)
      return
    useEventListener(content, 'click', (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null
      if (!link || event.defaultPrevented || event.button !== 0
        || (link.target && link.target !== '_self') || link.relList.contains('external')
        || link.hasAttribute('download') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return
      }
      const target = getInternalNavigationTarget(link.href, location.href)
      if (!target)
        return
      const locale = getLocaleFromPath(router.currentRoute.value.path) || 'zh'
      // Files, feeds, external redirect endpoints, and unknown URLs retain native navigation.
      const destination = resolveLocaleRedirect(target, locale) || target
      if (!hasConcreteRoute(router.resolve(destination)))
        return
      event.preventDefault()
      void router.push(target)
    }, { passive: false })
  })
}
