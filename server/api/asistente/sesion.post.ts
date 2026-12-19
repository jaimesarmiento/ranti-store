// Opens the chat: checks the Turnstile token of the chat widget and gives a
// ticket for the next hours. Without AI the chat still answers from the FAQs.
export default defineEventHandler(async (event): Promise<{ ticket: string, ai: boolean }> => {
  const ai = assistantAiEnabled(event)
  if (ai) {
    const body = await readBody<{ token?: unknown }>(event).catch(() => null)
    const token = typeof body?.token === 'string' ? body.token.slice(0, 2048) : ''
    if (!token || !(await verifyAssistantTurnstile(event, token))) {
      throw createError({ statusCode: 403, message: 'No pudimos verificar que no eres un robot. Inténtalo de nuevo.' })
    }
  }
  return { ticket: await createAssistantTicket(event), ai }
})
