import { createGenerator } from 'unocss'
import { describe, expect, it } from 'vitest'
import unoConfig from '../../unocss.config'

describe('unocss extractor guards', () => {
  it('generates the notebook motion with direction, reduced-motion and interaction variants', async () => {
    const uno = await createGenerator(unoConfig)
    const { css } = await uno.generate('motion-safe:journal-turn entry-marker nav-link', { preflights: false })

    expect(css).toContain('@media (prefers-reduced-motion: no-preference)')
    expect(css).toContain('@keyframes turn-leaf')
    expect(css).toContain('@keyframes paper-edge')
    expect(css).toContain('animation:turn-leaf 320ms')
    expect(css).toContain('animation:paper-edge 340ms')
    expect(css).toContain('[data-turn=back]')
    expect(css).toContain('--turn:-1')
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
