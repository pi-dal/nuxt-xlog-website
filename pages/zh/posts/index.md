---
title: 博客文章
slug: posts
type: page
display: ""
description: 代码、学习、工具和生活的笔记。
lang: zh
---

<script setup lang="ts">
import { entries } from '~/content/content-posts.zh'
</script>

<ListContent
  collection="posts"
  :source-entries="entries"
  lang="zh"
  path="/zh/posts"
  title="博客文章"
  description="代码、学习、工具和生活的笔记。"
  empty-message="暂无中文文章"
/>
