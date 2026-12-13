<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { CUSTOMERS_PAGE_SIZE, listCustomers, type Customer } from '~/services/customers'

definePageMeta({ layout: 'admin', middleware: 'staff', title: 'Clientes' })
useSeoMeta({ title: 'Clientes' })

const client = useSupabaseClient()
const route = useRoute()
const router = useRouter()

// Filters live in the URL, except the search: it usually is someone's name or email
const filter = computed(() => {
  const value = route.query.filtro
  return typeof value === 'string' && value in CUSTOMER_FILTERS ? value as CustomerFilter : undefined
})
const sort = computed(() => {
  const value = route.query.orden
  return typeof value === 'string' && value in CUSTOMER_SORTS ? value as CustomerSort : 'recientes'
})
const page = computed(() => Math.max(1, Math.floor(Number(route.query.pagina)) || 1))

function setQuery(patch: Record<string, string | undefined>) {
  const query = Object.fromEntries(
    Object.entries({ ...route.query, ...patch }).filter(([, value]) => Boolean(value)),
  )
  return router.replace({ query })
}

const filterItems = [
  { label: 'Todos los clientes', value: 'todos' },
  ...Object.entries(CUSTOMER_FILTERS).map(([value, label]) => ({ value, label })),
]
const filterModel = computed({
  get: () => filter.value ?? 'todos',
  set: value => setQuery({ filtro: value === 'todos' ? undefined : value, pagina: undefined }),
})

const sortItems = Object.entries(CUSTOMER_SORTS).map(([value, label]) => ({ value, label }))
const sortModel = computed({
  get: () => sort.value as string,
  set: value => setQuery({ orden: value === 'recientes' ? undefined : value, pagina: undefined }),
})

const search = ref('')
const appliedSearch = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(async () => {
    await setQuery({ pagina: undefined })
    appliedSearch.value = value.trim()
  }, 300)
})

const { data, status: loading, error } = await useAsyncData(
  'admin-customers',
  () => listCustomers(client, { search: appliedSearch.value, filter: filter.value, sort: sort.value, page: page.value }),
  { watch: [filter, sort, page, appliedSearch] },
)

const dateFmt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' })

// Secondary columns are hidden on narrow screens
const wideOnly = { class: { th: 'hidden xl:table-cell', td: 'hidden xl:table-cell' } }
const right = (label: string) => () => h('span', { class: 'block text-right' }, label)

const columns: TableColumn<Customer>[] = [
  { id: 'customer', header: 'Cliente' },
  { accessorKey: 'departamento', header: 'Departamento', meta: wideOnly, cell: ({ row }) => row.original.departamento ?? '—' },
  { accessorKey: 'orders_count', header: right('Pedidos') },
  { accessorKey: 'spent_cents', header: right('Total comprado') },
  { accessorKey: 'last_order_at', header: 'Último pedido', meta: wideOnly, cell: ({ row }) => dateFmt.format(new Date(row.original.last_order_at)) },
]
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        placeholder="Buscar por nombre, correo o celular"
        aria-label="Buscar clientes"
        class="w-full sm:w-80"
      />
      <USelect
        v-model="filterModel"
        :items="filterItems"
        aria-label="Filtrar clientes"
        class="w-full sm:w-52"
      />
      <USelect
        v-model="sortModel"
        :items="sortItems"
        icon="i-lucide-arrow-down-wide-narrow"
        aria-label="Ordenar clientes"
        class="w-full sm:w-48"
      />
      <p
        class="text-sm text-muted sm:ml-auto"
        aria-live="polite"
      >
        {{ data?.total ?? 0 }} {{ data?.total === 1 ? 'cliente' : 'clientes' }}
      </p>
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      title="No se pudieron cargar los clientes"
      :description="error.message"
    />

    <UTable
      :data="data?.customers ?? []"
      :columns="columns"
      :loading="loading === 'pending'"
      caption="Clientes de la tienda"
      empty="No hay clientes con estos filtros."
      class="rounded-lg border border-default"
    >
      <template #customer-cell="{ row }">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <NuxtLink
              :to="`/admin/clientes/${row.original.id}`"
              class="truncate font-medium text-primary hover:underline"
            >
              {{ row.original.name ?? 'Sin nombre' }}
            </NuxtLink>
            <UBadge
              v-if="isRecurring(row.original)"
              label="Recurrente"
              color="success"
              variant="subtle"
              size="sm"
            />
          </div>
          <p class="truncate text-xs text-muted">
            {{ row.original.email }}
          </p>
        </div>
      </template>
      <template #orders_count-cell="{ row }">
        <span class="block text-right tabular-nums">{{ row.original.orders_count }}</span>
      </template>
      <template #spent_cents-cell="{ row }">
        <span class="block text-right font-medium tabular-nums">{{ formatPEN(row.original.spent_cents) }}</span>
      </template>
    </UTable>

    <div
      v-if="(data?.total ?? 0) > CUSTOMERS_PAGE_SIZE"
      class="flex justify-end"
    >
      <UPagination
        :page="page"
        :total="data?.total ?? 0"
        :items-per-page="CUSTOMERS_PAGE_SIZE"
        @update:page="p => setQuery({ pagina: p > 1 ? String(p) : undefined })"
      />
    </div>
  </div>
</template>
