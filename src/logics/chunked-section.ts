import type { Component } from 'vue'
import { defineAsyncComponent, hydrateOnIdle, hydrateOnVisible } from 'vue'

/**
 * A prerendered section of a long article whose code loads only when it is about to be read.
 *
 * `delay: 0` is load-bearing: the default 200 ms delay re-renders the still-dehydrated wrapper,
 * which swaps the prerendered HTML for an empty placeholder (the article blanks, then every
 * section loads at once).
 */
export function createChunkedSection(loader: () => Promise<unknown>, hydration: 'idle' | 'visible' = 'visible') {
  return defineAsyncComponent({
    loader: loader as () => Promise<Component>,
    delay: 0,
    hydrate: hydration === 'idle' ? hydrateOnIdle() : hydrateOnVisible({ rootMargin: '1200px 0px' }),
  })
}
