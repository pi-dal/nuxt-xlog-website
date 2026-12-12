import MarkdownIt from 'markdown-it'
import { describe, expect, it } from 'vitest'

import { applyHighlightParagraphs, applyMarkdownImagePlugin, applyMarkdownPipeline, buildMarkdownPipelineConfig, convertIpfsUrls } from '~/logics/markdown-pipeline'

describe('markdown pipeline', () => {
  it('normalizes ipfs urls to the crossbell gateway', () => {
    const markdown = [
      '![cover](ipfs://bafy-test-cid)',
      '![legacy](https://ipfs.io/ipfs/QmLegacyCid)',
    ].join('\n')

    expect(convertIpfsUrls(markdown)).toContain('https://ipfs.crossbell.io/ipfs/bafy-test-cid')
    expect(convertIpfsUrls(markdown)).toContain('https://ipfs.crossbell.io/ipfs/QmLegacyCid')
  })

  it('defaults twoslash off unless explicitly enabled', () => {
    const defaultConfig = buildMarkdownPipelineConfig()
    const explicitConfig = buildMarkdownPipelineConfig({ enableTwoslash: true })

    expect(defaultConfig.markdownItOptions.quotes).toBe('""\'\'')
    expect(defaultConfig.shiki.transformers).toHaveLength(3)
    expect(explicitConfig.shiki.transformers).toHaveLength(4)
  })

  it('keeps twoslash disabled when explicitly set to false', () => {
    const config = buildMarkdownPipelineConfig({ enableTwoslash: false })

    expect(config.shiki.transformers).toHaveLength(3)
  })

  it('maps obsidian abstract callouts to supported github alerts', async () => {
    const md = new MarkdownIt({
      html: true,
      linkify: true,
      typographer: true,
      quotes: '""\'\'',
    })

    await applyMarkdownPipeline(md)

    const html = md.render('> [!abstract] Summary\n> body\n')

    expect(html).toContain('markdown-alert')
    expect(html).toContain('markdown-alert-note')
    expect(html).not.toContain('[!abstract]')
  })

  it('keeps explicit lazy images and images after prose out of the preload path', () => {
    const md = new MarkdownIt({ html: true })
    applyMarkdownImagePlugin(md)
    for (const source of ['<img src="/avatar.webp" loading="lazy">', 'Intro.\n\n![late](/avatar.webp)', 'Intro.\n\n<img src="/avatar.webp">']) {
      const html = md.render(source)
      expect(html).toContain('loading="lazy"')
      expect(html).not.toContain('fetchpriority="high"')
    }
    expect(md.render('> - ![cover](/avatar.webp)')).toContain('fetchpriority="high"')
  })

  it('adds intrinsic dimensions, LCP hero priority, responsive AVIF/WebP picture, and MP4 video upgrades', () => {
    const md = new MarkdownIt({ html: true })
    applyMarkdownImagePlugin(md)

    const multiHtml = md.render([
      '<img src="/article-assets/2022-Hunan-Travelling/AD28AB24-4BA5-4E9D-AF0D-63D3D4E13DA2.jpeg" alt="hero" loading="eager">',
      '',
      '![second](/avatar.webp)',
      '',
      '![remote](https://example.com/photo.jpg)',
    ].join('\n'))

    // First image is eager with fetchpriority="high" and responsive AVIF + WebP sources
    expect(multiHtml).toContain('type="image/avif"')
    expect(multiHtml).toContain('720w,')
    expect(multiHtml).toContain('fetchpriority="high"')
    expect(multiHtml).toMatch(/AD28AB24-4BA5-4E9D-AF0D-63D3D4E13DA2\.jpeg"[^>]*width="\d+"[^>]*height="\d+"/)
    expect(multiHtml).not.toMatch(/AD28AB24-4BA5-4E9D-AF0D-63D3D4E13DA2\.jpeg"[^>]*loading="lazy"/)

    // Subsequent images remain lazy-loaded
    expect(multiHtml).toMatch(/\/avatar\.webp"[^>]*loading="lazy"[^>]*decoding="async"/)
    expect(multiHtml).toMatch(/https:\/\/example\.com\/photo\.jpg"[^>]*loading="lazy"/)

    // Images with explicit width but missing height get proportional height
    const widthOnlyHtml = md.render('<img src="/assets/knowledge-flow/alma-memory.webp" width="900" alt="alma">')
    expect(widthOnlyHtml).toMatch(/width="900"[^>]*height="\d+"/)

    // Physics GIFs with sibling MP4 upgrade to viewport-lazy hardware-decoded video
    const videoHtml = md.render('<img src="/article-assets/STR-Four-Vector-Basic-Transformation/compton_scattering_hd.gif" alt="compton">')
    expect(videoHtml).toContain('<video loop muted playsinline preload="none" data-autoplay-video')
    expect(videoHtml).toContain('data-src="/article-assets/STR-Four-Vector-Basic-Transformation/compton_scattering_hd.mp4" type="video/mp4"')
    expect(videoHtml).toContain('poster="/article-assets/STR-Four-Vector-Basic-Transformation/compton_scattering_hd.poster.webp"')
  })
})

describe('reading highlights', () => {
  const render = (src: string) => {
    const md = new MarkdownIt()
    applyHighlightParagraphs(md)
    return md.render(src)
  }

  it('gives each highlight and its timestamp line their own paragraph', () => {
    const html = render([
      '> 📌 First quote',
      '> ⏱ 2023-12-23 08:53:40 ^853997-30-4022-4042',
      '> 📌 Second *quote*',
      '> ⏱ 2023-12-23 08:53:39 ^853997-30-4466-4513',
    ].join('\n'))
    expect(html).toBe([
      '<blockquote>',
      '<p>📌 First quote</p>',
      '<p class="highlight-meta">⏱ 2023-12-23 08:53:40 ^853997-30-4022-4042</p>',
      '<p>📌 Second <em>quote</em></p>',
      '<p class="highlight-meta">⏱ 2023-12-23 08:53:39 ^853997-30-4466-4513</p>',
      '</blockquote>',
      '',
    ].join('\n'))
  })

  it('leaves ordinary multi-line quotes and paragraphs alone', () => {
    expect(render('> one\n> two')).toBe('<blockquote>\n<p>one\ntwo</p>\n</blockquote>\n')
    expect(render('📌 not\n⏱ quoted')).toBe('<p>📌 not\n⏱ quoted</p>\n')
  })
})
