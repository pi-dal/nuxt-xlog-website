<script setup lang="ts">
import type { TocItem as TocItemType } from '~/types'
import { nextTick, ref } from 'vue'
import { useFocusTrap } from '~/composables/useFocusTrap'
import { useLocale } from '~/composables/useLocale'
import { useTocObserver } from '~/composables/useTocObserver'
import TocItem from './TocItem.vue'

defineProps<{
  items: TocItemType[]
}>()

const { labels } = useLocale()

// Use composables for separation of concerns
const { activeId } = useTocObserver('article h1, article h2, article h3, article h4')

// Mobile TOC state and handlers
const isMobileOpen = ref(false)
const mobileToggleButton = ref<HTMLButtonElement>()

// Focus trap for mobile modal
const {
  firstFocusElement,
  focusFirstElement,
} = useFocusTrap({
  isOpen: isMobileOpen,
  containerSelector: '.mobile-toc-content',
  onClose: closeMobileToc,
})

function closeMobileToc() {
  isMobileOpen.value = false
  nextTick(() => mobileToggleButton.value?.focus({ preventScroll: true }))
}

function toggleMobileToc() {
  isMobileOpen.value = !isMobileOpen.value
  if (isMobileOpen.value) {
    focusFirstElement()
  }
}
</script>

<template>
  <div>
    <!-- Desktop TOC (floating hover-based design - original design) -->
    <nav v-if="items.length > 0" class="desktop-toc">
      <!-- TOC trigger -->
      <div class="toc-trigger" :title="labels.toc">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" fill="currentColor" />
        </svg>
      </div>

      <!-- TOC content -->
      <div class="toc-content">
        <ul>
          <TocItem
            v-for="item in items"
            :key="item.id"
            :item="item"
            :active-id="activeId"
            variant="desktop"
          />
        </ul>
      </div>
    </nav>

    <!-- Mobile TOC (collapsible button design) -->
    <div v-if="items.length > 0" class="mobile-toc">
      <!-- Mobile TOC toggle button -->
      <button
        ref="mobileToggleButton"
        class="mobile-toc-button"
        :class="{ active: isMobileOpen }"
        :title="labels.toc"
        :aria-label="labels.toggleToc"
        :aria-expanded="isMobileOpen"
        aria-controls="mobile-toc-dialog"
        aria-haspopup="dialog"
        @click="toggleMobileToc"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" fill="currentColor" />
        </svg>
      </button>

      <!-- Mobile TOC content (collapsible) -->
      <div v-if="isMobileOpen" class="mobile-toc-overlay" @click="closeMobileToc">
        <div id="mobile-toc-dialog" class="mobile-toc-content" role="dialog" aria-modal="true" aria-labelledby="mobile-toc-title" @click.stop>
          <div class="mobile-toc-handle" aria-hidden="true" />
          <div class="mobile-toc-header">
            <h3 id="mobile-toc-title">
              {{ labels.toc }}
            </h3>
            <button ref="firstFocusElement" class="mobile-toc-close" :aria-label="labels.closeToc" @click="closeMobileToc">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
          <ul class="mobile-toc-list">
            <TocItem
              v-for="item in items"
              :key="item.id"
              :item="item"
              :active-id="activeId"
              variant="mobile"
              @link-click="closeMobileToc"
            />
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Desktop TOC Styles (Original Floating Design) */
.desktop-toc {
  position: fixed;
  top: 50%;
  left: 20px;
  transform: translateY(-50%);
  z-index: var(--toc-z-index);
  width: var(--toc-width);
  max-height: 60vh;
  font-size: 0.8em;
  overflow: hidden;
  flex-direction: column;
  display: none; /* Hidden by default */
}

/* Only show desktop TOC on large screens */
@media (min-width: 1024px) {
  .desktop-toc {
    display: flex;
  }
}

@media (max-width: 1023px) {
  .desktop-toc {
    display: none !important;
  }
}

.toc-trigger {
  width: var(--toc-trigger-size);
  height: var(--toc-trigger-size);
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--toc-bg-light);
  border-radius: 6px;
  border: 1px solid var(--toc-border-light);
  cursor: pointer;
  transition: all 0.4s ease;
  color: var(--toc-text-muted);
  font-size: 14px;
  flex-shrink: 0;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.dark .toc-trigger {
  background: var(--toc-bg-dark);
  border-color: var(--toc-border-dark);
  color: var(--toc-text-muted);
}

.toc-content {
  opacity: 0;
  transition: opacity 0.25s ease;
  margin-top: 4px;
  max-height: calc(60vh - 40px);
  overflow-y: auto;
  padding-bottom: 20px;
  border-radius: 8px;
}

.toc-content h3 {
  display: none;
}

