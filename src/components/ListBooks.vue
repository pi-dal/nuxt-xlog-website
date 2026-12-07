<script setup lang="ts">
import { bookEntries } from '~/content/content-books'

defineProps<{
  description: string
  emptyMessage?: string
  lang?: string
  path?: string
  title: string
}>()
</script>

<template>
  <ListContent
    collection="books"
    :source-entries="bookEntries"
    :description="description"
    :empty-message="emptyMessage"
    :lang="lang"
    :path="path"
    :title="title"
  />
</template>
