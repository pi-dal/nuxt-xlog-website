import { describe, expect, it } from 'vitest'
import {
  buildInkPlumPlan,
  isSignificantResize,
  polar2cart,
  recolorCanvas,
  shouldEnablePlum,
} from '~/logics/art-plum'

function createSeededRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x100000000
  }
}

describe('art-plum ink-wash logic', () => {
  it('enables only on desktop viewports without reduced motion', () => {
    expect(shouldEnablePlum({ width: 390, reducedMotion: false })).toBe(false)
    expect(shouldEnablePlum({ width: 767, reducedMotion: false })).toBe(false)
    expect(shouldEnablePlum({ width: 1280, reducedMotion: true })).toBe(false)
    expect(shouldEnablePlum({ width: 768, reducedMotion: false })).toBe(true)
    expect(shouldEnablePlum({ width: 1440, reducedMotion: false })).toBe(true)
  })

  it('composes a sparse, asymmetric ink-plum plan with tapered strokes and restrained blossoms', () => {
    const plan = buildInkPlumPlan(1440, 900, createSeededRandom(42))

    // Two opposing margin trees on wide desktop (upper-right primary + lower-left companion).
    expect(plan.rootCount).toBe(2)
    // Sparse ink brushwork — never a dense hairball.
    expect(plan.segments.length).toBeGreaterThanOrEqual(45)
    expect(plan.segments.length).toBeLessThanOrEqual(320)

    const trunks = plan.segments.filter(s => s.order === 0)
    const twigs = plan.segments.filter(s => s.order === 2)
    expect(trunks.length).toBeGreaterThan(0)
    expect(twigs.length).toBeGreaterThan(0)

    // Primary trunk starts thicker and darker than delicate outer twigs.
    const maxTrunkWidth = Math.max(...trunks.map(s => s.width))
    const avgTwigWidth = twigs.reduce((sum, s) => sum + s.width, 0) / twigs.length
    const avgTrunkAlpha = trunks.reduce((sum, s) => sum + s.alpha, 0) / trunks.length
    const avgTwigAlpha = twigs.reduce((sum, s) => sum + s.alpha, 0) / twigs.length
    expect(maxTrunkWidth).toBeGreaterThan(2)
    expect(maxTrunkWidth).toBeGreaterThan(avgTwigWidth * 2)
    expect(avgTrunkAlpha).toBeGreaterThan(avgTwigAlpha)

    // Keeps the central reading corridor clear (40rem centered = 400..1040, inner corridor 480..960).
    for (const seg of plan.segments) {
      expect(seg.x2 > 480 && seg.x2 < 960).toBe(false)
    }

    // Restrained blossoms and buds scheduled after branches grow.
    expect(plan.accents.length).toBeGreaterThanOrEqual(6)
    expect(plan.accents.length).toBeLessThanOrEqual(28)
    expect(plan.accents.some(a => a.kind === 'blossom')).toBe(true)
    expect(plan.accents.some(a => a.kind === 'bud')).toBe(true)
    expect(plan.totalOrder).toBeGreaterThan(0)
  })

  it('scales down to one quiet twig on narrow desktop and empties on invalid dimensions', () => {
    const narrow = buildInkPlumPlan(840, 900, createSeededRandom(7))
    expect(narrow.rootCount).toBe(1)
    expect(narrow.segments.length).toBeGreaterThan(15)
    expect(narrow.segments.length).toBeLessThanOrEqual(160)

    expect(buildInkPlumPlan(0, 900).segments).toEqual([])
    expect(buildInkPlumPlan(1440, 0).segments).toEqual([])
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

    recolorCanvas(ctx, 2880, 1800, 'oklch(76% 0.055 158)')

    expect(calls).toEqual([
      { op: 'save', args: [] },
      { op: 'setTransform', args: [1, 0, 0, 1, 0, 0] },
      { op: 'composite', args: ['source-in'] },
      { op: 'fillStyle', args: ['oklch(76% 0.055 158)'] },
      { op: 'fillRect', args: [0, 0, 2880, 1800] },
      { op: 'restore', args: [] },
      { op: 'strokeStyle', args: ['oklch(76% 0.055 158)'] },
    ])
    expect(composite).toBe('source-over')
    expect(stroke).toBe('oklch(76% 0.055 158)')
  })
})
