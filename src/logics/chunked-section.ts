import type { Component } from 'vue'
import { createStaticVNode, defineAsyncComponent, defineComponent, getCurrentInstance, h } from 'vue'

/**
 * Each chapter is one static Markdown root. The parent handles videos, images and the TOC.
 * Vue's hydrateOnVisible loads the module before it defers hydration, so on a direct visit
 * adopt the existing root instead. SSR and fresh SPA mounts still need the real component.
 */
export function createChunkedSection(loader: () => Promise<unknown>) {
  return defineComponent({
    setup() {
      if (getCurrentInstance()?.vnode.el)
        return () => createStaticVNode('', 1)

      const chapter = defineAsyncComponent({ loader: loader as () => Promise<Component>, delay: 0 })
      return () => h(chapter)
    },
  })
}
