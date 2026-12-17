<script setup lang="ts">
import { getAssistantStatus, setAssistantLimit } from '~/services/assistant'
import { ASSISTANT_HARD_MAX, ASSISTANT_PER_VISITOR } from '~~/shared/utils/assistant'

definePageMeta({ layout: 'admin', middleware: 'staff', title: 'Asistente' })
useSeoMeta({ title: 'Asistente' })

const client = useSupabaseClient()
const toast = useToast()
const { isReadOnly } = useStaff()

const { data: status, error, refresh } = await useAsyncData('admin-assistant', () => getAssistantStatus(client))

const limit = ref(ASSISTANT_HARD_MAX)
watch(status, (value) => {
  if (value) limit.value = value.dailyLimit
}, { immediate: true })

const saving = ref(false)
async function save() {
  saving.value = true
  try {
    await setAssistantLimit(client, limit.value)
    toast.add({ title: 'Tope diario actualizado', color: 'success', icon: 'i-lucide-check' })
    await refresh()
  }
  catch (e) {
    toast.add({ title: 'No se pudo guardar', description: (e as Error).message, color: 'error' })
  }
  finally {
    saving.value = false
  }
}

const usedPercent = computed(() => status.value?.dailyLimit
  ? Math.min(100, Math.round(status.value.answersToday / status.value.dailyLimit * 100))
  : 100)
</script>

<template>
  <div class="space-y-6">
    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      title="No se pudo cargar el asistente"
      :description="error.message"
    />

    <div
      v-if="status"
      class="grid items-start gap-6 lg:grid-cols-2"
    >
      <UCard>
        <template #header>
          <h2 class="font-semibold text-highlighted">
            Respuestas con IA hoy
          </h2>
          <p class="text-sm text-muted">
            Se reinicia a medianoche (hora de Lima).
          </p>
        </template>
        <p class="text-3xl font-bold text-highlighted">
          {{ status.answersToday }}
          <span class="text-base font-normal text-muted">de {{ status.dailyLimit }}</span>
        </p>
        <UProgress
          :model-value="usedPercent"
          :color="usedPercent >= 100 ? 'error' : usedPercent >= 80 ? 'warning' : 'primary'"
          class="mt-3"
          :aria-label="`${usedPercent} % del tope diario usado`"
        />
        <p class="mt-3 text-sm text-muted">
          Al llegar al tope, el chat sigue respondiendo con las preguntas frecuentes y la búsqueda del catálogo, sin IA.
        </p>
      </UCard>

      <UCard>
        <template #header>
          <h2 class="font-semibold text-highlighted">
            Tope diario
          </h2>
        </template>
        <form
          class="space-y-4"
          @submit.prevent="save"
        >
          <UFormField
            label="Respuestas con IA por día"
            :hint="`De 0 a ${ASSISTANT_HARD_MAX}`"
            name="limit"
          >
            <UInputNumber
              v-model="limit"
              :min="0"
              :max="ASSISTANT_HARD_MAX"
              :disabled="isReadOnly"
              locale="es-PE"
              class="w-full"
            />
          </UFormField>
          <p class="text-sm text-muted">
            Cada visitante puede usar hasta {{ ASSISTANT_PER_VISITOR }} al día. Con 0, el chat solo responde sin IA.
            Para cambiar lo que sabe el asistente, edita las
            <NuxtLink
              to="/admin/contenido/preguntas"
              class="text-primary underline"
            >preguntas frecuentes</NuxtLink>
            o los productos.
          </p>
          <UButton
            type="submit"
            label="Guardar"
            :loading="saving"
            :disabled="isReadOnly"
          />
        </form>
      </UCard>
    </div>
  </div>
</template>
