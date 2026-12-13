<script setup lang="ts">
import { FetchError } from 'ofetch'
import { getOrderByNumber, updateOrderStatus } from '~/services/orders'

definePageMeta({ layout: 'admin', middleware: 'staff', title: 'Detalle del pedido' })

const client = useSupabaseClient()
const route = useRoute()
const toast = useToast()
const { isReadOnly } = useStaff()

const number = Number(route.params.numero)

const { data: order, refresh, error } = await useAsyncData(`admin-order-${number}`, () =>
  Number.isInteger(number) ? getOrderByNumber(client, number) : Promise.resolve(null),
)

if (!error.value && !order.value) {
  throw createError({ statusCode: 404, statusMessage: 'Pedido no encontrado' })
}

useSeoMeta({ title: () => `Pedido ${formatOrderNumber(number)}` })

const dateFmt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' })

const address = computed(() => (order.value?.shipping_address ?? {}) as {
  departamento?: string
  provincia?: string
  distrito?: string
  direccion?: string
})

const igv = computed(() => splitIGV(order.value?.total_cents ?? 0))
// Orders charged online are refunded through Mercado Pago
const paidOnline = computed(() => !!order.value && hasOnlinePayment(order.value))
const nextStatuses = computed(() => order.value ? nextOrderStatuses(order.value.status, paidOnline.value) : [])

function actionLabel(status: OrderStatus) {
  return status === 'refunded' && paidOnline.value ? 'Devolver el pago' : ORDER_ACTION_LABEL[status]
}

// Going back is not possible, so cancelling or refunding asks first
const DESTRUCTIVE: OrderStatus[] = ['cancelled', 'refunded']
const confirming = ref<OrderStatus | null>(null)
const saving = ref(false)

const confirmText = computed(() => {
  const stock = order.value?.status === 'paid' ? ' El stock vuelve al inventario.' : ''
  if (confirming.value === 'cancelled') return `Este cambio no se puede deshacer.${stock}`
  return paidOnline.value
    ? `Mercado Pago devolverá ${formatPEN(order.value?.total_cents ?? 0)} al medio de pago del cliente y le avisaremos por correo. No se puede deshacer.${stock}`
    : `Este pedido no se cobró en línea: aquí solo cambia el estado y tú devuelves el dinero. No se puede deshacer.${stock}`
})

function requestChange(status: OrderStatus) {
  if (DESTRUCTIVE.includes(status)) confirming.value = status
  else changeStatus(status)
}

async function changeStatus(status: OrderStatus) {
  if (!order.value) return
  saving.value = true
  try {
    let title = `Pedido ${ORDER_STATUS[status].label.toLowerCase()}`
    let description: string | undefined
    if (status === 'refunded' && paidOnline.value) {
      const refund = await $fetch<{ status: 'refunded' | 'processing' }>(`/api/admin/pedidos/${number}/reembolso`, { method: 'POST' })
      if (refund.status === 'refunded') {
        title = 'Pago devuelto'
        description = `Mercado Pago devolvió ${formatPEN(order.value.total_cents)} al cliente.`
      }
      else {
        title = 'Devolución en proceso'
        description = 'El pedido cambiará de estado cuando Mercado Pago la confirme.'
      }
    }
    else if (status === 'shipped') {
      // Goes through the server, which also emails the customer
      const { emailed } = await $fetch<{ emailed: boolean }>(`/api/admin/pedidos/${number}/envio`, { method: 'POST' })
      description = emailed
        ? `Avisamos por correo a ${order.value.email}.`
        : 'No se pudo enviar el correo al cliente. Si es un cliente real, avísale tú.'
    }
    else {
      await updateOrderStatus(client, order.value.id, status)
    }
    toast.add({ title, description, color: 'success', icon: 'i-lucide-check' })
    confirming.value = null
    await Promise.all([refresh(), refreshNuxtData('admin-open-orders')])
  }
  catch (e) {
    toast.add({ title: 'No se pudo cambiar el estado', description: (e instanceof FetchError && e.data?.message) || (e as Error).message, color: 'error' })
  }
  finally {
    saving.value = false
  }
}

const PROVIDERS: Record<string, string> = { culqi: 'Culqi', izipay: 'Izipay', mercadopago: 'Mercado Pago' }
</script>

