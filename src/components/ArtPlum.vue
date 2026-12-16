<script setup lang="ts">
import type { BambooCulmSpec, InkBambooPlan } from '~/logics/art-plum'
import {
  buildInkBambooPlan,
  isSignificantResize,
  polar2cart,
  sampleBreeze,
} from '~/logics/art-plum'
import { isDark } from '~/logics/theme'

const props = withDefaults(defineProps<{
  stepsPerSecond?: number
}>(), {
  stepsPerSecond: 14,
})

const growthInterval = 1000 / 36
const swayInterval = 1000 / 24

const container = ref<HTMLDivElement | null>(null)
const el = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)

let activeCtx: CanvasRenderingContext2D | null = null
let inkRgb: [number, number, number] = [48, 76, 61]
let rafId = 0
let resizeTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false
let lastSize = { width: 0, height: 0 }
let plan: InkBambooPlan = { windDir: -1, culms: [], leafCount: 0, totalOrder: 0 }
let progressStep = 0
let simTimeSec = 0
let lastTickMs = 0
let lastRenderMs = 0

interface DriftingLeaf {
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spinPhase: number
  petiole: number
  length: number
  halfWidth: number
  arch: number
  alpha: number
  age: number
  maxAge: number
}

interface LeafAnchor {
  x: number
  y: number
  angle: number
  petiole: number
  length: number
  halfWidth: number
  arch: number
  alpha: number
  side: 'left' | 'right'
}

let driftingLeaves: DriftingLeaf[] = []
let nextDriftInSec = 6
let leafAnchors: LeafAnchor[] = []

function rgba(alpha: number): string {
  return `rgba(${inkRgb[0]}, ${inkRgb[1]}, ${inkRgb[2]}, ${Math.max(0, Math.min(1, alpha))})`
}

function refreshInkRgb() {
  const fallback = isDark.value ? '#a7ccba' : '#2f4c3d'
  const raw = container.value ? (window.getComputedStyle(container.value).color || fallback) : fallback
  const probe = document.createElement('canvas')
  probe.width = 1
  probe.height = 1
  const pctx = probe.getContext('2d')
  if (!pctx) {
    inkRgb = isDark.value ? [167, 204, 186] : [47, 76, 61]
    return
  }
  pctx.fillStyle = fallback
  pctx.fillStyle = raw
  pctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = pctx.getImageData(0, 0, 1, 1).data
  inkRgb = [r, g, b]
}

function initCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  const ctx = canvas.getContext('2d')!
  const dpi = Math.min(window.devicePixelRatio || 1, 2)

  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  canvas.width = Math.round(dpi * width)
  canvas.height = Math.round(dpi * height)
  ctx.setTransform(dpi, 0, 0, dpi, 0, 0)

  return ctx
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t))
  return 1 - (1 - clamped) ** 3
}

function drawInternode(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  width: number,
  alpha: number,
) {
  ctx.save()
  const grad = ctx.createLinearGradient(x1, y1, x2, y2)
  grad.addColorStop(0, rgba(alpha * 0.92))
  grad.addColorStop(0.22, rgba(alpha * 0.6))
  grad.addColorStop(0.56, rgba(alpha * 0.48))
  grad.addColorStop(0.84, rgba(alpha * 0.68))
  grad.addColorStop(1, rgba(alpha * 0.94))

  ctx.strokeStyle = grad
  ctx.lineWidth = width
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.quadraticCurveTo(cx, cy, x2, y2)
  ctx.stroke()
  ctx.restore()
}

function drawBambooNode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  culmWidth: number,
  alpha: number,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)

  const half = Math.max(1.8, culmWidth * 0.95)
  ctx.strokeStyle = rgba(alpha)
  ctx.lineWidth = Math.max(0.9, culmWidth * 0.48)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-half, 0.45)
  ctx.quadraticCurveTo(0, -0.55, half, 0.45)
  ctx.stroke()

  ctx.strokeStyle = rgba(alpha * 0.48)
  ctx.lineWidth = 0.5
  ctx.beginPath()
  ctx.moveTo(-half * 0.72, -2.1)
  ctx.quadraticCurveTo(0, -2.6, half * 0.72, -2.1)
  ctx.stroke()

  ctx.restore()
}

function drawTwigSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  width: number,
  alpha: number,
) {
  ctx.save()
  ctx.strokeStyle = rgba(alpha)
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.quadraticCurveTo(cx, cy, x2, y2)
  ctx.stroke()
  ctx.restore()
}

function drawBambooLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  petiole: number,
  length: number,
  halfWidth: number,
  arch: number,
  alpha: number,
) {
  if (length <= 1 || alpha <= 0.01)
    return

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)

  const P = Math.max(0, petiole)
  const L = length
  const W = halfWidth
  const A = arch

  // Hair-fine petiole stalk separating each blade cleanly from the node (never a fused wedge).
  if (P > 0.5) {
    ctx.strokeStyle = rgba(alpha * 0.55)
    ctx.lineWidth = 0.38
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(P + 1, 0)
    ctx.stroke()
  }

  // Razor-slender calligraphic bamboo leaf blade ("纤细撇叶"): subtle swell then long whip-fine needle taper.
  const grad = ctx.createLinearGradient(P, 0, P + L, A)
  grad.addColorStop(0, rgba(alpha * 0.68))
  grad.addColorStop(0.26, rgba(alpha * 0.96))
  grad.addColorStop(0.68, rgba(alpha * 0.72))
  grad.addColorStop(1, rgba(alpha * 0.22))

  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(P, 0)
  ctx.bezierCurveTo(P + L * 0.18, -W * 1.05 + A * 0.1, P + L * 0.52, -W * 0.4 + A * 0.48, P + L, A)
  ctx.bezierCurveTo(P + L * 0.54, W * 0.24 + A * 0.56, P + L * 0.22, W * 0.85 + A * 0.18, P, 0)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
}

function renderCulm(ctx: CanvasRenderingContext2D, culm: BambooCulmSpec, wind: number) {
  const joints: Array<{ x: number, y: number, angle: number }> = []
  let x = culm.x
  let y = culm.y
  let angle = culm.baseAngle
  const totalJoints = Math.max(1, culm.internodes.length)

  for (let i = 0; i < culm.internodes.length; i++) {
    const seg = culm.internodes[i]
    const grow = easeOutCubic((progressStep - seg.startStep) / seg.duration)
    if (grow <= 0)
      break

    // Cantilever sway: grounded at base, gently flexing toward the slender crown.
    const heightRatio = (i + 1) / totalJoints
    const swayDelta = wind * plan.windDir * culm.flex * (heightRatio ** 1.65)
    const segAngle = angle + seg.bend + swayDelta
    const curLen = seg.length * grow
    const [nx, ny] = polar2cart(x, y, curLen, segAngle)
    const [cx, cy] = polar2cart(x, y, curLen * 0.5, segAngle - seg.bend * 0.25)

    drawInternode(ctx, x, y, cx, cy, nx, ny, seg.width, seg.alpha)

    if (grow >= 0.96 && i < culm.internodes.length - 1)
      drawBambooNode(ctx, nx, ny, segAngle, seg.width, Math.min(0.95, seg.alpha * 1.15))

    joints.push({ x: nx, y: ny, angle: segAngle })
    x = nx
    y = ny
    angle = segAngle
  }

  for (const twig of culm.twigs) {
    const parent = joints[twig.jointIndex]
    if (!parent)
      continue

    const twigJoints: Array<{ x: number, y: number, angle: number }> = []
    let tx = parent.x
    let ty = parent.y
    let ta = parent.angle + twig.forkAngle + wind * plan.windDir * culm.flex * 0.45

    for (let j = 0; j < twig.segments.length; j++) {
      const tseg = twig.segments[j]
      const grow = easeOutCubic((progressStep - tseg.startStep) / tseg.duration)
      if (grow <= 0)
        break

      const nextAngle = ta + tseg.bend + wind * plan.windDir * 0.015 * (j + 1)
      const curLen = tseg.length * grow
      const [nx, ny] = polar2cart(tx, ty, curLen, nextAngle)
      const [cx, cy] = polar2cart(tx, ty, curLen * 0.5, nextAngle)

      drawTwigSegment(ctx, tx, ty, cx, cy, nx, ny, tseg.width, tseg.alpha)
      twigJoints.push({ x: nx, y: ny, angle: nextAngle })
      tx = nx
      ty = ny
      ta = nextAngle
    }

    for (const leaf of twig.leaves) {
      const host = twigJoints[leaf.twigJointIndex]
      if (!host)
        continue
      const grow = easeOutCubic((progressStep - leaf.startStep) / leaf.duration)
      if (grow <= 0)
        continue

      const flutter = Math.sin(simTimeSec * 2.1 + leaf.flutterPhase) * 0.045
      const leafAngle = host.angle + leaf.relAngle + wind * plan.windDir * 0.1 + flutter
      const curLen = leaf.length * grow
      drawBambooLeaf(
        ctx,
        host.x,
        host.y,
        leafAngle,
        leaf.petiole * grow,
        curLen,
        leaf.halfWidth * (0.55 + 0.45 * grow),
        leaf.arch * grow,
        leaf.alpha * (0.4 + 0.6 * grow),
      )

      // Collect upper foreground leaf anchors so an occasional leaf can gently drift on a breeze.
      if (grow >= 1 && leaf.alpha >= 0.45 && host.y < lastSize.height * 0.55) {
        leafAnchors.push({
          x: host.x,
          y: host.y,
          angle: leafAngle,
          petiole: 0,
          length: leaf.length * 0.82,
          halfWidth: leaf.halfWidth * 0.82,
          arch: leaf.arch * 0.82,
          alpha: leaf.alpha * 0.72,
          side: culm.side,
        })
      }
    }
  }
}

