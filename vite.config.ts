import { basename, resolve } from 'node:path'
import Vue from '@vitejs/plugin-vue'
import fs from 'fs-extra'
import matter from 'gray-matter'
import UnoCSS from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Icons from 'unplugin-icons/vite'
import Components from 'unplugin-vue-components/vite'
import Markdown from 'unplugin-vue-markdown/vite'
import { VueRouterAutoImports } from 'unplugin-vue-router'
import VueRouter from 'unplugin-vue-router/vite'
import { defineConfig } from 'vite'
import Inspect from 'vite-plugin-inspect'
import Exclude from 'vite-plugin-optimize-exclude'
import SVG from 'vite-svg-loader'
import { generateContentEntries } from './scripts/generate-content-entries'
import { generateOGImage } from './scripts/og'
import { isPublishedContent } from './src/content/publication'
import { parseContentSource } from './src/content/scan'
import { resolveRoutePathOverride } from './src/logics/content-route-path'
import { applyMarkdownPipeline } from './src/logics/markdown-pipeline'
import { resolveMarkdownWrapperClasses, resolveMarkdownWrapperComponent } from './src/logics/markdown-wrapper'

const promises: Promise<any>[] = []
const SITE_URL = (process.env.PUBLIC_SITE_URL || process.env.SITE_URL || 'https://pi-dal.com').replace(/\/+$/, '')

