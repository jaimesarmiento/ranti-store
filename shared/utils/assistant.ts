import { z } from '../schemas/zod'

// Shopping assistant: limits shared by the chat window and the server, the
// request format, and the answer without AI (search in the FAQs and the
// catalog) used when the AI is off or today's quota is used up.

/** AI answers per visitor per day. */
export const ASSISTANT_PER_VISITOR = 5
/** Messages from the visitor in one conversation. */
export const ASSISTANT_MAX_TURNS = 6
export const ASSISTANT_MAX_CHARS = 300
/** Hard maximum of AI answers per day; the admin panel can only lower it. */
export const ASSISTANT_HARD_MAX = 100

export const assistantMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000),
})

export const assistantRequestSchema = z.object({
  ticket: z.string().max(500),
  messages: z.array(assistantMessageSchema).min(1).max(ASSISTANT_MAX_TURNS * 2 - 1),
}).superRefine((data, ctx) => {
  const last = data.messages.at(-1)!
  if (last.role !== 'user') ctx.addIssue({ code: 'custom', path: ['messages'], message: 'Falta tu pregunta' })
  else if (last.content.length > ASSISTANT_MAX_CHARS) {
    ctx.addIssue({ code: 'custom', path: ['messages'], message: `Escribe hasta ${ASSISTANT_MAX_CHARS} caracteres` })
  }
  // Turns alternate, starting with the visitor
  data.messages.forEach((message, i) => {
    if (message.role !== (i % 2 ? 'assistant' : 'user')) {
      ctx.addIssue({ code: 'custom', path: ['messages', i], message: 'Conversación no válida' })
    }
  })
})

export type AssistantMessage = z.infer<typeof assistantMessageSchema>

export interface AssistantProduct {
  slug: string
  name: string
  priceCents: number
}

export interface AssistantReply {
  answer: string
  products: AssistantProduct[]
  /** ai = written by Claude; search = found in the FAQs and catalog */
  mode: 'ai' | 'search'
  /** Why the AI did not answer, when mode is "search" */
  reason?: 'off' | 'store_limit' | 'visitor_limit' | 'error'
  /** AI answers this visitor has left today */
  remaining?: number
}

export interface AssistantFaq {
  question: string
  answer: string
}

export interface AssistantCatalogItem extends AssistantProduct {
  brand: string | null
  category: string | null
  stock: number
}

// Words that say nothing about what the visitor wants
const STOP_WORDS = new Set(('a al algo algun alguna alguno cual cuales cuando cuanto como con de del donde el en es esta este hay '
  + 'la las lo los me mi mas para pero por puedo que se si sin son su sus tiene tienen tu un una uno y yo quiero busco necesito '
  + 'hola gracias favor ustedes ranti tienda').split(' '))

export function searchWords(text: string): string[] {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .split(/[^a-z0-9ñ]+/)
    // Plural "audifonos" also finds "audifono"
    .map(word => word.length > 4 && word.endsWith('s') ? word.slice(0, -1) : word)
    .filter(word => word.length > 2 && !STOP_WORDS.has(word))
}

function score(query: string[], text: string): number {
  const words = new Set(searchWords(text))
  return query.filter(word => words.has(word)).length
}

/** Best FAQ answer and up to three products for a question, without AI. */
export function searchAnswer(question: string, faqs: AssistantFaq[], catalog: AssistantCatalogItem[]): Pick<AssistantReply, 'answer' | 'products'> {
  const query = searchWords(question)

  const faq = faqs
    .map(f => ({ f, points: score(query, f.question) * 2 + score(query, f.answer) }))
    .filter(x => x.points >= 2)
    .sort((a, b) => b.points - a.points)[0]?.f

  const products = catalog
    .map(p => ({ p, points: score(query, `${p.name} ${p.brand ?? ''} ${p.category ?? ''}`) }))
    .filter(x => x.points > 0)
    .sort((a, b) => b.points - a.points || (b.p.stock > 0 ? 1 : 0) - (a.p.stock > 0 ? 1 : 0))
    .slice(0, 3)
    .map(({ p }) => ({ slug: p.slug, name: p.name, priceCents: p.priceCents }))

  let answer: string
  if (faq) answer = faq.answer
  else if (products.length) answer = 'Encontré estos productos que pueden interesarte:'
  else answer = 'No encontré una respuesta para eso. Revisa nuestras preguntas frecuentes o escríbenos desde la página de contacto.'
  return { answer, products }
}
