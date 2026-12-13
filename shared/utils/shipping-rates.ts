import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'
import type { ShippingRates } from './shipping'

/** Current rates, cheapest zone first. Used by the store, the panel and the server. */
export async function getShippingRates(client: SupabaseClient<Database>): Promise<ShippingRates> {
  const [zones, settings] = await Promise.all([
    client.from('shipping_zones')
      .select('id, name, base_cents, extra_kg_cents, min_days, max_days, departamentos:shipping_departments(name)')
      .order('base_cents')
      .order('id'),
    client.from('shipping_settings').select('free_from_cents').single(),
  ])
  if (zones.error) throw zones.error
  if (settings.error) throw settings.error

  return {
    freeFromCents: settings.data.free_from_cents,
    zones: zones.data.map(z => ({
      id: z.id,
      name: z.name,
      baseCents: z.base_cents,
      extraKgCents: z.extra_kg_cents,
      minDays: z.min_days,
      maxDays: z.max_days,
      departamentos: z.departamentos.map(d => d.name).sort((a, b) => a.localeCompare(b, 'es')),
    })),
  }
}
