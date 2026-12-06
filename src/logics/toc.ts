import type { TocItem } from '~/types'

interface TocHeadingLike {
  id: string
  tagName: string
  textContent: string | null
}

export function extractTocItems(headings: ArrayLike<TocHeadingLike>): TocItem[] {
  const items: TocItem[] = []

  for (const heading of Array.from(headings)) {
    const text = (heading.textContent || '').replace(/#\s*$/, '').trim()
    const level = Number.parseInt(heading.tagName.replace(/^H/i, ''), 10)

    if (!heading.id || !text || Number.isNaN(level))
      continue

    items.push({
      id: heading.id,
      text,
      level,
    })
  }

  return items
}

/**
 * Index of the last heading whose top is above the reading line, or -1.
 * Headings are in document order, so their tops increase: a binary search reads O(log n) rects.
 */
export function findActiveHeading(count: number, topAt: (index: number) => number, line: number): number {
  let lo = 0
  let hi = count - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (topAt(mid) < line) {
      found = mid
      lo = mid + 1
    }
    else {
      hi = mid - 1
    }
  }
  return found
}
