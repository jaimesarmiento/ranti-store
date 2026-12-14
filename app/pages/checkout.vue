<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { FetchError } from 'ofetch'
import { getCartProducts } from '~/services/shipping'
import { useCartStore } from '~/stores/cart'
import { checkoutSchema, type CheckoutData, type CheckoutResult } from '~~/shared/schemas/checkout'
import { DEPARTAMENTOS } from '~~/shared/utils/shipping'
import { districtsOf, provincesOf } from '~~/shared/utils/ubigeo'

const cart = useCartStore()
const toast = useToast()
const user = useSupabaseUser()
const paymentsEnabled = !!useRuntimeConfig().public.mercadopagoPublicKey

useSeoMeta({ title: 'Finalizar compra', robots: 'noindex' })

const state = reactive({
  email: user.value?.email ?? '',
  fullName: '',
  phone: '',
  documentType: 'boleta' as 'boleta' | 'factura',
  documentNumber: '',
  businessName: '',
  departamento: undefined as (typeof DEPARTAMENTOS)[number] | undefined,
  provincia: undefined as string | undefined,
  distrito: undefined as string | undefined,
  direccion: '',
  referencia: '',
})

const isFactura = computed(() => state.documentType === 'factura')

const provinces = computed(() => provincesOf(state.departamento))
const districts = computed(() => districtsOf(state.departamento, state.provincia))

// A new department or province clears what depended on it. When there is only
// one choice (Callao), it is already made.
watch(() => state.departamento, () => {
  state.provincia = provinces.value.length === 1 ? provinces.value[0] : undefined
})
watch(() => [state.departamento, state.provincia], () => {
  state.distrito = districts.value.length === 1 ? districts.value[0] : undefined
})

// Rates, prices and weights are read again on every visit: the cart may be
// days old and the rates may come from a cached page
const client = useSupabaseClient()
const { data: rates, refresh: refreshRates } = await useShippingRates()
const weightById = ref(new Map<number, number>())

async function refreshAmounts() {
  const [products] = await Promise.all([
    getCartProducts(client, cart.items.map(i => i.productId)).catch(() => []),
    refreshRates(),
  ])
  cart.syncPrices(products)
  weightById.value = new Map(products.map(p => [p.id, p.weight_grams]))
}
onMounted(() => {
  if (!cart.isEmpty) refreshAmounts()
})

/** null while some weight is unknown */
const weightGrams = computed(() => cart.items.reduce<number | null>((sum, i) => {
  const weight = weightById.value.get(i.productId)
  return sum === null || weight === undefined ? null : sum + weight * i.quantity
}, 0))
const shipping = computed(() => rates.value && shippingCost(rates.value, {
  subtotalCents: cart.subtotalCents,
  weightGrams: weightGrams.value,
  departamento: state.departamento,
}))
const shippingNote = computed(() => {
  const zone = rates.value && shippingZoneOf(rates.value, state.departamento)
  if (!zone) return undefined
  const weight = weightGrams.value ? ` · Peso: ${formatWeight(weightGrams.value)}` : ''
  return `Llega a ${state.departamento} en ${formatDeliveryDays(zone)}${weight}`
})
const submitting = ref(false)

const documentOptions = [
  { label: 'Boleta (DNI)', value: 'boleta' },
  { label: 'Factura (RUC)', value: 'factura' },
]

// What gets validated and sent: form data + cart items
const formData = computed(() => ({
  ...state,
  businessName: isFactura.value ? state.businessName : undefined,
  referencia: state.referencia || undefined,
  items: cart.items.map(i => ({ productId: i.productId, quantity: i.quantity })),
  expectedShippingCents: shipping.value ?? undefined,
}))

