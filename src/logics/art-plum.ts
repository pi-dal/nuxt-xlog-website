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
  targetTopY: number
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

  function createClusterLeaves(
    twigJointIndex: number,
    anchorX: number,
    twigAngle: number,
    side: 'left' | 'right',
    baseAlpha: number,
    startStep: number,
    scale: number,
    pattern: 'ren' | 'ge' | 'jie',
  ): BambooLeafSpec[] {
    const out: BambooLeafSpec[] = []
    if (inProtectedCorridor(anchorX, side))
      return out

    // Drooping bamboo leaves gently echo the scene's breeze direction.
    const breezeAngle = Math.PI * 0.5 + windDir * between(0.24, 0.44) + between(-0.12, 0.12)
    const relBase = breezeAngle - twigAngle

    const specs: Array<{ da: number, lenScale: number, alphaMul: number }> = pattern === 'jie'
      ? [
          { da: -0.56, lenScale: 0.72, alphaMul: 0.74 },
          { da: -0.22, lenScale: 0.94, alphaMul: 0.92 },
          { da: 0.06, lenScale: 1.08, alphaMul: 1.04 },
          { da: 0.36, lenScale: 0.88, alphaMul: 0.84 },
          { da: 0.64, lenScale: 0.66, alphaMul: 0.68 },
        ]
      : pattern === 'ge'
        ? [
            { da: -0.38, lenScale: 0.86, alphaMul: 0.8 },
            { da: 0.02, lenScale: 1.04, alphaMul: 1.02 },
            { da: 0.4, lenScale: 0.82, alphaMul: 0.86 },
          ]
        : [
            { da: -0.22, lenScale: 0.94, alphaMul: 0.96 },
            { da: 0.28, lenScale: 0.8, alphaMul: 0.78 },
          ]

    const baseLen = between(38, 54) * scale
    const archSign = windDir

    specs.forEach((s, idx) => {
      const len = baseLen * s.lenScale * between(0.9, 1.1)
      const relAngle = relBase + s.da + between(-0.07, 0.07)
      const worldAngle = twigAngle + relAngle
      const [tipX] = polar2cart(anchorX, 0, len, worldAngle)
      if (inProtectedCorridor(tipX, side))
        return

      const step = startStep + idx * 1.3
      const duration = 2.4
      if (step + duration > totalOrder)
        totalOrder = step + duration

      leafCount += 1
      out.push({
        twigJointIndex,
        relAngle,
        length: len,
        halfWidth: len * between(0.105, 0.132),
        arch: archSign * len * between(0.08, 0.16),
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

    const totalRise = Math.max(120, input.y - input.targetTopY)
    const count = Math.max(4, Math.min(11, Math.round(totalRise / between(64, 80))))
    let simX = input.x
    let simY = input.y
    let simAngle = input.baseAngle
    let step = input.startStep
    let sideSign = random() < 0.5 ? -1 : 1

    for (let i = 0; i < count; i++) {
      const t = i / count
      const rhythm = 0.76 + 0.36 * Math.sin(t * Math.PI)
      const segLen = (totalRise / count) * rhythm * between(0.9, 1.1)
      const bend = (input.lean / count) * (0.65 + t * 0.85) + between(-0.022, 0.022)
      const nextAngle = simAngle + bend
      const [nx, ny] = polar2cart(simX, simY, segLen, nextAngle)

      if (inProtectedCorridor(nx, input.side) || ny < 22)
        break

      const w = Math.max(0.65, input.widthStart + (input.widthEnd - input.widthStart) * (t ** 0.85))
      const alpha = input.alphaStart + (input.alphaEnd - input.alphaStart) * t
      const duration = 3.2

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

      // Sprout twigs stochastically along upper/mid joints ("下空上茂").
      const minLeafJoint = Math.floor(count * (input.leafDensity === 'full' ? between(0.28, 0.4) : between(0.4, 0.52)))
      const isCrown = i === count - 1
      const sproutChance = input.leafDensity === 'full' ? 0.72 : input.leafDensity === 'light' ? 0.52 : 0.42

      if ((i >= minLeafJoint && random() < sproutChance) || isCrown) {
        const branchCount = !isCrown && input.leafDensity === 'full' && random() < 0.25 ? 2 : 1
        for (let b = 0; b < branchCount; b++) {
          const forkAngle = sideSign * between(0.42, 0.76)
          sideSign = -sideSign

          const isInward = (input.side === 'right' && forkAngle < 0) || (input.side === 'left' && forkAngle > 0)
          const maxLen = isCrown
            ? Math.min(sideMargin * 0.2, 46)
            : isInward
              ? Math.min(sideMargin * 0.36, 86)
              : Math.min(sideMargin * 0.25, 64)
          const twigTotalLen = between(maxLen * 0.52, maxLen)
          const segsCount = twigTotalLen > 52 ? 3 : 2
          const twigSegs: BambooTwigSegmentSpec[] = []
          const twigLeaves: BambooLeafSpec[] = []

          let tx = nx
          let ty = ny
          let ta = nextAngle + forkAngle
          let tStep = jointDoneStep + 0.8 + b * 1.2
          const leafScale = input.leafDensity === 'distant' ? between(0.78, 0.92) : between(0.84, 1.12)

          for (let j = 0; j < segsCount; j++) {
            const tLen = (twigTotalLen / segsCount) * between(0.86, 1.14)
            const tBend = j === 0 ? 0 : between(-0.14, 0.14)
            const [tnx, tny] = polar2cart(tx, ty, tLen, ta + tBend)
            if (inProtectedCorridor(tnx, input.side) || tny < 14 || tny > height - 14)
              break

            const tDur = 1.8
            twigSegs.push({
              length: tLen,
              width: Math.max(0.32, 0.76 - j * 0.18),
              alpha: alpha * (0.94 - j * 0.12),
              bend: tBend,
              startStep: tStep,
              duration: tDur,
            })

            const segIdx = twigSegs.length - 1
            if (j === 0 && segsCount === 3 && random() < 0.6) {
              twigLeaves.push(...createClusterLeaves(
                segIdx,
                tnx,
                ta + tBend,
                input.side,
                alpha * 0.9,
                tStep + tDur + 0.6,
                leafScale * 0.8,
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
            const pattern: 'ren' | 'ge' | 'jie' = input.leafDensity === 'full' && random() < 0.38
              ? 'jie'
              : random() < 0.68
                ? 'ge'
                : 'ren'
            twigLeaves.push(...createClusterLeaves(
              twigSegs.length - 1,
              tx,
              ta,
              input.side,
              alpha,
              tStep + 0.8,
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
      step += 2.6
    }

    return {
      side: input.side,
      x: input.x,
      y: input.y,
      baseAngle: input.baseAngle,
      alphaStart: input.alphaStart,
      flex: input.leafDensity === 'distant' ? between(0.032, 0.048) : between(0.042, 0.068),
      phase: between(0, Math.PI * 2),
      internodes,
      twigs,
    }
  }

  const culms: BambooCulmSpec[] = []
  const leanBias = windDir * between(0.1, 0.24)

  // 1. Right margin grove: organically varied 2-4 slender culms with foreground + distant depth.
  const rightCount = width >= PLUM_WIDE_WIDTH ? (random() < 0.55 ? 3 : 4) : 2
  const rightSlots = Array.from({ length: rightCount }, (_, idx) => {
    const baseFrac = (idx + 0.4 + between(-0.18, 0.18)) / rightCount
    return width - Math.min(sideMargin * (0.1 + baseFrac * 0.44), Math.max(40, sideMargin - 44))
  })

  // Guarantee at least one distant pale stalk and one rich foreground stalk.
  const distantRightIdx = Math.floor(random() * rightCount)
  const heroRightIdx = (distantRightIdx + 1) % rightCount

  rightSlots.forEach((slotX, idx) => {
    const isDistant = idx === distantRightIdx
    const isHero = idx === heroRightIdx
    const topY = isHero
      ? height * between(0.08, 0.18)
      : isDistant
        ? height * between(0.2, 0.38)
        : height * between(0.22, 0.44)
    const lean = leanBias + between(-0.14, 0.08)

    culms.push(buildCulm({
      side: 'right',
      x: slotX,
      y: height + 10,
      baseAngle: -Math.PI / 2 - between(0.03, 0.15) + (idx === rightCount - 1 ? 0.06 : 0),
      targetTopY: topY,
      widthStart: isHero ? between(2.3, 2.85) : isDistant ? between(1.5, 2.0) : between(1.75, 2.25),
      widthEnd: isHero ? 0.92 : 0.72,
      alphaStart: isDistant ? between(0.2, 0.31) : isHero ? between(0.74, 0.86) : between(0.54, 0.68),
      alphaEnd: isDistant ? between(0.1, 0.16) : isHero ? between(0.5, 0.62) : between(0.34, 0.46),
      lean,
      startStep: isDistant ? 0 : idx * 3 + between(0, 2),
      leafDensity: isDistant ? 'distant' : isHero ? 'full' : 'light',
    }))
  })

  // 2. Lower-left quiet margin grove (wide screens): organically varies 0, 1, or 2 slender stalks below TOC.
  if (width >= PLUM_WIDE_WIDTH) {
    const roll = random()
    const leftCount = roll < 0.15 ? 0 : roll < 0.5 ? 1 : 2
    for (let i = 0; i < leftCount; i++) {
      const isDistant = leftCount === 2 && i === 0
      const slotX = Math.min(sideMargin * (isDistant ? between(0.08, 0.18) : between(0.18, 0.36)), Math.max(40, sideMargin - 44))
      culms.push(buildCulm({
        side: 'left',
        x: slotX,
        y: height + 10,
        baseAngle: -Math.PI / 2 + between(0.04, 0.18),
        targetTopY: height * (isDistant ? between(0.48, 0.58) : between(0.54, 0.68)),
        widthStart: isDistant ? between(1.4, 1.8) : between(1.85, 2.3),
        widthEnd: 0.75,
        alphaStart: isDistant ? between(0.2, 0.28) : between(0.58, 0.72),
        alphaEnd: isDistant ? 0.12 : 0.4,
        lean: leanBias + between(-0.04, 0.16),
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
