<script setup lang="ts">
import { useCartStore } from '~/stores/cart'

const cart = useCartStore()
const img = useResponsiveImage()
const { data: rates } = await useShippingRates()

useSeoMeta({ title: 'Carrito', description: 'Revisa los productos de tu carrito en Ranti Store.', robots: 'noindex' })
</script>

<template>
  <div>
    <PageHeader
      title="Carrito de compras"
      :breadcrumbs="[{ label: 'Inicio', to: '/' }, { label: 'Carrito' }]"
    />
    <!-- min-h keeps the footer from jumping when the cart appears (layout shift) -->
    <div class="container-ranti py-8 min-h-96">
      <!-- Content depends on localStorage: rendered in the browser only -->
      <ClientOnly>
        <div
          v-if="cart.isEmpty"
          class="text-center py-16 space-y-4"
        >
          <UIcon
            name="i-lucide-shopping-cart"
            class="size-12 text-dimmed"
            aria-hidden="true"
          />
          <p class="text-muted">
            Tu carrito está vacío.
          </p>
          <UButton
            to="/productos"
            label="Ver productos"
          />
        </div>

        <div
          v-else
          class="grid lg:grid-cols-[1fr_360px] gap-8 items-start"
        >
          <ul
            class="divide-y divide-default border border-default rounded-2xl bg-card"
            aria-label="Productos en el carrito"
          >
            <li
              v-for="item in cart.items"
              :key="item.productId"
              class="flex flex-wrap items-center gap-4 p-4"
            >
              <div class="size-20 rounded-xl bg-surface flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  v-if="item.image"
                  v-bind="img(item.image, 80, '80px')"
                  alt=""
                  width="80"
                  height="80"
                >
                <UIcon
                  v-else
                  name="i-lucide-cpu"
                  class="size-8 text-dimmed"
                  aria-hidden="true"
                />
              </div>
              <div class="flex-1 min-w-40">
                <NuxtLink
                  :to="`/productos/${item.slug}`"
                  class="font-medium hover:text-primary"
                >
                  {{ item.name }}
                </NuxtLink>
                <p class="text-sm text-muted">
                  {{ formatPEN(item.priceCents) }} c/u
                </p>
              </div>
              <UInputNumber
                :model-value="item.quantity"
                :min="1"
                :max="Math.min(item.stock, 10)"
                :aria-label="`Cantidad de ${item.name}`"
                class="w-28"
                @update:model-value="(q) => q && cart.setQuantity(item.productId, q)"
              />
              <p class="w-28 text-right font-semibold">
                {{ formatPEN(item.priceCents * item.quantity) }}
              </p>
              <UButton
                variant="ghost"
                color="neutral"
                icon="i-lucide-trash-2"
                :aria-label="`Quitar ${item.name} del carrito`"
                @click="cart.remove(item.productId)"
              />
            </li>
          </ul>

          <OrderSummary
            :subtotal-cents="cart.subtotalCents"
            :shipping-cents="rates && shippingCost(rates, { subtotalCents: cart.subtotalCents })"
            :free-from-cents="rates?.freeFromCents"
          >
            <UButton
              to="/checkout"
              block
              size="lg"
              label="Continuar con la compra"
              trailing-icon="i-lucide-arrow-right"
            />
          </OrderSummary>
        </div>

        <template #fallback>
          <p
            class="text-muted"
            role="status"
          >
            Cargando carrito…
          </p>
        </template>
      </ClientOnly>
    </div>
  </div>
</template>
