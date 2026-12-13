import { createGenerator } from 'unocss'
import { describe, expect, it } from 'vitest'
import unoConfig from '../../unocss.config'

describe('unocss extractor guards', () => {
  it('generates the notebook motion with direction, reduced-motion and interaction variants', async () => {
    const uno = await createGenerator(unoConfig)
    const { css } = await uno.generate('entry-marker nav-link', { preflights: false })

    expect(css).toContain('@media (prefers-reduced-motion: no-preference)')
    expect(css).toContain('view-transition-name:leaf')
    expect(css).toContain('::view-transition-new(leaf)')
    expect(css).toContain('repeating-linear-gradient')
    expect(css).toContain('drop-shadow(')
    expect(css).toContain('::view-transition-old(root)')
    expect(css).toContain('[data-turn-back]::view-transition-new(root)')
    expect(css).toContain('.group:focus-visible .entry-marker')
    expect(css).toContain('.group:hover .entry-marker')
    expect(css).toContain('.nav-link.router-link-active::after')
  })

  it('does not emit invalid arbitrary-property CSS from phonetic bracket tokens in markdown', async () => {
    const uno = await createGenerator(unoConfig)

    const result = await uno.generate('> 📌 carpet [5kB:pit] n. 地毯 Ford [fR:d] cloakroom [klEJkru:m] [color:red]', {
      preflights: false,
    })

    expect(result.css).toContain('.\\[color\\:red\\]')
    expect(result.css).not.toContain('.\\[5kB\\:pit\\]')
    expect(result.css).not.toContain('.\\[fR\\:d\\]')
    expect(result.css).not.toContain('.\\[klEJkru\\:m\\]')
  })
})
