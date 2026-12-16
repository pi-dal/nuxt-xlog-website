export const PLUM_MIN_DESKTOP_WIDTH = 768
export const PLUM_WIDE_WIDTH = 1024
export const PLUM_RESIZE_THRESHOLD = 24

export interface PlumSeed {
  x: number
  y: number
  rad: number
}

export interface ViewportSize {
  width: number
  height: number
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

export function createPlumSeeds(
  width: number,
  height: number,
  random: () => number = Math.random,
): PlumSeed[] {
  if (width <= 0 || height <= 0)
    return []

  const marginY = () => (0.18 + random() * 0.64) * height
  const seeds: PlumSeed[] = [
    { x: -5, y: marginY(), rad: 0 },
    { x: width + 5, y: marginY(), rad: Math.PI },
  ]

  if (width >= PLUM_WIDE_WIDTH) {
    const topOnLeft = random() < 0.5
    const leftX = (0.06 + random() * 0.18) * width
    const rightX = (0.76 + random() * 0.18) * width
    seeds.push(
      { x: topOnLeft ? leftX : rightX, y: -5, rad: Math.PI / 2 },
      { x: topOnLeft ? rightX : leftX, y: height + 5, rad: -Math.PI / 2 },
    )
  }

  return seeds
}

export function polar2cart(x = 0, y = 0, r = 0, theta = 0): [number, number] {
  return [x + r * Math.cos(theta), y + r * Math.sin(theta)]
}

export function isSignificantResize(prev: ViewportSize, next: ViewportSize): boolean {
  return Math.abs(next.width - prev.width) > PLUM_RESIZE_THRESHOLD
    || Math.abs(next.height - prev.height) > PLUM_RESIZE_THRESHOLD
}

export function computePlumMaxTicks(durationMs: number, fps = 40): number {
  if (durationMs <= 0 || fps <= 0)
    return 0
  return Math.round((durationMs / 1000) * fps)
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
