<script setup lang="ts">
import type { DropdownMenuItem, NavigationMenuItem } from '@nuxt/ui'

const route = useRoute()
const config = useRuntimeConfig()
const { data: categories } = await useCategories()

const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
watch(() => route.query.q, q => (search.value = typeof q === 'string' ? q : ''))

function submitSearch() {
  navigateTo({ path: '/productos', query: search.value ? { q: search.value } : {} })
}

// All these links share the /productos path, so the query decides which one is
// current. "partial" keeps it highlighted when sorting or filtering.
const categoryLinks = computed(() => categories.value.map(c => ({
  label: c.name,
  to: `/productos?categoria=${c.slug}`,
  exactQuery: 'partial' as const,
})))

const categoryItems = computed<DropdownMenuItem[]>(() => [
  ...categoryLinks.value,
  { type: 'separator' as const },
  { label: 'Ver todo el catálogo', to: '/productos', icon: 'i-lucide-layout-grid', exactQuery: true },
])

const navItems = computed<NavigationMenuItem[]>(() => [
  { label: 'Inicio', to: '/', icon: 'i-lucide-house' },
  ...categoryLinks.value,
  { label: 'Ofertas', to: '/productos?ofertas=1', icon: 'i-lucide-flame', badge: 'Hot', exactQuery: 'partial' },
])

const mobileOpen = ref(false)
watch(() => route.fullPath, () => (mobileOpen.value = false))
</script>

<template>
  <header class="bg-default border-b border-default">
    <div class="container-ranti py-4 flex items-center gap-4 lg:gap-6">
      <UButton
        class="lg:hidden"
        variant="ghost"
        color="neutral"
        icon="i-lucide-menu"
        aria-label="Abrir menú"
        @click="mobileOpen = true"
      />

      <NuxtLink
        to="/"
        aria-label="Ranti Store, ir al inicio"
      >
        <RantiLogo />
      </NuxtLink>

      <UDropdownMenu
        :items="categoryItems"
        class="hidden lg:flex"
      >
        <UButton
          variant="outline"
          icon="i-lucide-align-left"
          label="Categorías"
          trailing-icon="i-lucide-chevron-down"
        />
      </UDropdownMenu>

      <form
        role="search"
        class="hidden md:flex flex-1 max-w-2xl"
        @submit.prevent="submitSearch"
      >
        <UInput
          v-model="search"
          type="search"
          size="lg"
          icon="i-lucide-search"
          placeholder="¿Qué estás buscando?"
          aria-label="Buscar productos"
          class="flex-1"
          :ui="{ base: 'rounded-e-none bg-elevated' }"
        />
        <UButton
          type="submit"
          size="lg"
          label="Buscar"
          class="rounded-s-none px-6"
        />
      </form>

      <div class="ml-auto flex items-center gap-1 sm:gap-3">
        <a
          v-if="config.public.contactPhone"
          :href="`tel:${config.public.contactPhone}`"
          class="hidden xl:flex items-center gap-2 mr-2"
        >
          <span class="size-10 rounded-full border border-default flex items-center justify-center">
            <UIcon
              name="i-lucide-phone-call"
              class="size-5 text-primary"
              aria-hidden="true"
            />
          </span>
          <span class="leading-tight">
            <span class="block font-semibold">{{ config.public.contactPhone }}</span>
            <span class="block text-xs text-muted">Ventas y soporte</span>
          </span>
        </a>
        <UColorModeButton />
        <FavoritesLink />
        <CartButton />
      </div>
    </div>

    <!-- Mobile search -->
    <form
      role="search"
      class="md:hidden container-ranti pb-3 flex"
      @submit.prevent="submitSearch"
    >
      <UInput
        v-model="search"
        type="search"
        icon="i-lucide-search"
        placeholder="Buscar productos"
        aria-label="Buscar productos"
        class="flex-1"
        :ui="{ base: 'rounded-e-none' }"
      />
      <UButton
        type="submit"
        icon="i-lucide-search"
        aria-label="Buscar"
        class="rounded-s-none"
      />
    </form>

    <nav
      aria-label="Principal"
      class="hidden lg:block border-t border-default"
    >
      <div class="container-ranti">
        <UNavigationMenu
          :items="navItems"
          highlight
          class="-mx-2"
        />
      </div>
    </nav>

    <USlideover
      v-model:open="mobileOpen"
      side="left"
      title="Menú"
    >
      <template #body>
        <UNavigationMenu
          :items="navItems"
          orientation="vertical"
        />
      </template>
    </USlideover>
  </header>
</template>
