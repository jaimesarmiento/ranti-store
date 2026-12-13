<script setup lang="ts">
const user = useSupabaseUser()
const freeFrom = useFreeShippingFrom()

const perks = [
  { icon: 'i-lucide-truck', text: 'Envíos a todo el Perú' },
  { icon: 'i-lucide-headset', text: 'Asesoría por WhatsApp' },
  { icon: 'i-lucide-shield-check', text: 'Compra 100% segura' },
]
</script>

<template>
  <div class="bg-navy-950 text-white text-xs">
    <div class="container-ranti h-9 flex items-center justify-between gap-4">
      <ul class="hidden md:flex items-center gap-6">
        <li
          v-for="perk in perks"
          :key="perk.text"
          class="flex items-center gap-1.5"
        >
          <UIcon
            :name="perk.icon"
            class="size-4"
            aria-hidden="true"
          />
          {{ perk.text }}
        </li>
      </ul>
      <p class="md:hidden">
        {{ freeFrom ? `Envío gratis desde ${freeFrom}` : 'Envíos a todo el Perú' }}
      </p>
      <div class="flex items-center gap-4">
        <span class="hidden sm:inline">S/ PEN · Español</span>
        <NuxtLink
          :to="user ? '/admin' : '/login'"
          class="flex items-center gap-1 hover:underline"
        >
          <UIcon
            name="i-lucide-shield-check"
            class="size-4"
            aria-hidden="true"
          />
          {{ user ? 'Panel admin' : 'Acceso admin' }}
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
