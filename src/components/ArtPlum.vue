<script setup lang="ts">
import type { InkPlumPlan, PlumAccent, PlumSegment } from '~/logics/art-plum'
import {
  buildInkPlumPlan,
  isSignificantResize,
  recolorCanvas,
} from '~/logics/art-plum'
import { isDark } from '~/logics/theme'

const props = withDefaults(defineProps<{
  stepsPerTick?: number
}>(), {
  stepsPerTick: 0.65,
})

const frameInterval = 1000 / 36

const container = ref<HTMLDivElement | null>(null)
const el = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)

let activeCtx: CanvasRenderingContext2D | null = null
let inkRgb: [number, number, number] = [56, 84, 68]
let rafId = 0
let resizeTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false
let stopped = false
let lastSize = { width: 0, height: 0 }
let plan: InkPlumPlan = { rootCount: 0, segments: [], accents: [], totalOrder: 0 }
let segCursor = 0
let accentCursor = 0
let progressStep = 0
let lastFrame = 0

interface ScheduledDraw {
  step: number
  draw: (ctx: CanvasRenderingContext2D) => void
}
let accentDraws: ScheduledDraw[] = []

function rgba(alpha: number): string {
  return `rgba(${inkRgb[0]}, ${inkRgb[1]}, ${inkRgb[2]}, ${Math.max(0, Math.min(1, alpha))})`
}

function refreshInkRgb() {
  const fallback = isDark.value ? '#a8cdba' : '#355243'
  const raw = container.value ? (window.getComputedStyle(container.value).color || fallback) : fallback
  const probe = document.createElement('canvas')
  probe.width = 1
  probe.height = 1
  const pctx = probe.getContext('2d')
  if (!pctx) {
    inkRgb = isDark.value ? [168, 205, 186] : [53, 82, 67]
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

function drawSegment(ctx: CanvasRenderingContext2D, seg: PlumSegment) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = rgba(seg.alpha)
  ctx.lineWidth = seg.width
  ctx.beginPath()
  ctx.moveTo(seg.x1, seg.y1)
  ctx.quadraticCurveTo(seg.cx, seg.cy, seg.x2, seg.y2)
  ctx.stroke()
  ctx.restore()
}

/**
 * Song-dynasty baimiao ("白描冰绡") obovate plum petal:
 * smooth C1 rounded dome, translucent ice-silk interior glow, hair-fine veins & silky contour.
 */
function drawBaimiaoPetal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  clawOffset: number,
  length: number,
  halfWidth: number,
  angle: number,
  alpha: number,
  withVeins: boolean,
) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(angle)
  ctx.translate(clawOffset, 0)

  const traceContour = () => {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(length * 0.16, -halfWidth * 0.88, length, -halfWidth * 0.94, length, 0)
    ctx.bezierCurveTo(length, halfWidth * 0.94, length * 0.16, halfWidth * 0.88, 0, 0)
    ctx.closePath()
  }

  // Whisper-light translucent silk glow near the petal base (zero muddy smudges).
  const fillGrad = ctx.createRadialGradient(length * 0.12, 0, 0, length * 0.45, 0, length * 0.95)
  fillGrad.addColorStop(0, rgba(alpha * 0.13))
  fillGrad.addColorStop(0.5, rgba(alpha * 0.05))
  fillGrad.addColorStop(1, rgba(alpha * 0.015))
  traceContour()
  ctx.fillStyle = fillGrad
  ctx.fill()

  // Hair-fine botanical petal veins radiating softly inside the translucent dome.
  if (withVeins) {
    ctx.lineCap = 'round'
    ctx.strokeStyle = rgba(alpha * 0.18)
    ctx.lineWidth = 0.35
    ctx.beginPath()
    ctx.moveTo(length * 0.08, 0)
    ctx.lineTo(length * 0.68, 0)
    ctx.stroke()

    ctx.strokeStyle = rgba(alpha * 0.14)
    ctx.lineWidth = 0.3
    for (const sign of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(length * 0.12, sign * halfWidth * 0.08)
      ctx.quadraticCurveTo(length * 0.44, sign * halfWidth * 0.34, length * 0.72, sign * halfWidth * 0.36)
      ctx.stroke()
    }
  }

  // Silky fine-line contour fading gently toward the outer dome ("游丝描").
  const strokeGrad = ctx.createLinearGradient(0, 0, length, 0)
  strokeGrad.addColorStop(0, rgba(alpha * 0.68))
  strokeGrad.addColorStop(0.65, rgba(alpha * 0.5))
  strokeGrad.addColorStop(1, rgba(alpha * 0.36))
  traceContour()
  ctx.strokeStyle = strokeGrad
  ctx.lineWidth = 0.78
  ctx.lineJoin = 'round'
  ctx.stroke()

  ctx.restore()
}

