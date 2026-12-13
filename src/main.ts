import { ViteSSG } from 'vite-ssg'
import { routes } from 'vue-router/auto-routes'
import App from './App.vue'
import { installJournalTurn } from './logics/journal-turn'
import {
  buildLocaleCookie,
  getLocaleFromCookie,
  getLocaleFromPath,
  getPreferredLocale,
  resolveLocaleRedirect,
} from './logics/locale-routing'
import { installRoutePrefetch } from './logics/route-prefetch'
import { scrollToRoute } from './logics/router-scroll'
import '@unocss/reset/tailwind.css'
import './styles/fonts.css'
import './styles/main.css'
import './styles/prose.css'
import 'uno.css'

export const createApp = ViteSSG(
  App,
  {
    routes,
    scrollBehavior: scrollToRoute,
  },
  ({ router, isClient }) => {
    if (isClient) {
      let cleanupWebMcp: (() => void) | undefined
      if ('modelContext' in navigator)
        void import('./logics/webmcp').then(m => cleanupWebMcp = m.registerWebMcpTools())
      installRoutePrefetch(router)
      installJournalTurn(router)
      // The console commands only load the full manifest when a reader asks for a listing.
      const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1))
      idle(() => void import('./logics/console-shell').then(m => m.installConsoleShell(router)))

      // Most prefetched pages arrive within a frame. Avoid flashing a second animation
      // and loading the progress library unless a navigation actually takes time.
      let progressTimer: number | undefined
      let progress: typeof import('nprogress') | undefined
      function doneProgress() {
        window.clearTimeout(progressTimer)
        progressTimer = undefined
        progress?.done()
        progress = undefined
      }

      function startProgress() {
        doneProgress()
        const timer = window.setTimeout(async () => {
          const module = await import('nprogress').catch(() => null)
          if (module && progressTimer === timer) {
            progress = module.default
            progress.start()
          }
        }, 180)
        progressTimer = timer
      }

      router.beforeEach((to, from) => {
        // The first navigation is hydration of a page that is already on screen: no progress bar
        // (starting one forces a layout of the whole document).
        if (from.matched.length > 0 && to.path !== from.path)
          startProgress()

        const preferredLocale = getLocaleFromPath(from.path)
          ?? getLocaleFromCookie(document.cookie)
          ?? getPreferredLocale(navigator.languages.join(','))
        const target = resolveLocaleRedirect(to.fullPath, preferredLocale)

        if (target) {
          const resolved = router.resolve(target)
          // On first load the prerendered HTML belongs to the requested URL; fetch the target's own
          // page rather than hydrating one route's markup as another. (The edge usually redirects first.)
          if (from.matched.length === 0) {
            location.replace(resolved.href)
            // Stay pending while the browser leaves: aborting would reject vite-ssg's isReady().
            return new Promise<never>(() => {})
          }
          return { path: resolved.path, query: resolved.query, hash: resolved.hash }
        }
      })
      router.afterEach((to, _from, failure) => {
        doneProgress()
        const localeCookie = !failure && buildLocaleCookie(to.path)
        if (localeCookie)
          document.cookie = localeCookie
      })

      router.onError(() => doneProgress())
      window.addEventListener('beforeunload', () => cleanupWebMcp?.(), { once: true })
    }
  },
  // Hydrate the prerendered HTML instead of discarding and re-rendering it on load.
  { hydration: true },
)
