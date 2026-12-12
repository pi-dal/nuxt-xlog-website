---
title: ブログ記事
slug: posts
type: page
display: ""
description: コード、学習、ツール、生活についてのメモ。
lang: ja
---

<script setup lang="ts">
import { entries } from '~/content/content-posts.ja'
</script>

<ListContent
  collection="posts"
  :source-entries="entries"
  lang="ja"
  path="/ja/posts"
  title="ブログ記事"
  description="コード、学習、ツール、生活についてのメモ。"
  empty-message="現在日本語の記事はありません — 翻訳準備中。"
/>
