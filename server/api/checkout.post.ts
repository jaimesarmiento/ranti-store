import { serverSupabaseServiceRole, serverSupabaseUser } from '#supabase/server'
import { checkoutSchema, type CheckoutResult } from '~~/shared/schemas/checkout'
import type { Database } from '~~/shared/types/database'
import { shippingCost } from '~~/shared/utils/shipping'

// Creates an order pending payment. Everything is validated again here: the browser
// only sends which products and how many; prices, shipping and stock are decided by the server.
export default defineEventHandler(async (event): Promise<CheckoutResult> => {
  const parsed = await readValidatedBody(event, body => checkoutSchema.safeParse(body))
  if (!parsed.success) {
    throw createError({
      statusCode: 422,
      message: 'Datos de compra no válidos',
      data: { issues: parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message })) },
    })
  }
  const input = parsed.data

  const db = serverSupabaseServiceRole<Database>(event)

  // Current prices from the database to calculate shipping
  const { data: products, error: productsError } = await db
    .from('products')
    .select('id, price_cents, weight_grams')
    .in('id', input.items.map(i => i.productId))
    .eq('is_published', true)

  if (productsError) throw createError({ statusCode: 503, message: 'Servicio no disponible' })
  if (!products || products.length !== input.items.length) {
    throw createError({ statusCode: 409, message: 'Algún producto ya no está disponible' })
  }

  const productById = new Map(products.map(p => [p.id, p]))
  const sumOf = (column: 'price_cents' | 'weight_grams') =>
    input.items.reduce((sum, i) => sum + productById.get(i.productId)![column] * i.quantity, 0)
  const subtotalCents = sumOf('price_cents')

  const rates = await getShippingRates(db).catch((error) => {
    console.error('[checkout] tarifas de envío', error)
    return null
  })
  const shippingCents = rates && shippingCost(rates, {
    subtotalCents,
    weightGrams: sumOf('weight_grams'),
    departamento: input.departamento,
  })
  if (shippingCents === null) throw createError({ statusCode: 503, message: 'No pudimos calcular el envío. Inténtalo de nuevo en unos minutos.' })
  if (input.expectedShippingCents !== undefined && input.expectedShippingCents !== shippingCents) {
    throw createError({ statusCode: 409, message: 'El costo de envío cambió. Revisa el nuevo total antes de continuar.', data: { code: 'shipping_changed' } })
  }

  // With a session, the order is linked to the account (otherwise it is a guest checkout)
  const user = await serverSupabaseUser(event).catch(() => null)

  const { data, error } = await db.rpc('create_order', {
    p_order: {
      user_id: user?.sub ?? '',
      email: input.email,
      customer_name: input.fullName,
      phone: input.phone,
      document_type: input.documentType,
      document_number: input.documentNumber,
      business_name: input.documentType === 'factura' ? (input.businessName ?? '') : '',
      shipping_address: {
        departamento: input.departamento,
        provincia: input.provincia,
        distrito: input.distrito,
        direccion: input.direccion,
        referencia: input.referencia ?? null,
      },
      shipping_cents: shippingCents,
      expected_subtotal_cents: subtotalCents,
    },
    p_items: input.items.map(i => ({ product_id: i.productId, quantity: i.quantity })),
  })

  if (error) {
    const conflicts: Record<string, string> = {
      P0001: 'No hay stock suficiente de algún producto',
      P0002: 'Algún producto ya no está disponible',
      P0003: 'Los precios cambiaron, revisa tu carrito',
    }
    const message = conflicts[error.code]
    if (message) throw createError({ statusCode: 409, message })
    console.error('[checkout]', error)
    throw createError({ statusCode: 500, message: 'No pudimos registrar tu pedido' })
  }

  const order = data?.[0]
  if (!order) throw createError({ statusCode: 500, message: 'No pudimos registrar tu pedido' })

  const { data: saved } = await db
    .from('orders')
    .select('number, created_at, items:order_items(product_name, unit_price_cents, quantity)')
    .eq('id', order.order_id)
    .single()

  if (saved) {
    const email = input.email.toLowerCase()
    inBackground(event, async () => {
      if (!(await canEmail(db, 'orders', email))) return
      await sendEmail(event, email, orderConfirmationEmail({
        number: saved.number,
        customerName: input.fullName,
        createdAt: saved.created_at,
        documentType: input.documentType,
        documentNumber: input.documentNumber,
        items: saved.items.map(i => ({ name: i.product_name, quantity: i.quantity, unitPriceCents: i.unit_price_cents })),
        subtotalCents: order.subtotal_cents,
        shippingCents: order.shipping_cents,
        totalCents: order.total_cents,
        address: {
          direccion: input.direccion,
          distrito: input.distrito,
          provincia: input.provincia,
          departamento: input.departamento,
        },
      }, storeInfo(event)))
    })
  }

  setResponseStatus(event, 201)
  return {
    orderId: order.order_id,
    orderNumber: saved?.number ?? 0,
    subtotalCents: order.subtotal_cents,
    shippingCents: order.shipping_cents,
    totalCents: order.total_cents,
  }
})
