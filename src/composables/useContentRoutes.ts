import type { ContentRouteEntry, ExtractOptions } from './useFilteredContentRoutes'
import { contentEntries } from '~/content/content-entries'
import { useFilteredContentRoutes } from './useFilteredContentRoutes'

export type { ContentRouteEntry }

export function useContentRoutes(input: ExtractOptions | (() => ExtractOptions) = {}): import('vue').ComputedRef<ContentRouteEntry[]> {
  return useFilteredContentRoutes(contentEntries, input)
}
