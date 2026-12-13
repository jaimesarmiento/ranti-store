<script setup lang="ts">
import { getProductBySlug, listProducts } from '~/services/catalog'

const client = useSupabaseClient()
const route = useRoute()
const media = useMediaUrl()
const img = useResponsiveImage()
const slug = String(route.params.slug)

const { data: product, error } = await useAsyncData(
  `product-${slug}`,
  () => getProductBySlug(client, slug),
)

throwIfUnavailable(error)
if (!product.value) {
  throw createError({ statusCode: 404, statusMessage: 'Producto no encontrado' })
}

const p = product.value
const discount = discountPercent(p.price_cents, p.compare_at_cents)
const savings = p.compare_at_cents ? p.compare_at_cents - p.price_cents : 0
const igv = splitIGV(p.price_cents)
const specs = Object.entries((p.specs ?? {}) as Record<string, string>)
const images = p.images.map(path => media(path)!).filter(Boolean)
const activeImage = ref(0)

// Related products: same category (without blocking the page if they fail)
const { data: related } = await useAsyncData(`related-${slug}`, () =>
  p.category
    ? listProducts(client, { category: p.category.slug, excludeId: p.id, limit: 8 }).catch(() => [])
    : Promise.resolve([]),
)

const freeFrom = useFreeShippingFrom()
const perks = computed(() => [
  { icon: 'i-lucide-truck', text: freeFrom.value ? `Envío a todo el Perú (gratis desde ${freeFrom.value})` : 'Envío a todo el Perú' },
  { icon: 'i-lucide-badge-check', text: 'Garantía oficial de 12 meses' },
  { icon: 'i-lucide-rotate-ccw', text: 'Cambios y devoluciones en 7 días' },
  { icon: 'i-lucide-smartphone', text: 'Paga con tarjeta o Yape' },
])

useSeoMeta({
  title: p.name,
  description: p.description ?? `${p.name} en Ranti Store`,
  ogType: 'website',
  ogImage: images[0],
})

// Structured data: price, availability and brand in Google results
useSchemaOrg([
  defineProduct({
    name: p.name,
    description: p.description ?? undefined,
    image: images.length ? images : undefined,
    sku: String(p.id),
    brand: p.brand ? { '@type': 'Brand', 'name': p.brand.name } : undefined,
    offers: {
      price: (p.price_cents / 100).toFixed(2),
      priceCurrency: 'PEN',
      availability: p.stock > 0 ? 'InStock' : 'OutOfStock',
    },
  }),
  defineBreadcrumb({
    itemListElement: [
      { name: 'Inicio', item: '/' },
      { name: 'Productos', item: '/productos' },
      ...(p.category ? [{ name: p.category.name, item: `/productos?categoria=${p.category.slug}` }] : []),
      { name: p.name },
    ],
  }),
])
</script>

