<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { countLowStock } from '~/services/analytics'
import { countInbox } from '~/services/inbox'
import { countOpenOrders } from '~/services/orders'

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const route = useRoute()
const { isReadOnly } = useStaff()

// Signs out after 30 min without activity or 8 h after signing in
useAdminSessionGuard()

// Orders waiting for payment confirmation or shipping
const { data: openOrders } = await useAsyncData('admin-open-orders', () => countOpenOrders(supabase), {
  default: () => 0,
  watch: [() => route.path],
})

// New contact messages and unanswered complaints (overdue ones in red)
const { data: inbox } = await useAsyncData('admin-inbox-counts', () => countInbox(supabase), {
  default: () => ({ newMessages: 0, openComplaints: 0, overdueComplaints: 0 }),
  watch: [() => route.path],
})

// Published products that are low or sold out (red when any is sold out)
const { data: lowStock } = await useAsyncData('admin-low-stock-count', () => countLowStock(supabase), {
  default: () => ({ low: 0, out: 0 }),
  watch: [() => route.path],
})

const links = computed<NavigationMenuItem[][]>(() => [
  [
    { label: 'Dashboard', icon: 'i-lucide-chart-line', to: '/admin', exact: true },
    {
      label: 'Pedidos',
      icon: 'i-lucide-receipt',
      to: '/admin/pedidos',
      badge: openOrders.value ? { label: String(openOrders.value), color: 'warning', variant: 'soft' } : undefined,
    },
    { label: 'Clientes', icon: 'i-lucide-users', to: '/admin/clientes' },
    {
      label: 'Productos',
      icon: 'i-lucide-package',
      to: '/admin/productos',
      badge: lowStock.value.low
        ? { label: String(lowStock.value.low), color: lowStock.value.out ? 'error' : 'warning', variant: 'soft' }
        : undefined,
    },
    { label: 'Envíos', icon: 'i-lucide-truck', to: '/admin/envios' },
    { label: 'Banners', icon: 'i-lucide-gallery-horizontal', to: '/admin/contenido/banners' },
    { label: 'Preguntas frecuentes', icon: 'i-lucide-circle-help', to: '/admin/contenido/preguntas' },
    { label: 'Asistente', icon: 'i-lucide-sparkles', to: '/admin/asistente' },
  ],
  [
    {
      label: 'Mensajes',
      icon: 'i-lucide-inbox',
      to: '/admin/mensajes',
      badge: inbox.value.newMessages ? { label: String(inbox.value.newMessages), color: 'info', variant: 'soft' } : undefined,
    },
    {
      label: 'Reclamos',
      icon: 'i-lucide-book-open-text',
      to: '/admin/reclamos',
      badge: inbox.value.openComplaints
        ? { label: String(inbox.value.openComplaints), color: inbox.value.overdueComplaints ? 'error' : 'warning', variant: 'soft' }
        : undefined,
    },
  ],
])

const title = computed(() => String(route.meta.title ?? 'Panel'))

async function logout() {
  await supabase.auth.signOut()
  await navigateTo('/')
}
</script>

<template>
  <UDashboardGroup unit="rem">
    <a
      href="#contenido"
      class="skip-link"
    >Saltar al contenido</a>

    <UDashboardSidebar
      collapsible
      :ui="{ footer: 'border-t border-default' }"
      :menu="{ title: 'Menú del panel' }"
    >
      <template #header="{ collapsed }">
        <NuxtLink
          to="/admin"
          class="flex items-center gap-2 px-1"
          aria-label="Ranti Admin, ir al dashboard"
        >
          <RantiLogo v-if="!collapsed" />
          <span
            v-else
            class="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-white"
            aria-hidden="true"
          >R</span>
          <UBadge
            v-if="!collapsed"
            label="Admin"
            variant="subtle"
            size="sm"
          />
        </NuxtLink>
      </template>

      <template #default="{ collapsed }">
        <nav aria-label="Panel de administración">
          <UNavigationMenu
            v-for="(group, i) in links"
            :key="i"
            :items="group"
            :collapsed="collapsed"
            orientation="vertical"
            tooltip
            :class="i > 0 ? 'mt-4 border-t border-default pt-4' : ''"
          />
        </nav>
      </template>

      <template #footer="{ collapsed }">
        <div class="w-full space-y-1">
          <UButton
            to="/"
            target="_blank"
            icon="i-lucide-store"
            :label="collapsed ? undefined : 'Ver tienda'"
            :aria-label="collapsed ? 'Ver tienda' : undefined"
            color="neutral"
            variant="ghost"
            block
            :class="collapsed ? '' : 'justify-start'"
          />
          <UButton
            icon="i-lucide-log-out"
            :label="collapsed ? undefined : 'Cerrar sesión'"
            :aria-label="collapsed ? 'Cerrar sesión' : undefined"
            color="neutral"
            variant="ghost"
            block
            :class="collapsed ? '' : 'justify-start'"
            @click="logout"
          />
        </div>
      </template>
    </UDashboardSidebar>

    <UDashboardPanel id="admin">
      <template #header>
        <UDashboardNavbar
          :title="title"
          :as="{ title: 'h1' }"
        >
          <template #right>
            <UColorModeButton />
            <UTooltip
              v-if="user?.email"
              :text="user.email"
            >
              <UAvatar
                :alt="user.email"
                size="sm"
              />
            </UTooltip>
          </template>
        </UDashboardNavbar>
        <div
          v-if="isReadOnly"
          class="border-b border-default bg-warning/10 px-4 py-2 text-sm text-highlighted sm:px-6"
          role="note"
        >
          <UIcon
            name="i-lucide-eye"
            class="mr-1 size-4 align-[-3px] text-warning"
            aria-hidden="true"
          />
          Cuenta demo: puedes ver todo el panel, pero los cambios están desactivados.
        </div>
      </template>

      <template #body>
        <main
          id="contenido"
          tabindex="-1"
          class="space-y-6 outline-none"
        >
          <slot />
        </main>
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>
