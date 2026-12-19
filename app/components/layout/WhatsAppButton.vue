<script setup lang="ts">
const number = useRuntimeConfig().public.whatsappNumber
const message = encodeURIComponent('Hola Ranti Store, quisiera más información.')
</script>

<template>
  <a
    v-if="number"
    :href="`https://wa.me/${number}?text=${message}`"
    target="_blank"
    rel="noopener"
    class="fixed bottom-[calc(1.25rem+var(--compare-bar-height,0px))] right-5 z-40 flex items-center gap-2 rounded-full bg-[#1f8f4e] px-4 py-3 text-white font-semibold shadow-lg hover:bg-[#187a42] focus-visible:outline-3 focus-visible:outline-offset-2"
  >
    <UIcon
      name="i-lucide-message-circle"
      class="size-6"
      aria-hidden="true"
    />
    <span class="hidden sm:inline">Escríbenos</span>
    <span class="sm:hidden sr-only">Escríbenos por WhatsApp</span>
  </a>
</template>