export default defineConfig(({ command }) => ({
  assetsInclude: ['**/*.heic', '**/*.HEIC'],
  resolve: {
    alias: [
      { find: '~/', replacement: `${resolve(__dirname, 'src')}/` },
    ],
  },
  server: {
    proxy: {
      '/api/creem': {
        target: 'https://api.creem.io/v1',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api\/creem/, ''),
        configure: (proxy, _options) => {
          proxy.on('proxyReq', (proxyReq, _req, _res) => {
            const apiKey = process.env.CREEM_API_KEY
            if (!apiKey)
              return
            proxyReq.setHeader('x-api-key', apiKey)
          })
        },
      },
    },
  },
  optimizeDeps: {
    include: [
      'vue',
      'vue-router',
      '@vueuse/core',
    ],
    exclude: [
    ],
  },
  define: {
    global: 'globalThis',
  },
  plugins: [
    UnoCSS(),
    {
      name: 'content-manifest',
      async configureServer(server) {
        await generateContentEntries()
        let refresh = Promise.resolve()
        server.watcher.on('all', (event, file) => {
          if (!['add', 'change', 'unlink'].includes(event) || !/\.(?:md|vue)$/.test(file)
            || !/\/(?:pages|src\/content\/chunked-posts)\//.test(file.replaceAll('\\', '/'))) {
            return
          }
          refresh = refresh.then(async () => {
            await generateContentEntries()
          })
            .catch(error => server.config.logger.error(String(error)))
        })
      },
    },

    VueRouter({
      extensions: ['.vue', '.md'],
      routesFolder: 'pages',
      exclude: [
        'pages/posts/**',
        'pages/books/**',
        'pages/chat.md',
        'pages/projects.md',
      ],
      // logs: true,
      extendRoute(route) {
        const path = route.components.get('default')
        if (!path)
          return

        const raw = fs.readFileSync(path, 'utf-8')
        if (!isPublishedContent(parseContentSource(raw).frontmatter)) {
          route.delete()
          return
        }
        if (path.endsWith('.md')) {
          // Skip Vue-enhanced .md files without frontmatter
          if (raw.startsWith('<script') || raw.startsWith('<template'))
            return
          const { data } = matter(raw)
          const routePathOverride = resolveRoutePathOverride({
            filePath: path,
            frontmatter: data,
            rootDir: __dirname,
          })
          // Markdown pages get frontmatter from their compiled module; copying it into route
          // meta would ship every page's frontmatter in the entry bundle.
          if (routePathOverride)
            route.path = routePathOverride
        }
      },
    }),

    Vue({
      include: [/\.vue$/, /\.md$/],
    }),

    Markdown({
      // Vue's compiled script subrequests must not go through Markdown a second time.
      include: /\.md$/,
      wrapperComponent: resolveMarkdownWrapperComponent,
      wrapperClasses: resolveMarkdownWrapperClasses,
      headEnabled: true,
      exportFrontmatter: false,
      exposeFrontmatter: false,
      exposeExcerpt: false,
      markdownItOptions: {
        quotes: '""\'\'',
      },
      async markdownItSetup(md) {
        await applyMarkdownPipeline(md)
      },
      frontmatterPreprocess(frontmatter, options, id, defaults) {
        (() => {
          if (!id.endsWith('.md'))
            return
          const route = basename(id, '.md')
          const slug = typeof frontmatter.slug === 'string' && frontmatter.slug.trim()
            ? frontmatter.slug.trim()
            : route
          if (!slug || frontmatter.image || !frontmatter.title)
            return
          const path = `og/${slug}.png`
          const task = fs.existsSync(`${id.slice(0, -3)}.png`)
            ? fs.copy(`${id.slice(0, -3)}.png`, `public/${path}`)
            : generateOg(frontmatter.title!.trim(), `public/${path}`)
          // Ensure OG generation failures don't break the entire build
          promises.push(task.catch((err) => {
            console.warn(`[og] Failed to generate ${path}:`, err)
          }))
          frontmatter.image = `${SITE_URL}/${path}`
        })()
        const head = defaults(frontmatter, options)
        return { head, frontmatter }
      },
    }),

    AutoImport({
      imports: [
        'vue',
        VueRouterAutoImports,
        '@vueuse/core',
      ],
    }),

    Components({
      extensions: ['vue', 'md'],
      dts: true,
      include: [/\.(?:vue|md)(?:\?vue|$)/],
      resolvers: [
        IconsResolver({
          componentPrefix: '',
        }),
      ],
    }),

    {
      name: 'katex-woff2-only',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('katex/dist/katex.min.css'))
          return
        return {
          code: code
            .replace(/,url\([^)]+\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g, '')
            .replace(/@font-face\{/g, '@font-face{font-display:swap;'),
          map: null,
        }
      },
    },

    ...(command === 'serve' ? [Inspect(), Exclude()] : []),

    Icons({
      defaultClass: 'inline',
      defaultStyle: 'vertical-align: sub;',
    }),

    SVG({
      svgo: false,
      defaultImport: 'url',
    }),

    {
      name: 'await',
      async closeBundle() {
        await Promise.all(promises)
      },
    },
  ],

  build: {
    assetsDir: 'assets/build',
    target: ['es2022', 'safari15.4'],
    rollupOptions: {
      onwarn(warning, next) {
        if (warning.code !== 'UNUSED_EXTERNAL_IMPORT')
          next(warning)
      },
    },
  },

  ssgOptions: {
    // No HTML minification: collapsing whitespace or rewriting inline styles makes the
    // prerendered DOM differ from what Vue hydrates (gzip/brotli absorbs the size).
    formatting: 'none',
    onPageRendered: (_route, html) => prioritizeContent(html),
    // Inline each page's critical CSS (beasties) and load the full sheets without blocking render.
    beastiesOptions: {
      preload: 'media',
      // The default preloads every @font-face (all KaTeX fonts, every subset); inlining the used
      // faces is enough for the browser to discover them early.
      preloadFonts: false,
      // The prerender is light-themed; keep dark rules so dark readers see no flash.
      allowRules: [/\.dark\b/],
    } as Record<string, unknown>,
  },
}))

let lazySectionChunks: Set<string> | undefined
let primaryBodyFontHref: string | null | undefined

/**
 * The prerendered page is complete before any script runs, so text and fonts download first:
 * - preload the primary latin body font so it fetches in parallel with HTML parsing;
 * - scripts and module preloads drop to low priority (hydration follows the content);
 * - chunks of lazily hydrated article sections are not preloaded at all (direct visits reuse their static HTML).
 */
