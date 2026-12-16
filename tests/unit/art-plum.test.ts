import { describe, expect, it } from 'vitest'
import {
  computePlumMaxTicks,
  createPlumSeeds,
  isSignificantResize,
  polar2cart,
  recolorCanvas,
  shouldEnablePlum,
} from '~/logics/art-plum'

describe('art-plum logic', () => {
  it('enables only on desktop viewports without reduced motion', () => {
    expect(shouldEnablePlum({ width: 390, reducedMotion: false })).toBe(false)
    expect(shouldEnablePlum({ width: 767, reducedMotion: false })).toBe(false)
    expect(shouldEnablePlum({ width: 1280, reducedMotion: true })).toBe(false)
    expect(shouldEnablePlum({ width: 768, reducedMotion: false })).toBe(true)
    expect(shouldEnablePlum({ width: 1440, reducedMotion: false })).toBe(true)
  })

  it('places seeds on opposite outer margins on wide viewports and sides-only on narrow desktop', () => {
    const fixedMid = () => 0.5
    const wide = createPlumSeeds(1440, 900, fixedMid)
    expect(wide).toHaveLength(4)

    // Left and right edges grow horizontally inward.
    expect(wide[0].x).toBeLessThan(0)
    expect(wide[0].rad).toBe(0)
    expect(wide[1].x).toBeGreaterThan(1440)
    expect(wide[1].rad).toBeCloseTo(Math.PI)

    // Top and bottom seeds frame diagonally opposite outer margins, outside the central reading column (400..1040).
    const [top, bottom] = [wide[2], wide[3]]
    expect(top.y).toBeLessThan(0)
    expect(top.rad).toBeCloseTo(Math.PI / 2)
    expect(bottom.y).toBeGreaterThan(900)
    expect(bottom.rad).toBeCloseTo(-Math.PI / 2)

    const topIsLeft = top.x < 400
    const topIsRight = top.x > 1040
    const bottomIsLeft = bottom.x < 400
    const bottomIsRight = bottom.x > 1040
    expect(topIsLeft || topIsRight).toBe(true)
    expect(bottomIsLeft || bottomIsRight).toBe(true)
    expect(topIsLeft).toBe(!bottomIsLeft)

    const narrow = createPlumSeeds(800, 900, fixedMid)
    expect(narrow).toHaveLength(2)
    expect(narrow[0].x).toBeLessThan(0)
    expect(narrow[1].x).toBeGreaterThan(800)

    expect(createPlumSeeds(0, 900, fixedMid)).toEqual([])
    expect(createPlumSeeds(1440, 0, fixedMid)).toEqual([])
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

  it('derives a frame-rate-independent tick budget so throttled tabs do not abort growth early', () => {
    expect(computePlumMaxTicks(26000, 40)).toBe(1040)
    expect(computePlumMaxTicks(30000, 40)).toBe(1200)
    expect(computePlumMaxTicks(0, 40)).toBe(0)
    expect(computePlumMaxTicks(-500, 40)).toBe(0)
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

    recolorCanvas(ctx, 2880, 1800, 'oklch(72% 0.04 158)')

    expect(calls).toEqual([
      { op: 'save', args: [] },
      { op: 'setTransform', args: [1, 0, 0, 1, 0, 0] },
      { op: 'composite', args: ['source-in'] },
      { op: 'fillStyle', args: ['oklch(72% 0.04 158)'] },
      { op: 'fillRect', args: [0, 0, 2880, 1800] },
      { op: 'restore', args: [] },
      { op: 'strokeStyle', args: ['oklch(72% 0.04 158)'] },
    ])
    expect(composite).toBe('source-over')
    expect(stroke).toBe('oklch(72% 0.04 158)')
  })
})
