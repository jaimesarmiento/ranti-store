<script setup lang="ts">
import { FetchError } from 'ofetch'
import { ASSISTANT_MAX_CHARS, ASSISTANT_MAX_TURNS, type AssistantMessage, type AssistantReply } from '~~/shared/utils/assistant'

// Shopping assistant: floating button + chat. On desktop it is a small window
// above the button and the store stays usable; on phones it is a sheet that
// covers most of the screen. The conversation and the ticket live in
// sessionStorage, so they last while the tab is open.

interface ChatEntry {
  role: 'user' | 'assistant'
  content: string
  reply?: AssistantReply
}

const STORAGE_KEY = 'ranti-assistant'
const SUGGESTIONS = ['¿Cuánto cuesta el envío a mi ciudad?', 'Busco audífonos con cancelación de ruido', '¿Puedo pagar con Yape?']
const NOTICES: Record<NonNullable<AssistantReply['reason']>, string> = {
  off: '',
  store_limit: 'El asistente con IA ya respondió todo lo que podía por hoy. Te muestro lo que encontré en la tienda.',
  visitor_limit: 'Ya usaste tus respuestas con IA de hoy. Te muestro lo que encontré en la tienda.',
  error: 'El asistente con IA no pudo responder ahora. Te muestro lo que encontré en la tienda.',
}

const config = useRuntimeConfig().public
const siteKey = config.assistantTurnstileSiteKey as string
const whatsapp = Boolean(config.whatsappNumber)

const open = ref(false)
const desktop = ref(false)
const ticket = ref('')
const ai = ref(true)
const entries = ref<ChatEntry[]>([])
const draft = ref('')
const sending = ref(false)
const opening = ref(false)
const error = ref('')
const captchaToken = ref('')
const captchaFailed = ref(false)
const list = useTemplateRef<HTMLElement>('list')
const input = useTemplateRef<{ textareaRef?: HTMLTextAreaElement }>('input')

const userTurns = computed(() => entries.value.filter(e => e.role === 'user').length)
const finished = computed(() => userTurns.value >= ASSISTANT_MAX_TURNS)
const remaining = computed(() => [...entries.value].reverse().find(e => e.reply?.remaining !== undefined)?.reply?.remaining)

onMounted(() => {
  const query = window.matchMedia('(min-width: 640px)')
  const update = () => {
    desktop.value = query.matches
  }
  update()
  query.addEventListener('change', update)
  onScopeDispose(() => query.removeEventListener('change', update), true)

  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as { ticket: string, ai: boolean, entries: ChatEntry[] } | null
    if (saved) {
      ticket.value = saved.ticket
      ai.value = saved.ai
      entries.value = saved.entries
    }
  }
  catch { /* corrupted: start over */ }
})
watch([ticket, ai, entries], () => {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ticket: ticket.value, ai: ai.value, entries: entries.value }))
}, { deep: true })

async function startSession(token = '') {
  opening.value = true
  error.value = ''
  try {
    const session = await $fetch<{ ticket: string, ai: boolean }>('/api/asistente/sesion', { method: 'POST', body: { token } })
    ticket.value = session.ticket
    ai.value = session.ai
    await nextTick()
    input.value?.textareaRef?.focus()
  }
  catch (e) {
    error.value = (e instanceof FetchError && e.data?.message) || 'No pudimos abrir el asistente. Revisa tu conexión.'
  }
  finally {
    opening.value = false
  }
}

// Without a site key (local development) there is nothing to solve
watch(open, (value) => {
  if (value && !ticket.value && !siteKey && !opening.value) startSession()
})
watch(captchaToken, (token) => {
  if (token && !ticket.value) startSession(token)
})

const contentProps = {
  // On desktop the store stays usable: clicking it does not close the chat
  onInteractOutside: (event: Event) => {
    if (desktop.value) event.preventDefault()
  },
  // Ready to type. Not on phones, where the keyboard would cover the chat
  onOpenAutoFocus: (event: Event) => {
    const textarea = input.value?.textareaRef
    if (!desktop.value || !textarea) return
    event.preventDefault()
    textarea.focus()
  },
}

// Opening the chat again shows the last message
watch(list, el => el?.scrollTo({ top: el.scrollHeight }))

/** Links open behind the window; on phones the sheet would hide the page. */
function onLink() {
  if (!desktop.value) open.value = false
}

async function scrollToEnd() {
  await nextTick()
  list.value?.scrollTo({ top: list.value.scrollHeight, behavior: 'smooth' })
}

