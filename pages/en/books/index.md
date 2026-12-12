---
title: Reading Notes
slug: books
type: page
display: ""
description: Book reading notes and summaries.
lang: en
---

<script setup lang="ts">
import { entries } from '~/content/content-books.en'
</script>

<ListContent
  collection="books"
  :source-entries="entries"
  lang="en"
  path="/en/books"
  title="Reading Notes"
  description="Book reading notes and summaries."
/>
