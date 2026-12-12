---
title: Blog Posts
slug: posts
type: page
display: ""
description: Thoughts on code, study, tools, and whatever I am trying to understand.
lang: en
---

<script setup lang="ts">
import { entries } from '~/content/content-posts.en'
</script>

<ListContent
  collection="posts"
  :source-entries="entries"
  lang="en"
  path="/en/posts"
  title="Blog Posts"
  description="Thoughts on code, study, tools, and whatever I am trying to understand."
  empty-message="No English posts yet — translations coming soon."
/>
