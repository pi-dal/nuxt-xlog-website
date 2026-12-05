<script setup lang="ts">
import { useLocale } from '~/composables/useLocale'
import { getParentPath } from '~/logics/locale-routing'

interface Props {
  hideOnRoot?: boolean
  to?: string
  wrapperClass?: string
}

const props = withDefaults(defineProps<Props>(), {
  hideOnRoot: false,
  to: '',
  wrapperClass: 'column mt-16 print:hidden',
})

const { labels } = useLocale()
const route = useRoute()
const resolvedTo = computed(() => props.to || getParentPath(route.path))
const shouldRender = computed(() => Boolean(resolvedTo.value) && (!props.hideOnRoot || getParentPath(route.path) !== null))
</script>

<template>
  <div v-if="shouldRender" :class="wrapperClass">
    <RouterLink :to="resolvedTo!" :aria-label="labels.back" :title="labels.back" class="cd-up">
      <span class="prompt" aria-hidden="true">&gt;</span>
      <span>cd ..</span>
      <span class="caret" aria-hidden="true" />
    </RouterLink>
  </div>
</template>

<style scoped>
.cd-up {
  display: inline-flex;
  align-items: center;
  gap: 0.6em;
  min-height: 44px;
  color: var(--c-fg-muted);
  font-family: var(--font-mono);
  font-size: 0.9375rem;
  text-decoration: none !important;
  border: 0 !important;
  transition: color 0.15s ease;
}

.cd-up:hover,
.cd-up:focus-visible {
  color: var(--c-fg-deep);
}

.prompt {
  color: var(--c-accent);
}

/* A terminal caret that wakes up when you point at it */
.caret {
  width: 0.55em;
  height: 1.1em;
  margin-left: -0.35em;
  background: currentColor;
  opacity: 0;
}

.cd-up:hover .caret,
.cd-up:focus-visible .caret {
  opacity: 1;
  animation: caret-blink 1s steps(1) infinite;
}

@keyframes caret-blink {
  50% {
    opacity: 0;
  }
}
</style>
