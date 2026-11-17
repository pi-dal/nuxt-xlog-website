import {
  estimateMarkdownTokens,
  getDiscoveryLinkHeaderValue,
  htmlToMarkdown,
} from '../src/logics/agent-readiness-runtime.ts'

import {
  buildLocaleCookie,
  getLocaleFromCookie,
  getPreferredLocale,
  resolveLocaleRedirect,
} from '../src/logics/locale-routing.ts'

function wantsMarkdown(request, response) {
  const accept = request.headers.get('Accept') || ''
  const contentType = response.headers.get('Content-Type') || ''
  return accept.includes('text/markdown') && contentType.includes('text/html')
}

function shouldAttachDiscoveryHeaders(url, response) {
  const contentType = response.headers.get('Content-Type') || ''
  return url.pathname === '/' && response.status >= 200 && response.status < 400 && contentType.includes('text/html')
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

  const preferredLocale = getLocaleFromCookie(request.headers.get('Cookie') || '')
    || getPreferredLocale(request.headers.get('Accept-Language') || '')
  const target = resolveLocaleRedirect(`${url.pathname}${url.search}`, preferredLocale)
  if (target) {
    const destination = new URL(target, url)
    const headers = new Headers({
      'Location': `${destination.pathname}${destination.search}`,
      'Cache-Control': 'private, no-store',
      'Vary': 'Cookie, Accept-Language',
    })
    const localeCookie = buildLocaleCookie(target)
    if (localeCookie)
      headers.set('Set-Cookie', localeCookie)
    return new Response(null, { status: 302, headers })
  }

  const response = await context.next()
  const headers = new Headers(response.headers)

  if (shouldAttachDiscoveryHeaders(url, response))
    headers.set('Link', getDiscoveryLinkHeaderValue())

  // Set locale cookie from URL for non-root pages
  const localeCookie = buildLocaleCookie(url.pathname)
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
