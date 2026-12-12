---
title: 读书笔记
slug: books
type: page
display: ""
description: 读书笔记与摘要。
lang: zh
---

<script setup lang="ts">
import { entries } from '~/content/content-books.zh'
</script>

<ListContent
  collection="books"
  :source-entries="entries"
  lang="zh"
  path="/zh/books"
  title="读书笔记"
  description="读书笔记与摘要。"
/>
