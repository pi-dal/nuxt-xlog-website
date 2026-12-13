import MarkdownItShiki from '@shikijs/markdown-it'
import { transformerNotationDiff, transformerNotationHighlight, transformerNotationWordHighlight } from '@shikijs/transformers'
import { rendererRich, transformerTwoslash } from '@shikijs/twoslash'
import MarkdownItKatex from '@traptitech/markdown-it-katex'
import anchor from 'markdown-it-anchor'
// @ts-expect-error missing types
import GitHubAlerts from 'markdown-it-github-alerts'
import LinkAttributes from 'markdown-it-link-attributes'
import MarkdownItMagicLink from 'markdown-it-magic-link'
import { slugify } from '../../scripts/slugify'
import { readPublicImageDimensions, resolvePublicImageVariants } from './image-dimensions'

export interface MarkdownPipelineOptions {
  enableTwoslash?: boolean
}

interface MarkdownPipelineTarget {
  core?: {
    ruler: {
      after: (name: string, ruleName: string, fn: (state: { src: string }) => boolean | void) => unknown
    }
  }
  use: (plugin: any, ...args: any[]) => unknown
}

const OBSIDIAN_CALLOUT_ALIASES: Record<string, string> = {
  abstract: 'note',
}

export function convertIpfsUrls(content: string): string {
  if (!content)
    return content

  let convertedContent = content

  convertedContent = convertedContent.replace(/ipfs:\/\/([\w-]+)/g, 'https://ipfs.crossbell.io/ipfs/$1')

  const ipfsGateways = [
    'https://ipfs.io/ipfs/',
    'https://gateway.ipfs.io/ipfs/',
    'https://cloudflare-ipfs.com/ipfs/',
    'https://dweb.link/ipfs/',
    'https://cf-ipfs.com/ipfs/',
  ]

  for (const gateway of ipfsGateways) {
    const regex = new RegExp(`${gateway.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([a-zA-Z0-9_-]+)`, 'g')
    convertedContent = convertedContent.replace(regex, 'https://ipfs.crossbell.io/ipfs/$1')
  }

  return convertedContent
}

export function normalizeObsidianCalloutAliases(content: string): string {
  if (!content)
    return content

  return content.replace(/(^>\s*\[!)([a-z-]+)(\])/gim, (match, prefix, rawType, suffix) => {
    const normalizedType = OBSIDIAN_CALLOUT_ALIASES[rawType.toLowerCase()]
    if (!normalizedType)
      return match

    return `${prefix}${normalizedType}${suffix}`
  })
}

