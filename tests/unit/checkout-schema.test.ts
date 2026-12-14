import { describe, expect, it } from 'vitest'
import { checkoutSchema } from '../../shared/schemas/checkout'

const valid = {
  email: 'cliente@ejemplo.pe',
  fullName: 'Ana Quispe',
  phone: '987654321',
  documentType: 'boleta',
  documentNumber: '12345678',
  departamento: 'Lima',
  provincia: 'Lima',
  distrito: 'Miraflores',
  direccion: 'Av. Larco 123',
  items: [{ productId: 1, quantity: 2 }],
}

function errorPaths(input: unknown) {
  const result = checkoutSchema.safeParse(input)
  return result.success ? [] : result.error.issues.map(i => i.path.join('.'))
}

describe('checkoutSchema', () => {
  it('accepts a purchase with a boleta', () => {
    expect(checkoutSchema.safeParse(valid).success).toBe(true)
  })

  it('requires a valid DNI for a boleta', () => {
    expect(errorPaths({ ...valid, documentNumber: '123' })).toContain('documentNumber')
  })

  it('requires a valid RUC and business name for a factura', () => {
    expect(errorPaths({ ...valid, documentType: 'factura', documentNumber: '12345678' }))
      .toEqual(expect.arrayContaining(['documentNumber', 'businessName']))

    expect(checkoutSchema.safeParse({
      ...valid,
      documentType: 'factura',
      documentNumber: '20100047218',
      businessName: 'Empresa Demo S.A.C.',
    }).success).toBe(true)
  })

  it('validates a 9-digit Peruvian mobile number', () => {
    expect(errorPaths({ ...valid, phone: '12345678' })).toContain('phone')
  })

  it('rejects departments that do not exist', () => {
    expect(errorPaths({ ...valid, departamento: 'Narnia' })).toContain('departamento')
  })

  it('only accepts provinces of the department and districts of the province', () => {
    expect(errorPaths({ ...valid, provincia: 'Arequipa' })).toEqual(['provincia'])
    expect(errorPaths({ ...valid, distrito: 'Yanahuara' })).toEqual(['distrito'])
    expect(errorPaths({ ...valid, provincia: undefined, distrito: undefined })).toEqual(['provincia', 'distrito'])
  })

  it('rejects an empty cart, out-of-range quantities and duplicate products', () => {
    expect(errorPaths({ ...valid, items: [] })).toContain('items')
    expect(errorPaths({ ...valid, items: [{ productId: 1, quantity: 11 }] })).toContain('items.0.quantity')
    expect(errorPaths({ ...valid, items: [{ productId: 1, quantity: 1 }, { productId: 1, quantity: 1 }] }))
      .toContain('items')
  })

  it('ignores prices sent by the browser', () => {
    const result = checkoutSchema.parse({ ...valid, items: [{ productId: 1, quantity: 1, priceCents: 1 }] })
    expect(result.items[0]).toEqual({ productId: 1, quantity: 1 })
  })
})
