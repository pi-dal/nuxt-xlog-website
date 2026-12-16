export const PLUM_MIN_DESKTOP_WIDTH = 768
export const PLUM_WIDE_WIDTH = 1024
export const PLUM_RESIZE_THRESHOLD = 24

export interface ViewportSize {
  width: number
  height: number
}

export interface PlumSegment {
  x1: number
  y1: number
  cx: number
  cy: number
  x2: number
  y2: number
  width: number
  alpha: number
  order: 0 | 1 | 2
  step: number
}

export interface PlumAccent {
  kind: 'blossom' | 'bud'
  x: number
  y: number
  radius: number
  angle: number
  alpha: number
  step: number
}

export interface InkPlumPlan {
  rootCount: number
  segments: PlumSegment[]
  accents: PlumAccent[]
  totalOrder: number
}

export interface RecolorContext {
  fillStyle: string | CanvasGradient | CanvasPattern
  strokeStyle: string | CanvasGradient | CanvasPattern
  globalCompositeOperation: GlobalCompositeOperation | string
  save: () => void
  setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) => void
  fillRect: (x: number, y: number, w: number, h: number) => void
  restore: () => void
}

export function shouldEnablePlum(options: { width: number, reducedMotion: boolean }): boolean {
  return options.width >= PLUM_MIN_DESKTOP_WIDTH && !options.reducedMotion
}

export function polar2cart(x = 0, y = 0, r = 0, theta = 0): [number, number] {
  return [x + r * Math.cos(theta), y + r * Math.sin(theta)]
}

export function isSignificantResize(prev: ViewportSize, next: ViewportSize): boolean {
  return Math.abs(next.width - prev.width) > PLUM_RESIZE_THRESHOLD
    || Math.abs(next.height - prev.height) > PLUM_RESIZE_THRESHOLD
}

export function recolorCanvas(ctx: RecolorContext, width: number, height: number, color: string): void {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
  ctx.strokeStyle = color
}

interface BranchSpec {
  x: number
  y: number
  angle: number
  length: number
  widthStart: number
  widthEnd: number
  order: 0 | 1 | 2
  startStep: number
  side: 'left' | 'right'
  knuckles: number
  childCount: number
}