export function buildMarkdownPipelineConfig(options: MarkdownPipelineOptions = {}) {
  const transformers = [
    ...(options.enableTwoslash
      ? [transformerTwoslash({
          explicitTrigger: true,
          renderer: rendererRich(),
        })]
      : []),
    transformerNotationDiff(),
    transformerNotationHighlight(),
    transformerNotationWordHighlight(),
  ]

  return {
    anchor: {
      permalink: anchor.permalink.linkInsideHeader({
        symbol: '#',
        renderAttrs: () => ({ 'aria-hidden': 'true' }),
      }),
      slugify,
    },
    katex: {
      displayMode: false,
      errorColor: '#cc0000',
      fleqn: false,
      leqno: false,
      macros: {
        '\\CC': '\\mathbb{C}',
        '\\NN': '\\mathbb{N}',
        '\\QQ': '\\mathbb{Q}',
        '\\RR': '\\mathbb{R}',
        '\\ZZ': '\\mathbb{Z}',
        '\\text': '\\textrm',
      },
      output: 'html' as const,
      strict: 'ignore' as const,
      throwOnError: false,
      trust: (context: { command: string }) => context.command !== '\\url',
    },
    linkAttributes: {
      attrs: {
        rel: 'noopener',
        target: '_blank',
      },
      matcher: (link: string) => /^https?:\/\//.test(link),
    },
    magicLink: {
      imageOverrides: [
        ['https://github.com/vuejs/core', 'https://vuejs.org/logo.svg'],
        ['https://github.com/nuxt/nuxt', 'https://nuxt.com/assets/design-kit/icon-green.svg'],
        ['https://github.com/vitejs/vite', 'https://vitejs.dev/logo.svg'],
        ['https://nuxtlabs.com', 'https://github.com/nuxtlabs.png'],
        [/opencollective\.com\/vite/, 'https://github.com/vitejs.png'],
        [/opencollective\.com\/elk/, 'https://github.com/elk-zone.png'],
      ],
      linksMap: {
        'Folo': 'https://github.com/RSSNext/Folo',
        'NaturalSelectionLabs': 'https://github.com/NaturalSelectionLabs',
        'Node': 'https://github.com/RSS3-Network/Node',
        'RSS3': 'https://rss3.io',
        'RSS3-Network': 'https://github.com/RSS3-Network',
        'RSSHub': 'https://github.com/DIYgod/RSSHub',
        'RSSNext': 'https://github.com/RSSNext',
        'Web3Insights': 'https://github.com/Web3Insights/Web3Insights',
        'WebisOpen': 'https://github.com/WebisOpen',
      },
    },
    markdownItOptions: {
      quotes: '""\'\'',
    },
    shiki: {
      cssVariablePrefix: '--s-',
      defaultColor: false as const,
      themes: {
        dark: 'vitesse-dark',
        light: 'vitesse-light',
      },
      transformers,
    },
  }
}