<template>
  <div>
    <div class="bg-surface border-b border-default">
      <nav
        aria-label="Migas de pan"
        class="container-ranti py-4"
      >
        <ol class="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          <li class="flex items-center gap-1.5">
            <NuxtLink
              to="/"
              class="hover:text-primary"
            >Inicio</NuxtLink>
            <UIcon
              name="i-lucide-chevron-right"
              class="size-4"
              aria-hidden="true"
            />
          </li>
          <li
            v-if="p.category"
            class="flex items-center gap-1.5"
          >
            <NuxtLink
              :to="`/productos?categoria=${p.category.slug}`"
              class="hover:text-primary"
            >
              {{ p.category.name }}
            </NuxtLink>
            <UIcon
              name="i-lucide-chevron-right"
              class="size-4"
              aria-hidden="true"
            />
          </li>
          <li
            aria-current="page"
            class="font-medium text-highlighted"
          >
            {{ p.name }}
          </li>
        </ol>
      </nav>
    </div>

    <article class="container-ranti py-8 space-y-14">
      <div class="grid gap-10 lg:grid-cols-2">
        <!-- Gallery -->
        <div class="space-y-3">
          <div class="relative aspect-square overflow-hidden rounded-2xl bg-surface">
            <img
              v-if="images.length"
              v-bind="img(images[activeImage], 600, '(min-width: 1024px) 600px, 100vw')"
              :alt="`${p.name}, imagen ${activeImage + 1} de ${images.length}`"
              width="800"
              height="800"
              fetchpriority="high"
              class="size-full object-cover"
            >
            <div
              v-else
              class="size-full flex items-center justify-center"
            >
              <UIcon
                name="i-lucide-cpu"
                class="size-32 text-dimmed"
                aria-hidden="true"
              />
            </div>
            <span
              v-if="discount"
              class="absolute left-4 top-4 rounded-full bg-deal px-3 py-1 text-sm font-bold text-white"
            >-{{ discount }}%</span>
          </div>
          <ul
            v-if="images.length > 1"
            class="flex gap-3"
            aria-label="Imágenes del producto"
          >
            <li
              v-for="(src, i) in images"
              :key="src"
            >
              <button
                type="button"
                class="size-20 overflow-hidden rounded-lg border-2 transition"
                :class="i === activeImage ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'"
                :aria-label="`Ver imagen ${i + 1}`"
                :aria-pressed="i === activeImage"
                @click="activeImage = i"
              >
                <img
                  v-bind="img(src, 80, '80px')"
                  alt=""
                  width="80"
                  height="80"
                  class="size-full object-cover"
                >
              </button>
            </li>
          </ul>
        </div>

        <!-- Product info -->
        <div class="space-y-5">
          <div>
            <NuxtLink
              v-if="p.brand"
              :to="`/productos?marca=${p.brand.slug}`"
              class="text-sm font-semibold uppercase tracking-wide text-primary hover:underline"
            >
              {{ p.brand.name }}
            </NuxtLink>
            <h1 class="mt-1 text-3xl md:text-4xl font-extrabold tracking-tight text-highlighted">
              {{ p.name }}
            </h1>
            <p class="mt-1 text-sm text-muted">
              SKU: RNT-{{ String(p.id).padStart(5, '0') }}
            </p>
          </div>

          <p class="text-muted">
            {{ p.description }}
          </p>

          <div class="rounded-2xl bg-surface p-5 space-y-2">
            <div class="flex flex-wrap items-baseline gap-3">
              <p class="text-4xl font-extrabold text-highlighted">
                {{ formatPEN(p.price_cents) }}
              </p>
              <p
                v-if="discount"
                class="text-lg text-muted line-through"
              >
                <span class="sr-only">Precio anterior:</span>
                {{ formatPEN(p.compare_at_cents!) }}
              </p>
            </div>
            <p
              v-if="savings"
              class="font-semibold text-error"
            >
              Ahorras {{ formatPEN(savings) }}
            </p>
            <p class="text-sm text-muted">
              Incluye IGV ({{ formatPEN(igv.igvCents) }})
            </p>
            <p
              class="flex items-center gap-2 text-sm font-medium"
              :class="p.stock > 0 ? 'text-success' : 'text-error'"
            >
              <UIcon
                :name="p.stock > 0 ? 'i-lucide-circle-check' : 'i-lucide-circle-x'"
                class="size-4"
                aria-hidden="true"
              />
              {{ p.stock > 0 ? (p.stock <= 5 ? `¡Solo quedan ${p.stock}!` : 'En stock, listo para enviar') : 'Agotado' }}
            </p>
          </div>

          <AddToCart
            v-if="p.stock > 0"
            :product="p"
          />
          <BackInStockForm
            v-else
            :product-id="p.id"
            :product-name="p.name"
          />
          <div class="flex flex-wrap gap-2">
            <FavoriteButton :product="p" />
            <CompareButton :product="p" />
          </div>

          <ul class="grid sm:grid-cols-2 gap-3">
            <li
              v-for="perk in perks"
              :key="perk.text"
              class="flex items-center gap-3 rounded-xl border border-default p-3 text-sm"
            >
              <UIcon
                :name="perk.icon"
                class="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              {{ perk.text }}
            </li>
          </ul>
        </div>
      </div>

      <section
        v-if="specs.length"
        aria-labelledby="specs-title"
      >
        <h2
          id="specs-title"
          class="text-2xl font-extrabold mb-4"
        >
          Especificaciones técnicas
        </h2>
        <table class="w-full text-sm rounded-2xl overflow-hidden border border-default">
          <caption class="sr-only">
            Especificaciones técnicas de {{ p.name }}
          </caption>
          <tbody>
            <tr
              v-for="([key, value], i) in specs"
              :key="key"
              :class="i % 2 === 0 ? 'bg-surface' : 'bg-default'"
            >
              <th
                scope="row"
                class="w-1/3 p-4 text-left font-semibold"
              >
                {{ key }}
              </th>
              <td class="p-4">
                {{ value }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section
        v-if="related?.length"
        aria-labelledby="related-title"
      >
        <HomeProductRail
          :products="related"
          label="Productos relacionados"
          title="También te puede interesar"
          heading-id="related-title"
        />
      </section>
    </article>
  </div>
</template>
