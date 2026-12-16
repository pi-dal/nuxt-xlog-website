import { describe, expect, it } from 'vitest'
import {
  buildInkBambooPlan,
  isSignificantResize,
  polar2cart,
  recolorCanvas,
  sampleBreeze,
  shouldEnablePlum,
} from '~/logics/art-plum'

function createSeededRandom(seed: number) {
  let s = (seed * 2654435761) >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x100000000
  }
}

describe('art-plum living ink-wash bamboo logic', () => {
  it('enables only on desktop viewports without reduced motion', () => {
    expect(shouldEnablePlum({ width: 390, reducedMotion: false })).toBe(false)
    expect(shouldEnablePlum({ width: 767, reducedMotion: false })).toBe(false)
    expect(shouldEnablePlum({ width: 1280, reducedMotion: true })).toBe(false)
    expect(shouldEnablePlum({ width: 768, reducedMotion: false })).toBe(true)
    expect(shouldEnablePlum({ width: 1440, reducedMotion: false })).toBe(true)
  })

  it('generates genuinely varied organic bamboo groves across visits while preserving slender ink invariants', () => {
    const plans = [11, 29, 73, 149, 307].map(seed => buildInkBambooPlan(1440, 900, createSeededRandom(seed)))

    // Across different seeds, compositions vary in wind direction, culm counts, and leaf counts (never rigid).
    const windDirs = new Set(plans.map(p => p.windDir))
    const culmCounts = new Set(plans.map(p => p.culms.length))
    const leafCounts = new Set(plans.map(p => p.leafCount))
    expect(windDirs.size).toBe(2)
    expect(culmCounts.size).toBeGreaterThanOrEqual(2)
    expect(leafCounts.size).toBeGreaterThanOrEqual(3)

    for (const plan of plans) {
      expect(plan.culms.length).toBeGreaterThanOrEqual(2)
      expect(plan.culms.length).toBeLessThanOrEqual(6)
      expect(plan.leafCount).toBeGreaterThanOrEqual(16)
      expect(plan.leafCount).toBeLessThanOrEqual(110)

      // Foreground + pale ink depth and slender culm widths.
      const allWidths = plan.culms.flatMap(c => c.internodes.map(n => n.width))
      expect(Math.max(...allWidths)).toBeLessThanOrEqual(2.5)
      expect(plan.culms.some(c => c.alphaStart >= 0.6)).toBe(true)
      expect(plan.culms.some(c => c.alphaStart <= 0.38)).toBe(true)

      // Every culm grows from the left/right edges or corners — never straight up from the middle bottom.
      for (const culm of plan.culms) {
        const entersFromLeftEdge = culm.side === 'left' && culm.x <= 0
        const entersFromRightEdge = culm.side === 'right' && culm.x >= 1440
        expect(entersFromLeftEdge || entersFromRightEdge).toBe(true)
        for (const twig of culm.twigs) {
          for (const leaf of twig.leaves) {
            // Razor-slender calligraphic bamboo leaf proportion (full width <= 1/9 of length).
            expect(leaf.length / (leaf.halfWidth * 2)).toBeGreaterThanOrEqual(9)
          }
        }
      }
    }
  })

  it('scales cleanly on narrow desktop and empties on invalid dimensions', () => {
    const narrow = buildInkBambooPlan(840, 900, createSeededRandom(7))
    expect(narrow.culms.length).toBeGreaterThanOrEqual(2)
    expect(narrow.culms.every(c => c.side === 'right')).toBe(true)
    expect(narrow.leafCount).toBeGreaterThanOrEqual(8)

    expect(buildInkBambooPlan(0, 900).culms).toEqual([])
    expect(buildInkBambooPlan(1440, 0).culms).toEqual([])
  })

  it('produces smooth, bounded, non-robotic breeze swells over time', () => {
    const samples = Array.from({ length: 40 }, (_, i) => sampleBreeze(i * 0.5, 0.7))
    for (const v of samples) {
      expect(v).toBeGreaterThanOrEqual(-1)
      expect(v).toBeLessThanOrEqual(1)
    }
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.8)
  })

  it('converts polar coordinates to cartesian endpoints', () => {
    const [x1, y1] = polar2cart(10, 20, 5, 0)
    expect(x1).toBeCloseTo(15)
    expect(y1).toBeCloseTo(20)

    const [x2, y2] = polar2cart(10, 20, 5, Math.PI / 2)
    expect(x2).toBeCloseTo(10)
    expect(y2).toBeCloseTo(25)
  })

  it('ignores sub-threshold resize jitter and triggers on real layout changes', () => {
    expect(isSignificantResize({ width: 1280, height: 800 }, { width: 1290, height: 810 })).toBe(false)
    expect(isSignificantResize({ width: 1280, height: 800 }, { width: 1320, height: 800 })).toBe(true)
    expect(isSignificantResize({ width: 1280, height: 800 }, { width: 1280, height: 840 })).toBe(true)
  })

  it('recolors existing backing pixels with source-in under identity transform and restores state', () => {
    const calls: Array<{ op: string, args: unknown[] }> = []
    let composite = 'source-over'
    let fill = '#000'
    let stroke = '#000'

    const ctx = {
      get globalCompositeOperation() { return composite },
      set globalCompositeOperation(v: string) {
        composite = v
        calls.push({ op: 'composite', args: [v] })
      },
      get fillStyle() { return fill },
      set fillStyle(v: string) {
        fill = v
        calls.push({ op: 'fillStyle', args: [v] })
      },
      get strokeStyle() { return stroke },
      set strokeStyle(v: string) {
        stroke = v
        calls.push({ op: 'strokeStyle', args: [v] })
      },
      save: () => calls.push({ op: 'save', args: [] }),
      setTransform: (...args: number[]) => calls.push({ op: 'setTransform', args }),
      fillRect: (...args: number[]) => calls.push({ op: 'fillRect', args }),
      restore: () => {
        composite = 'source-over'
        calls.push({ op: 'restore', args: [] })
      },
    }

    recolorCanvas(ctx, 2880, 1800, 'rgb(155, 194, 174)')

    expect(calls).toEqual([
      { op: 'save', args: [] },
      { op: 'setTransform', args: [1, 0, 0, 1, 0, 0] },
      { op: 'composite', args: ['source-in'] },
      { op: 'fillStyle', args: ['rgb(155, 194, 174)'] },
      { op: 'fillRect', args: [0, 0, 2880, 1800] },
      { op: 'restore', args: [] },
      { op: 'strokeStyle', args: ['rgb(155, 194, 174)'] },
    ])
    expect(composite).toBe('source-over')
    expect(stroke).toBe('rgb(155, 194, 174)')
  })
})
