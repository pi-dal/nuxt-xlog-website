---
title: 読書ノート
slug: books
type: page
display: ""
description: 読書ノートと要約。
lang: ja
---

<script setup lang="ts">
import { entries } from '~/content/content-books.ja'
</script>

<ListContent
  collection="books"
  :source-entries="entries"
  lang="ja"
  path="/ja/books"
  title="読書ノート"
  description="読書ノートと要約。"
/>
