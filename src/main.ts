import dayjs from 'dayjs'
import LocalizedFormat from 'dayjs/plugin/localizedFormat.js'
import NProgress from 'nprogress'
import { createPinia } from 'pinia'
import { ViteSSG } from 'vite-ssg'
import { routes } from 'vue-router/auto-routes'
import App from './App.vue'
import { installConsoleShell } from './logics/console-shell'
import {
  buildLocaleCookie,
  getLocaleFromCookie,
  getLocaleFromPath,
  getPreferredLocale,
  resolveLocaleRedirect,
} from './logics/locale-routing'
import { scrollToRoute } from './logics/router-scroll'
import { registerWebMcpTools } from './logics/webmcp'
import '@unocss/reset/tailwind.css'
import '@fontsource-variable/source-serif-4/opsz.css'
import '@fontsource-variable/source-serif-4/opsz-italic.css'

import 'markdown-it-github-alerts/styles/github-colors-light.css'
import 'markdown-it-github-alerts/styles/github-colors-dark-class.css'
import 'markdown-it-github-alerts/styles/github-base.css'
import '@shikijs/twoslash/style-rich.css'
import 'shiki-magic-move/style.css'
import './styles/main.css'
import './styles/prose.css'
import 'uno.css'

export const createApp = ViteSSG(
  App,
  {
    routes,
    scrollBehavior: scrollToRoute,
  },
  ({ router, app, isClient }) => {
    dayjs.extend(LocalizedFormat)

    app.use(createPinia())

    if (isClient) {
      const cleanupWebMcp = registerWebMcpTools()
      installConsoleShell(router)

      router.beforeEach((to, from) => {
        NProgress.start()

        const preferredLocale = getLocaleFromPath(from.path)
          ?? getLocaleFromCookie(document.cookie)
          ?? getPreferredLocale(navigator.languages.join(','))
        const target = resolveLocaleRedirect(to.fullPath, preferredLocale)

        if (target) {
          const { path, query, hash } = router.resolve(target)
          return { path, query, hash, replace: from.matched.length === 0 }
        }
      })
      router.afterEach((to, _from, failure) => {
        NProgress.done()
        const localeCookie = !failure && buildLocaleCookie(to.path)
        if (localeCookie)
          document.cookie = localeCookie
      })

      router.onError(() => NProgress.done())
      window.addEventListener('beforeunload', cleanupWebMcp, { once: true })
    }
  },
)
