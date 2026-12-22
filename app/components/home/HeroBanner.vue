<script setup lang="ts">
import type { Tables } from '~~/shared/types/database'

defineProps<{ banners: Tables<'banners'>[] }>()
const img = useResponsiveImage()
</script>

<template>
  <UCarousel
    v-slot="{ item, index }"
    :items="banners"
    :arrows="banners.length > 1"
    :dots="banners.length > 1"
    :autoplay="banners.length > 1 ? { delay: 6000 } : false"
    loop
    :ui="{
      // Every slide as tall as the tallest, so the dots stay over the photo
      container: 'items-stretch',
      item: 'basis-full flex',
      dots: 'bottom-4',
      dot: 'bg-white/50 data-[state=active]:bg-white',
      // Phones swipe or use the dots: the arrows covered the text. Outside the banner
      // only where the page has room for them: they made it scroll sideways
      prev: 'max-sm:hidden sm:start-3 min-[1400px]:-start-12',
      next: 'max-sm:hidden sm:end-3 min-[1400px]:-end-12',
    }"
    aria-label="Promociones destacadas"
  >
    <div class="relative w-full overflow-hidden rounded-2xl bg-navy-900 min-h-[320px] md:min-h-[420px] flex items-center">
      <img
        v-if="item.image_url"
        v-bind="img(item.image_url, 1280, '(min-width: 1280px) 1280px, 100vw')"
        :alt="item.image_alt ?? ''"
        width="1600"
        height="800"
        :loading="index === 0 ? 'eager' : 'lazy'"
        :fetchpriority="index === 0 ? 'high' : undefined"
        class="absolute inset-0 size-full object-cover"
      >
      <!-- Gradient so the text always has enough contrast over the photo -->
      <div class="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-900/75 to-transparent" />

      <div class="relative px-6 py-12 sm:px-14 max-w-xl text-white">
        <span
          v-if="item.eyebrow"
          class="inline-block rounded-full border border-white/40 bg-white/10 px-3 py-1 text-sm font-semibold"
        >
          {{ item.eyebrow }}
        </span>
        <component
          :is="index === 0 ? 'h1' : 'h2'"
          class="mt-4 text-4xl md:text-6xl font-extrabold tracking-tight"
        >
          {{ item.title }}
        </component>
        <p
          v-if="item.subtitle"
          class="mt-4 text-lg md:text-xl text-white/90"
        >
          {{ item.subtitle }}
        </p>
        <UButton
          v-if="item.link"
          :to="item.link"
          size="xl"
          color="neutral"
          variant="solid"
          class="mt-8 bg-white text-navy-950 hover:bg-white/90"
          label="Comprar ahora"
          trailing-icon="i-lucide-arrow-right"
        />
      </div>
    </div>
  </UCarousel>
</template>
