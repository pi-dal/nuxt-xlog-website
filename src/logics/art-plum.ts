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
  kind: 'hero-blossom' | 'side-blossom' | 'bud'
  x: number
  y: number
  anchorX?: number
  anchorY?: number
  radius: number
  angle: number
  alpha: number
  step: number
  seed: number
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

interface SlenderBranchSpec {
  x: number
  y: number
  angle: number
  length: number
  widthStart: number
  widthEnd: number
  alphaStart: number
  alphaEnd: number
  order: 0 | 1 | 2
  startStep: number
  side: 'left' | 'right'
  sweep: number
}

interface BranchTrace {
  points: Array<{ x: number, y: number, angle: number, step: number }>
  endStep: number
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

  // Keep the centered 40rem reading column clear (inner 480px strictly untouched).
  const corridorHalf = Math.min(240, width * 0.34)
  const leftCorridorEdge = width / 2 - corridorHalf
  const rightCorridorEdge = width / 2 + corridorHalf
  const sideMargin = Math.max(64, (width - 640) / 2)

  const inProtectedCorridor = (x: number, side: 'left' | 'right') => {
    if (side === 'right')
      return x <= rightCorridorEdge + 18
    return x >= leftCorridorEdge - 18
  }

  function traceBranch(spec: SlenderBranchSpec): BranchTrace {
    const segLen = spec.order === 0 ? 8.5 : 7.5
    const segCount = Math.max(6, Math.round(spec.length / segLen))
    const points: BranchTrace['points'] = []

    let x = spec.x
    let y = spec.y
    let angle = spec.angle
    let step = spec.startStep
    const phase = between(0, Math.PI * 0.45)

    for (let i = 0; i < segCount; i++) {
      const t = i / segCount
      const curveDelta = (spec.sweep / segCount) * Math.cos(t * Math.PI * 1.1 + phase)
      angle += curveDelta + between(-0.018, 0.018)

      if (spec.side === 'right' && x < rightCorridorEdge + 90)
        angle += angle > Math.PI ? -0.045 : 0.045
      if (spec.side === 'left' && x > leftCorridorEdge - 90)
        angle += angle > 0 ? 0.045 : -0.045

      const len = segLen * between(0.92, 1.08)
      const [nx, ny] = polar2cart(x, y, len, angle)
      if (inProtectedCorridor(nx, spec.side) || ny < -24 || ny > height + 24)
        break

      const [cx, cy] = polar2cart(x, y, len * 0.5, angle - curveDelta * 0.35)
      const w = spec.widthStart + (spec.widthEnd - spec.widthStart) * (t ** 0.72)
      const alpha = spec.alphaStart + (spec.alphaEnd - spec.alphaStart) * t

      segments.push({
        x1: x,
        y1: y,
        cx,
        cy,
        x2: nx,
        y2: ny,
        width: Math.max(0.35, w),
        alpha,
        order: spec.order,
        step,
      })

      points.push({ x: nx, y: ny, angle, step })
      x = nx
      y = ny
      step += 1
    }

    return { points, endStep: step }
  }

  const pickPoint = (trace: BranchTrace, frac: number) => {
    if (!trace.points.length)
      return null
    const idx = Math.max(0, Math.min(trace.points.length - 1, Math.round(frac * (trace.points.length - 1))))
    return trace.points[idx]
  }

  let totalOrder = 0
  let rootCount = 0

  // 1. Upper-right whisper shadow twig (airy depth via faint hairline, zero blurry blobs).
  const rightRootY = height * between(0.16, 0.24)
  const mainLen = Math.min(Math.max(120, sideMargin * 0.86), 310)
  const shadowMain = traceBranch({
    x: width + 4,
    y: rightRootY + between(18, 34),
    angle: Math.PI - between(0.24, 0.36),
    length: mainLen * 0.92,
    widthStart: 0.85,
    widthEnd: 0.35,
    alphaStart: 0.22,
    alphaEnd: 0.08,
    order: 0,
    startStep: 0,
    side: 'right',
    sweep: -0.42,
  })
  totalOrder = Math.max(totalOrder, shadowMain.endStep)

