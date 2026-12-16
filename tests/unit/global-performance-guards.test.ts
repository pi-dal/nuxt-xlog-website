import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const rootDir = resolve(__dirname, '../..')

describe('global performance guards', () => {
  it('keeps FloatingVue out of the global app shell', () => {
    const entry = readFileSync(resolve(rootDir, 'src/main.ts'), 'utf-8')

    expect(entry).not.toContain('import FloatingVue from \'floating-vue\'')
    expect(entry).not.toContain('import \'floating-vue/dist/style.css\'')
    expect(entry).not.toContain('app.use(FloatingVue)')
  })

  it('does not force-enable twoslash in the Vite markdown pipeline', () => {
    const viteConfig = readFileSync(resolve(rootDir, 'vite.config.ts'), 'utf-8')

    expect(viteConfig).not.toContain('applyMarkdownPipeline(md, { enableTwoslash: true })')
    expect(viteConfig).toContain('await applyMarkdownPipeline(md)')
  })

  it('defers the decorative plum canvas behind async idle loading and desktop/motion gates', () => {
    const appShell = readFileSync(resolve(rootDir, 'src/App.vue'), 'utf-8')

    expect(appShell).not.toMatch(/import\s+ArtPlum\s+from/)
    expect(appShell).toContain('defineAsyncComponent(() => import(\'./components/ArtPlum.vue\'))')
    expect(appShell).toContain('requestIdleCallback')
    expect(appShell).toContain('shouldEnablePlum')
  })

  it('hydrates prerendered HTML instead of re-rendering it', () => {
    const entry = readFileSync(resolve(rootDir, 'src/main.ts'), 'utf-8')
    const viteConfig = readFileSync(resolve(rootDir, 'vite.config.ts'), 'utf-8')

    expect(entry).toContain('{ hydration: true }')
    // Minified HTML (collapsed whitespace, rewritten inline styles) no longer matches what Vue hydrates.
    expect(viteConfig).not.toContain('formatting: \'minify\'')
  })

  it('adopts static prerendered chapters without invoking the async loader on hydration', () => {
    const helper = readFileSync(resolve(rootDir, 'src/logics/chunked-section.ts'), 'utf-8')
    expect(helper).toContain('createStaticVNode')
    expect(helper).not.toContain('hydrateOnVisible(')
  })

  it('skips off-screen article blocks only where that cannot move the layout', () => {
    const css = readFileSync(resolve(rootDir, 'src/styles/main.css'), 'utf-8')
    const rule = css.match(/([^{}]*)\{[^{}]*content-visibility: auto[^{}]*\}/)
    // Top-level commas only: `:not(a, b)` belongs to one selector.
    const selectors = (rule?.[1].replace(/\/\*[\s\S]*?\*\//g, '').match(/(?:[^,(]|\([^()]*(?:\([^()]*\)[^()]*)*\))+/g) ?? [])
      .map(selector => selector.trim())

    expect(selectors.length).toBeGreaterThan(0)
    // Containment stops a block's margins collapsing with its children's, and images have no
    // height until they load, so lists, quotes, tables and image paragraphs stay uncontained.
    for (const selector of selectors) {
      const subject = selector.split(' > ').at(-1)!
      expect(subject).not.toMatch(/(^|[\s(,])(ul|ol|blockquote|table|figure)(?=$|[\s:,)])/)
      if (/^p\b/.test(subject))
        expect(subject).toContain(':not(:has(img, video, iframe')
    }
  })

  it('keeps content manifests and frontmatter out of the entry bundle', () => {
    const entry = readFileSync(resolve(rootDir, 'src/main.ts'), 'utf-8')
    const routing = readFileSync(resolve(rootDir, 'src/logics/locale-routing.ts'), 'utf-8')
    const viteConfig = readFileSync(resolve(rootDir, 'vite.config.ts'), 'utf-8')

    expect(entry).not.toMatch(/import \{[^}]*\} from '\.\/logics\/console-shell'/)
    expect(routing).toContain('content-paths')
    expect(routing).not.toContain('content-entries')
    expect(viteConfig).not.toContain('addToMeta')
  })

  it('keeps KaTeX, Pinia, dayjs, NProgress, and unused Shiki CSS out of the global entry', () => {
    const entry = readFileSync(resolve(rootDir, 'src/main.ts'), 'utf-8')
    const mainCss = readFileSync(resolve(rootDir, 'src/styles/main.css'), 'utf-8')

    expect(mainCss).not.toContain('katex/dist/katex.min.css')
    expect(entry).not.toContain('from \'pinia\'')
    expect(entry).not.toContain('from \'dayjs\'')
    expect(entry).not.toContain('from \'nprogress\'')
    expect(entry).not.toContain('from \'./logics/webmcp\'')
    expect(entry).not.toContain('@shikijs/twoslash')
    expect(entry).not.toContain('shiki-magic-move/style.css')
  })

  it('configures immutable caching and edge Worker exclusions for static assets', () => {
    const headers = readFileSync(resolve(rootDir, 'public/_headers'), 'utf-8')
    const routes = JSON.parse(readFileSync(resolve(rootDir, 'public/_routes.json'), 'utf-8')) as {
      exclude: string[]
    }

    expect(headers).toContain('/assets/build/*')
    expect(headers).not.toContain('/assets/*')
    expect(headers).toContain('/assets/knowledge-flow/*')
    expect(headers).toContain('immutable')
    expect(routes.exclude).toContain('/assets/*')
    expect(routes.exclude).toContain('/article-assets/*')
  })
})
