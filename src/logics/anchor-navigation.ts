/** Use the URL parser to preserve repeated query parameters and encoded values. */
export function getInternalNavigationTarget(href: string, currentUrl: string): string | null {
  const url = new URL(href, currentUrl)
  const current = new URL(currentUrl)
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== current.origin)
    return null
  return `${url.pathname}${url.search}${url.hash}`
}

export function getHashId(hash: string): string | null {
  try {
    return hash ? decodeURIComponent(hash.replace(/^#/, '')) : null
  }
  catch {
    return null
  }
}
