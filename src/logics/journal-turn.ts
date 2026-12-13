import type { Router } from 'vue-router'
import { nextTick } from 'vue'

// Reflect the bottom-right corner across a crease that straightens towards the spine.
export function foldAt(progress: number, width: number, height: number) {
  const angle = Math.min(0.75, height / width) * (1 - progress) ** 2
  const distance = progress * width
  const dx = distance * Math.cos(angle)
  const dy = distance * Math.sin(angle)
  const cornerX = width - 2 * dx
  const cornerY = height - 2 * dy

  // The crease first intersects the right edge, then crosses the top edge.
  // Keep four vertices on the flap so both shapes interpolate through that change.
  const rise = angle ? Math.min(height, distance / Math.sin(angle)) : height
  const bottom = [width - distance / Math.cos(angle), height]
  const top = [bottom[0] + rise * Math.tan(angle), height - rise]
  const tip = [cornerX + rise * Math.sin(2 * angle), cornerY - rise * Math.cos(2 * angle)]
  return {
    angle,
    creaseX: width - dx,
    creaseY: height - dy,
    cornerX,
    cornerY,
    face: [[0, 0], [top[0], 0], top, bottom, [0, height]],
    flap: [[cornerX, cornerY], bottom, top, tip],
  }
}

function polygon(points: number[][]) {
  return `polygon(${points.map(([x, y]) => `${x}px ${y}px`).join(', ')})`
}

function animateFold(back: boolean, animations: Animation[]) {
  const root = document.documentElement
  const { clientWidth: width, clientHeight: height } = root
  const frames = Array.from({ length: 33 }, (_, i) => foldAt(i / 32, width, height))
  function play(pseudo: string, keyframes: PropertyIndexedKeyframes) {
    animations.push(root.animate(keyframes, {
      pseudoElement: `::view-transition-${pseudo}`,
      duration: 540,
      easing: 'cubic-bezier(0.38, 0.1, 0.35, 1)',
      direction: back ? 'reverse' : 'normal',
      fill: 'both',
    }))
  }
  play(back ? 'new(root)' : 'old(root)', { clipPath: frames.map(f => polygon(f.face)) })
  play('image-pair(leaf)', { clipPath: frames.map(f => polygon(f.flap)) })
  play('new(leaf)', {
    transform: frames.map(f => `translate(${f.cornerX}px, ${f.cornerY}px) rotate(${2 * f.angle}rad) translateY(-100%)`),
  })
  play('old(leaf)', {
    transform: frames.map(f => `translate(${f.creaseX}px, ${f.creaseY}px) translate(-100%, -85%) rotate(${f.angle}rad)`),
  })
}

export function installJournalTurn(router: Router) {
  if (typeof document.startViewTransition !== 'function' || typeof KeyframeEffect === 'undefined' || !('pseudoElement' in KeyframeEffect.prototype))
    return

  const root = document.documentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let position = history.state?.position
  let active: ViewTransition | undefined
  router.afterEach(() => position = history.state?.position)
  router.beforeResolve((to, from) => {
    if (!from.matched.length || to.path === from.path || reduced.matches || document.hidden)
      return

    const back = history.state?.position < position || from.path.startsWith(`${to.path}/`)
    active?.skipTransition()
    root.classList.add('motion-safe:journal-turn')
    root.toggleAttribute('data-turn-back', back)

    // Let Vue Router commit only after the browser has captured the previous page.
    return new Promise<void>((resume) => {
      const transition = document.startViewTransition(async () => {
        await new Promise<void>((mounted) => {
          const remove = router.afterEach((target) => {
            if (target !== to)
              return
            remove()
            mounted()
          })
          resume()
        })
        await nextTick()
      })
      active = transition
      // Filled pseudo-element animations otherwise survive into later transitions.
      const animations: Animation[] = []
      transition.ready.then(() => animateFold(back, animations)).catch(() => transition.skipTransition())
      transition.finished.finally(() => {
        for (const animation of animations)
          animation.cancel()
        if (active !== transition)
          return
        active = undefined
        root.classList.remove('motion-safe:journal-turn')
        root.removeAttribute('data-turn-back')
      })
    })
  })
}
