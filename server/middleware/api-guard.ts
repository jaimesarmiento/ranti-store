// Protects the store's own API (/api/*):
// - CSRF: a browser always sends Origin (and Sec-Fetch-Site) on a cross-site
//   POST, so requests coming from another website are rejected.
// - Abuse: the public forms and the checkout are rate limited per IP.
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

const LIMITS: Record<string, LimiterName> = {
  '/api/checkout': 'CHECKOUT_LIMITER',
  '/api/pagos': 'CHECKOUT_LIMITER',
  '/api/seguimiento': 'CHECKOUT_LIMITER',
  '/api/contacto': 'FORMS_LIMITER',
  '/api/reclamaciones': 'FORMS_LIMITER',
  '/api/avisame': 'FORMS_LIMITER',
  '/api/newsletter': 'FORMS_LIMITER',
  // Daily quotas are counted in the database; this only stops floods
  '/api/asistente/sesion': 'FORMS_LIMITER',
  '/api/asistente/mensaje': 'CHECKOUT_LIMITER',
}

export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0]!
  if (!path.startsWith('/api/') || !UNSAFE_METHODS.has(event.method)) return

  if (!isSameOrigin(event)) {
    throw createError({ statusCode: 403, message: 'Origen no permitido' })
  }

  const limiter = LIMITS[path]
  if (limiter && !(await withinRateLimit(event, limiter, path))) {
    setResponseHeader(event, 'Retry-After', 60)
    throw createError({ statusCode: 429, message: 'Demasiadas solicitudes. Espera un minuto e inténtalo de nuevo.' })
  }
})

function isSameOrigin(event: Parameters<typeof getRequestHost>[0]): boolean {
  if (getRequestHeader(event, 'sec-fetch-site') === 'cross-site') return false
  const origin = getRequestHeader(event, 'origin')
  // No Origin: not a browser form/fetch from another site (e.g. curl, tests)
  if (!origin) return true
  try {
    return new URL(origin).host === getRequestHost(event, { xForwardedHost: true })
  }
  catch {
    return false
  }
}