.toc-content ul {
  list-style: none;
  padding: 0;
  margin: 0;
  text-overflow: ellipsis;
  height: 100%;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(156, 163, 175, 0.3) transparent;
}

.toc-content::-webkit-scrollbar {
  width: 4px;
}

.toc-content::-webkit-scrollbar-track {
  background: transparent;
}

.toc-content::-webkit-scrollbar-thumb {
  background: var(--toc-scrollbar-color);
  border-radius: 2px;
}

.toc-content::-webkit-scrollbar-thumb:hover {
  background: var(--toc-scrollbar-hover);
}

.toc-content ul > li {
  padding-left: 0.8rem;
  line-height: 1.5em;
  margin-top: 0.5em;
}

.toc-content ul > li::before {
  display: none;
}

/* Show on hover */
.desktop-toc:hover .toc-trigger {
  color: inherit;
}

.desktop-toc:hover .toc-content {
  opacity: 0.75;
}

/* Always on mode */
.desktop-toc.toc-always-on .toc-content {
  opacity: 0.6;
}

/* Mobile TOC Styles */
.mobile-toc {
  z-index: var(--toc-z-index);
  display: none; /* Hidden by default */
}

/* Only show mobile TOC on screens smaller than large */
@media (min-width: 1024px) {
  .mobile-toc {
    display: none !important;
  }
}

@media (max-width: 1023px) {
  .mobile-toc {
    display: block;
  }
}

.mobile-toc-button {
  position: fixed;
  bottom: calc(80px + env(safe-area-inset-bottom, 0px));
  right: max(20px, env(safe-area-inset-right, 0px));
  width: var(--toc-mobile-button-size);
  height: var(--toc-mobile-button-size);
  background: var(--toc-bg-light);
  border: 1px solid var(--toc-border-light);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  color: var(--toc-text-muted);
  z-index: var(--toc-z-index-mobile);
}

.mobile-toc-button.active {
  color: inherit;
  border-color: currentColor;
}

.dark .mobile-toc-button {
  background: var(--toc-bg-dark);
  border-color: var(--toc-border-dark);
}

@media (hover: hover) {
  .mobile-toc-button:hover {
    color: inherit;
  }
}

.mobile-toc-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: var(--toc-z-index-overlay);
  display: flex;
  align-items: flex-end;
  animation: fadeIn 0.2s ease;
}

.mobile-toc-content {
  background: var(--c-bg);
  color: inherit;
  width: 100%;
  max-height: 70vh;
  max-height: 70dvh;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  border: 1px solid var(--toc-border-light);
  border-bottom: 0;
  border-radius: 12px 12px 0 0;
  overflow: hidden;
  animation: slideUp 0.25s cubic-bezier(0.32, 0.72, 0, 1);
  display: flex;
  flex-direction: column;
}

.dark .mobile-toc-content {
  border-color: var(--toc-border-dark);
}

/* Visual cue for the bottom sheet */
.mobile-toc-handle {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: currentColor;
  opacity: 0.2;
  margin: 8px auto 0;
  flex-shrink: 0;
}

.mobile-toc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px max(16px, env(safe-area-inset-right, 0px)) 8px max(24px, env(safe-area-inset-left, 0px));
  border-bottom: 1px solid var(--toc-border-light);
}

.dark .mobile-toc-header {
  border-bottom-color: var(--toc-border-dark);
}

.mobile-toc-header h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  color: inherit;
}

.mobile-toc-close {
  background: none;
  border: none;
  cursor: pointer;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  color: inherit;
  opacity: 0.65;
  transition: opacity 0.2s ease;
}

.mobile-toc-close:hover,
.mobile-toc-close:focus-visible {
  opacity: 1;
}

.mobile-toc-button:focus-visible,
.mobile-toc-close:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.mobile-toc-list {
  list-style: none;
  padding: 8px max(12px, env(safe-area-inset-right, 0px)) 16px max(12px, env(safe-area-inset-left, 0px));
  margin: 0;
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--toc-scrollbar-color) transparent;
}

.mobile-toc-list::-webkit-scrollbar {
  width: 4px;
}

.mobile-toc-list::-webkit-scrollbar-track {
  background: transparent;
}

.mobile-toc-list::-webkit-scrollbar-thumb {
  background: var(--toc-scrollbar-color);
  border-radius: 2px;
}

.mobile-toc-list::-webkit-scrollbar-thumb:hover {
  background: var(--toc-scrollbar-hover);
}

.mobile-toc-list li {
  margin: 0;
}

@media (prefers-reduced-motion: reduce) {
  .mobile-toc-overlay,
  .mobile-toc-content {
    animation: none;
  }

  .mobile-toc-button,
  .mobile-toc-close {
    transition: none;
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    transform: translateY(80%);
  }
  to {
    transform: translateY(0);
  }
}
</style>
