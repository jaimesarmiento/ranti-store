<script setup lang="ts">
import { deleteZone, setDepartmentZone, setFreeShipping } from '~/services/shipping'
import { freeShippingSchema } from '~~/shared/schemas/shipping'

definePageMeta({ layout: 'admin', middleware: 'staff', title: 'Envíos' })
useSeoMeta({ title: 'Envíos' })

const client = useSupabaseClient()
const toast = useToast()
const { isReadOnly } = useStaff()

const { data: rates, error, refresh } = await useAsyncData('admin-shipping', () => getShippingRates(client))

const busy = ref('')

async function run(key: string, action: () => Promise<void>, success: string): Promise<boolean> {
  busy.value = key
  try {
    await action()
    toast.add({ title: success, color: 'success', icon: 'i-lucide-check' })
    await refresh()
    return true
  }
  catch (e) {
    toast.add({ title: 'No se pudo guardar', description: (e as Error).message, color: 'error' })
    return false
  }
  finally {
    busy.value = ''
  }
}

// --- Free shipping --------------------------------------------------------
const free = reactive({ enabled: true, from: 500 })
watch(rates, (value) => {
  if (!value) return
  free.enabled = value.freeFromCents !== null
  if (value.freeFromCents !== null) free.from = value.freeFromCents / 100
}, { immediate: true })

function saveFree() {
  run('free', () => setFreeShipping(client, free.enabled ? Math.round(free.from * 100) : null), 'Envío gratis actualizado')
}

// --- Zones ----------------------------------------------------------------
const EXAMPLE_KILOS = [1, 3, 5]
const editing = ref<{ zone?: ShippingZone } | null>(null)
const deleting = ref<ShippingZone | null>(null)

async function onSaved() {
  editing.value = null
  await refresh()
}

async function confirmDelete() {
  const zone = deleting.value
  if (zone && await run('delete', () => deleteZone(client, zone.id), 'Zona eliminada')) deleting.value = null
}

// --- Departments ----------------------------------------------------------
const zoneItems = computed(() => rates.value?.zones.map(z => ({ label: z.name, value: z.id })) ?? [])

function zoneIdOf(department: string) {
  return rates.value ? shippingZoneOf(rates.value, department)?.id : undefined
}

function moveDepartment(department: string, zoneId: number) {
  if (zoneId === zoneIdOf(department)) return
  const zone = rates.value?.zones.find(z => z.id === zoneId)
  run(department, () => setDepartmentZone(client, department, zoneId), `${department} pasó a ${zone?.name}`)
}
</script>