async function onSubmit(_event: FormSubmitEvent<CheckoutData>) {
  submitting.value = true
  try {
    const result = await $fetch<CheckoutResult>('/api/checkout', { method: 'POST', body: formData.value })
    saveLastOrder({ ...result, email: state.email, dni: isFactura.value ? undefined : state.documentNumber })
    cart.clear()
    // Full page load: the payment page has its own security policy
    if (paymentsEnabled) await navigateTo('/pedido/pagar', { external: true })
    else await navigateTo('/pedido/confirmado')
  }
  catch (error) {
    const message = error instanceof FetchError ? error.data?.message : undefined
    if (error instanceof FetchError && error.data?.data?.code === 'shipping_changed') await refreshAmounts()
    toast.add({
      title: 'No pudimos registrar tu pedido',
      description: message ?? 'Revisa tu conexión e inténtalo de nuevo.',
      color: 'error',
    })
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader
      title="Finalizar compra"
      :breadcrumbs="[{ label: 'Inicio', to: '/' }, { label: 'Carrito', to: '/carrito' }, { label: 'Checkout' }]"
    />
    <div class="container-ranti py-8">
      <ClientOnly>
        <div
          v-if="cart.isEmpty"
          class="space-y-4"
        >
          <p class="text-muted">
            Tu carrito está vacío.
          </p>
          <UButton
            to="/productos"
            label="Ver productos"
          />
        </div>

        <UForm
          v-else
          :schema="checkoutSchema"
          :state="formData"
          class="grid lg:grid-cols-[1fr_360px] gap-8 items-start"
          @submit="onSubmit"
        >
          <div class="space-y-8">
            <fieldset class="space-y-4">
              <legend class="font-semibold text-lg mb-2">
                Datos de contacto
              </legend>
              <div class="grid sm:grid-cols-2 gap-4">
                <UFormField
                  label="Correo"
                  name="email"
                  required
                >
                  <UInput
                    v-model="state.email"
                    type="email"
                    autocomplete="email"
                    class="w-full"
                  />
                </UFormField>
                <UFormField
                  label="Celular"
                  name="phone"
                  required
                  hint="9 dígitos"
                >
                  <UInput
                    v-model="state.phone"
                    type="tel"
                    inputmode="numeric"
                    autocomplete="tel-national"
                    maxlength="9"
                    class="w-full"
                  />
                </UFormField>
                <UFormField
                  label="Nombre completo"
                  name="fullName"
                  required
                  class="sm:col-span-2"
                >
                  <UInput
                    v-model="state.fullName"
                    autocomplete="name"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </fieldset>

            <fieldset class="space-y-4">
              <legend class="font-semibold text-lg mb-2">
                Comprobante
              </legend>
              <URadioGroup
                v-model="state.documentType"
                :items="documentOptions"
                orientation="horizontal"
                legend="Tipo de comprobante"
              />
              <div class="grid sm:grid-cols-2 gap-4">
                <UFormField
                  :label="isFactura ? 'RUC' : 'DNI'"
                  name="documentNumber"
                  required
                >
                  <UInput
                    v-model="state.documentNumber"
                    inputmode="numeric"
                    :maxlength="isFactura ? 11 : 8"
                    class="w-full"
                  />
                </UFormField>
                <UFormField
                  v-if="isFactura"
                  label="Razón social"
                  name="businessName"
                  required
                >
                  <UInput
                    v-model="state.businessName"
                    autocomplete="organization"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </fieldset>

            <fieldset class="space-y-4">
              <legend class="font-semibold text-lg mb-2">
                Dirección de envío
              </legend>
              <div class="grid sm:grid-cols-3 gap-4">
                <UFormField
                  label="Departamento"
                  name="departamento"
                  required
                >
                  <USelect
                    v-model="state.departamento"
                    :items="[...DEPARTAMENTOS]"
                    placeholder="Elige"
                    autocomplete="address-level1"
                    class="w-full"
                  />
                </UFormField>
                <!-- Searchable: the trigger is a button, so its name also says what is chosen -->
                <UFormField
                  label="Provincia"
                  name="provincia"
                  required
                >
                  <USelectMenu
                    v-model="state.provincia"
                    :aria-label="`Provincia: ${state.provincia ?? 'sin elegir'}`"
                    :items="provinces"
                    :disabled="!state.departamento"
                    :placeholder="state.departamento ? 'Elige' : 'Primero el departamento'"
                    :search-input="{ placeholder: 'Buscar' }"
                    class="w-full"
                  />
                </UFormField>
                <UFormField
                  label="Distrito"
                  name="distrito"
                  required
                >
                  <USelectMenu
                    v-model="state.distrito"
                    :aria-label="`Distrito: ${state.distrito ?? 'sin elegir'}`"
                    :items="districts"
                    :disabled="!state.provincia"
                    :placeholder="state.provincia ? 'Elige' : 'Primero la provincia'"
                    :search-input="{ placeholder: 'Buscar' }"
                    class="w-full"
                  />
                </UFormField>
                <UFormField
                  label="Dirección"
                  name="direccion"
                  required
                  class="sm:col-span-2"
                >
                  <UInput
                    v-model="state.direccion"
                    autocomplete="street-address"
                    placeholder="Av., calle, número, dpto."
                    class="w-full"
                  />
                </UFormField>
                <UFormField
                  label="Referencia"
                  name="referencia"
                >
                  <UInput
                    v-model="state.referencia"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </fieldset>
          </div>

          <OrderSummary
            :subtotal-cents="cart.subtotalCents"
            :shipping-cents="shipping"
            :shipping-note="shippingNote"
            :free-from-cents="rates?.freeFromCents"
          >
            <ul
              class="text-sm space-y-1 border-t border-default pt-3"
              aria-label="Productos"
            >
              <li
                v-for="item in cart.items"
                :key="item.productId"
                class="flex justify-between gap-2"
              >
                <span>{{ item.quantity }} × {{ item.name }}</span>
                <span>{{ formatPEN(item.priceCents * item.quantity) }}</span>
              </li>
            </ul>
            <UButton
              type="submit"
              block
              size="lg"
              :loading="submitting"
              :label="paymentsEnabled ? 'Continuar al pago' : 'Confirmar pedido'"
              icon="i-lucide-lock"
            />
            <p
              v-if="paymentsEnabled"
              class="text-xs text-muted"
            >
              En el siguiente paso pagas con tarjeta o Yape.
            </p>
          </OrderSummary>
        </UForm>
      </ClientOnly>
    </div>
  </div>
</template>
