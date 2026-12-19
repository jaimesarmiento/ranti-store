<script setup lang="ts">
// Cloudflare Turnstile (CAPTCHA). Supabase Auth checks the login token when
// "Captcha protection" is enabled; the server checks the assistant's one.
// Without a site key nothing is rendered.

interface Turnstile {
  render: (el: HTMLElement, options: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window { turnstile?: Turnstile }
}

const token = defineModel<string>({ default: '' })
/** True when the widget cannot run (bad key, blocked script, network). */
const failed = defineModel<boolean>('failed', { default: false })

// The login widget by default; the shopping assistant has its own
const props = defineProps<{ siteKey?: string }>()
const siteKey = props.siteKey ?? useRuntimeConfig().public.turnstileSiteKey as string
const container = useTemplateRef<HTMLDivElement>('container')
let widgetId: string | undefined

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let scriptPromise: Promise<Turnstile> | undefined

function loadScript(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile not available'))
    script.onerror = () => {
      scriptPromise = undefined
      reject(new Error('Turnstile could not load'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

onMounted(async () => {
  if (!siteKey || !container.value) return
  try {
    const turnstile = await loadScript()
    widgetId = turnstile.render(container.value, {
      'sitekey': siteKey,
      'language': 'es',
      'theme': 'light',
      'size': 'flexible',
      'callback': (value: string) => {
        failed.value = false
        token.value = value
      },
      'expired-callback': () => { token.value = '' },
      'error-callback': () => {
        token.value = ''
        failed.value = true
      },
    })
  }
  catch {
    failed.value = true
  }
})

onBeforeUnmount(() => {
  if (widgetId) window.turnstile?.remove(widgetId)
})

/** Tokens are single-use: call after every attempt. */
function reset() {
  token.value = ''
  if (widgetId) window.turnstile?.reset(widgetId)
}

defineExpose({ reset })
</script>

<template>
  <div
    v-if="siteKey"
    class="space-y-1"
  >
    <div
      ref="container"
      class="min-h-[65px]"
    />
    <p
      v-if="failed"
      class="text-sm text-error"
      role="alert"
    >
      <slot name="failed">
        No pudimos cargar la verificación anti-robots. Recarga la página; si sigue fallando, intenta ingresar igual.
      </slot>
    </p>
  </div>
</template>
