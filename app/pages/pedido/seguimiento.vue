<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { FetchError } from 'ofetch'
import { orderTrackingSchema, type TrackedOrder } from '~~/shared/schemas/order-tracking'
import { trackingSteps } from '~~/shared/utils/order-tracking'

useSeoMeta({
  title: 'Seguimiento de pedido',
  description: 'Consulta el estado de tu pedido con tu número de pedido y tu correo.',
  robots: 'noindex',
})

const route = useRoute()
// Emails link here with ?pedido=1024; the email address never goes in the URL
const fromQuery = String(route.query.pedido ?? '').replace(/\D/g, '').slice(0, 9)
const state = reactive({ number: fromQuery, email: '' })
const loading = ref(false)
const error = ref('')
const order = ref<TrackedOrder | null>(null)
/** The address that found the order, even if the field changes later */
const orderEmail = ref('')
const heading = useTemplateRef('heading')

onMounted(() => {
  const last = readLastOrder()
  if (last && (!state.number || state.number === String(last.orderNumber))) {
    state.number = String(last.orderNumber)
    state.email = last.email
  }
})

async function onSubmit(_event: FormSubmitEvent<unknown>) {
  loading.value = true
  error.value = ''
  order.value = null
  try {
    const email = state.email
    order.value = await $fetch<TrackedOrder>('/api/seguimiento', { method: 'POST', body: { number: state.number, email } })
    orderEmail.value = email
  }
  catch (e) {
    error.value = (e instanceof FetchError && e.data?.message) || 'No pudimos conectar con la tienda. Revisa tu conexión e inténtalo de nuevo.'
  }
  finally {
    loading.value = false
  }
  if (!order.value) return
  await nextTick()
  heading.value?.focus()
}

const dateFmt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' })
const formatDate = (iso: string) => dateFmt.format(new Date(iso))

const status = computed(() => order.value && ORDER_STATUS[order.value.status])
const steps = computed(() => order.value && trackingSteps(order.value))

const notice = computed(() => {
  const o = order.value
  if (!o) return null
  if (o.paymentInReview) return { color: 'info' as const, icon: 'i-lucide-clock', title: 'Estamos verificando tu pago', description: 'Te avisaremos por correo apenas se confirme. No necesitas pagar de nuevo.' }
  switch (o.status) {
    case 'pending': return { color: 'warning' as const, icon: 'i-lucide-clock', title: 'Falta el pago', description: 'Prepararemos tu pedido cuando se confirme el pago.' }
    case 'paid': return { color: 'info' as const, icon: 'i-lucide-package', title: 'Estamos preparando tu pedido', description: 'Vuelve a consultar aquí para saber cuándo sale a reparto.' }
    case 'shipped': return { color: 'info' as const, icon: 'i-lucide-truck', title: 'Tu pedido está en camino', description: 'Lo entregaremos en la dirección que indicaste al comprar.' }
    case 'delivered': return { color: 'success' as const, icon: 'i-lucide-package-check', title: 'Entregamos tu pedido', description: '¿Algo no está bien? Escríbenos desde la página de Contacto.' }
    case 'cancelled': return { color: 'neutral' as const, icon: 'i-lucide-circle-x', title: 'Este pedido fue cancelado', description: 'Si tienes dudas, escríbenos desde la página de Contacto.' }
    default: return { color: 'neutral' as const, icon: 'i-lucide-undo-2', title: 'Este pedido fue reembolsado', description: 'Devolvimos el dinero a tu medio de pago. Tu banco puede tardar unos días en mostrarlo.' }
  }
})

function pay() {
  const o = order.value
  if (!o?.payableOrderId) return
  saveLastOrder({
    orderId: o.payableOrderId,
    orderNumber: o.number,
    subtotalCents: o.subtotalCents,
    shippingCents: o.shippingCents,
    totalCents: o.totalCents,
    email: orderEmail.value,
  })
  // Full page load: the payment page has its own security policy
  return navigateTo('/pedido/pagar', { external: true })
}
</script>

