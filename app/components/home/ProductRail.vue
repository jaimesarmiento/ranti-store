<script setup lang="ts">
import type { ProductSummary } from '~/services/catalog'

const props = defineProps<{
  products: ProductSummary[]
  /** Accessible name of the carousel */
  label: string
  /** When set, the carousel renders its own title with the arrows next to it */
  title?: string
  headingId?: string
  icon?: string
  link?: { label: string, to: string }
}>()

const carousel = useTemplateRef('carousel')
const canPrev = ref(false)
const canNext = ref(false)

// Arrow state based on the carousel position (Embla)
function sync() {
  const api = carousel.value?.emblaApi
  canPrev.value = !!api?.canScrollPrev()
  canNext.value = !!api?.canScrollNext()
}

onMounted(() => {
  const api = carousel.value?.emblaApi
  if (!api) return
  sync()
  api.on('select', sync).on('reInit', sync).on('resize', sync)
})

watch(() => props.products, () => nextTick(sync))

const prev = () => carousel.value?.emblaApi?.scrollPrev()
const next = () => carousel.value?.emblaApi?.scrollNext()
</script>

<template>
  <div>
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div class="flex min-w-0 max-w-full flex-wrap items-center gap-3">
        <template v-if="title">
          <UIcon
            v-if="icon"
            :name="icon"
            class="size-7 text-primary"
            aria-hidden="true"
          />
          <h2
            :id="headingId"
            class="text-2xl md:text-3xl font-extrabold tracking-tight text-highlighted"
          >
            {{ title }}
          </h2>
        </template>
        <slot name="extra" />
      </div>

      <div class="ml-auto flex items-center gap-3">
        <UButton
          v-if="link"
          :to="link.to"
          variant="link"
          :label="link.label"
          trailing-icon="i-lucide-arrow-right"
        />
        <!-- Custom arrows (Lumera style): next to the title, not over the cards -->
        <div class="flex gap-2">
          <UButton
            icon="i-lucide-chevron-left"
            color="neutral"
            variant="outline"
            class="rounded-full bg-card"
            :disabled="!canPrev"
            :aria-label="`${label}: anteriores`"
            @click="prev"
          />
          <UButton
            icon="i-lucide-chevron-right"
            color="neutral"
            variant="outline"
            class="rounded-full bg-card"
            :disabled="!canNext"
            :aria-label="`${label}: siguientes`"
            @click="next"
          />
        </div>
      </div>
    </div>

    <UCarousel
      ref="carousel"
      v-slot="{ item }"
      :items="products"
      :aria-label="label"
      :ui="{
        root: 'overflow-hidden',
        viewport: 'overflow-visible sm:overflow-hidden',
        container: '-ms-4 py-1',
        item: 'basis-[78%] sm:basis-1/2 md:basis-1/3 lg:basis-1/4 ps-4',
      }"
    >
      <ProductCard :product="item" />
    </UCarousel>
  </div>
</template>
