import { serverSupabaseClient, serverSupabaseServiceRole, serverSupabaseUser } from '#supabase/server'
import type { Database } from '~~/shared/types/database'
import { hasOnlinePayment } from '~~/shared/utils/orders'
import { paymentStateOf, type MercadoPagoOrder } from '~~/shared/utils/payments'

// Returns the full payment of an order through Mercado Pago. The order only
// changes to "refunded" once Mercado Pago confirms it: here, or later through
// the webhook if it takes longer.
export default defineEventHandler(async (event): Promise<{ status: 'refunded' | 'processing' }> => {
  const user = await serverSupabaseUser(event).catch(() => null)
  if (!user) throw createError({ statusCode: 401, message: 'Inicia sesión para continuar' })

  const session = await serverSupabaseClient<Database>(event)
  const { data: profile } = await session.from('profiles').select('role').eq('id', user.sub).maybeSingle()
  if (profile?.role !== 'admin') {
    throw createError({ statusCode: 403, message: 'La cuenta demo no puede devolver pagos' })
  }
  if (!useRuntimeConfig(event).mercadopagoAccessToken) {
    throw createError({ statusCode: 503, message: 'Mercado Pago no está configurado' })
  }

  const number = Number(getRouterParam(event, 'numero'))
  if (!Number.isSafeInteger(number) || number <= 0) throw createError({ statusCode: 404, message: 'Pedido no encontrado' })

  // payment_* can only be written with the server key, hence the role check above
  const db = serverSupabaseServiceRole<Database>(event)
  const { data: order, error } = await db
    .from('orders')
    .select('id, status, payment_provider, payment_reference, payment_state')
    .eq('number', number)
    .maybeSingle()

  if (error) {
    console.error('[pedidos/reembolso]', error)
    throw createError({ statusCode: 503, message: 'Servicio no disponible' })
  }
  if (!order) throw createError({ statusCode: 404, message: 'Pedido no encontrado' })
  if (order.status === 'refunded') throw createError({ statusCode: 409, message: 'Este pedido ya fue reembolsado. Recarga la página.' })
  if (!hasOnlinePayment(order) || !order.payment_reference) {
    throw createError({ statusCode: 409, message: 'Este pedido no tiene un pago en línea que devolver' })
  }

  let payment: MercadoPagoOrder
  try {
    payment = await refundMercadoPagoOrder(event, order.payment_reference)
  }
  catch (error) {
    if (!(error instanceof MercadoPagoError)) {
      console.error('[pedidos/reembolso]', error)
      throw createError({ statusCode: 502, message: 'Mercado Pago no respondió. Recarga la página en un minuto antes de intentarlo de nuevo.' })
    }
    // It may have been refunded already, from here or from Mercado Pago's site
    console.error('[pedidos/reembolso]', error.status, JSON.stringify(error.body))
    const current = await getMercadoPagoOrder(event, order.payment_reference).catch(() => null)
    if (!current || paymentStateOf(current) !== 'refunded') {
      // 423: someone else is refunding it right now
      if (error.status === 423) throw createError({ statusCode: 409, message: 'Ya hay una devolución en curso. Recarga la página en un momento.' })
      throw createError({ statusCode: 409, message: 'Mercado Pago no aceptó la devolución. Revisa el pago y tu saldo en Mercado Pago.' })
    }
    payment = current
  }

  if (paymentStateOf(payment) !== 'refunded') return { status: 'processing' }

  try {
    await settlePayment(event, db, order.id, payment)
  }
  catch (error) {
    // Refunded but not saved: the webhook applies it later
    console.error('[pedidos/reembolso] sin registrar', order.id, payment.id, error)
    return { status: 'processing' }
  }
  return { status: 'refunded' }
})
