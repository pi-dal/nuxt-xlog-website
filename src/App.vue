<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { useAnchorNavigation } from '~/composables/useAnchorNavigation'
import { useLocale } from '~/composables/useLocale'
import { PLUM_MIN_DESKTOP_WIDTH, shouldEnablePlum } from '~/logics/art-plum'

const { locale } = useLocale()
useHead(() => ({ htmlAttrs: { lang: locale.value } }))
useAnchorNavigation({ contentSelector: 'main' })

const ArtPlum = defineAsyncComponent(() => import('./components/ArtPlum.vue'))
const showPlum = ref(false)
let cancelPlumIdle: (() => void) | undefined
let plumCleanup: (() => void) | undefined

onMounted(() => {
  const desktopQuery = window.matchMedia(`(min-width: ${PLUM_MIN_DESKTOP_WIDTH}px)`)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const updatePlum = () => {
    showPlum.value = shouldEnablePlum({
      width: window.innerWidth,
      reducedMotion: reducedMotion.matches,
    })
  }

  const start = () => {
    updatePlum()
    desktopQuery.addEventListener('change', updatePlum)
    reducedMotion.addEventListener('change', updatePlum)
    plumCleanup = () => {
      desktopQuery.removeEventListener('change', updatePlum)
      reducedMotion.removeEventListener('change', updatePlum)
    }
  }

  if (typeof window.requestIdleCallback === 'function') {
    const idleId = window.requestIdleCallback(start, { timeout: 1500 })
    cancelPlumIdle = () => window.cancelIdleCallback(idleId)
  }
  else {
    const timer = window.setTimeout(start, 150)
    cancelPlumIdle = () => window.clearTimeout(timer)
  }
})

onUnmounted(() => {
  cancelPlumIdle?.()
  plumCleanup?.()
})

const imageModel = ref<HTMLImageElement>()
const imageAlt = ref<string>()

function setImageModel(img: HTMLImageElement) {
  imageModel.value = img
  imageAlt.value = img.alt
  const figure = img.closest('figure')
  if (figure) {
    const caption = figure.querySelector('figcaption')
    if (caption?.textContent)
      imageAlt.value ||= caption.textContent
  }
}

useEventListener('click', async (e) => {
  const path = Array.from(e.composedPath())
  const first = path[0] as HTMLImageElement
  if (!(first instanceof HTMLElement))
    return
  if (first.tagName !== 'IMG')
    return
  if (first.classList.contains('no-preview'))
    return
  if (path.some(el => el instanceof HTMLElement && ['A', 'BUTTON'].includes(el.tagName)))
    return
  if (!path.some(el => el instanceof HTMLElement && (el.classList.contains('prose') || el.classList.contains('photos'))))
    return

  // Do not open image when they are moving. Mainly for mobile to avoid conflict with hovering behavior.
  const pos = first.getBoundingClientRect()
  await new Promise(resolve => setTimeout(resolve, 50))
  const newPos = first.getBoundingClientRect()
  if (pos.left !== newPos.left || pos.top !== newPos.top)
    return

  setImageModel(first)
})

onKeyStroke('ArrowRight', (e) => {
  if (!imageModel.value || imageModel.value.dataset.photoIndex == null)
    return

  const index = Number.parseInt(imageModel.value.dataset.photoIndex)
  const nextIndex = index + 1
  const nextImg = document.querySelector(`img[data-photo-index="${nextIndex}"]`) as HTMLImageElement | null
  if (nextImg) {
    setImageModel(nextImg)
    e.preventDefault()
  }
})

onKeyStroke('ArrowLeft', (e) => {
  if (!imageModel.value || imageModel.value.dataset.photoIndex == null)
    return

  const index = Number.parseInt(imageModel.value.dataset.photoIndex)
  const prevIndex = index - 1
  const prevImg = document.querySelector(`img[data-photo-index="${prevIndex}"]`) as HTMLImageElement | null
  if (prevImg) {
    setImageModel(prevImg)
    e.preventDefault()
  }
})

onKeyStroke('Escape', (e) => {
  if (imageModel.value) {
    imageModel.value = undefined
    e.preventDefault()
  }
})
</script>

<template>
  <a href="#main-content" class="skip-link">Skip to content</a>
  <ArtPlum v-if="showPlum" />
  <div class="site-frame">
    <NavBar />
    <main id="main-content" tabindex="-1" class="site-main outline-none">
      <RouterView :key="$route.path" />
    </main>
    <Footer />
  </div>
  <Transition name="modal">
    <div v-if="imageModel" role="dialog" aria-modal="true" :aria-label="imageAlt || imageModel.alt || undefined" fixed top-0 left-0 right-0 bottom-0 z-500 backdrop-blur-7 cursor-zoom-out @click="imageModel = undefined">
      <div absolute top-0 left-0 right-0 bottom-0 bg-black:50 z--1 />
      <img :src="imageModel.currentSrc || imageModel.src" :alt="imageModel.alt" :class="imageModel.className" max-w-screen max-h-screen w-full h-full object-contain>
      <div v-if="imageAlt" text-white text-sm bg-black:60 absolute left-4 right-4 sm:left-auto bottom-4 px3 py1.5 rounded-md flex justify-center items-center style="margin-bottom: env(safe-area-inset-bottom, 0px)">
        {{ imageAlt }}
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.site-frame {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  flex-direction: column;
  padding-inline: max(var(--gutter), env(safe-area-inset-left, 0px)) max(var(--gutter), env(safe-area-inset-right, 0px));
}

.site-main {
  flex: 1;
  padding-block: clamp(2.5rem, 7vw, 4.5rem) 1rem;
}
</style>
