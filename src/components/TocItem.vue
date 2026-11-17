<script setup lang="ts">
import type { TocItem as TocItemType } from '~/types'

interface Props {
  item: TocItemType
  activeId: string | null
  variant: 'desktop' | 'mobile'
}

interface Emits {
  linkClick: []
}

defineProps<Props>()
defineEmits<Emits>()

function getLinkClass(variant: string) {
  return variant === 'desktop' ? 'toc-link' : 'mobile-toc-link'
}

function getPaddingLeft(level: number, variant: string) {
  const baseOffset = variant === 'desktop' ? 0.5 : 0.75
  return `${(level - 1) * 0.75 + baseOffset}rem`
}
</script>

<template>
  <li>
    <a
      :href="`#${item.id}`"
      :class="[getLinkClass(variant), { active: activeId === item.id }]"
      :aria-current="activeId === item.id ? 'location' : undefined"
      :style="{ paddingLeft: getPaddingLeft(item.level, variant) }"
      @click="$emit('linkClick')"
    >
      {{ item.text }}
    </a>
  </li>
</template>

<style scoped>
.toc-link {
  text-decoration: none;
  border: none;
  opacity: 0.75;
  transition: opacity 0.3s ease;
  display: block;
  color: inherit;
}

.toc-link:hover {
  text-decoration: none;
  border: none;
  opacity: 1;
}

.toc-link.active {
  opacity: 1;
  color: var(--toc-primary-color);
}

.mobile-toc-link {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 10px 12px;
  font-size: 14px;
  line-height: 1.6;
  overflow-wrap: anywhere;
  text-decoration: none;
  color: inherit;
  opacity: 0.75;
  border: none;
  transition: opacity 0.2s ease;
}

.mobile-toc-link:hover,
.mobile-toc-link:focus-visible {
  opacity: 1;
}

.mobile-toc-link:focus-visible {
  outline: 1px solid currentColor;
  outline-offset: -1px;
  border-radius: 4px;
}

.mobile-toc-link.active {
  opacity: 1;
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  .mobile-toc-link {
    transition: none;
  }
}
</style>
