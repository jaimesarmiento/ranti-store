<script setup lang="ts">
const props = defineProps<{
  subtotalCents: number
  /** null = cannot be calculated yet (department missing) */
  shippingCents: number | null
  /** Subtotal with free shipping (null = there is none) */
  freeFromCents?: number | null
  /** Below the shipping cost: delivery time and weight */
  shippingNote?: string
  /** The order already exists: adding more products is no longer possible */
  placed?: boolean
}>()

const total = computed(() => props.subtotalCents + (props.shippingCents ?? 0))
const igv = computed(() => splitIGV(total.value).igvCents)
const missingForFree = computed(() => (props.freeFromCents ?? 0) - props.subtotalCents)
</script>

<template>
  <section
    aria-labelledby="summary-title"
    class="rounded-lg border border-default p-5 space-y-3"
  >
    <h2
      id="summary-title"
      class="font-semibold text-lg"
    >
      Resumen
    </h2>
    <dl class="space-y-2 text-sm">
      <div class="flex justify-between">
        <dt>Subtotal</dt>
        <dd>{{ formatPEN(subtotalCents) }}</dd>
      </div>
      <div class="flex justify-between">
        <dt>Envío</dt>
        <dd>
          <template v-if="shippingCents === null">
            Se calcula con tu dirección
          </template>
          <template v-else-if="shippingCents === 0">
            Gratis
          </template>
          <template v-else>
            {{ formatPEN(shippingCents) }}
          </template>
        </dd>
      </div>
      <div
        v-if="shippingNote"
        class="text-xs text-muted"
      >
        <dt class="sr-only">
          Entrega
        </dt>
        <dd>{{ shippingNote }}</dd>
      </div>
      <div class="flex justify-between text-base font-bold border-t border-default pt-2">
        <dt>Total</dt>
        <dd>{{ formatPEN(total) }}</dd>
      </div>
      <div class="flex justify-between text-muted">
        <dt>IGV incluido</dt>
        <dd>{{ formatPEN(igv) }}</dd>
      </div>
    </dl>
    <p
      v-if="!placed && missingForFree > 0"
      class="text-sm text-muted"
    >
      Te faltan {{ formatPEN(missingForFree) }} para el envío gratis.
    </p>
    <slot />
  </section>
</template>
