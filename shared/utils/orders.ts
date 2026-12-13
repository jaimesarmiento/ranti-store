import type { Tables } from '../types/database'

export type OrderStatus = Tables<'orders'>['status']

type BadgeColor = 'warning' | 'info' | 'primary' | 'success' | 'neutral' | 'error'

export const ORDER_STATUS: Record<OrderStatus, { label: string, color: BadgeColor, icon: string }> = {
  pending: { label: 'Pendiente de pago', color: 'warning', icon: 'i-lucide-clock' },
  paid: { label: 'Pagado', color: 'info', icon: 'i-lucide-credit-card' },
  shipped: { label: 'Enviado', color: 'primary', icon: 'i-lucide-truck' },
  delivered: { label: 'Entregado', color: 'success', icon: 'i-lucide-package-check' },
  cancelled: { label: 'Cancelado', color: 'neutral', icon: 'i-lucide-x-circle' },
  refunded: { label: 'Reembolsado', color: 'error', icon: 'i-lucide-undo-2' },
}

export const ORDER_STATUSES = Object.keys(ORDER_STATUS) as OrderStatus[]

/** Orders that still need someone to act on them. */
export const OPEN_ORDER_STATUSES: OrderStatus[] = ['pending', 'paid']

// Same rules as public.order_status_allowed() in the database, which has the last word
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled', 'refunded'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
}

/** The store charged this order and still has the money. */
export function hasOnlinePayment(order: Pick<Tables<'orders'>, 'payment_provider' | 'payment_state'>): boolean {
  return order.payment_provider === 'mercadopago' && order.payment_state === 'approved'
}

/**
 * Statuses an order can move to from its current one. An order paid online is
 * refunded, never just cancelled.
 */
export function nextOrderStatuses(status: OrderStatus, paidOnline = false): OrderStatus[] {
  return paidOnline ? TRANSITIONS[status].filter(s => s !== 'cancelled') : TRANSITIONS[status]
}

/** Button text for moving an order to a status. */
export const ORDER_ACTION_LABEL: Record<OrderStatus, string> = {
  pending: '',
  paid: 'Confirmar pago',
  shipped: 'Marcar como enviado',
  delivered: 'Marcar como entregado',
  cancelled: 'Cancelar pedido',
  refunded: 'Registrar reembolso',
}

/** "#1024" */
export function formatOrderNumber(number: number): string {
  return `#${number}`
}

/**
 * Percentage change between two periods, rounded. null when there is no
 * previous value to compare with.
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return Math.round(((current - previous) / previous) * 100)
}
