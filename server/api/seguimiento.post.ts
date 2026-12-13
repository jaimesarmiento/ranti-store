import { serverSupabaseServiceRole } from '#supabase/server'
import { orderTrackingSchema, type TrackedOrder } from '~~/shared/schemas/order-tracking'
import type { Database } from '~~/shared/types/database'
import { isPayable, isPaymentInReview } from '~~/shared/utils/order-tracking'

// Order status for customers without an account. POST keeps the email out of
// URLs and logs; api-guard.ts limits the attempts per IP.
export default defineEventHandler(async (event): Promise<TrackedOrder> => {
  const parsed = await readValidatedBody(event, body => orderTrackingSchema.safeParse(body))
  if (!parsed.success) throw createError({ statusCode: 422, message: 'Revisa el número de pedido y el correo' })
  const input = parsed.data

  setResponseHeader(event, 'Cache-Control', 'no-store')

  const { data: order, error } = await serverSupabaseServiceRole<Database>(event)
    .from('orders')
    .select('id, number, email, status, created_at, status_changed_at, subtotal_cents, shipping_cents, total_cents, payment_state, payment_attempts, payment_started_at, items:order_items(product_name, quantity, unit_price_cents)')
    .eq('number', input.number)
    .maybeSingle()

  if (error) {
    console.error('[seguimiento]', error)
    throw createError({ statusCode: 503, message: 'Servicio no disponible. Inténtalo de nuevo en unos minutos.' })
  }
  // Same answer for both cases: it must not reveal which orders exist
  if (!order || order.email.toLowerCase() !== input.email.toLowerCase()) {
    throw createError({ statusCode: 404, message: 'No encontramos un pedido con ese número y correo. Revisa que sean los de tu correo de confirmación.' })
  }

  const paymentsEnabled = !!useRuntimeConfig(event).mercadopagoAccessToken
  return {
    number: order.number,
    status: order.status,
    createdAt: order.created_at,
    statusChangedAt: order.status_changed_at,
    items: order.items.map(i => ({ name: i.product_name, quantity: i.quantity, unitPriceCents: i.unit_price_cents })),
    subtotalCents: order.subtotal_cents,
    shippingCents: order.shipping_cents,
    totalCents: order.total_cents,
    paymentInReview: isPaymentInReview(order),
    payableOrderId: paymentsEnabled && isPayable(order) ? order.id : null,
  }
})
