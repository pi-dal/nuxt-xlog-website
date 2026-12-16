<script setup lang="ts">
import type { InkPlumPlan, PlumAccent, PlumSegment, PlumWash } from '~/logics/art-plum'
import {
  buildInkPlumPlan,
  isSignificantResize,
  recolorCanvas,
} from '~/logics/art-plum'
import { isDark } from '~/logics/theme'

const props = withDefaults(defineProps<{
  stepsPerTick?: number
}>(), {
  stepsPerTick: 0.72,
})

const frameInterval = 1000 / 36

const container = ref<HTMLDivElement | null>(null)
const mistCanvasRef = ref<HTMLCanvasElement | null>(null)
const inkCanvasRef = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)

let mistCtx: CanvasRenderingContext2D | null = null
let inkCtx: CanvasRenderingContext2D | null = null
let inkRgb: [number, number, number] = [56, 84, 68]
let rafId = 0
let resizeTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false
let stopped = false
let lastSize = { width: 0, height: 0 }
let plan: InkPlumPlan = { rootCount: 0, segments: [], accents: [], washes: [], totalOrder: 0 }
let washCursor = 0
let segCursor = 0
let accentCursor = 0
let progressStep = 0
let lastFrame = 0

function rgba(alpha: number): string {
  return `rgba(${inkRgb[0]}, ${inkRgb[1]}, ${inkRgb[2]}, ${Math.max(0, Math.min(1, alpha))})`
}

