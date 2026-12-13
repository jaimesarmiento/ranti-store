<script setup lang="ts">
import { useCartStore } from '~/stores/cart'

const cart = useCartStore()
</script>

<template>
  <!-- The cart lives in localStorage: count and total are only rendered in the browser -->
  <NuxtLink
    to="/carrito"
    class="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-elevated"
  >
    <span class="relative flex shrink-0">
      <UIcon
        name="i-lucide-shopping-cart"
        class="size-6 text-highlighted"
        aria-hidden="true"
      />
      <ClientOnly>
        <span
          v-if="cart.count > 0"
          class="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-deal text-white text-xs font-bold flex items-center justify-center"
          aria-hidden="true"
        >
          {{ cart.count }}
        </span>
      </ClientOnly>
    </span>
    <span class="hidden sm:block leading-tight text-left">
      <span class="block text-xs text-muted">Carrito</span>
      <ClientOnly>
        <span class="block text-sm font-bold text-highlighted">{{ formatPEN(cart.subtotalCents) }}</span>
        <template #fallback>
          <span class="block text-sm font-bold text-highlighted">{{ formatPEN(0) }}</span>
        </template>
      </ClientOnly>
    </span>
    <span class="sr-only sm:hidden">Carrito</span>
    <ClientOnly>
      <span class="sr-only">, {{ cart.count }} productos</span>
    </ClientOnly>
  </NuxtLink>
</template>
