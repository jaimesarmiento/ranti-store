import { z } from './zod'
import type { OrderStatus } from '../utils/orders'

// Order tracking without an account: the number alone is guessable (they are
// sequential), so the email is what proves the order is yours.
export const orderTrackingSchema = z.object({
  // Accepts "1024", "#1024" and spaces around
  number: z.string().trim().regex(/^#?\s*\d{1,9}$/, 'Ingresa el número de tu pedido, por ejemplo 1024')
    .transform(value => Number(value.replace(/\D/g, ''))),
  email: z.email('Ingresa un correo válido').max(254),
})

/** What a customer sees of their order: no address, document or phone. */
export interface TrackedOrder {
  number: number
  status: OrderStatus
  createdAt: string
  statusChangedAt: string | null
  items: { name: string, quantity: number, unitPriceCents: number }[]
  subtotalCents: number
  shippingCents: number
  totalCents: number
  /** The payment was sent and is not settled yet */
  paymentInReview: boolean
  /** Only when it can still be paid: it is what the payment page needs */
  payableOrderId: string | null
}
