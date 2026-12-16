<script setup lang="ts">
import {
  computePlumMaxTicks,
  createPlumSeeds,
  isSignificantResize,
  polar2cart,
  recolorCanvas,
} from '~/logics/art-plum'
import { isDark } from '~/logics/theme'

const props = withDefaults(defineProps<{
  durationMs?: number
  branchLength?: number
  minBranch?: number
}>(), {
  durationMs: 26000,
  branchLength: 6,
  minBranch: 30,
})

const r15 = Math.PI / 12
const targetFps = 40
const frameInterval = 1000 / targetFps

const container = ref<HTMLDivElement | null>(null)
const el = ref<HTMLCanvasElement | null>(null)

let activeCtx: CanvasRenderingContext2D | null = null
let rafId = 0
let resizeTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false
let stopped = false
let lastSize = { width: 0, height: 0 }
let steps: Array<() => void> = []
let ticks = 0
let maxTicks = 0
let lastFrame = 0

function resolveStrokeColor(): string {
  const fallback = isDark.value ? '#8eb09e' : '#4a6658'
  if (!container.value)
    return fallback
  const computed = window.getComputedStyle(container.value).color
  return computed || fallback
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

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function frame(now: number) {
  rafId = 0
  if (disposed || stopped || document.hidden)
    return

  if (now - lastFrame >= frameInterval) {
    if (ticks >= maxTicks || !steps.length) {
      stopped = true
      steps = []
      return
    }

    const prevSteps = steps
    steps = []
    ticks += 1
    lastFrame = now

    for (const run of prevSteps) {
      if (Math.random() < 0.5)
        steps.push(run)
      else
        run()
    }
  }

  if (steps.length > 0 && ticks < maxTicks && !stopped)
    rafId = requestAnimationFrame(frame)
  else
    stopped = true
}

function resumeLoop() {
  if (disposed || stopped || document.hidden || !steps.length || ticks >= maxTicks || rafId)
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
  ctx.lineWidth = 1
  ctx.lineCap = 'round'
  ctx.strokeStyle = resolveStrokeColor()

  const step = (x: number, y: number, rad: number, counter = { value: 0 }) => {
    const length = Math.random() * props.branchLength
    counter.value += 1

    const [nx, ny] = polar2cart(x, y, length, rad)

    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(nx, ny)
    ctx.stroke()

    if (nx < -100 || nx > width + 100 || ny < -100 || ny > height + 100)
      return

    const rate = counter.value <= props.minBranch ? 0.8 : 0.5
    if (Math.random() < rate)
      steps.push(() => step(nx, ny, rad + Math.random() * r15, counter))
    if (Math.random() < rate)
      steps.push(() => step(nx, ny, rad - Math.random() * r15, counter))
  }

  const seeds = createPlumSeeds(width, height)
  steps = seeds.map(seed => () => step(seed.x, seed.y, seed.rad))
  ticks = 0
  maxTicks = computePlumMaxTicks(props.durationMs, targetFps)
  stopped = steps.length === 0 || maxTicks === 0

  resumeLoop()
}

function syncColor() {
  const canvas = el.value
  if (!canvas || !activeCtx || disposed)
    return
  recolorCanvas(activeCtx, canvas.width, canvas.height, resolveStrokeColor())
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
  steps = []
})
</script>

<template>
  <div ref="container" class="art-plum" aria-hidden="true">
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
  opacity: var(--plum-opacity);
  -webkit-mask-image: radial-gradient(
    ellipse calc(var(--column) * 0.72) 64vh at 50% 46%,
    transparent 34%,
    rgb(0 0 0 / 0.42) 72%,
    black 100%
  );
  mask-image: radial-gradient(
    ellipse calc(var(--column) * 0.72) 64vh at 50% 46%,
    transparent 34%,
    rgb(0 0 0 / 0.42) 72%,
    black 100%
  );
}

@media print {
  .art-plum {
    display: none;
  }
}
</style>
