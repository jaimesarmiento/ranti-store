// Shipping by zone and weight. The rates live in the database (edited in
// /admin/envios); the checkout and the server use this same calculation.

export const DEPARTAMENTOS = [
  'Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco',
  'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima', 'Loreto',
  'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali',
] as const

export type Departamento = typeof DEPARTAMENTOS[number]

export interface ShippingZone {
  id: number
  name: string
  /** Includes the first kilo */
  baseCents: number
  /** Each additional kilo or fraction */
  extraKgCents: number
  /** Business days */
  minDays: number
  maxDays: number
  departamentos: string[]
}

export interface ShippingRates {
  /** null = there is no free shipping */
  freeFromCents: number | null
  zones: ShippingZone[]
}

export function shippingZoneOf(rates: ShippingRates, departamento?: string | null): ShippingZone | null {
  return rates.zones.find(z => departamento && z.departamentos.includes(departamento)) ?? null
}

/** Rate of a zone for a weight, before applying free shipping. */
export function zoneRateCents(zone: Pick<ShippingZone, 'baseCents' | 'extraKgCents'>, weightGrams: number): number {
  const kilos = Math.max(1, Math.ceil(weightGrams / 1000))
  return zone.baseCents + (kilos - 1) * zone.extraKgCents
}

/**
 * Shipping cost of an order. null = it cannot be calculated yet (department or
 * weight missing).
 */
export function shippingCost(rates: ShippingRates, order: {
  subtotalCents: number
  weightGrams?: number | null
  departamento?: string | null
}): number | null {
  if (order.subtotalCents <= 0) return 0
  if (rates.freeFromCents !== null && order.subtotalCents >= rates.freeFromCents) return 0
  const zone = shippingZoneOf(rates, order.departamento)
  if (!zone || order.weightGrams == null) return null
  return zoneRateCents(zone, order.weightGrams)
}

/** "1 día hábil", "3 días hábiles", "3 a 5 días hábiles" */
export function formatDeliveryDays(zone: Pick<ShippingZone, 'minDays' | 'maxDays'>): string {
  if (zone.minDays === zone.maxDays) return zone.minDays === 1 ? '1 día hábil' : `${zone.minDays} días hábiles`
  return `${zone.minDays} a ${zone.maxDays} días hábiles`
}

/** 500 → "500 g", 2500 → "2.5 kg" */
export function formatWeight(grams: number): string {
  return grams < 1000 ? `${grams} g` : `${Number((grams / 1000).toFixed(2))} kg`
}
