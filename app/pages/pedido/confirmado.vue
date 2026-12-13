<script setup lang="ts">
useSeoMeta({ title: 'Pedido registrado', robots: 'noindex' })

const order = ref<LastOrder | null>(null)
const paymentsEnabled = !!useRuntimeConfig().public.mercadopagoPublicKey

onMounted(() => {
  order.value = readLastOrder()
})

const payment = computed(() => {
  switch (order.value?.payment) {
    case 'approved': return { color: 'success' as const, icon: 'i-lucide-circle-check', title: 'Pago confirmado', description: 'Ya estamos preparando tu pedido.' }
    case 'in_review': return { color: 'info' as const, icon: 'i-lucide-clock', title: 'Estamos verificando tu pago', description: 'Te avisaremos por correo apenas se confirme. No necesitas pagar de nuevo.' }
    default: return { color: 'warning' as const, icon: 'i-lucide-clock', title: 'Pago pendiente', description: 'Reservaremos tus productos cuando se confirme el pago.' }
  }
})

// Older sessions may still hold an order without a number
const shortId = computed(() => order.value?.orderNumber || order.value?.orderId.slice(0, 8).toUpperCase())
</script>

<template>
  <div class="container-ranti mx-auto max-w-lg text-center space-y-6 py-12">
    <UIcon
      name="i-lucide-circle-check"
      class="size-16 text-success"
      aria-hidden="true"
    />
    <h1 class="text-2xl font-bold">
      ¡Gracias por tu compra!
    </h1>

    <template v-if="order">
      <p>
        Registramos tu pedido <strong>#{{ shortId }}</strong>.
        Te enviaremos el detalle a <strong>{{ order.email }}</strong>.
      </p>
      <OrderSummary
        class="text-left"
        :subtotal-cents="order.subtotalCents"
        :shipping-cents="order.shippingCents"
        placed
      />
      <UAlert
        class="text-left"
        variant="soft"
        :color="payment.color"
        :icon="payment.icon"
        :title="payment.title"
        :description="payment.description"
      />
      <UButton
        v-if="paymentsEnabled && !order.payment"
        to="/pedido/pagar"
        external
        icon="i-lucide-lock"
        label="Pagar ahora"
      />
      <UButton
        v-else
        to="/pedido/seguimiento"
        variant="outline"
        icon="i-lucide-truck"
        label="Ver seguimiento"
      />
    </template>
    <p
      v-else
      class="text-muted"
    >
      No encontramos un pedido reciente en este navegador.
    </p>

    <UButton
      to="/productos"
      :variant="order && !order.payment && paymentsEnabled ? 'outline' : 'solid'"
      label="Seguir comprando"
    />
  </div>
</template>
