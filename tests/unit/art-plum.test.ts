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

describe('art-plum misty ink-wash logic', () => {
  it('enables only on desktop viewports without reduced motion', () => {
    expect(shouldEnablePlum({ width: 390, reducedMotion: false })).toBe(false)
    expect(shouldEnablePlum({ width: 767, reducedMotion: false })).toBe(false)
    expect(shouldEnablePlum({ width: 1280, reducedMotion: true })).toBe(false)
    expect(shouldEnablePlum({ width: 768, reducedMotion: false })).toBe(true)
    expect(shouldEnablePlum({ width: 1440, reducedMotion: false })).toBe(true)
  })

  it('composes foreground ink branches, hazy background mist branches, and rich blossom clusters', () => {
    const plan = buildInkPlumPlan(1440, 900, createSeededRandom(42))

    // Wide desktop: upper-right primary + lower-left companion.
    expect(plan.rootCount).toBe(2)

    const nearSegments = plan.segments.filter(s => s.layer === 'ink')
    const mistSegments = plan.segments.filter(s => s.layer === 'mist')
    expect(nearSegments.length).toBeGreaterThanOrEqual(80)
    expect(nearSegments.length).toBeLessThanOrEqual(420)
    // Misty far-plane layer provides atmospheric depth.
    expect(mistSegments.length).toBeGreaterThanOrEqual(30)

    // Main trunks taper substantially toward fine tips.
    const trunks = nearSegments.filter(s => s.order === 0)
    const twigs = nearSegments.filter(s => s.order >= 1)
    const maxTrunkWidth = Math.max(...trunks.map(s => s.width))
    const minTwigWidth = Math.min(...twigs.map(s => s.width))
    expect(maxTrunkWidth).toBeGreaterThan(3)
    expect(maxTrunkWidth).toBeGreaterThan(minTwigWidth * 3)

    // Reading corridor stays clear (center 40rem = 400..1040; inner 480..960 strictly untouched).
    for (const seg of plan.segments) {
      expect(seg.x2 > 480 && seg.x2 < 960).toBe(false)
    }

    // Noticeable floral presence: open blossoms (large enough to read as plum flowers), side blossoms, buds, and drifting petals.
    const openBlossoms = plan.accents.filter(a => a.kind === 'blossom')
    const sideBlossoms = plan.accents.filter(a => a.kind === 'side-blossom')
    const buds = plan.accents.filter(a => a.kind === 'bud')
    const petals = plan.accents.filter(a => a.kind === 'petal')

    expect(openBlossoms.length).toBeGreaterThanOrEqual(8)
    expect(openBlossoms.length).toBeLessThanOrEqual(22)
    expect(Math.max(...openBlossoms.map(b => b.radius))).toBeGreaterThanOrEqual(16)
    expect(sideBlossoms.length).toBeGreaterThanOrEqual(3)
    expect(buds.length).toBeGreaterThanOrEqual(6)
    expect(petals.length).toBeGreaterThanOrEqual(3)

    // Both left and right sprays carry foreground blossoms (neither side is left bare).
    const inkBlossoms = openBlossoms.filter(b => b.layer === 'ink')
    expect(inkBlossoms.some(b => b.x > 1000)).toBe(true)
    expect(inkBlossoms.some(b => b.x < 440)).toBe(true)

    // Soft atmospheric washes accompany blossom clusters.
    expect(plan.washes.length).toBeGreaterThanOrEqual(4)
  })

  it('scales gracefully on narrow desktop and empties on invalid dimensions', () => {
    const narrow = buildInkPlumPlan(840, 900, createSeededRandom(7))
    expect(narrow.rootCount).toBe(1)
    expect(narrow.segments.length).toBeGreaterThan(30)
    expect(narrow.accents.some(a => a.kind === 'blossom')).toBe(true)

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