const HTML_IMG_TAG_RE = /<img\b([^>]*?)(\/?)>/gi
const ATTR_SRC_RE = /\bsrc=(["'])([^"']+)\1/i
const ATTR_ALT_RE = /\balt=(["'])([^"']*)\1/i
const ATTR_WIDTH_RE = /\bwidth=(["'])(\d+)\1/i
const ATTR_HEIGHT_RE = /\bheight=(["'])(\d+)\1/i
const RESPONSIVE_IMAGE_SIZES = '(min-width: 48rem) 672px, 92vw'

function computeMissingDimensionAttrs(
  existingWidth: number | null,
  existingHeight: number | null,
  dims: { width: number, height: number } | null,
): string[] {
  if (!dims || dims.width <= 0 || dims.height <= 0)
    return []
  if (existingWidth && existingHeight)
    return []
  if (existingWidth && !existingHeight)
    return [`height="${Math.round(existingWidth * dims.height / dims.width)}"`]
  if (!existingWidth && existingHeight)
    return [`width="${Math.round(existingHeight * dims.width / dims.height)}"`]
  return [`width="${dims.width}"`, `height="${dims.height}"`]
}

function formatSourceTag(srcset: string, type: string, sizes?: string): string {
  // Vue's template asset transform fails to match public/ files with percent-encoded spaces
  // in static `srcset`; binding `:srcset` bypasses asset import resolution while rendering
  // identical SSR HTML (`srcset="..."`).
  const srcsetAttr = srcset.includes('%')
    ? `:srcset="'${srcset.replace(/'/g, '\\\'')}'"`
    : `srcset="${srcset}"`
  const sizesAttr = sizes ? ` sizes="${sizes}"` : ''
  return `<source ${srcsetAttr}${sizesAttr} type="${type}">`
}

function renderEnhancedMediaTag(imgTag: string, src: string, alt: string, dims: { width: number, height: number } | null): string {
  const variants = resolvePublicImageVariants(src)
  if (!variants)
    return imgTag

  if (variants.mp4) {
    const videoAttrs = [
      'loop',
      'muted',
      'playsinline',
      'preload="none"',
      'data-autoplay-video',
      ...(dims ? [`width="${dims.width}"`, `height="${dims.height}"`] : []),
      ...(variants.poster ? [`poster="${variants.poster}"`] : []),
      ...(alt ? [`aria-label="${alt}"`] : []),
    ]
    return `<video ${videoAttrs.join(' ')}><source data-src="${variants.mp4}" type="video/mp4"></video>`
  }

  const sources: string[] = []
  if (variants.avifSrcset)
    sources.push(formatSourceTag(variants.avifSrcset, 'image/avif', variants.avifSrcset.includes(' 720w,') ? RESPONSIVE_IMAGE_SIZES : undefined))
  if (variants.webpSrcset)
    sources.push(formatSourceTag(variants.webpSrcset, 'image/webp', variants.webpSrcset.includes(' 720w,') ? RESPONSIVE_IMAGE_SIZES : undefined))

  if (sources.length === 0)
    return imgTag

  return `<picture>${sources.join('')}${imgTag}</picture>`
}

export function enhanceHtmlImageTags(html: string, counter?: { count: number }): string {
  if (!html.includes('<img'))
    return html

  const alreadyPicture = /<picture\b/i.test(html)

  return html.replace(HTML_IMG_TAG_RE, (full, rawAttrs: string, selfClose: string) => {
    const srcMatch = ATTR_SRC_RE.exec(rawAttrs)
    if (!srcMatch)
      return full

    const src = srcMatch[2]
    const alt = ATTR_ALT_RE.exec(rawAttrs)?.[2] ?? ''
    const loading = rawAttrs.match(/\bloading\s*=\s*["']?(lazy|eager)\b/i)?.[1].toLowerCase()
    const isHero = loading === 'eager' || (counter?.count === 0 && loading !== 'lazy')
    if (counter)
      counter.count++

    const dims = readPublicImageDimensions(src)
    const additions: string[] = []
    const existingW = ATTR_WIDTH_RE.exec(rawAttrs)
    const existingH = ATTR_HEIGHT_RE.exec(rawAttrs)
    additions.push(...computeMissingDimensionAttrs(
      existingW ? Number(existingW[2]) : null,
      existingH ? Number(existingH[2]) : null,
      dims,
    ))

    if (isHero) {
      if (!/\bfetchpriority=/i.test(rawAttrs))
        additions.push('fetchpriority="high"')
    }
    else if (!/\bloading=/i.test(rawAttrs)) {
      additions.push('loading="lazy"')
    }

    if (!/\bdecoding=/i.test(rawAttrs))
      additions.push('decoding="async"')

    const imgTag = additions.length === 0
      ? `<img${rawAttrs}${selfClose}>`
      : `<img${rawAttrs} ${additions.join(' ')}${selfClose}>`

    return alreadyPicture ? imgTag : renderEnhancedMediaTag(imgTag, src, alt, dims)
  })
}

export function applyMarkdownImagePlugin(md: any) {
  const defaultRender = md.renderer.rules.image || ((tokens: any[], idx: number, options: any, env: any, self: any) => {
    return self.renderToken(tokens, idx, options)
  })

  md.renderer.rules.image = (tokens: any[], idx: number, options: any, env: any, self: any) => {
    const token = tokens[idx]
    const rawAttrs: [string, string][] = token.attrs || []
    const srcEntry = rawAttrs.find(([k]) => k === 'src')

    if (!srcEntry)
      return defaultRender(tokens, idx, options, env, self)

    const isHero = token.meta?.isHero

    const src = srcEntry[1]
    const alt = token.content || rawAttrs.find(([k]) => k === 'alt')?.[1] || ''
    const existingW = rawAttrs.find(([k]) => k === 'width')?.[1]
    const existingH = rawAttrs.find(([k]) => k === 'height')?.[1]
    const dims = readPublicImageDimensions(src)
    const attrs = rawAttrs.map(([k, v]) => `${k}="${v}"`)

    attrs.push(...computeMissingDimensionAttrs(
      existingW ? Number(existingW) : null,
      existingH ? Number(existingH) : null,
      dims,
    ))

    if (isHero)
      attrs.push('fetchpriority="high"', 'decoding="async"')
    else
      attrs.push('loading="lazy"', 'decoding="async"')

    return renderEnhancedMediaTag(`<img ${attrs.join(' ')}>`, src, alt, dims)
  }

  md.core?.ruler.after('inline', 'html-image-dimensions', (state: any) => {
    // Visit raw HTML and Markdown images in source order. Only a leading image or
    // the book cover in the opening metadata block is an automatic LCP candidate.
    const counter = { count: 0 }
    for (const token of state.tokens) {
      const line = token.map?.[0] ?? 0
      if (token.type === 'html_block' && token.content)
        token.content = enhanceHtmlImageTags(token.content, line === 0 ? counter : undefined)
      for (const child of token.children ?? []) {
        if (child.type === 'html_inline' && child.content)
          child.content = enhanceHtmlImageTags(child.content, line === 0 ? counter : undefined)
        if (child.type === 'image') {
          const cover = line < 10 && child.attrGet('src')?.startsWith('/book-covers/')
          const isHero = counter.count++ === 0 && (cover || (line === 0 && child === token.children[0]))
          child.meta = { ...child.meta, isHero }
        }
      }
    }
  })
}

const HIGHLIGHT_LINE = /^[📌⏱]/u

/**
 * Reading-app exports quote each highlight as two lines (`> 📌 quote` / `> ⏱ time ^id`) with no
 * blank line between highlights, so Markdown runs a whole chapter together as one paragraph.
 * Split those quotes back into one paragraph per line; the timestamp line becomes a caption.
 */
export function applyHighlightParagraphs(md: any) {
  md.core.ruler.after('inline', 'highlight-paragraphs', (state: any) => {
    const out: any[] = []
    let quoteDepth = 0
    const tokens = state.tokens
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]
      quoteDepth += token.type === 'blockquote_open' ? 1 : token.type === 'blockquote_close' ? -1 : 0
      const inline = tokens[i + 1]
      const children = inline?.children ?? []
      const splits = quoteDepth > 0 && token.type === 'paragraph_open' && inline.type === 'inline'
        && children.some((child: any, k: number) => child.type === 'softbreak' && HIGHLIGHT_LINE.test(children[k + 1]?.content ?? ''))
      if (!splits) {
        out.push(token)
        continue
      }
      const groups: any[][] = [[]]
      children.forEach((child: any, k: number) => {
        if (child.type === 'softbreak' && HIGHLIGHT_LINE.test(children[k + 1]?.content ?? ''))
          groups.push([])
        else
          groups.at(-1)!.push(child)
      })
      for (const group of groups) {
        const open = new state.Token('paragraph_open', 'p', 1)
        Object.assign(open, { block: true, level: token.level, map: token.map })
        if (group[0]?.content.startsWith('⏱'))
          open.attrSet('class', 'highlight-meta')
        const body = new state.Token('inline', '', 0)
        Object.assign(body, { level: inline.level, map: inline.map, children: group, content: group.map((child: any) => child.content).join('') })
        const close = new state.Token('paragraph_close', 'p', -1)
        Object.assign(close, { block: true, level: token.level })
        out.push(open, body, close)
      }
      i += 2 // the original inline and paragraph_close
    }
    state.tokens = out
  })
}

export function applyMarkdownCallouts(md: MarkdownPipelineTarget) {
  md.core?.ruler.after('normalize', 'obsidian-callout-aliases', (state) => {
    state.src = normalizeObsidianCalloutAliases(state.src)
  })

  md.use(GitHubAlerts)
}

export async function applyMarkdownPipeline(md: MarkdownPipelineTarget, options: MarkdownPipelineOptions = {}) {
  const config = buildMarkdownPipelineConfig(options)

  md.use(MarkdownItKatex, config.katex)
  md.use(await MarkdownItShiki(config.shiki))
  md.use(anchor, config.anchor)
  md.use(LinkAttributes, config.linkAttributes)
  md.use(MarkdownItMagicLink, config.magicLink)
  applyMarkdownCallouts(md)
  applyHighlightParagraphs(md)

  // Add lazy loading to all markdown-rendered images
  applyMarkdownImagePlugin(md)
}
