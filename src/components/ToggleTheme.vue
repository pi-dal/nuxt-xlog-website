<script setup lang='ts'>
import { useLocale } from '~/composables/useLocale'
import { toggleDark } from '~/logics'

const { labels } = useLocale()
</script>

<template>
  <a class="select-none" :title="labels.theme" @click="toggleDark">
    <div i-ri-sun-line dark:i-ri-moon-line />
  </a>
</template>