  // 2. Upper-right primary slender bough ("疏瘦如丝").
  const mainTrace = traceBranch({
    x: width + 4,
    y: rightRootY,
    angle: Math.PI - between(0.14, 0.24),
    length: mainLen,
    widthStart: width >= PLUM_WIDE_WIDTH ? 1.75 : 1.45,
    widthEnd: 0.42,
    alphaStart: 0.78,
    alphaEnd: 0.45,
    order: 0,
    startStep: 2,
    side: 'right',
    sweep: 0.56,
  })
  totalOrder = Math.max(totalOrder, mainTrace.endStep)
  rootCount += 1

  // Upper airy upward shoot ("冲天细梢") carrying 1-2 tiny buds.
  const upperFork = pickPoint(mainTrace, 0.34)
  if (upperFork) {
    const upperTwig = traceBranch({
      x: upperFork.x,
      y: upperFork.y,
      angle: upperFork.angle + between(0.45, 0.65),
      length: Math.min(mainLen * 0.54, sideMargin * 0.55),
      widthStart: 0.92,
      widthEnd: 0.36,
      alphaStart: 0.62,
      alphaEnd: 0.3,
      order: 1,
      startStep: upperFork.step + 1,
      side: 'right',
      sweep: -0.35,
    })
    totalOrder = Math.max(totalOrder, upperTwig.endStep)

    const budPt1 = pickPoint(upperTwig, 0.66)
    if (budPt1 && !inProtectedCorridor(budPt1.x, 'right')) {
      const a = budPt1.angle + 0.75
      const [bx, by] = polar2cart(budPt1.x, budPt1.y, 7, a)
      accents.push({
        kind: 'bud',
        x: bx,
        y: by,
        anchorX: budPt1.x,
        anchorY: budPt1.y,
        radius: between(5.5, 6.8),
        angle: a,
        alpha: 0.72,
        step: budPt1.step + 3,
        seed: random(),
      })
    }

    const tip1 = pickPoint(upperTwig, 1)
    if (tip1 && !inProtectedCorridor(tip1.x, 'right')) {
      const [bx, by] = polar2cart(tip1.x, tip1.y, 5, tip1.angle)
      accents.push({
        kind: 'bud',
        x: bx,
        y: by,
        anchorX: tip1.x,
        anchorY: tip1.y,
        radius: between(4.8, 6.0),
        angle: tip1.angle,
        alpha: 0.64,
        step: tip1.step + 2,
        seed: random(),
      })
    }
  }

  // Lower arching slender side-twig carrying the quiet companion side-blossom + 1 small bud.
  const lowerFork = pickPoint(mainTrace, 0.44)
  if (lowerFork) {
    const lowerTwig = traceBranch({
      x: lowerFork.x,
      y: lowerFork.y,
      angle: lowerFork.angle - between(0.52, 0.72),
      length: Math.min(mainLen * 0.46, sideMargin * 0.46),
      widthStart: 0.94,
      widthEnd: 0.38,
      alphaStart: 0.64,
      alphaEnd: 0.38,
      order: 1,
      startStep: lowerFork.step + 1,
      side: 'right',
      sweep: 0.42,
    })
    totalOrder = Math.max(totalOrder, lowerTwig.endStep)

    const preBud = pickPoint(lowerTwig, 0.48)
    if (preBud && !inProtectedCorridor(preBud.x, 'right')) {
      const a = preBud.angle - 0.85
      const [bx, by] = polar2cart(preBud.x, preBud.y, 6.5, a)
      accents.push({
        kind: 'bud',
        x: bx,
        y: by,
        anchorX: preBud.x,
        anchorY: preBud.y,
        radius: between(5.2, 6.4),
        angle: a,
        alpha: 0.72,
        step: preBud.step + 3,
        seed: random(),
      })
    }

    const lowerTip = pickPoint(lowerTwig, 0.96)
    if (lowerTip && !inProtectedCorridor(lowerTip.x, 'right')) {
      accents.push({
        kind: 'side-blossom',
        x: lowerTip.x,
        y: lowerTip.y,
        anchorX: lowerTip.x,
        anchorY: lowerTip.y,
        radius: between(14.5, 17),
        angle: lowerTip.angle + between(-0.3, 0.3),
        alpha: 0.76,
        step: lowerTip.step + 3,
        seed: random(),
      })
    }
  }