<template>
  <div>
    <PageHeader
      title="Seguimiento de pedido"
      description="Consulta en qué va tu compra. No necesitas una cuenta."
      :breadcrumbs="[{ label: 'Inicio', to: '/' }, { label: 'Seguimiento de pedido' }]"
    />

    <div class="container-ranti py-10 grid gap-8 items-start lg:grid-cols-[360px_1fr]">
      <section
        aria-labelledby="form-title"
        class="rounded-2xl border border-default bg-card p-6"
      >
        <h2
          id="form-title"
          class="text-lg font-bold"
        >
          Busca tu pedido
        </h2>
        <UForm
          :schema="orderTrackingSchema"
          :state="state"
          class="mt-4 space-y-4"
          @submit="onSubmit"
        >
          <UFormField
            label="Número de pedido"
            name="number"
            help="Está en el correo de confirmación."
            required
          >
            <UInput
              v-model="state.number"
              inputmode="numeric"
              autocomplete="off"
              placeholder="1024"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Correo"
            name="email"
            help="El que usaste al comprar."
            required
          >
            <UInput
              v-model="state.email"
              type="email"
              autocomplete="email"
              class="w-full"
            />
          </UFormField>
          <UButton
            type="submit"
            block
            icon="i-lucide-search"
            label="Ver estado"
            :loading="loading"
          />
        </UForm>
        <div role="alert">
          <UAlert
            v-if="error"
            class="mt-4"
            color="error"
            variant="soft"
            icon="i-lucide-circle-x"
            title="No pudimos mostrar tu pedido"
            :description="error"
          />
        </div>
      </section>

      <section
        v-if="order && status && notice"
        aria-labelledby="order-title"
        class="min-w-0 space-y-6"
      >
        <div class="flex flex-wrap items-center gap-3">
          <h2
            id="order-title"
            ref="heading"
            tabindex="-1"
            class="text-2xl font-extrabold outline-none"
          >
            Pedido {{ formatOrderNumber(order.number) }}
          </h2>
          <UBadge
            :color="status.color"
            :icon="status.icon"
            :label="status.label"
            variant="subtle"
          />
        </div>

        <ol
          v-if="steps"
          class="grid gap-4 sm:grid-cols-4"
        >
          <li
            v-for="step in steps"
            :key="step.status"
            :aria-current="step.current ? 'step' : undefined"
            class="flex items-center gap-3 border-l-4 pl-3 sm:flex-col sm:items-start sm:gap-2 sm:border-l-0 sm:border-t-4 sm:pl-0 sm:pt-3"
            :class="step.done ? 'border-primary' : 'border-default'"
          >
            <UIcon
              :name="step.icon"
              class="size-6 shrink-0"
              :class="step.done ? 'text-primary' : 'text-dimmed'"
              aria-hidden="true"
            />
            <div>
              <p
                class="text-sm"
                :class="step.done ? 'font-semibold' : 'text-muted'"
              >
                {{ step.label }}
                <span
                  v-if="!step.done"
                  class="sr-only"
                >(pendiente)</span>
              </p>
              <p
                v-if="step.date"
                class="text-xs text-muted"
              >
                {{ formatDate(step.date) }}
              </p>
            </div>
          </li>
        </ol>

        <UAlert
          variant="soft"
          :color="notice.color"
          :icon="notice.icon"
          :title="notice.title"
          :description="notice.description"
        />
        <UButton
          v-if="order.payableOrderId"
          icon="i-lucide-lock"
          label="Pagar ahora"
          @click="pay"
        />

        <div class="grid gap-6 items-start xl:grid-cols-[1fr_320px]">
          <div class="rounded-lg border border-default p-5">
            <h3 class="font-semibold text-lg">
              Productos
            </h3>
            <ul class="mt-3 divide-y divide-default text-sm">
              <li
                v-for="(item, i) in order.items"
                :key="i"
                class="flex justify-between gap-4 py-3"
              >
                <span>
                  {{ item.name }}
                  <span class="block text-muted">{{ item.quantity }} × {{ formatPEN(item.unitPriceCents) }}</span>
                </span>
                <span class="whitespace-nowrap">{{ formatPEN(item.unitPriceCents * item.quantity) }}</span>
              </li>
            </ul>
          </div>
          <OrderSummary
            :subtotal-cents="order.subtotalCents"
            :shipping-cents="order.shippingCents"
            placed
          />
        </div>
      </section>
    </div>
  </div>
</template>
