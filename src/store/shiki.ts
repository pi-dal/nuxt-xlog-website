import type { HighlighterCore } from 'shiki/core'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { isDark } from '../logics'

function createShikiStore() {
  const highlighter = shallowRef<HighlighterCore>()
  const theme = computed(() => isDark.value ? 'vitesse-dark' : 'vitesse-light')

  if (typeof window !== 'undefined') {
    createHighlighterCore({
      themes: [
        import('shiki/themes/vitesse-dark.mjs'),
        import('shiki/themes/vitesse-light.mjs'),
      ],
      langs: [
        import('shiki/langs/vue.mjs'),
      ],
      engine: createJavaScriptRegexEngine(),
    })
      .then((h) => {
        highlighter.value = h
      })
  }

  return reactive({
    highlighter,
    theme,
  })
}

let shikiStore: ReturnType<typeof createShikiStore> | undefined

export function useShikiStore() {
  shikiStore ??= createShikiStore()
  return shikiStore
}