<template>
  <div
    v-if="order"
    class="space-y-6"
  >
    <UButton
      to="/admin/pedidos"
      icon="i-lucide-arrow-left"
      label="Todos los pedidos"
      color="neutral"
      variant="link"
      class="px-0"
    />

    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-1">
        <div class="flex flex-wrap items-center gap-3">
          <h2 class="text-2xl font-bold text-highlighted">
            Pedido {{ formatOrderNumber(order.number) }}
          </h2>
          <UBadge
            :color="ORDER_STATUS[order.status].color"
            :icon="ORDER_STATUS[order.status].icon"
            :label="ORDER_STATUS[order.status].label"
            variant="subtle"
            size="lg"
          />
        </div>
        <p class="text-sm text-muted">
          {{ dateFmt.format(new Date(order.created_at)) }}
          <template v-if="order.status_changed_at">
            · Último cambio: {{ dateFmt.format(new Date(order.status_changed_at)) }}
          </template>
        </p>
      </div>

      <div
        v-if="nextStatuses.length"
        class="flex flex-wrap gap-2"
      >
        <UButton
          v-for="(next, i) in nextStatuses"
          :key="next"
          :label="actionLabel(next)"
          :icon="ORDER_STATUS[next].icon"
          :color="DESTRUCTIVE.includes(next) ? 'error' : 'primary'"
          :variant="i === 0 && !DESTRUCTIVE.includes(next) ? 'solid' : 'outline'"
          :disabled="isReadOnly"
          :loading="saving && !confirming"
          @click="requestChange(next)"
        />
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-3">
      <UCard class="lg:col-span-2">
        <template #header>
          <h3 class="font-semibold">
            Productos
          </h3>
        </template>
        <ul class="divide-y divide-default">
          <li
            v-for="item in order.items"
            :key="item.id"
            class="flex items-center justify-between gap-4 py-3 first:pt-0"
          >
            <div class="min-w-0">
              <p class="font-medium text-highlighted">
                {{ item.product_name }}
              </p>
              <p class="text-sm text-muted">
                {{ item.quantity }} × {{ formatPEN(item.unit_price_cents) }}
              </p>
            </div>
            <p class="font-medium tabular-nums">
              {{ formatPEN(item.unit_price_cents * item.quantity) }}
            </p>
          </li>
        </ul>
        <dl class="mt-4 space-y-2 border-t border-default pt-4 text-sm">
          <div class="flex justify-between">
            <dt class="text-muted">
              Subtotal
            </dt>
            <dd class="tabular-nums">
              {{ formatPEN(order.subtotal_cents) }}
            </dd>
          </div>
          <div class="flex justify-between">
            <dt class="text-muted">
              Envío
            </dt>
            <dd class="tabular-nums">
              {{ order.shipping_cents ? formatPEN(order.shipping_cents) : 'Gratis' }}
            </dd>
          </div>
          <div class="flex justify-between">
            <dt class="text-muted">
              IGV incluido (18 %)
            </dt>
            <dd class="tabular-nums">
              {{ formatPEN(igv.igvCents) }}
            </dd>
          </div>
          <div class="flex justify-between text-base font-bold text-highlighted">
            <dt>Total</dt>
            <dd class="tabular-nums">
              {{ formatPEN(order.total_cents) }}
            </dd>
          </div>
        </dl>
      </UCard>

      <div class="space-y-6">
        <UCard>
          <template #header>
            <h3 class="font-semibold">
              Cliente
            </h3>
          </template>
          <dl class="space-y-3 text-sm">
            <div>
              <dt class="text-muted">
                Nombre
              </dt>
              <dd class="font-medium">
                <NuxtLink
                  :to="`/admin/clientes/${order.customer_key}`"
                  class="text-primary hover:underline"
                >{{ order.customer_name ?? 'Sin nombre' }}</NuxtLink>
              </dd>
            </div>
            <div>
              <dt class="text-muted">
                Correo
              </dt>
              <dd>
                <a
                  :href="`mailto:${order.email}`"
                  class="text-primary hover:underline"
                >{{ order.email }}</a>
              </dd>
            </div>
            <div v-if="order.phone">
              <dt class="text-muted">
                Teléfono
              </dt>
              <dd>{{ order.phone }}</dd>
            </div>
            <div>
              <dt class="text-muted">
                Comprobante
              </dt>
              <dd>
                {{ order.document_type === 'factura' ? 'Factura' : 'Boleta' }}
                <template v-if="order.document_number">
                  · {{ order.document_type === 'factura' ? 'RUC' : 'DNI' }} {{ order.document_number }}
                </template>
                <span
                  v-if="order.business_name"
                  class="block text-muted"
                >{{ order.business_name }}</span>
              </dd>
            </div>
          </dl>
        </UCard>

        <UCard>
          <template #header>
            <h3 class="font-semibold">
              Envío y pago
            </h3>
          </template>
          <dl class="space-y-3 text-sm">
            <div>
              <dt class="text-muted">
                Dirección
              </dt>
              <dd>
                <span
                  v-if="address.direccion"
                  class="block"
                >{{ address.direccion }}</span>
                {{ [address.distrito, address.provincia, address.departamento].filter(Boolean).join(', ') || '—' }}
              </dd>
            </div>
            <div>
              <dt class="text-muted">
                Medio de pago
              </dt>
              <dd>
                {{ order.payment_provider ? PROVIDERS[order.payment_provider] ?? order.payment_provider : 'Sin registrar' }}
                <span
                  v-if="order.payment_reference"
                  class="block break-all text-muted"
                >Ref. {{ order.payment_reference }}</span>
              </dd>
            </div>
          </dl>
        </UCard>
      </div>
    </div>

    <UModal
      :open="confirming !== null"
      :title="confirming ? `${actionLabel(confirming)}: pedido ${formatOrderNumber(order.number)}` : ''"
      :description="confirmText"
      @update:open="value => { if (!value) confirming = null }"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Volver"
            color="neutral"
            variant="outline"
            @click="confirming = null"
          />
          <UButton
            v-if="confirming"
            :label="actionLabel(confirming)"
            color="error"
            :loading="saving"
            @click="changeStatus(confirming)"
          />
        </div>
      </template>
    </UModal>
  </div>

  <UAlert
    v-else-if="error"
    color="error"
    variant="soft"
    title="No se pudo cargar el pedido"
    :description="error.message"
  />
</template>
