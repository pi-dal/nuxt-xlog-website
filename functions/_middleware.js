import { edgeCacheVersion, primaryBodyFontHref } from '../src/content/early-hints.ts'
import {
  estimateMarkdownTokens,
  getDiscoveryLinkHeaderValue,
  htmlToMarkdown,
} from '../src/logics/agent-readiness-runtime.ts'

import {
  buildLocaleCookie,
  getLocaleFromCookie,
  getLocaleFromPath,
  getPreferredLocale,
  resolveLocaleRedirect,
} from '../src/logics/locale-routing.ts'

const FONT_EARLY_HINT = primaryBodyFontHref
  ? `<${primaryBodyFontHref}>; rel=preload; as=font; type=font/woff2; crossorigin`
  : ''

function wantsMarkdown(request, response) {
  const accept = request.headers.get('Accept') || ''
  const contentType = response.headers.get('Content-Type') || ''
  return accept.includes('text/markdown') && contentType.includes('text/html')
}

function shouldAttachDiscoveryHeaders(url, response) {
  const contentType = response.headers.get('Content-Type') || ''
  return url.pathname === '/' && response.status >= 200 && response.status < 400 && contentType.includes('text/html')
}

function wantsFreshResponse(request) {
  const cacheControl = request.headers.get('Cache-Control') || ''
  const pragma = request.headers.get('Pragma') || ''
  return /\bno-cache\b/i.test(cacheControl) || /\bno-cache\b/i.test(pragma)
}

export async function onRequest(context) {
  const url = new URL(context.request.url)
  const request = context.request
  const externalDestinations = {
    '/photos': 'https://photography.pi-dal.com',
    '/github': 'https://github.com/pi-dal',
    '/gh': 'https://github.com/pi-dal',
  }
  const external = externalDestinations[url.pathname.replace(/\/+$/, '')]
  if (external)
    return Response.redirect(`${external}${url.search}`, 301)

  const cookieLocale = getLocaleFromCookie(request.headers.get('Cookie') || '')
  const urlLocale = getLocaleFromPath(url.pathname)
  const localeCookie = urlLocale && cookieLocale !== urlLocale ? buildLocaleCookie(url.pathname) : null
  const accept = request.headers.get('Accept') || ''
  const edgeCache = typeof caches !== 'undefined' ? caches.default : null
  const canUseEdgeCache = Boolean(
    edgeCache
    && request.method === 'GET'
    && urlLocale
    && !url.search
    && !accept.includes('text/markdown'),
  )
  const cacheVersion = context.env?.CF_PAGES_COMMIT_SHA?.trim?.().slice(0, 12) || edgeCacheVersion || 'v1'
  const cacheKey = canUseEdgeCache
    ? new Request(`${url.origin}${url.pathname}?__v=${encodeURIComponent(cacheVersion)}`, { method: 'GET' })
    : null
  const bypassEdgeCacheRead = wantsFreshResponse(request)

  // Fast path: serve cached 200 HTML directly from Cloudflare edge before running redirect lookup.
  // Redirects (302) are never written to edgeCache, so legacy slug redirects remain unaffected.
  if (canUseEdgeCache && cacheKey && !bypassEdgeCacheRead) {
    const cached = await edgeCache.match(cacheKey)
    if (cached) {
      const cachedHeaders = new Headers(cached.headers)
      if (localeCookie)
        cachedHeaders.append('Set-Cookie', localeCookie)
      cachedHeaders.set('X-Edge-Cache', 'HIT')
      return new Response(cached.body, {
        headers: cachedHeaders,
        status: cached.status,
        statusText: cached.statusText,
      })
    }
  }

  const preferredLocale = cookieLocale
    || getPreferredLocale(request.headers.get('Accept-Language') || '')
  const target = resolveLocaleRedirect(`${url.pathname}${url.search}`, preferredLocale)
  if (target) {
    const destination = new URL(target, url)
    const headers = new Headers({
      'Location': `${destination.pathname}${destination.search}`,
      'Cache-Control': 'private, no-store',
      'Vary': 'Cookie, Accept-Language',
    })
    const redirectCookie = buildLocaleCookie(target)
    if (redirectCookie)
      headers.set('Set-Cookie', redirectCookie)
    return new Response(null, { status: 302, headers })
  }

  const response = await context.next()
  const headers = new Headers(response.headers)

  if (shouldAttachDiscoveryHeaders(url, response))
    headers.set('Link', getDiscoveryLinkHeaderValue())

  const contentType = response.headers.get('Content-Type') || ''
  const isCacheableHtml = response.status === 200 && contentType.includes('text/html') && !wantsMarkdown(request, response)

  if (isCacheableHtml) {
    headers.set('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400')
    if (FONT_EARLY_HINT)
      headers.append('Link', FONT_EARLY_HINT)
    if (canUseEdgeCache && cacheKey) {
      const toCache = new Response(response.clone().body, {
        headers: new Headers(headers),
        status: response.status,
        statusText: response.statusText,
      })
      if (typeof context.waitUntil === 'function')
        context.waitUntil(edgeCache.put(cacheKey, toCache))
      else
        await edgeCache.put(cacheKey, toCache)
    }
  }

  // Only send Set-Cookie when the visitor's cookie does not already match the URL locale.
  if (localeCookie && response.status >= 200 && response.status < 400)
    headers.append('Set-Cookie', localeCookie)

  if (!wantsMarkdown(request, response))
    return new Response(response.body, { headers, status: response.status, statusText: response.statusText })

  const html = await response.text()
  const markdown = htmlToMarkdown(html)
  headers.set('Content-Type', 'text/markdown; charset=utf-8')
  headers.set('x-markdown-tokens', String(estimateMarkdownTokens(markdown)))
  headers.delete('Content-Length')

  return new Response(markdown, {
    headers,
    status: response.status,
    statusText: response.statusText,
  })
}
