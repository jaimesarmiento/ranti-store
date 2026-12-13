import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'
import type { Database } from '~~/shared/types/database'
import type { ShippingAddress } from '~~/server/utils/email-templates'

// Marks a paid order as shipped and tells the customer by email. Runs with the
// admin's own session, so the database RLS (admin only) decides who may do it;
// the role check here just gives a clear error.
export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event).catch(() => null)
  if (!user) throw createError({ statusCode: 401, message: 'Inicia sesión para continuar' })

  const db = await serverSupabaseClient<Database>(event)
  const { data: profile } = await db.from('profiles').select('role').eq('id', user.sub).maybeSingle()
  if (profile?.role !== 'admin') {
    throw createError({ statusCode: 403, message: 'La cuenta demo no puede modificar pedidos' })
  }

  const number = Number(getRouterParam(event, 'numero'))
  if (!Number.isSafeInteger(number) || number <= 0) throw createError({ statusCode: 404, message: 'Pedido no encontrado' })

  // Only the request that moves it from "paid" gets a row back, so a double
  // click never sends two emails
  const { data: order, error } = await db
    .from('orders')
    .update({ status: 'shipped' })
    .eq('number', number)
    .eq('status', 'paid')
    .select('number, email, customer_name, shipping_address')
    .maybeSingle()

  if (error) {
    console.error('[pedidos/envio]', error)
    throw createError({ statusCode: 500, message: 'No se pudo cambiar el estado' })
  }
  if (!order) throw createError({ statusCode: 409, message: 'Este pedido no está pagado o ya fue enviado. Recarga la página.' })

  const emailed = await sendEmail(event, order.email, orderShippedEmail({
    number: order.number,
    customerName: order.customer_name,
    address: (order.shipping_address ?? {}) as ShippingAddress,
  }, storeInfo(event)))

  return { emailed }
})
