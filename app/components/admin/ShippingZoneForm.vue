<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { createZone, updateZone } from '~/services/shipping'
import { emptyZone, fromZone, shippingZoneSchema, toZoneRecord, type ShippingZoneData, type ShippingZoneInput } from '~~/shared/schemas/shipping'

const props = defineProps<{
  /** Zone to edit; without it a new one is created. */
  zone?: ShippingZone
}>()

const emit = defineEmits<{ saved: [], cancel: [] }>()

const client = useSupabaseClient()
const toast = useToast()
const { isReadOnly } = useStaff()

const state = reactive<ShippingZoneInput>(props.zone ? fromZone(props.zone) : emptyZone())
const saving = ref(false)

async function onSubmit(event: FormSubmitEvent<ShippingZoneData>) {
  saving.value = true
  try {
    const record = toZoneRecord(event.data)
    if (props.zone) await updateZone(client, props.zone.id, record)
    else await createZone(client, record)
    toast.add({ title: props.zone ? 'Zona actualizada' : 'Zona creada', color: 'success', icon: 'i-lucide-check' })
    emit('saved')
  }
  catch (e) {
    toast.add({ title: 'No se pudo guardar', description: (e as Error).message, color: 'error' })
  }
  finally {
    saving.value = false
  }
}

const money = { minimumFractionDigits: 2, maximumFractionDigits: 2 }
</script>

<template>
  <UForm
    :schema="shippingZoneSchema"
    :state="state"
    :disabled="isReadOnly"
    class="grid gap-4 sm:grid-cols-2"
    @submit="onSubmit"
  >
    <UFormField
      label="Nombre"
      name="name"
      required
      class="sm:col-span-2"
    >
      <UInput
        v-model="state.name"
        placeholder="Selva"
        class="w-full"
      />
    </UFormField>
    <UFormField
      label="Tarifa base (S/)"
      name="base"
      help="Incluye el primer kilo."
      required
    >
      <UInputNumber
        v-model="state.base"
        :min="0"
        :step="0.01"
        :format-options="money"
        locale="es-PE"
        class="w-full"
      />
    </UFormField>
    <UFormField
      label="Kilo adicional (S/)"
      name="extraKg"
      help="Por cada kilo extra o fracción."
      required
    >
      <UInputNumber
        v-model="state.extraKg"
        :min="0"
        :step="0.01"
        :format-options="money"
        locale="es-PE"
        class="w-full"
      />
    </UFormField>
    <UFormField
      label="Plazo mínimo"
      name="minDays"
      help="Días hábiles."
      required
    >
      <UInputNumber
        v-model="state.minDays"
        :min="1"
        :max="60"
        class="w-full"
      />
    </UFormField>
    <UFormField
      label="Plazo máximo"
      name="maxDays"
      help="Días hábiles."
      required
    >
      <UInputNumber
        v-model="state.maxDays"
        :min="1"
        :max="60"
        class="w-full"
      />
    </UFormField>

    <div class="flex justify-end gap-2 border-t border-default pt-4 sm:col-span-2">
      <UButton
        label="Cancelar"
        color="neutral"
        variant="outline"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        :label="zone ? 'Guardar cambios' : 'Crear zona'"
        icon="i-lucide-save"
        :loading="saving"
        :disabled="isReadOnly"
      />
    </div>
  </UForm>
</template>
