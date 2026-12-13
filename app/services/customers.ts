import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~~/shared/types/database'
import type { CustomerFilter, CustomerSort } from '~~/shared/utils/customers'
import type { OrderRow } from './orders'

type Client = SupabaseClient<Database>

export type Customer = Database['public']['Views']['customers']['Row']

export interface CustomerFilters {
  search?: string
  filter?: CustomerFilter
  sort?: CustomerSort
  page?: number
}

export const CUSTOMERS_PAGE_SIZE = 15
const MAX_ORDERS = 50

const SORT_COLUMN = {
  recientes: 'last_order_at',
  compras: 'spent_cents',
  pedidos: 'orders_count',
} as const satisfies Record<CustomerSort, keyof Customer>

export async function listCustomers(client: Client, { search, filter, sort = 'recientes', page = 1 }: CustomerFilters = {}) {
  const from = (Math.max(1, page) - 1) * CUSTOMERS_PAGE_SIZE

  let query = client
    .from('customers')
    .select('*', { count: 'exact' })
    .order(SORT_COLUMN[sort], { ascending: false })
    // Same order on every page when several customers tie
    .order('id')
    .range(from, from + CUSTOMERS_PAGE_SIZE - 1)

  if (filter === 'recurrentes') query = query.gte('paid_orders_count', RECURRING_FROM)
  if (filter === 'sin-compras') query = query.eq('paid_orders_count', 0)

  // Commas and parentheses would break the "or" filter syntax
  const term = search?.replace(/[,()]/g, ' ').trim()
  if (term) query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`)

  const { data, error, count } = await query
  if (error) throw error
  return { customers: data, total: count ?? 0 }
}

/** A customer with their latest orders, or null if there is no such customer. */
export async function getCustomer(client: Client, id: string) {
  const [customer, orders] = await Promise.all([
    client.from('customers').select('*').eq('id', id).maybeSingle(),
    client
      .from('orders')
      .select('id, number, email, customer_name, status, document_type, total_cents, shipping_address, created_at')
      .eq('customer_key', id)
      .order('created_at', { ascending: false })
      .limit(MAX_ORDERS),
  ])
  if (customer.error) throw customer.error
  if (orders.error) throw orders.error
  return customer.data ? { ...customer.data, orders: orders.data as OrderRow[] } : null
}
