import { describe, expect, it } from 'vitest'

import { extractTocItems, findActiveHeading } from '~/logics/toc'

describe('extractTocItems', () => {
  it('builds toc items from heading-like nodes and strips anchor suffixes', () => {
    const items = extractTocItems([
      {
        id: 'day-1',
        tagName: 'H1',
        textContent: 'Day 1#',
      },
      {
        id: 'setup',
        tagName: 'H2',
        textContent: 'Setup',
      },
      {
        id: '',
        tagName: 'H3',
        textContent: 'Ignored',
      },
    ])

    expect(items).toEqual([
      {
        id: 'day-1',
        text: 'Day 1',
        level: 1,
      },
      {
        id: 'setup',
        text: 'Setup',
        level: 2,
      },
    ])
  })
})

describe('findActiveHeading', () => {
  const at = (tops: number[]) => (i: number) => tops[i]

  it('returns -1 before the first heading crosses the reading line', () => {
    expect(findActiveHeading(3, at([200, 600, 900]), 120)).toBe(-1)
  })

  it('returns the last heading above the reading line', () => {
    expect(findActiveHeading(4, at([-800, -100, 110, 500]), 120)).toBe(2)
    expect(findActiveHeading(4, at([-800, -700, -600, -10]), 120)).toBe(3)
  })

  it('reads only O(log n) heading positions', () => {
    const reads: number[] = []
    const tops = Array.from({ length: 1024 }, (_, i) => i * 100 - 50_000)
    findActiveHeading(tops.length, (i) => {
      reads.push(i)
      return tops[i]
    }, 120)
    expect(reads.length).toBeLessThanOrEqual(11)
  })

  it('handles an empty list', () => {
    expect(findActiveHeading(0, () => 0, 120)).toBe(-1)
  })
})
