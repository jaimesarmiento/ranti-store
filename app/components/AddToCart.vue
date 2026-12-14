<script setup lang="ts">
import type { ProductSummary } from '~/services/catalog'
import { clampQuantity, useCartStore } from '~/stores/cart'
import { MAX_QTY_PER_ITEM } from '~~/shared/utils/stock'

const props = defineProps<{ product: ProductSummary }>()

const cart = useCartStore()
const toast = useToast()
const quantity = ref(1)

// The cart only exists in the browser: until mounted it is assumed empty so
// that the server and client HTML match
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const inCart = computed(() => (mounted.value ? cart.find(props.product.id)?.quantity ?? 0 : 0))
const maxQty = computed(() => Math.max(0, clampQuantity(MAX_QTY_PER_ITEM, props.product.stock) - inCart.value))

function addToCart() {
  const before = inCart.value
  const after = cart.add({
    productId: props.product.id,
    slug: props.product.slug,
    name: props.product.name,
    priceCents: props.product.price_cents,
    image: props.product.images[0],
    stock: props.product.stock,
  }, quantity.value)

  const added = after - before
  toast.add({
    title: added > 0 ? 'Agregado al carrito' : 'No se pudo agregar',
    description: added > 0
      ? `${added} × ${props.product.name}`
      : 'Ya tienes la cantidad máxima disponible en tu carrito.',
    color: added > 0 ? 'success' : 'warning',
    actions: added > 0 ? [{ label: 'Ver carrito', to: '/carrito' }] : undefined,
  })
  quantity.value = 1
}
</script>

<template>
  <form
    class="flex gap-3 items-end"
    @submit.prevent="addToCart"
  >
    <UFormField
      label="Cantidad"
      name="quantity"
    >
      <UInputNumber
        v-model="quantity"
        :min="1"
        :max="Math.max(1, maxQty)"
        :disabled="maxQty === 0"
        class="w-28"
      />
    </UFormField>
    <UButton
      type="submit"
      size="xl"
      class="flex-1 justify-center"
      icon="i-lucide-shopping-cart"
      :label="product.stock === 0 ? 'Agotado' : 'Agregar al carrito'"
      :disabled="maxQty === 0"
    />
  </form>
</template>
