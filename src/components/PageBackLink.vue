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
  wrapperClass: 'max-w-4xl mx-auto mt-8 mb-8 slide-enter animate-delay-500 print:hidden',
})

const { labels } = useLocale()
const route = useRoute()
const resolvedTo = computed(() => props.to || getParentPath(route.path))
const shouldRender = computed(() => Boolean(resolvedTo.value) && (!props.hideOnRoot || getParentPath(route.path) !== null))
</script>

<template>
  <div v-if="shouldRender" :class="wrapperClass">
    <span class="font-mono opacity-50">> </span>
    <RouterLink
      :to="resolvedTo!"
      :aria-label="labels.back"
      class="font-mono opacity-50 hover:opacity-75"
    >
      cd ..
    </RouterLink>
  </div>
</template>