async function send(text = draft.value) {
  const content = text.trim()
  if (!content || sending.value || finished.value) return
  entries.value.push({ role: 'user', content })
  draft.value = ''
  error.value = ''
  sending.value = true
  scrollToEnd()
  try {
    const messages: AssistantMessage[] = entries.value.map(e => ({ role: e.role, content: e.content }))
    const reply = await $fetch<AssistantReply>('/api/asistente/mensaje', { method: 'POST', body: { ticket: ticket.value, messages } })
    entries.value.push({ role: 'assistant', content: reply.answer, reply })
  }
  catch (e) {
    // The question goes back to the box so it can be sent again
    entries.value.pop()
    draft.value = content
    if (e instanceof FetchError && e.statusCode === 401) ticket.value = ''
    error.value = (e instanceof FetchError && e.data?.message) || 'No pudimos enviar tu mensaje. Revisa tu conexión.'
  }
  finally {
    sending.value = false
    await scrollToEnd()
    // A clicked suggestion is gone and leaves the focus nowhere
    if (document.activeElement === document.body) (desktop.value ? input.value?.textareaRef : list.value)?.focus()
  }
}

function restart() {
  entries.value = []
  error.value = ''
  nextTick(() => input.value?.textareaRef?.focus())
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    send()
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Asistente de compras"
    description="Te ayuda a elegir productos y resuelve dudas sobre envíos y pagos."
    fullscreen
    :modal="!desktop"
    :overlay="!desktop"
    :content="contentProps"
    :close="{ size: 'lg' }"
    :ui="{
      content: [
        whatsapp ? '[--chat-bottom:calc(8.75rem+var(--compare-bar-height,0px))]' : '[--chat-bottom:calc(5rem+var(--compare-bar-height,0px))]',
        'top-10 overflow-hidden rounded-t-2xl shadow-2xl ring ring-default',
        'data-[state=open]:animate-[slide-in-from-bottom_200ms_ease-out] data-[state=closed]:animate-[slide-out-to-bottom_200ms_ease-in]',
        'sm:top-auto sm:left-auto sm:right-5 sm:bottom-(--chat-bottom) sm:h-[min(37.5rem,calc(100dvh-var(--chat-bottom)-1rem))] sm:w-100 sm:rounded-2xl sm:origin-bottom-right',
        'sm:data-[state=open]:animate-[chat-in_200ms_ease-out] sm:data-[state=closed]:animate-[chat-out_150ms_ease-in]',
      ].join(' '),
      header: 'gap-1 py-2 pl-4 pr-2 sm:pl-4 sm:pr-2 min-h-14',
      wrapper: 'flex-1',
      title: 'flex items-center gap-2',
      description: 'sr-only',
      close: 'static size-10 justify-center',
      body: 'p-0 sm:p-0 flex flex-col',
      footer: 'flex-col items-stretch gap-2 sm:px-4',
    }"
  >
    <button
      type="button"
      class="fixed right-5 z-40 flex items-center gap-2 rounded-full bg-primary px-4 py-3 font-semibold text-inverted shadow-lg hover:bg-primary-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
      :class="whatsapp ? 'bottom-[calc(5rem+var(--compare-bar-height,0px))]' : 'bottom-[calc(1.25rem+var(--compare-bar-height,0px))]'"
    >
      <UIcon
        :name="open ? 'i-lucide-chevron-down' : 'i-lucide-sparkles'"
        class="size-6"
        aria-hidden="true"
      />
      <span class="hidden sm:inline">Asistente</span>
      <span class="sr-only sm:hidden">Asistente de compras</span>
    </button>

    <template #title>
      <span class="flex size-8 items-center justify-center rounded-full bg-primary text-inverted">
        <UIcon
          name="i-lucide-sparkles"
          class="size-4"
          aria-hidden="true"
        />
      </span>
      Asistente de compras
    </template>

    <template #actions>
      <UButton
        v-if="ticket && entries.length"
        icon="i-lucide-rotate-ccw"
        color="neutral"
        variant="ghost"
        size="lg"
        class="size-10 justify-center"
        aria-label="Empezar otra conversación"
        title="Empezar otra conversación"
        :disabled="sending"
        @click="restart"
      />
    </template>

    <template #body>
      <div
        v-if="!ticket"
        class="space-y-4 p-4"
      >
        <p class="text-sm text-muted">
          Antes de empezar, confirmamos que no eres un robot.
        </p>
        <ClientOnly>
          <TurnstileWidget
            v-if="siteKey"
            v-model="captchaToken"
            v-model:failed="captchaFailed"
            :site-key="siteKey"
          >
            <template #failed>
              No pudimos cargar la verificación. Recarga la página para usar el asistente.
            </template>
          </TurnstileWidget>
        </ClientOnly>
        <p
          v-if="opening"
          class="flex items-center gap-2 text-sm text-muted"
        >
          <UIcon
            name="i-lucide-loader-circle"
            class="size-4 animate-spin"
            aria-hidden="true"
          />
          Abriendo el asistente…
        </p>
      </div>

      <div
        v-else
        ref="list"
        tabindex="-1"
        class="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 outline-none"
      >
        <div
          v-if="!entries.length"
          class="space-y-3"
        >
          <p class="text-sm">
            ¡Hola! ¿Qué estás buscando? Puedes preguntarme por productos, envíos, pagos o cambios.
          </p>
          <div class="flex flex-wrap gap-2">
            <UButton
              v-for="suggestion in SUGGESTIONS"
              :key="suggestion"
              :label="suggestion"
              size="sm"
              color="neutral"
              variant="outline"
              @click="send(suggestion)"
            />
          </div>
        </div>

        <ol
          class="space-y-4"
          aria-live="polite"
          aria-label="Conversación"
        >
          <li
            v-for="(entry, i) in entries"
            :key="i"
            class="flex"
            :class="entry.role === 'user' ? 'justify-end' : 'justify-start'"
          >
            <div
              class="max-w-[85%] space-y-2 rounded-lg px-3 py-2 text-sm"
              :class="entry.role === 'user' ? 'bg-primary text-inverted' : 'bg-elevated'"
            >
              <span class="sr-only">{{ entry.role === 'user' ? 'Tú:' : 'Asistente:' }}</span>
              <p
                v-if="entry.reply?.reason && NOTICES[entry.reply.reason]"
                class="text-xs text-muted"
              >
                {{ NOTICES[entry.reply.reason] }}
              </p>
              <p class="whitespace-pre-line">
                {{ entry.content }}
              </p>
              <ul
                v-if="entry.reply?.products.length"
                class="space-y-1"
              >
                <li
                  v-for="product in entry.reply.products"
                  :key="product.slug"
                >
                  <NuxtLink
                    :to="`/productos/${product.slug}`"
                    class="flex items-center justify-between gap-3 rounded-md border border-default bg-default px-3 py-2 hover:border-primary"
                    @click="onLink"
                  >
                    <span class="font-medium text-primary">{{ product.name }}</span>
                    <span class="shrink-0">{{ formatPEN(product.priceCents) }}</span>
                  </NuxtLink>
                </li>
              </ul>
              <p
                v-if="entry.reply?.mode === 'search'"
                class="text-xs text-muted"
              >
                ¿No resolvió tu duda? Mira las
                <NuxtLink
                  to="/preguntas-frecuentes"
                  class="text-primary underline"
                  @click="onLink"
                >preguntas frecuentes</NuxtLink>
                o <NuxtLink
                  to="/contacto"
                  class="text-primary underline"
                  @click="onLink"
                >escríbenos</NuxtLink>.
              </p>
            </div>
          </li>
          <li
            v-if="sending"
            class="flex items-center gap-2 text-sm text-muted"
          >
            <UIcon
              name="i-lucide-loader-circle"
              class="size-4 animate-spin"
              aria-hidden="true"
            />
            Escribiendo…
          </li>
        </ol>

        <div
          v-if="finished"
          class="space-y-2 text-sm"
        >
          <p class="text-muted">
            Esta conversación llegó a su límite.
          </p>
          <UButton
            label="Empezar otra conversación"
            icon="i-lucide-rotate-ccw"
            size="sm"
            variant="soft"
            @click="restart"
          />
        </div>
      </div>
    </template>

    <template #footer>
      <p
        v-if="error"
        class="text-sm text-error"
        role="alert"
      >
        {{ error }}
      </p>
      <form
        v-if="ticket && !finished"
        class="flex items-end gap-2"
        @submit.prevent="send()"
      >
        <UTextarea
          ref="input"
          v-model="draft"
          :maxlength="ASSISTANT_MAX_CHARS"
          :rows="1"
          autoresize
          :maxrows="4"
          placeholder="Escribe tu pregunta"
          aria-label="Tu pregunta"
          class="flex-1"
          @keydown="onKeydown"
        />
        <UButton
          type="submit"
          icon="i-lucide-send"
          aria-label="Enviar"
          :loading="sending"
          :disabled="!draft.trim()"
        />
      </form>
      <p class="text-xs text-muted">
        <template v-if="ai">
          Respuestas generadas con IA: pueden tener errores.
          <template v-if="remaining !== undefined">
            Te quedan {{ remaining }} hoy.
          </template>
        </template>
        No compartas datos personales en este chat.
      </p>
    </template>
  </UModal>
</template>
