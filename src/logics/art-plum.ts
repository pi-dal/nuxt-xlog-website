export const PLUM_MIN_DESKTOP_WIDTH = 768
export const PLUM_WIDE_WIDTH = 1024
export const PLUM_RESIZE_THRESHOLD = 24

export interface ViewportSize {
  width: number
  height: number
}

export type PlumLayer = 'mist' | 'ink'

export interface PlumSegment {
  layer: PlumLayer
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
  layer: PlumLayer
  kind: 'blossom' | 'side-blossom' | 'bud' | 'petal'
  x: number
  y: number
  radius: number
  angle: number
  alpha: number
  step: number
  seed: number
}

export interface PlumWash {
  x: number
  y: number
  rx: number
  ry: number
  angle: number
  alpha: number
  step: number
}

export interface InkPlumPlan {
  rootCount: number
  segments: PlumSegment[]
  accents: PlumAccent[]
  washes: PlumWash[]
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

interface FlowerBudget {
  open: number
  side: number
  bud: number
}

interface SmoothBranchSpec {
  layer: PlumLayer
  x: number
  y: number
  angle: number
  length: number
  widthStart: number
  widthEnd: number
  order: 0 | 1 | 2
  startStep: number
  side: 'left' | 'right'
  sweep: number
  childCount: number
  budget: FlowerBudget
}

export function buildInkPlumPlan(
  width: number,
  height: number,
  random: () => number = Math.random,
): InkPlumPlan {
  if (width <= 0 || height <= 0)
    return { rootCount: 0, segments: [], accents: [], washes: [], totalOrder: 0 }

  const segments: PlumSegment[] = []
  const accents: PlumAccent[] = []
  const washes: PlumWash[] = []
  const between = (min: number, max: number) => min + random() * (max - min)

  // Keep the centered 40rem reading column clear (inner 480px strictly untouched).
  const corridorHalf = Math.min(240, width * 0.34)
  const leftCorridorEdge = width / 2 - corridorHalf
  const rightCorridorEdge = width / 2 + corridorHalf
  const sideMargin = Math.max(64, (width - 640) / 2)

  const inProtectedCorridor = (x: number, side: 'left' | 'right') => {
    if (side === 'right')
      return x <= rightCorridorEdge + 16
    return x >= leftCorridorEdge - 16
  }

  function addFlowerCluster(
    x: number,
    y: number,
    twigAngle: number,
    side: 'left' | 'right',
    step: number,
    scale: number,
    layer: PlumLayer,
    budget: FlowerBudget,
  ) {
    if (inProtectedCorridor(x, side))
      return

    if (layer === 'mist') {
      // Far-plane misty blossoms: only large hazy silhouettes melting into the background veil.
      if (budget.open > 0) {
        budget.open -= 1
        accents.push({
          layer: 'mist',
          kind: 'blossom',
          x,
          y,
          radius: between(18, 25) * scale,
          angle: between(0, Math.PI * 2),
          alpha: between(0.42, 0.56),
          step: step + 2,
          seed: random(),
        })
      }
      return
    }

    // Foreground hero open 5-petal ink-wash plum blossom.
    if (budget.open > 0) {
      budget.open -= 1
      const heroR = between(16, 23) * scale
      const [hx, hy] = polar2cart(x, y, between(2, 6), twigAngle + between(-0.8, 0.8))
      if (!inProtectedCorridor(hx, side)) {
        accents.push({
          layer: 'ink',
          kind: 'blossom',
          x: hx,
          y: hy,
          radius: heroR,
          angle: between(0, Math.PI * 2),
          alpha: between(0.86, 1.0),
          step: step + 2,
          seed: random(),
        })
      }
    }

    // Companion half-open / tilted side blossom nestled right beside the hero for natural cluster rhythm.
    if (budget.side > 0 && random() < 0.82) {
      budget.side -= 1
      const sideDir = twigAngle + (random() < 0.5 ? 1 : -1) * between(0.75, 1.45)
      const [sx, sy] = polar2cart(x, y, between(14, 23) * scale, sideDir)
      if (!inProtectedCorridor(sx, side)) {
        accents.push({
          layer: 'ink',
          kind: 'side-blossom',
          x: sx,
          y: sy,
          radius: between(12, 16.5) * scale,
          angle: sideDir + between(-0.3, 0.3),
          alpha: between(0.76, 0.92),
          step: step + 4,
          seed: random(),
        })
      }
    }

    // 1-2 plump buds tucked snugly beside the cluster.
    const budsHere = random() < 0.65 ? 2 : 1
    for (let b = 0; b < budsHere && budget.bud > 0; b++) {
      budget.bud -= 1
      const budAngle = twigAngle + (b % 2 === 0 ? 1 : -1) * between(0.55, 1.35)
      const [bx, by] = polar2cart(x, y, between(12, 24) * scale, budAngle)
      if (!inProtectedCorridor(bx, side)) {
        accents.push({
          layer: 'ink',
          kind: 'bud',
          x: bx,
          y: by,
          radius: between(4.0, 5.6) * scale,
          angle: budAngle,
          alpha: between(0.74, 0.9),
          step: step + 3 + b,
          seed: random(),
        })
      }
    }
  }

  function growSmoothBranch(spec: SmoothBranchSpec): number {
    const segLen = spec.layer === 'mist' ? 10 : spec.order === 0 ? 7.5 : 6.5
    const segCount = Math.max(6, Math.round(spec.length / segLen))

    const forkIndices = new Set<number>()
    for (let c = 0; c < spec.childCount; c++) {
      const frac = spec.childCount === 1
        ? between(0.4, 0.6)
        : 0.22 + (c / (spec.childCount - 1)) * 0.58 + between(-0.04, 0.04)
      const idx = Math.max(3, Math.min(segCount - 3, Math.round(frac * segCount)))
      forkIndices.add(idx)
    }

    // Mid-branch floral cluster spots along flowering side boughs.
    const clusterIndices = new Set<number>()
    if (spec.order === 1 && segCount >= 9)
      clusterIndices.add(Math.round(segCount * between(0.42, 0.62)))
    if (spec.order === 0 && spec.layer === 'ink' && segCount >= 20)
      clusterIndices.add(Math.round(segCount * between(0.56, 0.7)))

    const alphaRange: Record<0 | 1 | 2, [number, number]> = spec.layer === 'mist'
      ? { 0: [0.42, 0.2], 1: [0.3, 0.14], 2: [0.22, 0.1] }
      : { 0: [0.84, 0.56], 1: [0.68, 0.42], 2: [0.54, 0.34] }
    const [alphaStart, alphaEnd] = alphaRange[spec.order]

    let x = spec.x
    let y = spec.y
    let angle = spec.angle
    let forkSign = spec.side === 'right' ? -1 : 1
    let step = spec.startStep
    let maxStep = step
    const wavePhase = between(0, Math.PI * 0.5)

    for (let i = 0; i < segCount; i++) {
      const t = i / segCount

      // Graceful painterly arc with gentle calligraphic rhythm — no jagged stick elbows.
      const curveDelta = (spec.sweep / segCount) * Math.cos(t * Math.PI * 1.15 + wavePhase)
      angle += curveDelta + between(-0.025, 0.025)

      if (spec.side === 'right' && x < rightCorridorEdge + 100)
        angle += angle > Math.PI ? -0.06 : 0.06
      if (spec.side === 'left' && x > leftCorridorEdge - 100)
        angle += angle > 0 ? 0.06 : -0.06

      const currentLen = segLen * between(0.9, 1.1)
      const [nx, ny] = polar2cart(x, y, currentLen, angle)

      if (inProtectedCorridor(nx, spec.side) || ny < -32 || ny > height + 32)
        break

      const midAngle = angle - curveDelta * 0.45
      const [cx, cy] = polar2cart(x, y, currentLen * 0.5, midAngle)
      const pressure = 1 + 0.12 * Math.sin(t * Math.PI * 3.2 + wavePhase)
      const baseWidth = spec.widthStart + (spec.widthEnd - spec.widthStart) * (t ** 0.76)
      const strokeWidth = Math.max(0.55, baseWidth * pressure)
      const alpha = alphaStart + (alphaEnd - alphaStart) * t

      segments.push({
        layer: spec.layer,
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
        const forkAngle = angle + forkSign * between(0.45, 0.8)
        forkSign = -forkSign

        const childLength = nextOrder === 1
          ? Math.min(spec.length * between(0.44, 0.64), sideMargin * 0.76)
          : spec.length * between(0.38, 0.56)

        const childEnd = growSmoothBranch({
          layer: spec.layer,
          x: nx,
          y: ny,
          angle: forkAngle,
          length: childLength,
          widthStart: Math.max(1.0, strokeWidth * (nextOrder === 1 ? 0.64 : 0.72)),
          widthEnd: nextOrder === 1 ? 0.78 : 0.55,
          order: nextOrder,
          startStep: step + 1,
          side: spec.side,
          sweep: forkSign * between(0.55, 0.95),
          childCount: nextOrder === 1 ? (spec.layer === 'mist' ? 1 : (random() < 0.6 ? 2 : 1)) : 0,
          budget: spec.budget,
        })
        if (childEnd > maxStep)
          maxStep = childEnd
      }

      if (clusterIndices.has(i))
        addFlowerCluster(nx, ny, angle, spec.side, step, spec.order === 0 ? 1.05 : 0.94, spec.layer, spec.budget)

      x = nx
      y = ny
      step += 1
      if (step > maxStep)
        maxStep = step
    }

    // Finish branch tips with blossoms or plump buds.
    if (spec.order >= 1) {
      if (spec.order === 1 || random() < 0.72) {
        addFlowerCluster(x, y, angle, spec.side, step, spec.order === 1 ? 1.0 : 0.86, spec.layer, spec.budget)
      }
      else if (spec.layer === 'ink' && spec.budget.bud > 0 && !inProtectedCorridor(x, spec.side)) {
        spec.budget.bud -= 1
        accents.push({
          layer: 'ink',
          kind: 'bud',
          x,
          y,
          radius: between(3.8, 5.0),
          angle,
          alpha: 0.8,
          step: step + 2,
          seed: random(),
        })
      }
    }

    return maxStep
  }

  let totalOrder = 0
  let rootCount = 0

  // 1. Upper-right broad silk mist bands + hazy far-plane plum + lush foreground ink-wash plum.
  const rightRootY = height * between(0.11, 0.2)
  const primaryLength = Math.min(Math.max(135, sideMargin * 0.94), 355)

  washes.push(
    {
      x: width - Math.min(sideMargin * 0.42, 165),
      y: rightRootY + 65,
      rx: Math.min(sideMargin * 0.85, 290),
      ry: 135,
      angle: -0.28,
      alpha: 0.085,
      step: 0,
    },
    {
      x: width - Math.min(sideMargin * 0.24, 95),
      y: rightRootY + 135,
      rx: Math.min(sideMargin * 0.65, 215),
      ry: 105,
      angle: -0.15,
      alpha: 0.065,
      step: 4,
    },
  )

  const rightMistBudget: FlowerBudget = { open: width >= PLUM_WIDE_WIDTH ? 4 : 2, side: 0, bud: 0 }
  const mistRightEnd = growSmoothBranch({
    layer: 'mist',
    x: width + 10,
    y: rightRootY + between(18, 46),
    angle: Math.PI - between(0.24, 0.4),
    length: primaryLength * 1.06,
    widthStart: width >= PLUM_WIDE_WIDTH ? 7.0 : 4.8,
    widthEnd: 1.6,
    order: 0,
    startStep: 0,
    side: 'right',
    sweep: -0.65,
    childCount: width >= PLUM_WIDE_WIDTH ? 3 : 2,
    budget: rightMistBudget,
  })
  totalOrder = Math.max(totalOrder, mistRightEnd)

  const rightInkBudget: FlowerBudget = {
    open: width >= PLUM_WIDE_WIDTH ? 8 : 4,
    side: width >= PLUM_WIDE_WIDTH ? 5 : 2,
    bud: width >= PLUM_WIDE_WIDTH ? 9 : 4,
  }
  const inkRightEnd = growSmoothBranch({
    layer: 'ink',
    x: width + 8,
    y: rightRootY,
    angle: Math.PI - between(0.16, 0.3),
    length: primaryLength,
    widthStart: width >= PLUM_WIDE_WIDTH ? 5.2 : 3.6,
    widthEnd: 1.1,
    order: 0,
    startStep: 3,
    side: 'right',
    sweep: 0.82,
    childCount: width >= PLUM_WIDE_WIDTH ? 4 : 2,
    budget: rightInkBudget,
  })
  totalOrder = Math.max(totalOrder, inkRightEnd)
  rootCount += 1

  // 2. Lower-left misty veil + flowering companion spray with its OWN floral budget ("开合呼应").
  if (width >= PLUM_WIDE_WIDTH) {
    const leftRootY = height * between(0.7, 0.82)
    const companionLength = Math.min(Math.max(130, sideMargin * 0.76), 275)

    washes.push(
      {
        x: Math.min(sideMargin * 0.42, 160),
        y: leftRootY - 35,
        rx: Math.min(sideMargin * 0.78, 250),
        ry: 120,
        angle: -0.25,
        alpha: 0.08,
        step: 10,
      },
      {
        x: Math.min(sideMargin * 0.22, 85),
        y: leftRootY + 25,
        rx: Math.min(sideMargin * 0.56, 185),
        ry: 95,
        angle: -0.1,
        alpha: 0.06,
        step: 14,
      },
    )

    const leftMistBudget: FlowerBudget = { open: 3, side: 0, bud: 0 }
    const mistLeftEnd = growSmoothBranch({
      layer: 'mist',
      x: -10,
      y: leftRootY + between(-14, 18),
      angle: -between(0.18, 0.34),
      length: companionLength * 1.05,
      widthStart: 5.4,
      widthEnd: 1.4,
      order: 0,
      startStep: 10,
      side: 'left',
      sweep: 0.55,
      childCount: 2,
      budget: leftMistBudget,
    })
    totalOrder = Math.max(totalOrder, mistLeftEnd)

    const leftInkBudget: FlowerBudget = { open: 5, side: 3, bud: 6 }
    const inkLeftEnd = growSmoothBranch({
      layer: 'ink',
      x: -8,
      y: leftRootY,
      angle: -between(0.24, 0.4),
      length: companionLength,
      widthStart: 4.0,
      widthEnd: 0.95,
      order: 0,
      startStep: 14,
      side: 'left',
      sweep: -0.74,
      childCount: 3,
      budget: leftInkBudget,
    })
    totalOrder = Math.max(totalOrder, inkLeftEnd)
    rootCount += 1
  }

  // 3. Soft drifting fallen petals floating gently in the margin air ("暗香浮动").
  const petalCount = width >= PLUM_WIDE_WIDTH ? 6 : 2
  for (let p = 0; p < petalCount; p++) {
    const onLeft = width >= PLUM_WIDE_WIDTH && p >= 4
    const px = onLeft
      ? between(36, Math.max(56, leftCorridorEdge - 28))
      : between(Math.min(width - 56, rightCorridorEdge + 36), width - 36)
    const py = onLeft
      ? between(height * 0.5, height * 0.78)
      : between(height * 0.28, height * 0.62)
    accents.push({
      layer: p % 3 === 0 ? 'mist' : 'ink',
      kind: 'petal',
      x: px,
      y: py,
      radius: between(5.5, 8.2),
      angle: between(0, Math.PI * 2),
      alpha: between(0.55, 0.78),
      step: Math.max(12, Math.round(totalOrder * between(0.55, 0.92))),
      seed: random(),
    })
  }

  segments.sort((a, b) => a.step - b.step)
  accents.sort((a, b) => a.step - b.step)
  washes.sort((a, b) => a.step - b.step)

  const lastAccentStep = accents.length ? accents[accents.length - 1].step : 0
  return {
    rootCount,
    segments,
    accents,
    washes,
    totalOrder: Math.max(totalOrder, lastAccentStep),
  }
}