function refreshInkRgb() {
  const fallback = isDark.value ? '#a5cab6' : '#375344'
  const raw = container.value ? (window.getComputedStyle(container.value).color || fallback) : fallback
  const probe = document.createElement('canvas')
  probe.width = 1
  probe.height = 1
  const pctx = probe.getContext('2d')
  if (!pctx) {
    inkRgb = isDark.value ? [165, 202, 182] : [55, 83, 68]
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

function drawWash(ctx: CanvasRenderingContext2D, wash: PlumWash) {
  // Broad silky elliptical ink-mist band ("云气氤氲"), never a hard circular smudge.
  ctx.save()
  ctx.translate(wash.x, wash.y)
  ctx.rotate(wash.angle)
  ctx.scale(1, wash.ry / wash.rx)
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, wash.rx)
  grad.addColorStop(0, rgba(wash.alpha))
  grad.addColorStop(0.5, rgba(wash.alpha * 0.45))
  grad.addColorStop(1, rgba(0))
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(0, 0, wash.rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawSegment(ctx: CanvasRenderingContext2D, seg: PlumSegment) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // Soft xuan-paper ink bleed envelope under foreground calligraphic brushwork.
  if (seg.layer === 'ink') {
    ctx.strokeStyle = rgba(seg.alpha * 0.2)
    ctx.lineWidth = seg.width * 1.9
    ctx.beginPath()
    ctx.moveTo(seg.x1, seg.y1)
    ctx.quadraticCurveTo(seg.cx, seg.cy, seg.x2, seg.y2)
    ctx.stroke()
  }

  ctx.strokeStyle = rgba(seg.alpha)
  ctx.lineWidth = seg.width
  ctx.beginPath()
  ctx.moveTo(seg.x1, seg.y1)
  ctx.quadraticCurveTo(seg.cx, seg.cy, seg.x2, seg.y2)
  ctx.stroke()
  ctx.restore()
}

function drawWashPetal(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  rx: number,
  ry: number,
  angle: number,
  alpha: number,
) {
  ctx.save()
  ctx.translate(px, py)
  ctx.rotate(angle)

  // Boneless watercolor ink-wash petal ("没骨晕染"): soft feathered wash, no cartoon outline.
  const rMax = Math.max(rx, ry) * 1.08
  const grad = ctx.createRadialGradient(-rx * 0.16, 0, rx * 0.04, 0, 0, rMax)
  grad.addColorStop(0, rgba(alpha * 0.12))
  grad.addColorStop(0.45, rgba(alpha * 0.36))
  grad.addColorStop(0.76, rgba(alpha * 0.44))
  grad.addColorStop(1, rgba(0))

  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()

  // Soft secondary inner ink lobe for organic sumi-e petal depth.
  const innerGrad = ctx.createRadialGradient(rx * 0.18, 0, 0, rx * 0.15, 0, rx * 0.72)
  innerGrad.addColorStop(0, rgba(alpha * 0.24))
  innerGrad.addColorStop(0.7, rgba(alpha * 0.14))
  innerGrad.addColorStop(1, rgba(0))
  ctx.fillStyle = innerGrad
  ctx.beginPath()
  ctx.ellipse(rx * 0.14, 0, rx * 0.68, ry * 0.66, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

function drawAccent(ctx: CanvasRenderingContext2D, accent: PlumAccent) {
  ctx.save()

  if (accent.kind === 'blossom') {
    // Five plump, gently overlapping cupped plum petals hugging a luminous open heart.
    const petalOffset = accent.radius * 0.42
    const baseRx = accent.radius * 0.5
    const baseRy = accent.radius * 0.46

    for (let i = 0; i < 5; i++) {
      const jitter = Math.sin(accent.seed * 31.7 + i * 2.3) * 0.09
      const sizeScale = 0.92 + Math.cos(accent.seed * 19.3 + i * 1.7) * 0.1
      const a = accent.angle + (i * Math.PI * 2) / 5 + jitter
      const px = accent.x + Math.cos(a) * petalOffset
      const py = accent.y + Math.sin(a) * petalOffset
      drawWashPetal(ctx, px, py, baseRx * sizeScale, baseRy * sizeScale, a, accent.alpha)
    }

    // Crisp calligraphic center & radiating ink stamens ("点蕊") on the foreground ink layer.
    if (accent.layer === 'ink') {
      // Tiny five-dot calyx heart shadow.
      for (let k = 0; k < 5; k++) {
        const ka = accent.angle + 0.31 + (k * Math.PI * 2) / 5
        const kx = accent.x + Math.cos(ka) * (accent.radius * 0.11)
        const ky = accent.y + Math.sin(ka) * (accent.radius * 0.11)
        ctx.fillStyle = rgba(accent.alpha * 0.55)
        ctx.beginPath()
        ctx.arc(kx, ky, Math.max(0.85, accent.radius * 0.07), 0, Math.PI * 2)
        ctx.fill()
      }

      // 8 delicate hair-fine stamens radiating into the luminous petal bowl.
      const stamenCount = 8
      for (let s = 0; s < stamenCount; s++) {
        const sa = accent.angle + 0.25 + (s * Math.PI * 2) / stamenCount + Math.sin(accent.seed * 13 + s) * 0.16
        const len = accent.radius * (0.36 + ((s * 5 + Math.round(accent.seed * 10)) % 4) * 0.065)
        const sx = accent.x + Math.cos(sa) * (accent.radius * 0.1)
        const sy = accent.y + Math.sin(sa) * (accent.radius * 0.1)
        const mx = accent.x + Math.cos(sa + 0.14) * (len * 0.56)
        const my = accent.y + Math.sin(sa + 0.14) * (len * 0.56)
        const ex = accent.x + Math.cos(sa) * len
        const ey = accent.y + Math.sin(sa) * len

        ctx.strokeStyle = rgba(accent.alpha * 0.52)
        ctx.lineWidth = 0.65
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.quadraticCurveTo(mx, my, ex, ey)
        ctx.stroke()

        ctx.fillStyle = rgba(accent.alpha * 0.92)
        ctx.beginPath()
        ctx.arc(ex, ey, 1.15, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  else if (accent.kind === 'side-blossom') {
    // Half-open tilted plum blossom ("侧梅"): 4 overlapping cupped petals + dark calyx cup + peeking stamens.
    const fanAngles = [-0.62, -0.2, 0.2, 0.62]
    for (let i = 0; i < fanAngles.length; i++) {
      const a = accent.angle + fanAngles[i]
      const dist = accent.radius * (i === 1 || i === 2 ? 0.44 : 0.36)
      const px = accent.x + Math.cos(a) * dist
      const py = accent.y + Math.sin(a) * dist
      drawWashPetal(ctx, px, py, accent.radius * 0.48, accent.radius * 0.38, a, accent.alpha * 0.95)
    }

    const cx = accent.x - Math.cos(accent.angle) * (accent.radius * 0.16)
    const cy = accent.y - Math.sin(accent.angle) * (accent.radius * 0.16)
    ctx.fillStyle = rgba(accent.alpha * 0.68)
    ctx.beginPath()
    ctx.ellipse(cx, cy, accent.radius * 0.2, accent.radius * 0.3, accent.angle, 0, Math.PI * 2)
    ctx.fill()

    for (let s = -2; s <= 2; s++) {
      const sa = accent.angle + s * 0.18
      const len = accent.radius * (0.58 + (Math.abs(s) % 2) * 0.12)
      const ex = accent.x + Math.cos(sa) * len
      const ey = accent.y + Math.sin(sa) * len
      ctx.strokeStyle = rgba(accent.alpha * 0.48)
      ctx.lineWidth = 0.55
      ctx.beginPath()
      ctx.moveTo(accent.x, accent.y)
      ctx.lineTo(ex, ey)
      ctx.stroke()

      ctx.fillStyle = rgba(accent.alpha * 0.88)
      ctx.beginPath()
      ctx.arc(ex, ey, 0.95, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  else if (accent.kind === 'bud') {
    // Plump soft-wash plum bud cradled inside a dark calyx cup.
    drawWashPetal(ctx, accent.x, accent.y, accent.radius * 1.15, accent.radius * 0.92, accent.angle, accent.alpha * 1.05)
    const bx = accent.x - Math.cos(accent.angle) * (accent.radius * 0.62)
    const by = accent.y - Math.sin(accent.angle) * (accent.radius * 0.62)
    ctx.fillStyle = rgba(accent.alpha * 0.78)
    ctx.beginPath()
    ctx.ellipse(bx, by, accent.radius * 0.44, accent.radius * 0.6, accent.angle, 0, Math.PI * 2)
    ctx.fill()
  }
  else {
    // Soft drifting fallen plum petal.
    drawWashPetal(ctx, accent.x, accent.y, accent.radius * 1.05, accent.radius * 0.78, accent.angle, accent.alpha * 0.85)
  }

  ctx.restore()
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function frame(now: number) {
  rafId = 0
  if (disposed || stopped || document.hidden || !mistCtx || !inkCtx)
    return

  if (now - lastFrame >= frameInterval) {
    lastFrame = now
    progressStep += props.stepsPerTick

    while (washCursor < plan.washes.length && plan.washes[washCursor].step <= progressStep) {
      drawWash(mistCtx, plan.washes[washCursor])
      washCursor += 1
    }

    while (segCursor < plan.segments.length && plan.segments[segCursor].step <= progressStep) {
      const seg = plan.segments[segCursor]
      drawSegment(seg.layer === 'mist' ? mistCtx : inkCtx, seg)
      segCursor += 1
    }

    while (accentCursor < plan.accents.length && plan.accents[accentCursor].step <= progressStep) {
      const accent = plan.accents[accentCursor]
      drawAccent(accent.layer === 'mist' ? mistCtx : inkCtx, accent)
      accentCursor += 1
    }

    if (
      washCursor >= plan.washes.length
      && segCursor >= plan.segments.length
      && accentCursor >= plan.accents.length
    ) {
      stopped = true
      return
    }
  }

  if (!stopped)
    rafId = requestAnimationFrame(frame)
}

function resumeLoop() {
  if (disposed || stopped || document.hidden || rafId)
    return
  lastFrame = performance.now()
  rafId = requestAnimationFrame(frame)
}

function startGrowth() {
  const mistCanvas = mistCanvasRef.value
  const inkCanvas = inkCanvasRef.value
  if (!mistCanvas || !inkCanvas || disposed)
    return

  stopLoop()

  const width = window.innerWidth
  const height = window.innerHeight
  lastSize = { width, height }

  refreshInkRgb()
  mistCtx = initCanvas(mistCanvas, width, height)
  inkCtx = initCanvas(inkCanvas, width, height)
  mistCtx.clearRect(0, 0, width, height)
  inkCtx.clearRect(0, 0, width, height)

  plan = buildInkPlumPlan(width, height)
  washCursor = 0
  segCursor = 0
  accentCursor = 0
  progressStep = 0
  stopped = plan.segments.length === 0

  resumeLoop()
}

function syncColor() {
  const mistCanvas = mistCanvasRef.value
  const inkCanvas = inkCanvasRef.value
  if (!mistCanvas || !inkCanvas || !mistCtx || !inkCtx || disposed)
    return
  refreshInkRgb()
  const solid = `rgb(${inkRgb[0]}, ${inkRgb[1]}, ${inkRgb[2]})`
  recolorCanvas(mistCtx, mistCanvas.width, mistCanvas.height, solid)
  recolorCanvas(inkCtx, inkCanvas.width, inkCanvas.height, solid)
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
  mistCtx = null
  inkCtx = null
})
</script>

<template>
  <div ref="container" class="art-plum" :class="{ 'is-ready': ready }" aria-hidden="true">
    <canvas ref="mistCanvasRef" class="plum-layer plum-mist" />
    <canvas ref="inkCanvasRef" class="plum-layer plum-ink" />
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
  transition: opacity 1.4s var(--ease-out);
  -webkit-mask-image: radial-gradient(
    ellipse calc(var(--column) * 0.56) 56vh at 50% 48%,
    transparent 20%,
    rgb(0 0 0 / 0.52) 68%,
    black 100%
  );
  mask-image: radial-gradient(
    ellipse calc(var(--column) * 0.56) 56vh at 50% 48%,
    transparent 20%,
    rgb(0 0 0 / 0.52) 68%,
    black 100%
  );
}

.art-plum.is-ready {
  opacity: var(--plum-opacity);
}

.plum-layer {
  position: absolute;
  inset: 0;
}

.plum-mist {
  filter: blur(7.5px);
}

.plum-ink {
  filter: blur(0.65px);
}

@media print {
  .art-plum {
    display: none;
  }
}
</style>
