<script setup lang="ts">
import { listActiveBanners, listBrands, listProducts } from '~/services/catalog'

const client = useSupabaseClient()
const img = useResponsiveImage()
// No await: the header already loaded the categories (same key, same payload)
const { data: categories } = useCategories()

const { data, error } = await useAsyncData('home-page', async () => {
  const [banners, products, brands] = await Promise.all([
    listActiveBanners(client),
    listProducts(client, { limit: 40 }),
    listBrands(client),
  ])
  return { banners, products, brands }
})

// Responding with a 503 (instead of an empty page) keeps the SWR cache from storing
// a home page without data: if Supabase fails, the last good version keeps being served.
throwIfUnavailable(error)

const heroBanners = computed(() => data.value?.banners.filter(b => b.placement === 'hero') ?? [])
const promoBanners = computed(() => data.value?.banners.filter(b => b.placement === 'promo').slice(0, 2) ?? [])
const products = computed(() => data.value?.products ?? [])
const deals = computed(() => products.value.filter(p => discountPercent(p.price_cents, p.compare_at_cents) > 0))

// Tabs per category (only those with products)
const tabs = computed(() => categories.value
  .filter(c => products.value.some(p => p.category?.slug === c.slug))
  .map(c => ({ label: c.name, value: c.slug })))
const activeTab = ref<string | number>()
const tabProducts = computed(() => {
  const slug = activeTab.value ?? tabs.value[0]?.value
  return products.value.filter(p => p.category?.slug === slug)
})

useSeoMeta({
  title: 'Tecnología en Perú',
  description: 'Laptops, celulares, audio y accesorios con envío a todo el Perú. Paga con tarjeta o Yape.',
})

useSchemaOrg([defineWebSite({ name: 'Ranti Store' }), defineWebPage()])
</script>

<template>
  <div class="space-y-14 pt-6">
    <!-- Hero + promotions -->
    <section
      class="container-ranti space-y-4"
      aria-label="Promociones"
    >
      <HomeHeroBanner
        v-if="heroBanners.length"
        :banners="heroBanners"
      />
      <h1
        v-else
        class="text-4xl font-extrabold"
      >
        Tecnología que te acompaña
      </h1>

      <div class="grid gap-4 md:grid-cols-3">
        <HomePromoCard
          v-for="(banner, i) in promoBanners"
          :key="banner.id"
          :banner="banner"
          :variant="i === 0 ? 'cyan' : 'blue'"
        />
        <HomeNewsletterCard />
      </div>
    </section>

    <!-- Categories -->
    <section
      class="container-ranti"
      aria-labelledby="cats-title"
    >
      <HomeSectionHeading
        id="cats-title"
        title="Compra por categoría"
        :link="{ label: 'Ver todo', to: '/productos' }"
      />
      <ul class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <li
          v-for="c in categories"
          :key="c.id"
        >
          <NuxtLink
            :to="`/productos?categoria=${c.slug}`"
            class="group flex flex-col items-center gap-3 rounded-2xl bg-surface p-4 text-center transition hover:shadow-md hover:-translate-y-0.5"
          >
            <span class="size-28 md:size-36 overflow-hidden rounded-xl bg-card">
              <img
                v-if="c.image_url"
                v-bind="img(c.image_url, 144, '(min-width: 768px) 144px, 112px')"
                alt=""
                width="400"
                height="400"
                loading="lazy"
                class="size-full object-cover transition duration-300 group-hover:scale-105"
              >
            </span>
            <span class="font-semibold text-highlighted">{{ c.name }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- Weekly deals -->
    <section
      v-if="deals.length"
      class="bg-surface py-12"
      aria-labelledby="deals-title"
    >
      <div class="container-ranti">
        <HomeProductRail
          :products="deals"
          label="Ofertas de la semana"
          title="Ofertas de la semana"
          heading-id="deals-title"
          icon="i-lucide-flame"
          :link="{ label: 'Ver todas', to: '/productos?ofertas=1' }"
        >
          <template #extra>
            <HomeCountdown />
          </template>
        </HomeProductRail>
      </div>
    </section>

    <!-- Products by category -->
    <section
      v-if="tabs.length"
      class="container-ranti"
      aria-labelledby="tabs-title"
    >
      <HomeSectionHeading
        id="tabs-title"
        title="Lo más buscado"
        icon="i-lucide-sparkles"
      />
      <HomeProductRail
        :key="String(activeTab)"
        :products="tabProducts"
        label="Productos de la categoría seleccionada"
      >
        <!-- Tabs on the left, carousel arrows on the right -->
        <template #extra>
          <UTabs
            v-model="activeTab"
            :items="tabs"
            :content="false"
            color="primary"
            variant="pill"
            class="max-w-full"
            :ui="{ list: 'bg-surface max-sm:overflow-x-auto max-sm:[scrollbar-width:none]', trigger: 'shrink-0 px-2 sm:px-4' }"
          />
        </template>
      </HomeProductRail>
    </section>

    <!-- Brands -->
    <section
      v-if="data?.brands?.length"
      class="container-ranti"
      aria-labelledby="brands-title"
    >
      <div class="flex items-center gap-4 mb-6">
        <span class="flex-1 border-t border-default" />
        <h2
          id="brands-title"
          class="text-xl font-bold text-highlighted"
        >
          Solo marcas originales
        </h2>
        <span class="flex-1 border-t border-default" />
      </div>
      <ul class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <li
          v-for="b in data.brands"
          :key="b.id"
        >
          <NuxtLink
            :to="`/productos?marca=${b.slug}`"
            class="flex h-20 items-center justify-center rounded-xl border border-default bg-card text-xl font-extrabold tracking-tight text-muted transition hover:text-primary hover:border-primary/40"
          >
            {{ b.name }}
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- More for you -->
    <section
      v-if="products.length"
      class="container-ranti"
      aria-labelledby="more-title"
    >
      <HomeSectionHeading
        id="more-title"
        title="Más para ti"
        :link="{ label: 'Ver catálogo', to: '/productos' }"
      >
        <template #extra>
          <span class="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">Precios bajos</span>
        </template>
      </HomeSectionHeading>
      <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <li
          v-for="p in products.slice(0, 8)"
          :key="p.id"
        >
          <ProductCard
            :product="p"
            compact
          />
        </li>
      </ul>
    </section>
  </div>
</template>
