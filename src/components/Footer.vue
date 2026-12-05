<script setup lang="ts">
import { getLocaleFromPath } from '~/logics/locale-routing'

const route = useRoute()
const feed = computed(() => {
  const locale = getLocaleFromPath(route.path)
  return locale ? `/${locale}/feed.xml` : '/feed.xml'
})

const year = new Date().getFullYear()
</script>

<template>
  <footer class="site-footer column print:hidden">
    <p class="colophon">
      © 2020–{{ year }} pi-dal ·
      <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>
    </p>
    <p class="elsewhere">
      <a href="https://github.com/pi-dal" target="_blank" rel="noopener">GitHub</a>
      <a href="https://x.com/pidal20" target="_blank" rel="noopener">X</a>
      <a href="https://photography.pi-dal.com" target="_blank" rel="noopener">Photos</a>
      <a :href="feed">RSS</a>
    </p>
  </footer>
</template>

<style scoped>
.site-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem 1.5rem;
  margin-top: 4rem;
  padding: 1.5rem 0 max(2rem, env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--c-line);
  color: var(--c-fg-muted);
  font-size: 0.8125rem;
  font-variant-numeric: lining-nums;
}

.site-footer p {
  margin: 0;
}

.site-footer a {
  color: inherit;
  text-decoration: none;
  transition: color 0.15s ease;
}

.site-footer a:hover {
  color: var(--c-fg-deep);
}

.elsewhere {
  display: flex;
  gap: 1.25rem;
}

@media (pointer: coarse) {
  .elsewhere a {
    display: inline-block;
    padding-block: 0.625rem;
  }
}
</style>
