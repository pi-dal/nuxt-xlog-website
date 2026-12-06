<script setup lang='ts'>
import { useLocale } from '~/composables/useLocale'
import { toggleDark } from '~/logics/theme'

const { labels } = useLocale()
</script>

<template>
  <button type="button" class="select-none" :title="labels.theme" :aria-label="labels.theme" @click="toggleDark">
    <div i-ri-sun-line dark:i-ri-moon-line aria-hidden="true" />
  </button>
</template>
