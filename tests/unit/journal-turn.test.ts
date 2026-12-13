import { describe, expect, it } from 'vitest'
import { foldAt } from '../../src/logics/journal-turn'

describe('journal page turn', () => {
  it.each([[390, 844], [1280, 800], [844, 390]])('lifts from the lower right and settles beyond the spine at %i × %i', (width, height) => {
    const start = foldAt(0, width, height)
    expect(start.cornerX).toBe(width)
    expect(start.cornerY).toBe(height)
    const lift = foldAt(0.2, width, height)
    expect(lift.cornerX).toBeLessThan(width)
    expect(lift.cornerY).toBeLessThan(height)
    expect(lift.angle).toBeGreaterThan(0)
    for (const p of [0, 0.05, 0.25, 0.6, 0.85, 1]) {
      const fold = foldAt(p, width, height)
      // The shadow must never extend the crease beyond the folded paper.
      expect(fold.flap).toHaveLength(4)
      for (const [x, y] of fold.flap) {
        const distance = (x - fold.creaseX) * Math.cos(fold.angle) + (y - fold.creaseY) * Math.sin(fold.angle)
        expect(distance).toBeLessThanOrEqual(1e-6)
      }
    }
    const end = foldAt(1, width, height)
    expect(end.angle).toBe(0)
    expect(end.cornerX).toBe(-width)
    expect(end.cornerY).toBe(height)
    expect(end.creaseX).toBe(0)
  })
})