<template>
  <div class="space-y-6">
    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      title="No se pudieron cargar las tarifas"
      :description="error.message"
    />

    <template v-if="rates">
      <section aria-labelledby="zones-title">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="zones-title"
              class="font-semibold text-highlighted"
            >
              Zonas y tarifas
            </h2>
            <p class="text-sm text-muted">
              Cada envío paga la tarifa base de su zona más los kilos adicionales. Los cambios se aplican a los pedidos nuevos.
            </p>
          </div>
          <UButton
            label="Nueva zona"
            icon="i-lucide-plus"
            :disabled="isReadOnly"
            @click="editing = {}"
          />
        </div>

        <ul class="mt-4 grid gap-4 md:grid-cols-2">
          <li
            v-for="zone in rates.zones"
            :key="zone.id"
            class="flex flex-col rounded-lg border border-default bg-default p-5"
          >
            <div class="flex items-start justify-between gap-3">
              <div>
                <h3 class="font-semibold text-highlighted">
                  {{ zone.name }}
                </h3>
                <p class="text-sm text-muted">
                  {{ formatDeliveryDays(zone) }}
                </p>
              </div>
              <div class="flex gap-1">
                <UButton
                  icon="i-lucide-pencil"
                  color="neutral"
                  variant="ghost"
                  :aria-label="`Editar ${zone.name}`"
                  @click="editing = { zone }"
                />
                <UButton
                  icon="i-lucide-trash-2"
                  color="error"
                  variant="ghost"
                  :disabled="isReadOnly || zone.departamentos.length > 0"
                  :title="zone.departamentos.length ? 'Primero pasa sus departamentos a otra zona' : undefined"
                  :aria-label="`Eliminar ${zone.name}`"
                  @click="deleting = zone"
                />
              </div>
            </div>
            <p class="mt-3">
              <span class="text-2xl font-bold text-highlighted">{{ formatPEN(zone.baseCents) }}</span>
              <span class="text-sm text-muted"> + {{ formatPEN(zone.extraKgCents) }} por kilo adicional</span>
            </p>
            <dl class="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div
                v-for="kilos in EXAMPLE_KILOS"
                :key="kilos"
                class="rounded-md bg-elevated px-3 py-2"
              >
                <dt class="text-muted">
                  {{ kilos }} kg
                </dt>
                <dd class="font-medium tabular-nums">
                  {{ formatPEN(zoneRateCents(zone, kilos * 1000)) }}
                </dd>
              </div>
            </dl>
            <p class="mt-3 text-sm text-muted">
              {{ zone.departamentos.join(', ') || 'Sin departamentos: todavía no se usa.' }}
            </p>
          </li>
        </ul>
      </section>

      <div class="grid items-start gap-6 lg:grid-cols-3">
        <UCard class="lg:col-span-2">
          <template #header>
            <h2 class="font-semibold text-highlighted">
              Departamentos
            </h2>
            <p class="text-sm text-muted">
              Elige la zona de cada uno. Se guarda al cambiarla.
            </p>
          </template>
          <ul class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <li
              v-for="department in DEPARTAMENTOS"
              :key="department"
              class="flex items-center justify-between gap-3 text-sm"
            >
              <span>{{ department }}</span>
              <USelect
                :model-value="zoneIdOf(department)"
                :items="zoneItems"
                :aria-label="`Zona de ${department}`"
                :disabled="isReadOnly || busy !== ''"
                :loading="busy === department"
                class="w-44"
                @update:model-value="value => moveDepartment(department, Number(value))"
              />
            </li>
          </ul>
        </UCard>

        <UCard>
          <template #header>
            <h2 class="font-semibold text-highlighted">
              Envío gratis
            </h2>
          </template>
          <UForm
            :schema="freeShippingSchema"
            :state="free"
            :disabled="isReadOnly"
            class="space-y-4"
            @submit="saveFree"
          >
            <UFormField name="enabled">
              <USwitch
                v-model="free.enabled"
                label="Ofrecer envío gratis"
                description="A todo el Perú, sin importar el peso."
              />
            </UFormField>
            <UFormField
              v-if="free.enabled"
              label="Desde (S/)"
              name="from"
              required
            >
              <UInputNumber
                v-model="free.from"
                :min="1"
                :step="0.01"
                :format-options="{ minimumFractionDigits: 2, maximumFractionDigits: 2 }"
                locale="es-PE"
                class="w-full"
              />
            </UFormField>
            <p class="text-sm text-muted">
              La tienda puede tardar hasta 10 minutos en mostrar el nuevo monto. Si lo mencionas en un
              <NuxtLink
                to="/admin/contenido/banners"
                class="text-primary underline"
              >banner</NuxtLink>
              o en una
              <NuxtLink
                to="/admin/contenido/preguntas"
                class="text-primary underline"
              >pregunta frecuente</NuxtLink>, cámbialo también ahí.
            </p>
            <UButton
              type="submit"
              label="Guardar"
              icon="i-lucide-save"
              :loading="busy === 'free'"
              :disabled="isReadOnly"
            />
          </UForm>
        </UCard>
      </div>
    </template>

    <UModal
      :open="editing !== null"
      :title="editing?.zone ? `Editar ${editing.zone.name}` : 'Nueva zona'"
      @update:open="value => { if (!value) editing = null }"
    >
      <template #body>
        <AdminShippingZoneForm
          v-if="editing"
          :zone="editing.zone"
          @saved="onSaved"
          @cancel="editing = null"
        />
      </template>
    </UModal>

    <UModal
      :open="deleting !== null"
      title="Eliminar zona"
      :description="deleting ? `«${deleting.name}» se borrará. No se puede deshacer.` : ''"
      @update:open="value => { if (!value) deleting = null }"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Volver"
            color="neutral"
            variant="outline"
            @click="deleting = null"
          />
          <UButton
            label="Eliminar"
            color="error"
            :loading="busy === 'delete'"
            @click="confirmDelete"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
