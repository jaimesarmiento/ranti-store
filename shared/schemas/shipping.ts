import { z } from './zod'
import type { ShippingZone } from '../utils/shipping'

// Admin forms for the shipping rates. Amounts are typed in soles and stored in cents.

const soles = z.number('Ingresa un monto').min(0, 'No puede ser negativo').max(1000, 'Monto demasiado alto')
  .refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Máximo 2 decimales')
const days = z.number('Ingresa los días').int('Debe ser un número entero').min(1, 'Mínimo 1 día').max(60, 'Máximo 60 días')

export const shippingZoneSchema = z
  .object({
    name: z.string().trim().min(2, 'Ingresa el nombre de la zona').max(60),
    base: soles,
    extraKg: soles,
    minDays: days,
    maxDays: days,
  })
  .superRefine((data, ctx) => {
    if (data.maxDays < data.minDays) {
      ctx.addIssue({ code: 'custom', path: ['maxDays'], message: 'Debe ser igual o mayor al mínimo' })
    }
  })

export type ShippingZoneInput = z.input<typeof shippingZoneSchema>
export type ShippingZoneData = z.output<typeof shippingZoneSchema>

export const freeShippingSchema = z.object({
  enabled: z.boolean(),
  from: z.number('Ingresa un monto').min(1, 'Debe ser mayor a 0').max(100_000, 'Monto demasiado alto'),
})

const toCents = (value: number) => Math.round(value * 100)

export function toZoneRecord(data: ShippingZoneData) {
  return {
    name: data.name,
    base_cents: toCents(data.base),
    extra_kg_cents: toCents(data.extraKg),
    min_days: data.minDays,
    max_days: data.maxDays,
  }
}

export function fromZone(zone: ShippingZone): ShippingZoneInput {
  return {
    name: zone.name,
    base: zone.baseCents / 100,
    extraKg: zone.extraKgCents / 100,
    minDays: zone.minDays,
    maxDays: zone.maxDays,
  }
}

export function emptyZone(): ShippingZoneInput {
  return { name: '', base: 0, extraKg: 0, minDays: 1, maxDays: 3 }
}
