import { parseLocalDate } from './content-list'
import { logger } from './logger'

// Analytics and monitoring
export {
  analytics,
  getSystemHealth,
  monitored,
  trackPerformance,
  trackUsage,
  withAnalytics,
} from './analytics'
export const englishOnly = useStorage('antfu-english-only', false)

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

export { isDark, toggleDark } from './theme'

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
