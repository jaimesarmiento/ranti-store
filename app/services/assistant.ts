import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~~/shared/types/database'

type Client = SupabaseClient<Database>

export interface AssistantStatus {
  dailyLimit: number
  answersToday: number
}

/** Today's AI answers and the daily cap (staff only). */
export async function getAssistantStatus(client: Client): Promise<AssistantStatus> {
  const [settings, today] = await Promise.all([
    client.from('assistant_settings').select('daily_limit').eq('id', true).single(),
    client.rpc('assistant_answers_today'),
  ])
  if (settings.error) throw settings.error
  if (today.error) throw today.error
  return { dailyLimit: settings.data.daily_limit, answersToday: today.data ?? 0 }
}

/** RLS only lets "admin" write: a read-only account gets no row back. */
export async function setAssistantLimit(client: Client, dailyLimit: number) {
  const { data, error } = await client.from('assistant_settings').update({ daily_limit: dailyLimit }).eq('id', true).select('id')
  if (error) throw new Error(error.message)
  if (!data.length) throw new Error('No tienes permiso para cambiar el asistente')
}