export function buildInkPlumPlan(
  width: number,
  height: number,
  random: () => number = Math.random,
): InkPlumPlan {
  if (width <= 0 || height <= 0)
    return { rootCount: 0, segments: [], accents: [], totalOrder: 0 }

  const segments: PlumSegment[] = []
  const accents: PlumAccent[] = []
  const between = (min: number, max: number) => min + random() * (max - min)

  // Protect the centered reading corridor (40rem = 640px; keep inner 480px strictly untouched).
  const corridorHalf = Math.min(240, width * 0.34)
  const leftCorridorEdge = width / 2 - corridorHalf
  const rightCorridorEdge = width / 2 + corridorHalf
  const sideMargin = Math.max(64, (width - 640) / 2)

  const inProtectedCorridor = (x: number, side: 'left' | 'right') => {
    if (side === 'right')
      return x <= rightCorridorEdge + 12
    return x >= leftCorridorEdge - 12
  }

  let blossomCount = 0
  let budCount = 0
  const maxBlossoms = width >= PLUM_WIDE_WIDTH ? 6 : 3
  const maxBuds = width >= PLUM_WIDE_WIDTH ? 14 : 6

  function growBranch(spec: BranchSpec): number {
    const segLen = spec.order === 0 ? 11 : spec.order === 1 ? 9 : 7.5
    const segCount = Math.max(4, Math.round(spec.length / segLen))
    const knuckleSteps = new Set<number>()
    for (let k = 1; k <= spec.knuckles; k++) {
      const idx = Math.round((k / (spec.knuckles + 1)) * segCount)
      if (idx > 1 && idx < segCount - 1)
        knuckleSteps.add(idx)
    }

    // Space child forks cleanly along the middle-to-outer span of the branch.
    const forkIndices = new Set<number>()
    for (let c = 0; c < spec.childCount; c++) {
      const frac = spec.childCount === 1
        ? between(0.45, 0.68)
        : 0.26 + (c / (spec.childCount - 1)) * 0.56 + between(-0.04, 0.04)
      const idx = Math.max(2, Math.min(segCount - 2, Math.round(frac * segCount)))
      forkIndices.add(idx)
    }

    const alphaRange: Record<0 | 1 | 2, [number, number]> = {
      0: [0.88, 0.68],
      1: [0.68, 0.46],
      2: [0.5, 0.32],
    }
    const [alphaStart, alphaEnd] = alphaRange[spec.order]

    let x = spec.x
    let y = spec.y
    let angle = spec.angle
    let bendSign = random() < 0.5 ? 1 : -1
    let forkSign = spec.side === 'right' ? -1 : 1
    let step = spec.startStep
    let maxStep = step

    for (let i = 0; i < segCount; i++) {
      const t = i / segCount
      const isKnuckle = knuckleSteps.has(i)

      if (isKnuckle) {
        // Signature plum-wood angular knuckle bend ("屈铁").
        const bend = spec.order === 0 ? between(0.2, 0.36) : between(0.14, 0.28)
        angle += bendSign * bend
        bendSign = -bendSign
      }
      else {
        angle += between(-0.06, 0.06)
      }

      // Gently guide branches so they linger gracefully inside the outer margin.
      if (spec.side === 'right' && x < rightCorridorEdge + 80)
        angle += angle > Math.PI ? -0.09 : 0.09
      if (spec.side === 'left' && x > leftCorridorEdge - 80)
        angle += angle > 0 ? 0.09 : -0.09

      const currentLen = segLen * between(0.84, 1.16)
      const [nx, ny] = polar2cart(x, y, currentLen, angle)

      if (inProtectedCorridor(nx, spec.side) || ny < -40 || ny > height + 40)
        break

      const midAngle = angle + between(-0.1, 0.1)
      const [cx, cy] = polar2cart(x, y, currentLen * 0.52, midAngle)
      const baseWidth = spec.widthStart + (spec.widthEnd - spec.widthStart) * (t ** 0.82)
      const strokeWidth = isKnuckle ? baseWidth * 1.16 : baseWidth * between(0.94, 1.06)
      const alpha = alphaStart + (alphaEnd - alphaStart) * t

      segments.push({
        x1: x,
        y1: y,
        cx,
        cy,
        x2: nx,
        y2: ny,
        width: strokeWidth,
        alpha,
        order: spec.order,
        step,
      })

      if (spec.order < 2 && forkIndices.has(i)) {
        const nextOrder = (spec.order + 1) as 1 | 2
        const forkAngle = angle + forkSign * between(0.54, 0.92)
        forkSign = -forkSign

        const childLength = nextOrder === 1
          ? Math.min(spec.length * between(0.42, 0.62), sideMargin * 0.72)
          : spec.length * between(0.38, 0.58)
        const childStartW = Math.max(0.55, strokeWidth * (nextOrder === 1 ? 0.62 : 0.68))
        const childEndW = nextOrder === 1 ? 0.52 : 0.38

        const childEnd = growBranch({
          x: nx,
          y: ny,
          angle: forkAngle,
          length: childLength,
          widthStart: childStartW,
          widthEnd: childEndW,
          order: nextOrder,
          startStep: step + 1,
          side: spec.side,
          knuckles: nextOrder === 1 ? 1 : 0,
          childCount: nextOrder === 1 ? (random() < 0.65 ? 2 : 1) : 0,
        })
        if (childEnd > maxStep)
          maxStep = childEnd
      }

      // Sparse buds clinging beside outer twigs (order 1 & 2).
      if (spec.order >= 1 && budCount < maxBuds && i > 1 && i < segCount - 1 && random() < (spec.order === 2 ? 0.12 : 0.08)) {
        const normal = angle + (random() < 0.5 ? Math.PI / 2 : -Math.PI / 2)
        const [bx, by] = polar2cart(nx, ny, strokeWidth + between(1.6, 3.2), normal)
        if (!inProtectedCorridor(bx, spec.side)) {
          budCount += 1
          accents.push({
            kind: 'bud',
            x: bx,
            y: by,
            radius: between(1.7, 2.4),
            angle: normal,
            alpha: between(0.54, 0.72),
            step: step + 3,
          })
        }
      }

      x = nx
      y = ny
      step += 1
      if (step > maxStep)
        maxStep = step
    }

    // Dotted ink blossom or bud at selected twig tips ("点梅").
    if (spec.order >= 1 && !inProtectedCorridor(x, spec.side)) {
      const wantsBlossom = blossomCount < maxBlossoms && (spec.order === 1 || random() < 0.45)
      if (wantsBlossom) {
        blossomCount += 1
        accents.push({
          kind: 'blossom',
          x,
          y,
          radius: between(4.6, 6.6),
          angle: between(0, Math.PI * 2),
          alpha: between(0.72, 0.9),
          step: step + 2,
        })
      }
      else if (budCount < maxBuds && random() < 0.55) {
        budCount += 1
        accents.push({
          kind: 'bud',
          x,
          y,
          radius: between(1.8, 2.5),
          angle,
          alpha: between(0.56, 0.74),
          step: step + 2,
        })
      }
    }

    return maxStep
  }

  let totalOrder = 0
  let rootCount = 0

  // Primary bough: upper-right margin, sweeping obliquely downward-left ("疏影横斜").
  const primaryLength = Math.min(Math.max(110, sideMargin * 0.92), 340)
  const primaryEnd = growBranch({
    x: width + 8,
    y: height * between(0.12, 0.22),
    angle: Math.PI - between(0.18, 0.34),
    length: primaryLength,
    widthStart: width >= PLUM_WIDE_WIDTH ? 3.2 : 2.5,
    widthEnd: 0.85,
    order: 0,
    startStep: 0,
    side: 'right',
    knuckles: width >= PLUM_WIDE_WIDTH ? 3 : 2,
    childCount: width >= PLUM_WIDE_WIDTH ? 4 : 2,
  })
  totalOrder = Math.max(totalOrder, primaryEnd)
  rootCount += 1

  // Companion twig: lower-left margin on wide screens, echoing diagonally upward ("开合呼应").
  if (width >= PLUM_WIDE_WIDTH) {
    const companionLength = Math.min(Math.max(100, sideMargin * 0.68), 235)
    const companionEnd = growBranch({
      x: -8,
      y: height * between(0.74, 0.86),
      angle: -between(0.24, 0.44),
      length: companionLength,
      widthStart: 2.4,
      widthEnd: 0.7,
      order: 0,
      startStep: 12,
      side: 'left',
      knuckles: 2,
      childCount: 3,
    })
    totalOrder = Math.max(totalOrder, companionEnd)
    rootCount += 1
  }

  segments.sort((a, b) => a.step - b.step)
  accents.sort((a, b) => a.step - b.step)

  const lastAccentStep = accents.length ? accents[accents.length - 1].step : 0
  return {
    rootCount,
    segments,
    accents,
    totalOrder: Math.max(totalOrder, lastAccentStep),
  }
}
