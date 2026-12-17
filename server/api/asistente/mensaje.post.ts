import { serverSupabaseServiceRole } from '#supabase/server'
import type { Database } from '~~/shared/types/database'
import { ASSISTANT_PER_VISITOR, assistantRequestSchema, searchAnswer, type AssistantReply } from '~~/shared/utils/assistant'

// One answer of the shopping assistant. Claude answers while today's quota
// lasts (for the store and for this visitor); otherwise, or if the AI fails,
// the answer comes from searching the FAQs and the catalog.
export default defineEventHandler(async (event): Promise<AssistantReply> => {
  const parsed = await readValidatedBody(event, body => assistantRequestSchema.safeParse(body))
  if (!parsed.success) {
    throw createError({ statusCode: 422, message: parsed.error.issues[0]?.message ?? 'Mensaje no válido' })
  }
  const { ticket, messages } = parsed.data

  // A bad ticket is rejected before touching the database
  const ai = assistantAiEnabled(event)
  const visitor = ai ? await readAssistantTicket(event, ticket) : null
  if (ai && !visitor) throw createError({ statusCode: 401, message: 'Tu sesión del asistente venció. Vuelve a abrirlo.' })

  const db = serverSupabaseServiceRole<Database>(event)
  const knowledge = await loadAssistantKnowledge(db).catch((error) => {
    console.error('[asistente] datos', error)
    throw createError({ statusCode: 503, message: 'El asistente no está disponible ahora. Inténtalo en unos minutos.' })
  })
  const search = (reason: AssistantReply['reason'], remaining?: number): AssistantReply => ({
    ...searchAnswer(messages.at(-1)!.content, knowledge.faqs, knowledge.catalog),
    mode: 'search',
    reason,
    remaining,
  })

  if (!visitor) return search('off')

  const { data: status, error } = await db.rpc('assistant_take_answer', { p_visitor: visitor, p_per_visitor: ASSISTANT_PER_VISITOR })
  if (error) {
    console.error('[asistente] cupo', error)
    return search('error')
  }
  if (status !== 'ok') return search(status, status === 'visitor_limit' ? 0 : undefined)

  const { data: used } = await db.from('assistant_usage').select('answers')
    .eq('visitor', visitor).order('day', { ascending: false }).limit(1).maybeSingle()
  const remaining = Math.max(0, ASSISTANT_PER_VISITOR - (used?.answers ?? ASSISTANT_PER_VISITOR))

  try {
    const reply = await askClaude(event, knowledge, messages)
    if (reply) return { ...reply, mode: 'ai', remaining }
    console.warn('[asistente] Claude no respondió (refusal o formato)')
  }
  catch (error) {
    console.error('[asistente] Claude', error)
  }
  // The answer was not given: the visitor keeps it
  await db.rpc('assistant_return_answer', { p_visitor: visitor })
  return search('error', remaining + 1)
})