function updateAndDrawDriftingLeaves(ctx: CanvasRenderingContext2D, dtSec: number) {
  const { width, height } = lastSize
  const corridorLeft = width / 2 - Math.min(240, width * 0.34)
  const corridorRight = width / 2 + Math.min(240, width * 0.34)

  if (progressStep >= plan.totalOrder && leafAnchors.length > 0) {
    nextDriftInSec -= dtSec
    if (nextDriftInSec <= 0 && driftingLeaves.length < 2) {
      const pick = leafAnchors[Math.floor(Math.random() * leafAnchors.length)]
      driftingLeaves.push({
        x: pick.x,
        y: pick.y,
        vx: (pick.side === 'right' ? 1 : -1) * (4 + Math.random() * 8) + plan.windDir * 6,
        vy: 14 + Math.random() * 10,
        angle: pick.angle,
        spinPhase: Math.random() * Math.PI * 2,
        petiole: 0,
        length: pick.length,
        halfWidth: pick.halfWidth,
        arch: pick.arch,
        alpha: pick.alpha,
        age: 0,
        maxAge: 6.5 + Math.random() * 3.5,
      })
      nextDriftInSec = 7 + Math.random() * 7
    }
  }

  const nextList: DriftingLeaf[] = []
  for (const leaf of driftingLeaves) {
    leaf.age += dtSec
    if (leaf.age >= leaf.maxAge || leaf.y > height + 20)
      continue

    const sway = Math.sin(leaf.age * 1.45 + leaf.spinPhase)
    leaf.x += (leaf.vx + sway * 11) * dtSec
    leaf.y += (leaf.vy + Math.abs(sway) * 4) * dtSec

    // Fade away smoothly if it ever drifts near the reading column edge.
    if (leaf.x > corridorLeft - 10 && leaf.x < corridorRight + 10)
      continue

    const life = leaf.age / leaf.maxAge
    const fade = life < 0.15 ? life / 0.15 : life > 0.72 ? (1 - life) / 0.28 : 1
    drawBambooLeaf(
      ctx,
      leaf.x,
      leaf.y,
      leaf.angle + sway * 0.45,
      leaf.petiole,
      leaf.length,
      leaf.halfWidth,
      leaf.arch,
      leaf.alpha * fade,
    )
    nextList.push(leaf)
  }
  driftingLeaves = nextList
}

