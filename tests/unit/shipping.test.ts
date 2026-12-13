import { describe, expect, it } from 'vitest'
import { emptyZone, fromZone, shippingZoneSchema, toZoneRecord } from '../../shared/schemas/shipping'
import { formatDeliveryDays, formatWeight, shippingCost, type ShippingRates } from '../../shared/utils/shipping'

const lima = { id: 1, name: 'Lima y Callao', baseCents: 1500, extraKgCents: 200, minDays: 1, maxDays: 2, departamentos: ['Callao', 'Lima'] }
const selva = { id: 2, name: 'Selva', baseCents: 3500, extraKgCents: 700, minDays: 5, maxDays: 8, departamentos: ['Loreto'] }
const rates: ShippingRates = { freeFromCents: 50000, zones: [lima, selva] }

describe('shippingCost', () => {
  it('charges the base rate of the zone up to one kilo', () => {
    expect(shippingCost(rates, { subtotalCents: 10000, weightGrams: 300, departamento: 'Callao' })).toBe(1500)
    expect(shippingCost(rates, { subtotalCents: 10000, weightGrams: 1000, departamento: 'Loreto' })).toBe(3500)
  })

  it('adds each extra kilo or fraction', () => {
    expect(shippingCost(rates, { subtotalCents: 10000, weightGrams: 1001, departamento: 'Lima' })).toBe(1700)
    expect(shippingCost(rates, { subtotalCents: 10000, weightGrams: 3000, departamento: 'Loreto' })).toBe(4900)
  })

  it('is free from the configured amount, even without address or weight', () => {
    expect(shippingCost(rates, { subtotalCents: 50000 })).toBe(0)
    expect(shippingCost(rates, { subtotalCents: 49999, weightGrams: 500, departamento: 'Lima' })).toBe(1500)
  })

  it('can have no free shipping', () => {
    expect(shippingCost({ ...rates, freeFromCents: null }, { subtotalCents: 900000, weightGrams: 500, departamento: 'Lima' })).toBe(1500)
  })

  it('is unknown without a department, a weight or a zone', () => {
    expect(shippingCost(rates, { subtotalCents: 10000, weightGrams: 500 })).toBeNull()
    expect(shippingCost(rates, { subtotalCents: 10000, weightGrams: null, departamento: 'Lima' })).toBeNull()
    expect(shippingCost(rates, { subtotalCents: 10000, weightGrams: 500, departamento: 'Cusco' })).toBeNull()
  })

  it('an empty cart pays no shipping', () => {
    expect(shippingCost(rates, { subtotalCents: 0, departamento: 'Lima' })).toBe(0)
  })
})

describe('shipping texts', () => {
  it('describes the delivery time and weight', () => {
    expect(formatDeliveryDays(selva)).toBe('5 a 8 días hábiles')
    expect(formatDeliveryDays({ minDays: 1, maxDays: 1 })).toBe('1 día hábil')
    expect(formatWeight(500)).toBe('500 g')
    expect(formatWeight(2500)).toBe('2.5 kg')
    expect(formatWeight(3000)).toBe('3 kg')
  })
})

describe('shippingZoneSchema', () => {
  it('converts soles to cents and back', () => {
    const record = toZoneRecord(shippingZoneSchema.parse(fromZone(selva)))
    expect(record).toEqual({ name: 'Selva', base_cents: 3500, extra_kg_cents: 700, min_days: 5, max_days: 8 })
  })

  it('rejects a maximum below the minimum and the empty form', () => {
    expect(shippingZoneSchema.safeParse({ ...fromZone(selva), maxDays: 4 }).success).toBe(false)
    expect(shippingZoneSchema.safeParse(emptyZone()).success).toBe(false)
  })
})
