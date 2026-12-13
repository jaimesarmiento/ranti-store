/** Paid orders from which a customer counts as recurring. */
export const RECURRING_FROM = 2

export const CUSTOMER_FILTERS = {
  'recurrentes': 'Recurrentes',
  'sin-compras': 'Sin compras pagadas',
} as const
export type CustomerFilter = keyof typeof CUSTOMER_FILTERS

export const CUSTOMER_SORTS = {
  recientes: 'Último pedido',
  compras: 'Mayor total',
  pedidos: 'Más pedidos',
} as const
export type CustomerSort = keyof typeof CUSTOMER_SORTS

export function isRecurring(customer: { paid_orders_count: number }): boolean {
  return customer.paid_orders_count >= RECURRING_FROM
}

/** Average of the paid orders, 0 when there are none. */
export function averageTicketCents(customer: { spent_cents: number, paid_orders_count: number }): number {
  return customer.paid_orders_count ? Math.round(customer.spent_cents / customer.paid_orders_count) : 0
}

/** "987654321" → "https://wa.me/51987654321"; null when it is not a Peruvian mobile. */
export function whatsappUrl(phone: string | null): string | null {
  return phone && /^9\d{8}$/.test(phone) ? `https://wa.me/51${phone}` : null
}
