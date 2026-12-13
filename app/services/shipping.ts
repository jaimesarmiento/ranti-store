import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~~/shared/types/database'
import type { toZoneRecord } from '~~/shared/schemas/shipping'

type Client = SupabaseClient<Database>
type ZoneRecord = ReturnType<typeof toZoneRecord>

/** RLS only lets "admin" write: a read-only account gets no row back. */
function check(result: { data: unknown[] | null, error: { code?: string, message: string } | null }) {
  if (result.error?.code === '23505') throw new Error('Ya existe una zona con ese nombre')
  if (result.error?.code === '23503') throw new Error('Primero pasa sus departamentos a otra zona')
  if (result.error) throw new Error(result.error.message)
  if (!result.data?.length) throw new Error('No tienes permiso para modificar los envíos')
}

export async function createZone(client: Client, record: ZoneRecord) {
  check(await client.from('shipping_zones').insert(record).select('id'))
}

export async function updateZone(client: Client, id: number, record: ZoneRecord) {
  check(await client.from('shipping_zones').update(record).eq('id', id).select('id'))
}

export async function deleteZone(client: Client, id: number) {
  check(await client.from('shipping_zones').delete().eq('id', id).select('id'))
}

export async function setDepartmentZone(client: Client, department: string, zoneId: number) {
  check(await client.from('shipping_departments').update({ zone_id: zoneId }).eq('name', department).select('name'))
}

/** null = no free shipping */
export async function setFreeShipping(client: Client, fromCents: number | null) {
  check(await client.from('shipping_settings').update({ free_from_cents: fromCents }).eq('id', true).select('id'))
}

/** Current price and weight of the products in the cart. */
export async function getCartProducts(client: Client, ids: number[]) {
  const { data, error } = await client.from('products').select('id, price_cents, weight_grams').in('id', ids)
  if (error) throw error
  return data
}
