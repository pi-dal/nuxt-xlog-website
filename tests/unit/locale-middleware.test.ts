import { describe, expect, it } from 'vitest'
// @ts-expect-error Cloudflare entrypoints are JavaScript modules.
import { onRequest } from '../../functions/_middleware.js'

async function request(path: string, headers: Record<string, string> = {}) {
  return onRequest({
    request: new Request(`https://pi-dal.com${path}`, { headers }),
    next: async () => new Response('static asset', { status: 200 }),
  }) as Promise<Response>
}

describe('edge locale redirects', () => {
  it('serves external redirect endpoints even when Pages Functions handles the request', async () => {
    const response = await request('/photos/?ref=nav')
    expect(response.status).toBe(301)
    expect(response.headers.get('Location')).toBe('https://photography.pi-dal.com/?ref=nav')
    expect((await request('/gh')).headers.get('Location')).toBe('https://github.com/pi-dal')
  })

  it('preserves query encoding and does not cache a personalized redirect', async () => {
    const response = await request('/posts?tag=a&tag=b&q=a%20b', { Cookie: ['locale', 'en'].join('=') })
    expect(response.headers.get('Location')).toBe('/en/posts?tag=a&tag=b&q=a%20b')
    expect(response.headers.get('Vary')).toBe('Cookie, Accept-Language')
    expect(response.headers.get('Cache-Control')).toContain('no-store')
  })

  it('normalizes regional cookies and ignores similarly named cookies', async () => {
    expect((await request('/about', { Cookie: ['locale', 'en-US'].join('=') })).headers.get('Location')).toBe('/en/about')
    expect((await request('/home', { 'Cookie': ['other_locale', 'ja'].join('='), 'Accept-Language': 'en' })).headers.get('Location')).toBe('/en')
  })

  it('recovers old book slugs and unpublished translations in one redirect', async () => {
    for (const path of ['/books/纳瓦尔宝典', '/en/books/纳瓦尔宝典', '/en/books/na-wa-er-bao-dian']) {
      const response = await request(`${encodeURI(path)}?ref=old`, { Cookie: ['locale', 'en'].join('=') })
      expect(response.status).toBe(302)
      expect(response.headers.get('Location')).toBe('/zh/books/na-wa-er-bao-dian?ref=old')
    }
    expect((await request('/zh/books/na-wa-er-bao-dian')).status).toBe(200)
  })

  it('keeps explicit locales and leaves assets and unknown routes alone', async () => {
    for (const path of ['/ja/posts', '/en/feed.xml', '/en/posts/does-not-exist']) {
      const response = await request(path, { Cookie: ['locale', 'zh'].join('=') })
      expect(response.headers.get('Location')).toBeNull()
    }
  })

  it('skips redundant Set-Cookie when locale cookie already matches and sets edge Cache-Control on HTML', async () => {
    const htmlNext = async () => new Response('<html>ok</html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    })

    const repeatVisit = await onRequest({
      request: new Request('https://pi-dal.com/zh/posts/knowledge-flow', { headers: { Cookie: 'locale=zh' } }),
      next: htmlNext,
    }) as Response
    expect(repeatVisit.headers.get('Set-Cookie')).toBeNull()
    expect(repeatVisit.headers.get('Cache-Control')).toContain('s-maxage=3600')

    const firstVisit = await onRequest({
      request: new Request('https://pi-dal.com/zh/posts/knowledge-flow'),
      next: htmlNext,
    }) as Response
    expect(firstVisit.headers.get('Set-Cookie')).toContain('locale=zh')
    expect(firstVisit.headers.get('Cache-Control')).toContain('s-maxage=3600')
  })

  it('namespaces edge HTML cache by deploy version and bypasses on no-cache hard refresh', async () => {
    const store = new Map<string, Response>()
    const originalCaches = (globalThis as { caches?: unknown }).caches
    ;(globalThis as { caches?: unknown }).caches = {
      default: {
        match: async (req: Request) => store.get(req.url)?.clone(),
        put: async (req: Request, res: Response) => {
          store.set(req.url, res.clone())
        },
      },
    }

    try {
      let originCalls = 0
      const makeHtml = (body: string) => async () => {
        originCalls += 1
        return new Response(body, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      }

      // First deploy warms the edge cache.
      const r1 = await onRequest({
        env: { CF_PAGES_COMMIT_SHA: 'aaaa111122223333' },
        request: new Request('https://pi-dal.com/zh', { headers: { Cookie: 'locale=zh' } }),
        next: makeHtml('<html>deploy-1</html>'),
      }) as Response
      expect(await r1.text()).toBe('<html>deploy-1</html>')
      expect(originCalls).toBe(1)

      // Repeat request on the same deploy hits the edge cache.
      const r2 = await onRequest({
        env: { CF_PAGES_COMMIT_SHA: 'aaaa111122223333' },
        request: new Request('https://pi-dal.com/zh', { headers: { Cookie: 'locale=zh' } }),
        next: makeHtml('<html>should-not-run</html>'),
      }) as Response
      expect(r2.headers.get('X-Edge-Cache')).toBe('HIT')
      expect(await r2.text()).toBe('<html>deploy-1</html>')
      expect(originCalls).toBe(1)

      // A new deploy commit SHA must miss the stale cached HTML immediately.
      const r3 = await onRequest({
        env: { CF_PAGES_COMMIT_SHA: 'bbbb444455556666' },
        request: new Request('https://pi-dal.com/zh', { headers: { Cookie: 'locale=zh' } }),
        next: makeHtml('<html>deploy-2</html>'),
      }) as Response
      expect(r3.headers.get('X-Edge-Cache')).toBeNull()
      expect(await r3.text()).toBe('<html>deploy-2</html>')
      expect(originCalls).toBe(2)

      // A browser hard refresh (Cache-Control: no-cache) bypasses the edge cache and refreshes it.
      const r4 = await onRequest({
        env: { CF_PAGES_COMMIT_SHA: 'bbbb444455556666' },
        request: new Request('https://pi-dal.com/zh', {
          headers: { 'Cache-Control': 'no-cache', 'Cookie': 'locale=zh' },
        }),
        next: makeHtml('<html>deploy-2-fresh</html>'),
      }) as Response
      expect(r4.headers.get('X-Edge-Cache')).toBeNull()
      expect(await r4.text()).toBe('<html>deploy-2-fresh</html>')
      expect(originCalls).toBe(3)
    }
    finally {
      if (originalCaches === undefined)
        delete (globalThis as { caches?: unknown }).caches
      else
        (globalThis as { caches?: unknown }).caches = originalCaches
    }
  })
})
