import { z } from './zod'
import { isValidDNI, isValidRUC } from '../utils/peru'
import { DEPARTAMENTOS } from '../utils/shipping'
import { MAX_QTY_PER_ITEM } from '../utils/stock'
import { districtsOf, provincesOf } from '../utils/ubigeo'

// A single schema for the form (client) and the endpoint (server)

export const checkoutItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(MAX_QTY_PER_ITEM),
})

export const checkoutSchema = z
  .object({
    email: z.email('Ingresa un correo válido'),
    fullName: z.string().trim().min(3, 'Ingresa tu nombre completo').max(120),
    phone: z.string().trim().regex(/^9\d{8}$/, 'Celular de 9 dígitos que empiece con 9'),
    documentType: z.enum(['boleta', 'factura']),
    // Basic validation here (so the error shows up right away); the specific
    // DNI or RUC check lives in superRefine, which Zod only runs once the
    // rest of the object is valid
    documentNumber: z.string().trim().regex(/^(\d{8}|\d{11})$/, 'Ingresa tu DNI (8 dígitos) o RUC (11 dígitos)'),
    businessName: z.string().trim().max(200).optional(),
    departamento: z.enum(DEPARTAMENTOS, 'Elige un departamento'),
    provincia: z.string('Elige una provincia').max(80),
    distrito: z.string('Elige un distrito').max(80),
    direccion: z.string().trim().min(5, 'Ingresa la dirección').max(200),
    referencia: z.string().trim().max(200).optional(),
    items: z.array(checkoutItemSchema).min(1, 'El carrito está vacío').max(50),
    // Shipping shown to the customer: if it is no longer right, the order is
    // rejected instead of charging something else
    expectedShippingCents: z.number().int().min(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.documentType === 'boleta' && !isValidDNI(data.documentNumber)) {
      ctx.addIssue({ code: 'custom', path: ['documentNumber'], message: 'DNI de 8 dígitos' })
    }
    if (data.documentType === 'factura') {
      if (!isValidRUC(data.documentNumber)) {
        ctx.addIssue({ code: 'custom', path: ['documentNumber'], message: 'RUC no válido' })
      }
      if (!data.businessName || data.businessName.length < 3) {
        ctx.addIssue({ code: 'custom', path: ['businessName'], message: 'Ingresa la razón social' })
      }
    }
    if (!provincesOf(data.departamento).includes(data.provincia)) {
      ctx.addIssue({ code: 'custom', path: ['provincia'], message: 'Elige una provincia' })
    }
    else if (!districtsOf(data.departamento, data.provincia).includes(data.distrito)) {
      ctx.addIssue({ code: 'custom', path: ['distrito'], message: 'Elige un distrito' })
    }
    const ids = data.items.map(i => i.productId)
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['items'], message: 'Productos duplicados en el carrito' })
    }
  })

export type CheckoutInput = z.input<typeof checkoutSchema>
export type CheckoutData = z.output<typeof checkoutSchema>

export interface CheckoutResult {
  orderId: string
  orderNumber: number
  subtotalCents: number
  shippingCents: number
  totalCents: number
}
