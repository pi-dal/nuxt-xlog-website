import { parseLocalDate } from './content-list'
import { logger } from './logger'

// Theme management
// disableTransition forces a full-page style recalc on every load (the inline script in index.html
// already set the class); transitions are suppressed only while the reader toggles (see toggleDark).
export const isDark = useDark({ disableTransition: false })

function setDarkWithoutTransitions(value: boolean) {
  const style = document.createElement('style')
  style.textContent = '*,*::before,*::after{transition:none!important}'
  document.head.appendChild(style)
  isDark.value = value
  // Apply the new colors before transitions come back.
  void window.getComputedStyle(document.body).color
  requestAnimationFrame(() => style.remove())
}
export const englishOnly = useStorage('antfu-english-only', false)

// Analytics and monitoring
export {
  analytics,
  getSystemHealth,
  monitored,
  trackPerformance,
  trackUsage,
  withAnalytics,
} from './analytics'

// Batching utilities
export {
  batchManager,
  batchRequest,
  DataLoaderCache,
  postLoader,
  siteLoader,
} from './batch'

// Caching utilities
export {
  CACHE_TTL,
  cacheManager,
  invalidatePostCache,
  invalidateSiteCache,
  withCache,
} from './cache'

// Error handling utilities
export {
  ErrorCategory,
  errorManager,
  handleApiError,
  handleNetworkError,
  handleValidationError,
  reportError,
  withErrorHandling,
} from './errors'

// Logging utilities
export {
  createContextLogger,
  logger,
  LogLevel,
  PerformanceTracker,
  perfTracker,
} from './logger'

export {
  enhancePostsWithMetadata,
  enhancePostWithMetadata,
  getAvailableSupplementSlugs,
  getMetadataSupplementForSlug,
  hasMetadataSupplements,
  preloadMetadataConfig,
} from './metadata'

/**
 * Credit to [@hooray](https://github.com/hooray)
 * @see https://github.com/vuejs/vitepress/pull/2347
 */
export function toggleDark(event: MouseEvent) {
  // @ts-expect-error experimental API
  const isAppearanceTransition = document.startViewTransition
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (!isAppearanceTransition) {
    setDarkWithoutTransitions(!isDark.value)
    return
  }

  const x = event.clientX
  const y = event.clientY
  const endRadius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  )
  const transition = document.startViewTransition(async () => {
    setDarkWithoutTransitions(!isDark.value)
    await nextTick()
  })
  transition.ready
    .then(() => {
      const clipPath = [
        `circle(0px at ${x}px ${y}px)`,
        `circle(${endRadius}px at ${x}px ${y}px)`,
      ]
      document.documentElement.animate(
        {
          clipPath: isDark.value
            ? [...clipPath].reverse()
            : clipPath,
        },
        {
          duration: 400,
          easing: 'ease-out',
          pseudoElement: isDark.value
            ? '::view-transition-old(root)'
            : '::view-transition-new(root)',
        },
      )
    })
}

const EN_SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Date utilities
export function formatDate(d: string | Date, onlyDate = true, locale = 'en'): string {
  if (!d)
    return ''

  const date = parseLocalDate(d)
  if (!date) {
    logger.warn('Invalid date provided to formatDate:', { date: d }, 'DATE_FORMAT')
    return ''
  }

  const year = date.getFullYear()
  const month = date.getMonth()
  const day = date.getDate()
  const showShort = onlyDate || year === new Date().getFullYear()
  if (locale === 'en')
    return showShort ? `${EN_SHORT_MONTHS[month]} ${day}` : `${EN_SHORT_MONTHS[month]} ${day}, ${year}`
  return showShort ? `${month + 1}月${day}日` : `${year}年${month + 1}月${day}日`
}

export function formatDateRelative(d: string | Date): string {
  if (!d)
    return ''

  const date = parseLocalDate(d)
  if (!date) {
    logger.warn('Invalid date provided to formatDateRelative:', { date: d }, 'DATE_FORMAT')
    return ''
  }

  const diffDays = Math.trunc((Date.now() - date.getTime()) / 86_400_000)

  if (diffDays === 0)
    return 'Today'
  if (diffDays === 1)
    return 'Yesterday'
  if (diffDays < 7)
    return `${diffDays} days ago`
  if (diffDays < 30)
    return `${Math.floor(diffDays / 7)} weeks ago`
  if (diffDays < 365)
    return `${Math.floor(diffDays / 30)} months ago`
  return `${Math.floor(diffDays / 365)} years ago`
}

// Validation utilities
export function isValidSlug(slug: string): boolean {
  return typeof slug === 'string' && slug.trim().length > 0 && /^[\w-]+$/.test(slug)
}

export function isValidUrl(url: string): boolean {
  try {
    return Boolean(new URL(url))
  }
  catch {
    return false
  }
}

// String utilities
export function truncateText(text: string, maxLength = 150): string {
  if (!text || text.length <= maxLength)
    return text
  return `${text.substring(0, maxLength).replace(/\s+\S*$/, '')}...`
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
