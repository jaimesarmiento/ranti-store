import type { Tables } from '../types/database'
import type { OrderStatus } from './orders'
import { MAX_PAYMENT_ATTEMPTS, PAYMENT_LOCK_MS } from './payments'

type PaymentFields = Pick<Tables<'orders'>, 'status' | 'payment_state' | 'payment_attempts' | 'payment_started_at'>

/** A payment was sent and its result is still unknown. */
export function isPaymentInReview(order: PaymentFields, now = Date.now()): boolean {
  if (order.status !== 'pending') return false
  if (order.payment_state === 'in_review') return true
  const startedAt = order.payment_started_at ? Date.parse(order.payment_started_at) : 0
  return order.payment_state === 'processing' && now - startedAt < PAYMENT_LOCK_MS
}

/** Same conditions as server/api/pagos.post.ts, which has the last word. */
export function isPayable(order: PaymentFields, now = Date.now()): boolean {
  return order.status === 'pending'
    && order.payment_state !== 'approved'
    && !isPaymentInReview(order, now)
    && order.payment_attempts < MAX_PAYMENT_ATTEMPTS
}

const STEPS: { status: OrderStatus, label: string, icon: string }[] = [
  { status: 'pending', label: 'Pedido registrado', icon: 'i-lucide-clipboard-check' },
  { status: 'paid', label: 'Pago confirmado', icon: 'i-lucide-credit-card' },
  { status: 'shipped', label: 'En camino', icon: 'i-lucide-truck' },
  { status: 'delivered', label: 'Entregado', icon: 'i-lucide-package-check' },
]

/**
 * Steps of an order with the ones already reached, or null when it was
 * cancelled or refunded. Only the first and the current step have a known date.
 */
export function trackingSteps(order: { status: OrderStatus, createdAt: string, statusChangedAt: string | null }) {
  const current = STEPS.findIndex(s => s.status === order.status)
  if (current === -1) return null
  return STEPS.map((step, i) => ({
    ...step,
    done: i <= current,
    current: i === current,
    date: i === 0 ? order.createdAt : i === current ? order.statusChangedAt : null,
  }))
}
