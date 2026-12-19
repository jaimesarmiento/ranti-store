<script setup lang="ts">
import { useCompareStore } from '~/stores/compare'
import { MAX_COMPARE } from '~~/shared/utils/compare'

const compare = useCompareStore()
const route = useRoute()
const img = useResponsiveImage()

// Hidden on the comparison page itself, where the table already shows the selection
const visible = computed(() => compare.count > 0 && route.path !== '/comparar')

// The floating buttons (WhatsApp and assistant) sit above the bar, whose height
// changes when the products wrap
const bar = useTemplateRef<HTMLElement>('bar')
watch(bar, (el, _, onCleanup) => {
  if (!el) return
  const root = document.documentElement
  const observer = new ResizeObserver(() => root.style.setProperty('--compare-bar-height', `${el.offsetHeight}px`))
  observer.observe(el)
  onCleanup(() => {
    observer.disconnect()
    root.style.removeProperty('--compare-bar-height')
  })
})
</script>

<template>
  <!-- The selection lives in localStorage: rendered in the browser only -->
  <ClientOnly>
    <template v-if="visible">
      <!-- Spacer so the fixed bar never covers the end of the page -->
      <div
        class="h-28"
        aria-hidden="true"
      />
      <section
        ref="bar"
        aria-label="Comparación de productos"
        class="fixed inset-x-0 bottom-0 z-40 border-t border-default bg-card/95 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur"
      >
        <div class="container-ranti flex flex-wrap items-center gap-3 py-3">
          <p class="text-sm">
            <span class="font-semibold text-highlighted">Comparando {{ compare.category?.categoryName.toLowerCase() }}</span>
            <span class="text-muted"> · {{ compare.count }} de {{ MAX_COMPARE }}</span>
          </p>

          <ul
            class="flex flex-1 flex-wrap gap-2"
            aria-label="Productos elegidos"
          >
            <li
              v-for="item in compare.items"
              :key="item.productId"
              class="flex items-center gap-2 rounded-lg border border-default bg-default py-1 pl-1 pr-1"
            >
              <img
                v-if="item.image"
                v-bind="img(item.image, 32, '32px')"
                alt=""
                width="32"
                height="32"
                class="size-8 rounded object-cover"
              >
              <span class="max-w-36 truncate text-sm">{{ item.name }}</span>
              <UButton
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="xs"
                :aria-label="`Quitar ${item.name} de la comparación`"
                @click="compare.remove(item.productId)"
              />
            </li>
          </ul>

          <div class="flex items-center gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="Limpiar"
              @click="compare.clear()"
            />
            <UButton
              to="/comparar"
              icon="i-lucide-git-compare-arrows"
              :label="compare.count >= 2 ? `Comparar (${compare.count})` : 'Elige uno más'"
              :disabled="compare.count < 2"
            />
          </div>
        </div>
      </section>
    </template>
  </ClientOnly>
</template>