  // The ONE focal hero blossom ("一花一世界") poised cleanly at the open terminus of the main bough.
  const heroAnchor = pickPoint(mainTrace, 0.96)
  if (heroAnchor) {
    const heroR = width >= PLUM_WIDE_WIDTH ? between(28, 33) : between(24, 27)
    const heroX = Math.max(rightCorridorEdge + heroR + 20, Math.min(width - heroR - 14, heroAnchor.x))
    accents.push({
      kind: 'hero-blossom',
      x: heroX,
      y: heroAnchor.y,
      anchorX: heroAnchor.x,
      anchorY: heroAnchor.y,
      radius: heroR,
      angle: between(0, Math.PI * 2),
      alpha: 0.94,
      step: heroAnchor.step + 2,
      seed: random(),
    })
  }

  // 3. Lower-left faint whisper twig on wide screens: delicate counterbalance without competing with the hero flower.
  if (width >= PLUM_WIDE_WIDTH) {
    const leftRootY = height * between(0.75, 0.85)
    const leftLen = Math.min(Math.max(100, sideMargin * 0.62), 220)
    const leftTrace = traceBranch({
      x: -4,
      y: leftRootY,
      angle: -between(0.22, 0.36),
      length: leftLen,
      widthStart: 1.25,
      widthEnd: 0.36,
      alphaStart: 0.52,
      alphaEnd: 0.26,
      order: 0,
      startStep: 14,
      side: 'left',
      sweep: -0.45,
    })
    totalOrder = Math.max(totalOrder, leftTrace.endStep)
    rootCount += 1

    const leftFork = pickPoint(leftTrace, 0.56)
    if (leftFork) {
      const subTwig = traceBranch({
        x: leftFork.x,
        y: leftFork.y,
        angle: leftFork.angle - between(0.45, 0.68),
        length: leftLen * 0.45,
        widthStart: 0.72,
        widthEnd: 0.35,
        alphaStart: 0.44,
        alphaEnd: 0.22,
        order: 1,
        startStep: leftFork.step + 1,
        side: 'left',
        sweep: 0.32,
      })
      totalOrder = Math.max(totalOrder, subTwig.endStep)

      const subTip = pickPoint(subTwig, 1)
      if (subTip && !inProtectedCorridor(subTip.x, 'left')) {
        const [bx, by] = polar2cart(subTip.x, subTip.y, 5, subTip.angle)
        accents.push({
          kind: 'bud',
          x: bx,
          y: by,
          anchorX: subTip.x,
          anchorY: subTip.y,
          radius: between(5.0, 6.2),
          angle: subTip.angle,
          alpha: 0.56,
          step: subTip.step + 2,
          seed: random(),
        })
      }
    }

    const leftTip = pickPoint(leftTrace, 0.94)
    if (leftTip && !inProtectedCorridor(leftTip.x, 'left')) {
      accents.push({
        kind: 'side-blossom',
        x: leftTip.x,
        y: leftTip.y,
        anchorX: leftTip.x,
        anchorY: leftTip.y,
        radius: between(13.5, 16),
        angle: leftTip.angle + between(-0.3, 0.3),
        alpha: 0.58,
        step: leftTip.step + 3,
        seed: random(),
      })
    }
  }

  segments.sort((a, b) => a.step - b.step)
  accents.sort((a, b) => a.step - b.step)

  const lastAccentStep = accents.length ? accents[accents.length - 1].step + 12 : 0
  return {
    rootCount,
    segments,
    accents,
    totalOrder: Math.max(totalOrder, lastAccentStep),
  }
}
