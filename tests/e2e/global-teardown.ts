import { existsSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../shared/types/database'
import { E2E_EMAIL } from './test-data'

/**
 * Runs once after the whole E2E suite: deletes the orders, contact messages
 * and complaints created by the tests tagged @writes (email E2E_EMAIL), so
 * running `pnpm test:e2e` never leaves test data in the demo database.
 *
 * It needs the secret key (NUXT_SUPABASE_SECRET_KEY, read from .env locally).
 * Without it (e.g. in CI, which only runs read-only tests) it just skips.
 */
export default async function globalTeardown() {
  if (existsSync('.env')) process.loadEnvFile('.env')

  const url = process.env.NUXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '')
  const secretKey = process.env.NUXT_SUPABASE_SECRET_KEY
  if (!url || !secretKey) {
    console.log('[e2e cleanup] Skipped: NUXT_SUPABASE_SECRET_KEY is not set')
    return
  }

  const db = createClient<Database>(url, secretKey, { auth: { persistSession: false } })

  // Cancelling a paid order returns its stock. The database only allows it for
  // an order paid online when the payment is marked as refunded (test money)
  const { error: cancelError } = await db.from('orders').update({ status: 'cancelled', payment_state: 'refunded' }).eq('email', E2E_EMAIL).eq('status', 'paid')
  if (cancelError) console.error(`[e2e cleanup] Could not return the stock: ${cancelError.message}`)

  // order_items are removed by the ON DELETE CASCADE on orders
  const results = await Promise.all(
    (['orders', 'contact_messages', 'complaints'] as const).map(async (table) => {
      const { count, error } = await db.from(table).delete({ count: 'exact' }).eq('email', E2E_EMAIL)
      return { table, count: count ?? 0, error }
    }),
  )

  for (const { table, error } of results) {
    // Report but do not fail the run: the tests themselves already passed or failed
    if (error) console.error(`[e2e cleanup] Could not clean ${table}: ${error.message}`)
  }

  const summary = results.filter(r => !r.error).map(r => `${r.count} ${r.table}`).join(', ')
  console.log(`[e2e cleanup] Deleted test data (${E2E_EMAIL}): ${summary}`)
}