function renderFrame(dtSec: number) {
  if (!activeCtx || disposed)
    return

  const { width, height } = lastSize
  activeCtx.clearRect(0, 0, width, height)
  leafAnchors = []

  for (const culm of plan.culms) {
    const wind = sampleBreeze(simTimeSec, culm.phase)
    renderCulm(activeCtx, culm, wind)
  }

  updateAndDrawDriftingLeaves(activeCtx, dtSec)
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function frame(now: number) {
  rafId = 0
  if (disposed || document.hidden || !activeCtx)
    return

  const growing = progressStep < plan.totalOrder
  const targetInterval = growing ? growthInterval : swayInterval

  if (now - lastRenderMs >= targetInterval) {
    const dtSec = Math.min(0.12, Math.max(0.001, (now - lastTickMs) / 1000))
    lastTickMs = now
    lastRenderMs = now

    simTimeSec += dtSec
    if (growing)
      progressStep = Math.min(plan.totalOrder, progressStep + props.stepsPerSecond * dtSec)

    renderFrame(dtSec)
  }

  rafId = requestAnimationFrame(frame)
}

function resumeLoop() {
  if (disposed || document.hidden || !plan.culms.length || rafId)
    return
  const now = performance.now()
  lastTickMs = now
  lastRenderMs = now - growthInterval
  rafId = requestAnimationFrame(frame)
}

function startGrowth() {
  const canvas = el.value
  if (!canvas || disposed)
    return

  stopLoop()

  const width = window.innerWidth
  const height = window.innerHeight
  lastSize = { width, height }

  refreshInkRgb()
  activeCtx = initCanvas(canvas, width, height)
  activeCtx.clearRect(0, 0, width, height)

  plan = buildInkBambooPlan(width, height)
  progressStep = 0
  simTimeSec = 0
  driftingLeaves = []
  leafAnchors = []
  nextDriftInSec = 4 + Math.random() * 5

  resumeLoop()
}

function syncColor() {
  if (!activeCtx || disposed)
    return
  refreshInkRgb()
  renderFrame(0)
}

function onVisibilityChange() {
  if (document.hidden)
    stopLoop()
  else
    resumeLoop()
}

function onResize() {
  if (resizeTimer)
    clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    if (disposed)
      return
    const nextSize = { width: window.innerWidth, height: window.innerHeight }
    if (isSignificantResize(lastSize, nextSize))
      startGrowth()
  }, 300)
}

watch(isDark, syncColor, { flush: 'post' })

onMounted(() => {
  startGrowth()
  requestAnimationFrame(() => {
    if (!disposed)
      ready.value = true
  })
  window.addEventListener('resize', onResize, { passive: true })
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onUnmounted(() => {
  disposed = true
  stopLoop()
  if (resizeTimer)
    clearTimeout(resizeTimer)
  window.removeEventListener('resize', onResize)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  activeCtx = null
})
</script>

<template>
  <div ref="container" class="art-plum" :class="{ 'is-ready': ready }" aria-hidden="true">
    <canvas ref="el" />
  </div>
</template>

<style scoped>
.art-plum {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  user-select: none;
  color: var(--c-plum);
  opacity: 0;
  transition: opacity 1.2s var(--ease-out);
  -webkit-mask-image: radial-gradient(
    ellipse calc(var(--column) * 0.56) 56vh at 50% 48%,
    transparent 20%,
    rgb(0 0 0 / 0.56) 66%,
    black 100%
  );
  mask-image: radial-gradient(
    ellipse calc(var(--column) * 0.56) 56vh at 50% 48%,
    transparent 20%,
    rgb(0 0 0 / 0.56) 66%,
    black 100%
  );
}

.art-plum.is-ready {
  opacity: var(--plum-opacity);
}

@media print {
  .art-plum {
    display: none;
  }
}
</style>
