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
  stepsPerTick: 0.45,
})

const frameInterval = 1000 / 36

const container = ref<HTMLDivElement | null>(null)
const el = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)

let activeCtx: CanvasRenderingContext2D | null = null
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

function resolveInkColor(): string {
  const fallback = isDark.value ? '#9bc2ae' : '#3a5748'
  if (!container.value)
    return fallback
  return window.getComputedStyle(container.value).color || fallback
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

function drawSegment(ctx: CanvasRenderingContext2D, seg: PlumSegment, inkColor: string) {
  ctx.save()
  ctx.strokeStyle = inkColor
  ctx.lineWidth = seg.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = seg.alpha
  ctx.beginPath()
  ctx.moveTo(seg.x1, seg.y1)
  ctx.quadraticCurveTo(seg.cx, seg.cy, seg.x2, seg.y2)
  ctx.stroke()
  ctx.restore()
}

function drawAccent(ctx: CanvasRenderingContext2D, accent: PlumAccent, inkColor: string) {
  ctx.save()
  ctx.fillStyle = inkColor

  if (accent.kind === 'blossom') {
    // Boneless ink-wash five-petal plum blossom ("没骨墨梅"): translucent petals + crisp calyx heart.
    const petalOffset = accent.radius * 0.56
    const petalRadius = accent.radius * 0.44
    ctx.globalAlpha = accent.alpha * 0.42
    for (let i = 0; i < 5; i++) {
      const a = accent.angle + (i * Math.PI * 2) / 5
      const px = accent.x + Math.cos(a) * petalOffset
      const py = accent.y + Math.sin(a) * petalOffset
      ctx.beginPath()
      ctx.ellipse(px, py, petalRadius * 1.08, petalRadius * 0.88, a, 0, Math.PI * 2)
      ctx.fill()
    }
    // Ink heart & subtle stamen specks.
    ctx.globalAlpha = accent.alpha * 0.88
    ctx.beginPath()
    ctx.arc(accent.x, accent.y, Math.max(0.9, accent.radius * 0.17), 0, Math.PI * 2)
    ctx.fill()
    for (let i = 0; i < 3; i++) {
      const a = accent.angle + 0.4 + (i * Math.PI * 2) / 3
      const sx = accent.x + Math.cos(a) * (accent.radius * 0.38)
      const sy = accent.y + Math.sin(a) * (accent.radius * 0.38)
      ctx.beginPath()
      ctx.arc(sx, sy, 0.55, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  else {
    // Small ink plum bud clinging beside the twig.
    ctx.globalAlpha = accent.alpha * 0.68
    ctx.beginPath()
    ctx.ellipse(accent.x, accent.y, accent.radius * 1.15, accent.radius * 0.78, accent.angle, 0, Math.PI * 2)
    ctx.fill()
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
  if (disposed || stopped || document.hidden || !activeCtx)
    return

  if (now - lastFrame >= frameInterval) {
    lastFrame = now
    progressStep += props.stepsPerTick
    const inkColor = resolveInkColor()

    while (segCursor < plan.segments.length && plan.segments[segCursor].step <= progressStep) {
      drawSegment(activeCtx, plan.segments[segCursor], inkColor)
      segCursor += 1
    }

    while (accentCursor < plan.accents.length && plan.accents[accentCursor].step <= progressStep) {
      drawAccent(activeCtx, plan.accents[accentCursor], inkColor)
      accentCursor += 1
    }

    if (segCursor >= plan.segments.length && accentCursor >= plan.accents.length) {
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

  const ctx = initCanvas(canvas, width, height)
  activeCtx = ctx
  ctx.clearRect(0, 0, width, height)

  plan = buildInkPlumPlan(width, height)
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
  recolorCanvas(activeCtx, canvas.width, canvas.height, resolveInkColor())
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
  transition: opacity 1.1s var(--ease-out);
  -webkit-mask-image: radial-gradient(
    ellipse calc(var(--column) * 0.58) 58vh at 50% 48%,
    transparent 24%,
    rgb(0 0 0 / 0.55) 70%,
    black 100%
  );
  mask-image: radial-gradient(
    ellipse calc(var(--column) * 0.58) 58vh at 50% 48%,
    transparent 24%,
    rgb(0 0 0 / 0.55) 70%,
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