function prioritizeContent(html: string) {
  if (!lazySectionChunks) {
    const manifest = JSON.parse(fs.readFileSync(resolve(__dirname, 'dist/.vite/ssr-manifest.json'), 'utf-8')) as Record<string, string[]>
    lazySectionChunks = new Set(Object.entries(manifest)
      .filter(([id]) => id.includes('src/content/chunked-posts/'))
      .flatMap(([, files]) => files.filter(file => file.endsWith('.js'))))
    const allAssets = Object.values(manifest).flat()
    primaryBodyFontHref = allAssets.find(file => /source-serif-4-latin-normal[^/]*\.woff2$/.test(file)) ?? null
    if (primaryBodyFontHref) {
      const earlyHintsPath = resolve(__dirname, 'src/content/early-hints.ts')
      const edgeCacheVersion = (process.env.CF_PAGES_COMMIT_SHA || '').trim().slice(0, 12) || 'dev'
      const nextContent = [
        '// Generated by vite.config.ts during production build.',
        `export const primaryBodyFontHref = '${primaryBodyFontHref}'`,
        `export const edgeCacheVersion = '${edgeCacheVersion}'`,
        '',
      ].join('\n')
      if (!fs.existsSync(earlyHintsPath) || fs.readFileSync(earlyHintsPath, 'utf-8') !== nextContent)
        fs.writeFileSync(earlyHintsPath, nextContent, 'utf-8')
    }
  }
  const fontPreload = primaryBodyFontHref
    ? `<link rel="preload" as="font" type="font/woff2" href="${primaryBodyFontHref}" crossorigin>`
    : ''
  const heroPreload = buildHeroImagePreload(html)
  let withPreloads = html
  if (fontPreload && !withPreloads.includes(fontPreload)) {
    withPreloads = withPreloads.includes('<meta charset="UTF-8">')
      ? withPreloads.replace('<meta charset="UTF-8">', `<meta charset="UTF-8">${fontPreload}`)
      : withPreloads.replace('</head>', `${fontPreload}</head>`)
  }
  // Responsive image preloads MUST appear after <meta name="viewport"> so the browser's
  // preload scanner evaluates media queries / `vw` against the actual mobile viewport
  // instead of the 980px fallback (which causes a double download of both 720w and 1440w).
  if (heroPreload && !withPreloads.includes(heroPreload)) {
    const viewportRe = /<meta name="viewport"[^>]*>/i
    withPreloads = viewportRe.test(withPreloads)
      ? withPreloads.replace(viewportRe, match => `${match}${heroPreload}`)
      : withPreloads.replace('</head>', `${heroPreload}</head>`)
  }
  return withPreloads
    .replace(/<link rel="modulepreload"[^>]*href="([^"]+)"[^>]*>/g, (tag, href) =>
      lazySectionChunks!.has(href) ? '' : tag.replace('<link ', '<link fetchpriority="low" '))
    .replace(/<script type="module"(?![^>]*fetchpriority)/g, '<script type="module" fetchpriority="low"')
}

function buildHeroImagePreload(html: string): string {
  const pictureMatch = html.match(/<picture>(?:<source\b[^>]*>)+<img\b[^>]+fetchpriority="high"[^>]*><\/picture>/i)
  if (pictureMatch) {
    const firstSource = pictureMatch[0].match(/<source\b[^>]*>/i)?.[0] ?? ''
    const srcset = firstSource.match(/\bsrcset="([^"]+)"/i)?.[1]
    const sizes = firstSource.match(/\bsizes="([^"]+)"/i)?.[1]
    const type = firstSource.match(/\btype="([^"]+)"/i)?.[1]
    if (srcset) {
      const sizesAttr = sizes ? ` imagesizes="${sizes}"` : ''
      const typeAttr = type ? ` type="${type}"` : ''
      return `<link rel="preload" as="image" imagesrcset="${srcset}"${sizesAttr}${typeAttr} fetchpriority="high">`
    }
  }
  const imgMatch = html.match(/<img\b[^>]+fetchpriority="high"[^>]*>/i)
  const href = imgMatch?.[0].match(/\bsrc="([^"]+)"/i)?.[1]
  if (!href)
    return ''
  let preconnect = ''
  if (/^https?:\/\//.test(href)) {
    try {
      preconnect = `<link rel="preconnect" href="${new URL(href).origin}">`
    }
    catch {}
  }
  return `${preconnect}<link rel="preload" as="image" href="${href}" fetchpriority="high">`
}

async function generateOg(title: string, output: string) {
  if (fs.existsSync(output))
    return

  await generateOGImage({ title }, output)
}
