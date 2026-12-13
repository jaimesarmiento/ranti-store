<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { getCustomer } from '~/services/customers'
import type { OrderRow } from '~/services/orders'

definePageMeta({ layout: 'admin', middleware: 'staff', title: 'Ficha del cliente' })

const client = useSupabaseClient()
const id = String(useRoute('admin-clientes-id').params.id)

const { data: customer, error } = await useAsyncData(`admin-customer-${id}`, () => getCustomer(client, id))

if (!error.value && !customer.value) {
  throw createError({ statusCode: 404, statusMessage: 'Cliente no encontrado' })
}

useSeoMeta({ title: () => customer.value?.name ?? 'Cliente' })

const dateFmt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' })
const formatDate = (iso: string) => dateFmt.format(new Date(iso))

const stats = computed(() => {
  const c = customer.value
  if (!c) return []
  return [
    { label: 'Total comprado', value: formatPEN(c.spent_cents) },
    { label: 'Pedidos pagados', value: `${c.paid_orders_count} de ${c.orders_count}` },
    { label: 'Compra promedio', value: c.paid_orders_count ? formatPEN(averageTicketCents(c)) : '—' },
    { label: 'Último pedido', value: formatDate(c.last_order_at) },
  ]
})
const whatsapp = computed(() => whatsappUrl(customer.value?.phone ?? null))

const columns: TableColumn<OrderRow>[] = [
  { accessorKey: 'number', header: 'Pedido' },
  // On phones the date goes under the number, so the status fits
  { accessorKey: 'created_at', header: 'Fecha', meta: { class: { th: 'hidden sm:table-cell', td: 'hidden sm:table-cell' } }, cell: ({ row }) => formatDate(row.original.created_at) },
  { accessorKey: 'total_cents', header: () => h('span', { class: 'block text-right' }, 'Total') },
  { accessorKey: 'status', header: 'Estado' },
]
</script>

<template>
  <div
    v-if="customer"
    class="space-y-6"
  >
    <UButton
      to="/admin/clientes"
      icon="i-lucide-arrow-left"
      label="Todos los clientes"
      color="neutral"
      variant="link"
      class="px-0"
    />

    <div class="space-y-1">
      <div class="flex flex-wrap items-center gap-3">
        <h2 class="text-2xl font-bold text-highlighted">
          {{ customer.name ?? 'Sin nombre' }}
        </h2>
        <UBadge
          v-if="isRecurring(customer)"
          label="Recurrente"
          color="success"
          variant="subtle"
          size="lg"
        />
      </div>
      <p class="text-sm text-muted">
        Cliente desde el {{ formatDate(customer.first_order_at) }}
      </p>
    </div>

    <dl class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="rounded-lg border border-default p-4"
      >
        <dt class="text-sm text-muted">
          {{ stat.label }}
        </dt>
        <dd class="mt-1 text-lg font-semibold tabular-nums text-highlighted">
          {{ stat.value }}
        </dd>
      </div>
    </dl>

    <div class="grid items-start gap-6 lg:grid-cols-3">
      <section
        class="min-w-0 space-y-3 lg:col-span-2"
        aria-labelledby="customer-orders"
      >
        <h3
          id="customer-orders"
          class="font-semibold"
        >
          Pedidos
        </h3>
        <UTable
          :data="customer.orders"
          :columns="columns"
          caption="Pedidos del cliente"
          class="rounded-lg border border-default"
        >
          <template #number-cell="{ row }">
            <NuxtLink
              :to="`/admin/pedidos/${row.original.number}`"
              class="font-medium text-primary hover:underline"
            >
              {{ formatOrderNumber(row.original.number) }}
            </NuxtLink>
            <span class="block text-xs text-muted sm:hidden">{{ formatDate(row.original.created_at) }}</span>
          </template>
          <template #total_cents-cell="{ row }">
            <span class="block text-right font-medium tabular-nums">{{ formatPEN(row.original.total_cents) }}</span>
          </template>
          <template #status-cell="{ row }">
            <UBadge
              :color="ORDER_STATUS[row.original.status].color"
              :icon="ORDER_STATUS[row.original.status].icon"
              :label="ORDER_STATUS[row.original.status].label"
              variant="subtle"
            />
          </template>
        </UTable>
        <p
          v-if="customer.orders.length < customer.orders_count"
          class="text-sm text-muted"
        >
          Se muestran los últimos {{ customer.orders.length }} pedidos.
        </p>
      </section>

      <UCard>
        <template #header>
          <h3 class="font-semibold">
            Contacto
          </h3>
        </template>
        <dl class="space-y-3 text-sm">
          <div>
            <dt class="text-muted">
              Correo
            </dt>
            <dd>
              <a
                :href="`mailto:${customer.email}`"
                class="break-all text-primary hover:underline"
              >{{ customer.email }}</a>
            </dd>
          </div>
          <div v-if="customer.phone">
            <dt class="text-muted">
              Celular
            </dt>
            <dd>{{ customer.phone }}</dd>
          </div>
          <div v-if="customer.departamento">
            <dt class="text-muted">
              Departamento
            </dt>
            <dd>{{ customer.departamento }}</dd>
          </div>
        </dl>
        <UButton
          v-if="whatsapp"
          :to="whatsapp"
          target="_blank"
          icon="i-lucide-message-circle"
          label="Escribir por WhatsApp"
          color="neutral"
          variant="outline"
          block
          class="mt-4"
        />
      </UCard>
    </div>
  </div>

  <UAlert
    v-else-if="error"
    color="error"
    variant="soft"
    title="No se pudo cargar el cliente"
    :description="error.message"
  />
</template>
