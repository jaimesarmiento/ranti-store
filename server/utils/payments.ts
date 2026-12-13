import type { H3Event } from 'h3'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~~/shared/types/database'
import { paymentStateOf, type MercadoPagoOrder, type SettledState } from '~~/shared/utils/payments'

export type SettleOutcome = SettledState | 'out_of_stock'

/**
 * Applies the result of a Mercado Pago order to ours. Called with the answer of
 * the charge and again by the webhook, in any order and any number of times:
 * only the call that moves the order from "pending" has side effects.
 */
export async function settlePayment(
  event: H3Event,
  db: SupabaseClient<Database>,
  orderId: string,
  payment: MercadoPagoOrder,
): Promise<SettleOutcome> {
  const state = paymentStateOf(payment)
  const reference = { payment_provider: 'mercadopago', payment_reference: payment.id }

  if (state === 'refunded') {
    const { data: refunded, error } = await db.from('orders')
      .update({ status: 'refunded', payment_state: 'refunded' })
      .eq('id', orderId)
      .eq('payment_reference', payment.id)
      .in('status', ['paid', 'shipped', 'delivered'])
      .select('number, email, customer_name, total_cents')
    if (error) throw error
    const order = refunded[0]
    if (order) {
      inBackground(event, () => sendEmail(event, order.email, paymentRefundedEmail({
        number: order.number,
        customerName: order.customer_name,
        totalCents: order.total_cents,
      }, storeInfo(event))))
    }
    return state
  }

  if (state !== 'approved') {
    const { error } = await db.from('orders')
      .update({ ...reference, payment_state: state })
      .eq('id', orderId)
      .eq('status', 'pending')
    if (error) throw error
    return state
  }

  // The database trigger takes the stock in this same update
  const { data: paid, error } = await db.from('orders')
    .update({ ...reference, status: 'paid', payment_state: 'approved' })
    .eq('id', orderId)
    .eq('status', 'pending')
    .select('number, email, customer_name, total_cents')

  if (error?.code === 'P0001') {
    // Sold out between the check and the charge: give the money back
    await refundMercadoPagoOrder(event, payment.id)
    const { error: cancelError } = await db.from('orders')
      .update({ ...reference, status: 'cancelled', payment_state: 'refunded' })
      .eq('id', orderId)
      .eq('status', 'pending')
    if (cancelError) throw cancelError
    return 'out_of_stock'
  }
  if (error) throw error

  const order = paid[0]
  if (order) {
    inBackground(event, () => sendEmail(event, order.email, paymentConfirmedEmail({
      number: order.number,
      customerName: order.customer_name,
      totalCents: order.total_cents,
    }, storeInfo(event))))
    return 'approved'
  }

  // It was no longer pending: either this same payment was already applied, or
  // the order was cancelled or paid some other way and this charge is extra
  const { data: current, error: readError } = await db.from('orders')
    .select('status, payment_reference')
    .eq('id', orderId)
    .maybeSingle()
  if (readError) throw readError
  if (!current) return 'approved' // removed by the nightly demo reset
  if (current.status !== 'cancelled' && current.payment_reference === payment.id) return 'approved'
  await refundMercadoPagoOrder(event, payment.id)
  return 'refunded'
}
