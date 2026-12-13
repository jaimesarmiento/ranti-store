<script setup lang="ts">
const config = useRuntimeConfig()
const { data: categories } = await useCategories()

const freeFrom = useFreeShippingFrom()

const trust = computed(() => [
  { icon: 'i-lucide-truck', title: 'Envío a todo el Perú', text: freeFrom.value ? `Gratis desde ${freeFrom.value}` : 'A los 25 departamentos' },
  { icon: 'i-lucide-headset', title: 'Asesoría experta', text: 'Te ayudamos a elegir' },
  { icon: 'i-lucide-shield-check', title: 'Pago seguro', text: 'Tarjeta o Yape' },
  { icon: 'i-lucide-badge-check', title: 'Garantía oficial', text: '12 meses en todo' },
])

const columns = computed(() => [
  {
    title: 'Categorías',
    links: categories.value.map(c => ({ label: c.name, to: `/productos?categoria=${c.slug}` })),
  },
  {
    title: 'Tienda',
    links: [
      { label: 'Todos los productos', to: '/productos' },
      { label: 'Ofertas', to: '/productos?ofertas=1' },
      { label: 'Carrito', to: '/carrito' },
      { label: 'Nosotros', to: '/nosotros' },
    ],
  },
  {
    title: 'Ayuda',
    links: [
      { label: 'Seguimiento de pedido', to: '/pedido/seguimiento' },
      { label: 'Contacto', to: '/contacto' },
      { label: 'Preguntas frecuentes', to: '/preguntas-frecuentes' },
      { label: 'Libro de Reclamaciones', to: '/libro-de-reclamaciones' },
    ],
  },
  {
    title: 'Administración',
    links: [
      { label: 'Acceso de administrador', to: '/login' },
    ],
  },
])

const payments = ['Visa', 'Mastercard', 'Amex', 'Yape', 'Mercado Pago']
</script>

<template>
  <footer class="mt-16">
    <section
      aria-label="Beneficios"
      class="bg-surface border-y border-default"
    >
      <ul class="container-ranti grid grid-cols-2 lg:grid-cols-4 gap-6 py-8">
        <li
          v-for="item in trust"
          :key="item.title"
          class="flex items-center gap-3"
        >
          <span class="size-12 shrink-0 rounded-full bg-card flex items-center justify-center shadow-sm">
            <UIcon
              :name="item.icon"
              class="size-6 text-primary"
              aria-hidden="true"
            />
          </span>
          <span>
            <span class="block font-semibold text-highlighted">{{ item.title }}</span>
            <span class="block text-sm text-muted">{{ item.text }}</span>
          </span>
        </li>
      </ul>
    </section>

    <div class="container-ranti grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
      <div class="space-y-4">
        <RantiLogo />
        <p class="text-sm text-muted max-w-xs">
          Tecnología original con garantía, precios en soles y envíos a todo el Perú.
        </p>
        <a
          v-if="config.public.whatsappNumber"
          :href="`https://wa.me/${config.public.whatsappNumber}`"
          target="_blank"
          rel="noopener"
          class="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <UIcon
            name="i-lucide-message-circle"
            class="size-5"
            aria-hidden="true"
          />
          Escríbenos por WhatsApp
        </a>
        <NuxtLink
          to="/libro-de-reclamaciones"
          class="flex w-fit items-center gap-3 rounded-xl border border-default bg-card px-4 py-3 hover:border-primary/40"
        >
          <UIcon
            name="i-lucide-book-open-text"
            class="size-7 text-primary"
            aria-hidden="true"
          />
          <span class="leading-tight">
            <span class="block text-sm font-bold">Libro de Reclamaciones</span>
            <span class="block text-xs text-muted">Registra tu reclamo o queja</span>
          </span>
        </NuxtLink>
      </div>

      <nav
        v-for="col in columns"
        :key="col.title"
        :aria-label="col.title"
      >
        <h2 class="font-semibold text-highlighted mb-3">
          {{ col.title }}
        </h2>
        <ul class="space-y-2 text-sm">
          <li
            v-for="link in col.links"
            :key="link.to"
          >
            <NuxtLink
              :to="link.to"
              class="text-muted hover:text-primary"
            >
              {{ link.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </div>

    <div class="bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 text-white">
      <div class="container-ranti py-5 flex flex-col md:flex-row items-center justify-between gap-4 text-sm">
        <p>© {{ new Date().getFullYear() }} Ranti Store · Proyecto de demostración · Precios en soles con IGV</p>
        <ul
          class="flex flex-wrap gap-2"
          aria-label="Medios de pago aceptados"
        >
          <li
            v-for="p in payments"
            :key="p"
            class="rounded bg-white/10 px-2 py-1 text-xs font-semibold"
          >
            {{ p }}
          </li>
        </ul>
      </div>
    </div>
  </footer>
</template>
