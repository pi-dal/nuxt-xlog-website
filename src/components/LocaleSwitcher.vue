<script setup lang="ts">
import { buildLocaleNavigation, hasConcreteRoute } from '~/logics/locale-routing'

const route = useRoute()
const router = useRouter()
const items = computed(() => buildLocaleNavigation({
  currentFullPath: route.fullPath,
  labels: { zh: 'ZH', en: 'EN', ja: 'JA' },
  routeExists: path => hasConcreteRoute(router.resolve(path)),
}))
</script>

<template>
  <div v-if="items.length > 1" class="locale-switcher">
    <RouterLink
      v-for="item in items"
      :key="item.locale"
      :to="item.to"
      class="locale-link"
      :class="{ active: item.active }"
      :lang="item.locale"
      :hreflang="item.locale"
      :aria-current="item.active ? 'page' : undefined"
    >
      {{ item.label }}
    </RouterLink>
  </div>
</template>