function drawHeroHeart(ctx: CanvasRenderingContext2D, accent: PlumAccent) {
  ctx.save()
  ctx.translate(accent.x, accent.y)

  // Delicate five-dot calyx ring nestled at the luminous heart.
  for (let i = 0; i < 5; i++) {
    const a = accent.angle + 0.31 + (i * Math.PI * 2) / 5
    const x = Math.cos(a) * (accent.radius * 0.11)
    const y = Math.sin(a) * (accent.radius * 0.11)
    ctx.fillStyle = rgba(accent.alpha * 0.48)
    ctx.beginPath()
    ctx.arc(x, y, 0.9, 0, Math.PI * 2)
    ctx.fill()
  }

  // Quiet cosmos of 13 curved hair-fine stamens ("一花一世界").
  const stamenCount = 13
  for (let s = 0; s < stamenCount; s++) {
    const isOuter = s % 2 === 0
    const sa = accent.angle + (s * Math.PI * 2) / stamenCount + Math.sin(accent.seed * 17 + s * 1.9) * 0.1
    const len = accent.radius * (isOuter ? 0.5 + (s % 3) * 0.04 : 0.34 + (s % 3) * 0.03)
    const curve = Math.sin(accent.seed * 9 + s) * 0.18
    const sx = Math.cos(sa) * (accent.radius * 0.09)
    const sy = Math.sin(sa) * (accent.radius * 0.09)
    const mx = Math.cos(sa + curve) * (len * 0.56)
    const my = Math.sin(sa + curve) * (len * 0.56)
    const ex = Math.cos(sa) * len
    const ey = Math.sin(sa) * len

    ctx.strokeStyle = rgba(accent.alpha * 0.48)
    ctx.lineWidth = 0.45
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.quadraticCurveTo(mx, my, ex, ey)
    ctx.stroke()

    ctx.save()
    ctx.translate(ex, ey)
    ctx.rotate(sa + Math.PI / 2)
    ctx.fillStyle = rgba(accent.alpha * 0.86)
    ctx.beginPath()
    ctx.ellipse(0, 0, 1.05, 0.65, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Tiny poised central pistil.
  const pa = accent.angle - 0.5
  ctx.strokeStyle = rgba(accent.alpha * 0.62)
  ctx.lineWidth = 0.55
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(Math.cos(pa + 0.25) * 4, Math.sin(pa + 0.25) * 4, Math.cos(pa) * 7.5, Math.sin(pa) * 7.5)
  ctx.stroke()
  ctx.fillStyle = rgba(accent.alpha * 0.78)
  ctx.beginPath()
  ctx.arc(Math.cos(pa) * 7.5, Math.sin(pa) * 7.5, 0.85, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

function drawSideBlossom(ctx: CanvasRenderingContext2D, accent: PlumAccent) {
  ctx.save()

  // Three delicate overlapping baimiao petals fanning from a fine-line calyx cup.
  const fan = [
    { da: -0.58, scale: 0.84 },
    { da: 0.58, scale: 0.84 },
    { da: 0, scale: 1.0 },
  ]
  for (const p of fan) {
    drawBaimiaoPetal(
      ctx,
      accent.x,
      accent.y,
      accent.radius * 0.08,
      accent.radius * 0.92 * p.scale,
      accent.radius * 0.46 * p.scale,
      accent.angle + p.da,
      accent.alpha * 0.92,
      true,
    )
  }

  // Crisp fine-line calyx sepals embracing the base.
  ctx.translate(accent.x, accent.y)
  ctx.rotate(accent.angle)
  ctx.fillStyle = rgba(accent.alpha * 0.64)
  ctx.beginPath()
  ctx.moveTo(-2.5, 0)
  ctx.quadraticCurveTo(1, -4.2, 4.5, -3.2)
  ctx.quadraticCurveTo(2.5, 0, 4.5, 3.2)
  ctx.quadraticCurveTo(1, 4.2, -2.5, 0)
  ctx.closePath()
  ctx.fill()

  // Delicate stamens peeking gracefully forward.
  for (let s = -2; s <= 2; s++) {
    const sa = s * 0.17
    const len = accent.radius * (0.64 + (Math.abs(s) % 2) * 0.1)
    const ex = Math.cos(sa) * len
    const ey = Math.sin(sa) * len
    ctx.strokeStyle = rgba(accent.alpha * 0.45)
    ctx.lineWidth = 0.42
    ctx.beginPath()
    ctx.moveTo(2, 0)
    ctx.lineTo(ex, ey)
    ctx.stroke()

    ctx.fillStyle = rgba(accent.alpha * 0.82)
    ctx.beginPath()
    ctx.arc(ex, ey, 0.78, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

function drawBud(ctx: CanvasRenderingContext2D, accent: PlumAccent) {
  ctx.save()
  // Hair-fine pedicel stalk attaching bud cleanly to the branch.
  if (accent.anchorX != null && accent.anchorY != null) {
    ctx.strokeStyle = rgba(accent.alpha * 0.56)
    ctx.lineWidth = 0.55
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(accent.anchorX, accent.anchorY)
    ctx.lineTo(accent.x, accent.y)
    ctx.stroke()
  }

  // Translucent pointed-oval baimiao bud + tiny calyx cup.
  drawBaimiaoPetal(ctx, accent.x, accent.y, 0, accent.radius * 1.45, accent.radius * 0.68, accent.angle, accent.alpha, false)

  ctx.translate(accent.x, accent.y)
  ctx.rotate(accent.angle)
  ctx.fillStyle = rgba(accent.alpha * 0.68)
  ctx.beginPath()
  ctx.moveTo(-1, 0)
  ctx.quadraticCurveTo(1.5, -accent.radius * 0.52, accent.radius * 0.48, -accent.radius * 0.36)
  ctx.quadraticCurveTo(accent.radius * 0.28, 0, accent.radius * 0.48, accent.radius * 0.36)
  ctx.quadraticCurveTo(1.5, accent.radius * 0.52, -1, 0)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function compileAccentDraws(accents: PlumAccent[]): ScheduledDraw[] {
  const list: ScheduledDraw[] = []
  for (const accent of accents) {
    if (accent.kind === 'hero-blossom') {
      // Unfold the single focal flower petal by petal, then bloom its stamen cosmos.
      for (let i = 0; i < 5; i++) {
        const jitter = Math.sin(accent.seed * 29.3 + i * 2.1) * 0.06
        const sizeScale = 0.94 + Math.cos(accent.seed * 17.7 + i * 1.5) * 0.07
        const petalAngle = accent.angle + (i * Math.PI * 2) / 5 + jitter
        list.push({
          step: accent.step + i * 2,
          draw: ctx => drawBaimiaoPetal(
            ctx,
            accent.x,
            accent.y,
            accent.radius * 0.14,
            accent.radius * 0.88 * sizeScale,
            accent.radius * 0.56 * sizeScale,
            petalAngle,
            accent.alpha,
            true,
          ),
        })
      }
      list.push({
        step: accent.step + 11,
        draw: ctx => drawHeroHeart(ctx, accent),
      })
    }
    else if (accent.kind === 'side-blossom') {
      list.push({ step: accent.step, draw: ctx => drawSideBlossom(ctx, accent) })
    }
    else {
      list.push({ step: accent.step, draw: ctx => drawBud(ctx, accent) })
    }
  }
  list.sort((a, b) => a.step - b.step)
  return list
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function frame(now: number) {
  rafId = 0
  if (disposed || stopped || document.hidden || !activeCtx)
    return

  if (now - lastFrame >= frameInterval) {
    lastFrame = now
    progressStep += props.stepsPerTick

    while (segCursor < plan.segments.length && plan.segments[segCursor].step <= progressStep) {
      drawSegment(activeCtx, plan.segments[segCursor])
      segCursor += 1
    }

    while (accentCursor < accentDraws.length && accentDraws[accentCursor].step <= progressStep) {
      accentDraws[accentCursor].draw(activeCtx)
      accentCursor += 1
    }

    if (segCursor >= plan.segments.length && accentCursor >= accentDraws.length) {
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

  plan = buildInkPlumPlan(width, height)
  accentDraws = compileAccentDraws(plan.accents)
  segCursor = 0
  accentCursor = 0
  progressStep = 0
  stopped = plan.segments.length === 0

  resumeLoop()
}

function syncColor() {
  const canvas = el.value
  if (!canvas || !activeCtx || disposed)
    return
  refreshInkRgb()
  recolorCanvas(activeCtx, canvas.width, canvas.height, `rgb(${inkRgb[0]}, ${inkRgb[1]}, ${inkRgb[2]})`)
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
  transition: opacity 1.4s var(--ease-out);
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
