<script setup lang="ts">
import { postEntries } from '~/content/content-posts'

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
    collection="posts"
    :source-entries="postEntries"
    :description="description"
    :empty-message="emptyMessage"
    :lang="lang"
    :path="path"
    :title="title"
  />
</template>
