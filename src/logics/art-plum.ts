export const PLUM_MIN_DESKTOP_WIDTH = 768
export const PLUM_WIDE_WIDTH = 1024
export const PLUM_RESIZE_THRESHOLD = 24

export interface ViewportSize {
  width: number
  height: number
}

export interface BambooInternodeSpec {
  length: number
  width: number
  alpha: number
  bend: number
  startStep: number
  duration: number
}

export interface BambooLeafSpec {
  twigJointIndex: number
  relAngle: number
  petiole: number
  length: number
  halfWidth: number
  arch: number
  alpha: number
  startStep: number
  duration: number
  flutterPhase: number
}

export interface BambooTwigSegmentSpec {
  length: number
  width: number
  alpha: number
  bend: number
  startStep: number
  duration: number
}

export interface BambooTwigSpec {
  jointIndex: number
  forkAngle: number
  segments: BambooTwigSegmentSpec[]
  leaves: BambooLeafSpec[]
}

export interface BambooCulmSpec {
  side: 'left' | 'right'
  x: number
  y: number
  baseAngle: number
  alphaStart: number
  flex: number
  phase: number
  internodes: BambooInternodeSpec[]
  twigs: BambooTwigSpec[]
}

export interface InkBambooPlan {
  windDir: -1 | 1
  culms: BambooCulmSpec[]
  leafCount: number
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

/**
 * Multi-harmonic non-periodic breeze wave in [-1, 1]:
 * calm lulls punctuated by soft, unhurried gusts rather than robotic pendulum motion.
 */
export function sampleBreeze(timeSec: number, phase = 0): number {
  const slow = Math.sin(timeSec * 0.42 + phase)
  const gust = Math.sin(timeSec * 0.89 + phase * 1.7 + 1.1)
  const whisper = Math.sin(timeSec * 1.63 + phase * 0.6 + 2.4)
  return slow * 0.52 + gust * 0.33 + whisper * 0.15
}

interface CulmBuilderInput {
  side: 'left' | 'right'
  x: number
  y: number
  baseAngle: number
  totalLength: number
  widthStart: number
  widthEnd: number
  alphaStart: number
  alphaEnd: number
  lean: number
  startStep: number
  leafDensity: 'full' | 'light' | 'distant'
}

export function buildInkBambooPlan(
  width: number,
  height: number,
  random: () => number = Math.random,
): InkBambooPlan {
  if (width <= 0 || height <= 0)
    return { windDir: -1, culms: [], leafCount: 0, totalOrder: 0 }

  const between = (min: number, max: number) => min + random() * (max - min)
  const windDir: -1 | 1 = random() < 0.5 ? -1 : 1

  // Keep the centered 40rem reading column clear (inner 480px strictly untouched).
  const corridorHalf = Math.min(240, width * 0.34)
  const leftCorridorEdge = width / 2 - corridorHalf
  const rightCorridorEdge = width / 2 + corridorHalf
  const sideMargin = Math.max(64, (width - 640) / 2)

  const inProtectedCorridor = (x: number, side: 'left' | 'right') => {
    if (side === 'right')
      return x <= rightCorridorEdge + 26
    return x >= leftCorridorEdge - 26
  }

  let leafCount = 0
  let totalOrder = 0

  /**
   * Razor-slender Chinese ink bamboo leaves ("人", "个", "介" calligraphic blade groups):
   * each leaf starts on a hair-fine petiole gap so blades stay airy and distinct rather than clumping.
   */
  function createClusterLeaves(
    twigJointIndex: number,
    anchorX: number,
    anchorY: number,
    twigAngle: number,
    side: 'left' | 'right',
    baseAlpha: number,
    startStep: number,
    scale: number,
    pattern: 'ren' | 'ge' | 'jie',
  ): BambooLeafSpec[] {
    const out: BambooLeafSpec[] = []
    if (inProtectedCorridor(anchorX, side) || anchorY < 16 || anchorY > height - 16)
      return out

    // Graceful downward-sweeping droop blended gently with breeze direction.
    const breezeAngle = Math.PI * 0.5 + windDir * between(0.26, 0.52) + between(-0.14, 0.14)
    const relBase = breezeAngle - twigAngle

    const specs: Array<{ da: number, lenScale: number, alphaMul: number }> = pattern === 'jie'
      ? [
          { da: -0.62, lenScale: 0.72, alphaMul: 0.72 },
          { da: -0.24, lenScale: 1.0, alphaMul: 0.94 },
          { da: 0.12, lenScale: 1.16, alphaMul: 1.04 },
          { da: 0.48, lenScale: 0.84, alphaMul: 0.8 },
        ]
      : pattern === 'ge'
        ? [
            { da: -0.44, lenScale: 0.86, alphaMul: 0.8 },
            { da: 0.04, lenScale: 1.12, alphaMul: 1.02 },
            { da: 0.46, lenScale: 0.78, alphaMul: 0.84 },
          ]
        : [
            { da: -0.26, lenScale: 1.02, alphaMul: 0.96 },
            { da: 0.3, lenScale: 0.8, alphaMul: 0.76 },
          ]

    const baseLen = between(48, 66) * scale
    const archSign = windDir

    specs.forEach((s, idx) => {
      const len = baseLen * s.lenScale * between(0.9, 1.1)
      const petiole = between(3.5, 6.5) * scale
      const relAngle = relBase + s.da + between(-0.08, 0.08)
      const worldAngle = twigAngle + relAngle
      const [tipX, tipY] = polar2cart(anchorX, anchorY, petiole + len, worldAngle)
      if (inProtectedCorridor(tipX, side) || tipY < 8 || tipY > height - 8)
        return

      const step = startStep + idx * 1.2
      const duration = 2.4
      if (step + duration > totalOrder)
        totalOrder = step + duration

      leafCount += 1
      out.push({
        twigJointIndex,
        relAngle,
        petiole,
        length: len,
        // Ultra-slender ~1:11 to 1:14 full-width-to-length ratio (halfWidth = 0.035..0.048 * len).
        halfWidth: len * between(0.036, 0.048),
        arch: archSign * len * between(0.11, 0.2),
        alpha: Math.min(0.92, baseAlpha * s.alphaMul),
        startStep: step,
        duration,
        flutterPhase: between(0, Math.PI * 2),
      })
    })

    return out
  }

  function buildCulm(input: CulmBuilderInput): BambooCulmSpec {
    const internodes: BambooInternodeSpec[] = []
    const twigs: BambooTwigSpec[] = []

    const count = Math.max(4, Math.min(9, Math.round(input.totalLength / between(56, 72))))
    let simX = input.x
    let simY = input.y
    let simAngle = input.baseAngle
    let step = input.startStep
    let sideSign = random() < 0.5 ? -1 : 1

    for (let i = 0; i < count; i++) {
      const t = i / count
      const rhythm = 0.78 + 0.34 * Math.sin(t * Math.PI)
      const segLen = (input.totalLength / count) * rhythm * between(0.9, 1.1)
      const bend = (input.lean / count) * (0.65 + t * 0.85) + between(-0.02, 0.02)
      const nextAngle = simAngle + bend
      const [nx, ny] = polar2cart(simX, simY, segLen, nextAngle)

      if (inProtectedCorridor(nx, input.side) || ny < 26 || ny > height - 18)
        break

      const w = Math.max(0.52, input.widthStart + (input.widthEnd - input.widthStart) * (t ** 0.82))
      const alpha = input.alphaStart + (input.alphaEnd - input.alphaStart) * t
      const duration = 3.0

      internodes.push({
        length: segLen,
        width: w,
        alpha,
        bend,
        startStep: step,
        duration,
      })

      const jointIdx = internodes.length - 1
      const jointDoneStep = step + duration
      if (jointDoneStep > totalOrder)
        totalOrder = jointDoneStep

      const minLeafJoint = Math.max(1, Math.floor(count * (input.leafDensity === 'full' ? 0.24 : 0.34)))
      const isCrown = i === count - 1
      const sproutChance = input.leafDensity === 'full' ? 0.78 : input.leafDensity === 'light' ? 0.58 : 0.46

      if ((i >= minLeafJoint && random() < sproutChance) || isCrown) {
        const branchCount = !isCrown && input.leafDensity === 'full' && random() < 0.28 ? 2 : 1
        for (let b = 0; b < branchCount; b++) {
          const forkAngle = sideSign * between(0.38, 0.72)
          sideSign = -sideSign

          const maxLen = isCrown
            ? Math.min(sideMargin * 0.22, 48)
            : Math.min(sideMargin * 0.32, 78)
          const twigTotalLen = between(maxLen * 0.52, maxLen)
          const segsCount = twigTotalLen > 48 ? 3 : 2
          const twigSegs: BambooTwigSegmentSpec[] = []
          const twigLeaves: BambooLeafSpec[] = []

          let tx = nx
          let ty = ny
          let ta = nextAngle + forkAngle
          let tStep = jointDoneStep + 0.7 + b * 1.1
          const leafScale = input.leafDensity === 'distant' ? between(0.8, 0.94) : between(0.86, 1.1)

          for (let j = 0; j < segsCount; j++) {
            const tLen = (twigTotalLen / segsCount) * between(0.86, 1.14)
            const tBend = j === 0 ? 0 : between(-0.14, 0.14)
            const [tnx, tny] = polar2cart(tx, ty, tLen, ta + tBend)
            if (inProtectedCorridor(tnx, input.side) || tny < 18 || tny > height - 18)
              break

            const tDur = 1.7
            twigSegs.push({
              length: tLen,
              width: Math.max(0.28, 0.62 - j * 0.14),
              alpha: alpha * (0.9 - j * 0.12),
              bend: tBend,
              startStep: tStep,
              duration: tDur,
            })

            const segIdx = twigSegs.length - 1
            if (j === 0 && segsCount === 3 && random() < 0.62) {
              twigLeaves.push(...createClusterLeaves(
                segIdx,
                tnx,
                tny,
                ta + tBend,
                input.side,
                alpha * 0.9,
                tStep + tDur + 0.5,
                leafScale * 0.84,
                'ren',
              ))
            }

            tx = tnx
            ty = tny
            ta += tBend
            tStep += tDur
            if (tStep > totalOrder)
              totalOrder = tStep
          }

          if (twigSegs.length > 0) {
            const pattern: 'ren' | 'ge' | 'jie' = input.leafDensity === 'full' && random() < 0.42
              ? 'jie'
              : random() < 0.68
                ? 'ge'
                : 'ren'
            twigLeaves.push(...createClusterLeaves(
              twigSegs.length - 1,
              tx,
              ty,
              ta,
              input.side,
              alpha,
              tStep + 0.7,
              leafScale,
              pattern,
            ))
            twigs.push({
              jointIndex: jointIdx,
              forkAngle,
              segments: twigSegs,
              leaves: twigLeaves,
            })
          }
        }
      }

      simX = nx
      simY = ny
      simAngle = nextAngle
      step += 2.5
    }

    return {
      side: input.side,
      x: input.x,
      y: input.y,
      baseAngle: input.baseAngle,
      alphaStart: input.alphaStart,
      flex: input.leafDensity === 'distant' ? between(0.03, 0.045) : between(0.04, 0.064),
      phase: between(0, Math.PI * 2),
      internodes,
      twigs,
    }
  }

  const culms: BambooCulmSpec[] = []

  // 1. Right side margin & bottom-right corner ("出枝墨竹"): oblique ascending & overhanging slender canes.
  // Never vertical fence posts from the floor — every cane enters cleanly from x = width + 6.
  const rightCount = width >= PLUM_WIDE_WIDTH ? (random() < 0.55 ? 3 : 4) : 2
  const reachScale = Math.min(1, sideMargin / 320)

  // Hero cane sweeping diagonally upward-left from the bottom-right corner / lower-right edge.
  culms.push(buildCulm({
    side: 'right',
    x: width + 6,
    y: height * between(0.74, 0.95),
    baseAngle: -Math.PI * between(0.62, 0.72),
    totalLength: between(420, 560) * Math.max(0.55, reachScale),
    widthStart: between(1.95, 2.35),
    widthEnd: 0.72,
    alphaStart: between(0.74, 0.86),
    alphaEnd: between(0.48, 0.6),
    lean: between(-0.18, 0.14),
    startStep: 2,
    leafDensity: 'full',
  }))

  // Distant pale-ink cane entering obliquely from mid-lower right edge behind the foreground.
  culms.push(buildCulm({
    side: 'right',
    x: width + 6,
    y: height * between(0.52, 0.84),
    baseAngle: -Math.PI * between(0.66, 0.78),
    totalLength: between(320, 460) * Math.max(0.5, reachScale),
    widthStart: between(1.25, 1.65),
    widthEnd: 0.55,
    alphaStart: between(0.2, 0.31),
    alphaEnd: between(0.1, 0.16),
    lean: between(-0.16, 0.12),
    startStep: 0,
    leafDensity: 'distant',
  }))

  // Optional upper-right overhanging slender bough entering from the upper-right side edge.
  if (rightCount >= 3) {
    culms.push(buildCulm({
      side: 'right',
      x: width + 6,
      y: height * between(0.14, 0.34),
      baseAngle: Math.PI * between(0.84, 0.95),
      totalLength: between(220, 320) * Math.max(0.55, reachScale),
      widthStart: between(1.5, 1.85),
      widthEnd: 0.6,
      alphaStart: between(0.56, 0.7),
      alphaEnd: between(0.32, 0.44),
      lean: between(-0.22, -0.06),
      startStep: 6,
      leafDensity: 'light',
    }))
  }

  // Optional 4th subtle lower-right companion shoot for organic variety.
  if (rightCount >= 4) {
    culms.push(buildCulm({
      side: 'right',
      x: width + 6,
      y: height * between(0.84, 0.97),
      baseAngle: -Math.PI * between(0.74, 0.84),
      totalLength: between(240, 340) * Math.max(0.55, reachScale),
      widthStart: between(1.4, 1.75),
      widthEnd: 0.58,
      alphaStart: between(0.48, 0.62),
      alphaEnd: between(0.28, 0.4),
      lean: between(0.06, 0.22),
      startStep: 9,
      leafDensity: 'light',
    }))
  }

  // 2. Left lower edge / bottom-left corner (wide screens): 0, 1, or 2 slender diagonal canes below TOC.
  if (width >= PLUM_WIDE_WIDTH) {
    const roll = random()
    const leftCount = roll < 0.15 ? 0 : roll < 0.5 ? 1 : 2
    for (let i = 0; i < leftCount; i++) {
      const isDistant = leftCount === 2 && i === 0
      culms.push(buildCulm({
        side: 'left',
        x: -6,
        y: height * (isDistant ? between(0.68, 0.86) : between(0.78, 0.96)),
        baseAngle: -Math.PI * between(0.16, 0.3),
        totalLength: between(240, 340) * Math.max(0.6, reachScale),
        widthStart: isDistant ? between(1.15, 1.45) : between(1.6, 1.95),
        widthEnd: 0.58,
        alphaStart: isDistant ? between(0.18, 0.27) : between(0.58, 0.72),
        alphaEnd: isDistant ? 0.1 : 0.36,
        lean: between(-0.14, 0.16),
        startStep: 10 + i * 4,
        leafDensity: isDistant ? 'distant' : 'light',
      }))
    }
  }

  // Paint distant culms behind foreground culms for authentic ink layering.
  culms.sort((a, b) => a.alphaStart - b.alphaStart)

  return {
    windDir,
    culms,
    leafCount,
    totalOrder,
  }
}
