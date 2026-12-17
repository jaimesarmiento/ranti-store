// https://nuxt.com/docs/api/configuration/nuxt-config

// Unique identifier for every build. Invalidates the page cache on every
// deploy: without it, Cloudflare KV would keep serving HTML from the previous
// version that points to JavaScript files that no longer exist (404).
const BUILD_ID = Date.now().toString(36)
// Putting the BUILD_ID in the group means old copies are not even found after
// a deploy (with `integrity` alone, the first visitor would still get the old
// copy once while it is regenerated).
const pageCache = { swr: true, maxAge: 600, integrity: BUILD_ID, group: `pages-${BUILD_ID}` }

const isDev = process.env.NODE_ENV !== 'production'

// Mercado Pago (card form and fraud prevention), only on the payment page
const MERCADO_PAGO = 'https://*.mercadopago.com https://*.mercadolibre.com https://*.mercadolivre.com https://http2.mlstatic.com'
const PAYMENT_PAGE = '/pedido/pagar'

// Content Security Policy: only our own domain, Supabase (API, Auth,
// Storage) and Cloudflare Turnstile (CAPTCHA). Nuxt writes the page data in inline scripts, so 'unsafe-inline'
// stays for scripts and styles; everything else is locked down. In development
// Vite also needs eval and its WebSocket for hot reload.
const csp = (extra = '') => [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://static.cloudflareinsights.com${extra}${isDev ? ` 'unsafe-eval'` : ''}`,
  `style-src 'self' 'unsafe-inline'${extra}`,
  `img-src 'self' data: blob: https://*.supabase.co${extra}`,
  `font-src 'self' data:${extra}`,
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.iconify.design https://challenges.cloudflare.com https://cloudflareinsights.com${extra}${isDev ? ' ws: http://localhost:*' : ''}`,
  // Turnstile (CAPTCHA) runs in an iframe from Cloudflare
  `frame-src https://challenges.cloudflare.com${extra}`,
  `frame-ancestors 'none'`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ')

const securityHeaders = {
  'Content-Security-Policy': csp(),
  // HTTPS only for a year, subdomains included
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  // Old browsers without frame-ancestors: the site cannot be shown in an iframe
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

export default defineNuxtConfig({

  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxt/image',
    '@pinia/nuxt',
    '@nuxtjs/supabase',
    '@nuxtjs/robots',
    '@nuxtjs/sitemap',
    'nuxt-schema-org',
    '@nuxt/test-utils/module',
  ],

  // In production the SWR cache lives in Cloudflare KV (CACHE binding in wrangler.jsonc)
  $production: {
    // Catalog served from cache and regenerated in the background (if Supabase
    // fails, the last saved version keeps being shown). Production only: in
    // development it would serve stale HTML that does not match the new code.
    routeRules: {
      '/': { cache: pageCache },
      '/productos': { cache: pageCache },
      '/productos/**': { cache: pageCache },
    },
    nitro: {
      storage: {
        cache: { driver: 'cloudflare-kv-binding', binding: 'CACHE' },
      },
    },
  },
  devtools: { enabled: true },

  app: {
    head: {
      htmlAttrs: { lang: 'es-PE' },
      titleTemplate: '%s · Ranti Store',
      meta: [{ name: 'theme-color', content: '#2563eb' }],
    },
  },

  css: ['~/assets/css/main.css'],

  // Data used by the sitemap, robots and schema.org
  // The URL comes from NUXT_PUBLIC_SITE_URL (required in production)
  site: {
    name: 'Ranti Store',
    description: 'Tienda de tecnología en Perú: laptops, celulares, audio y accesorios.',
    defaultLocale: 'es-PE',
  },

  // The store was designed in light mode (Lumera style); dark mode is still available
  colorMode: {
    preference: 'light',
  },

  runtimeConfig: {
    // Server only: transactional emails through Resend (NUXT_RESEND_API_KEY).
    // Empty = emails are logged instead of sent.
    resendApiKey: '',
    // Server only: Mercado Pago (NUXT_MERCADOPAGO_ACCESS_TOKEN charges the orders,
    // NUXT_MERCADOPAGO_WEBHOOK_SECRET checks its notifications).
    mercadopagoAccessToken: '',
    mercadopagoWebhookSecret: '',
    // Server only: shopping assistant. NUXT_ANTHROPIC_API_KEY (Claude; empty = the
    // chat answers from the FAQs without AI) and the secret key of its own
    // Turnstile widget, NUXT_ASSISTANT_TURNSTILE_SECRET (required in production).
    anthropicApiKey: '',
    assistantTurnstileSecret: '',
    public: {
      // Demo account (demo_admin role, read-only) shown on /login
      demoEmail: '',
      demoPassword: '',
      // Cloudflare Turnstile site key (NUXT_PUBLIC_TURNSTILE_SITE_KEY) for the
      // login and password recovery CAPTCHA. Empty = no CAPTCHA. The secret key
      // only goes in Supabase (Authentication → Attack Protection).
      turnstileSiteKey: '',
      // Site key of the shopping assistant's own Turnstile widget
      // (NUXT_PUBLIC_ASSISTANT_TURNSTILE_SITE_KEY). Its secret goes in Cloudflare.
      assistantTurnstileSiteKey: '',
      // Mercado Pago public key (NUXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY). Empty = no
      // online payments: orders just stay pending.
      mercadopagoPublicKey: '',
      // Shows the test card on the payment page. Turn off with real credentials.
      paymentsTestMode: true,
      // Serve photos resized by Cloudflare Image Transformations
      // (NUXT_PUBLIC_IMAGE_TRANSFORMS=true in wrangler.jsonc). Off in local
      // development, where /cdn-cgi/image does not exist.
      imageTransforms: false,
      // Contact info shown in the header, footer and floating button (empty = hidden)
      whatsappNumber: '', // international format without "+", e.g. 51987654321
      contactPhone: '',
      // Canonical domain (NUXT_PUBLIC_SITE_URL); also used by the redirect of
      // alternative addresses in server/middleware/canonical-domain.ts
      siteUrl: '',
      contactEmail: 'contact@ranti.jaimesarmiento.dev',
      businessHours: 'Lunes a sábado de 9:00 a. m. a 7:00 p. m.',
      // Seller details (required in the Libro de Reclamaciones complaints book).
      // Demo values: replace them with the client's real details.
      companyName: 'Ranti Store S.A.C. (empresa de demostración)',
      companyRuc: '20XXXXXXXXX',
      companyAddress: 'Av. Ejemplo 123, Miraflores, Lima, Perú',
    },
  },

  routeRules: {
    '/**': { headers: securityHeaders },
    // Open it with a full page load (external: true): the browser keeps the
    // policy of the first document during client-side navigation
    [PAYMENT_PAGE]: { ssr: false, headers: { 'Content-Security-Policy': csp(` ${MERCADO_PAGO}`) } },
    '/admin/**': { ssr: false, robots: false },
    '/cuenta/**': { ssr: false, robots: false },
  },
  compatibilityDate: '2025-07-15',

  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      nodeCompat: true,
    },
    // Scheduled tasks (server/tasks). Cloudflare fires the cron declared in
    // wrangler.jsonc and Nitro runs the tasks bound to that same expression.
    experimental: { tasks: true },
    scheduledTasks: {
      '*/15 * * * *': ['stock:notify', 'stock:low'],
    },
  },

  typescript: {
    strict: true,
  },

  eslint: {
    config: { stylistic: true },
  },

  image: {
    // Photos are resized by Cloudflare Image Transformations (app/utils/images.ts)
    provider: 'none',
  },

  robots: {
    disallow: ['/admin', '/cuenta', '/login', '/recuperar', '/nueva-clave', '/confirmar', '/carrito', '/checkout', '/pedido', '/comparar', '/favoritos'],
  },

  schemaOrg: {
    identity: {
      type: 'Organization',
      name: 'Ranti Store',
    },
  },

  sitemap: {
    exclude: ['/admin/**', '/cuenta/**', '/login', '/recuperar', '/nueva-clave', '/confirmar', '/carrito', '/checkout', '/pedido/**', '/comparar', '/favoritos'],
    sources: ['/api/__sitemap__/urls'],
  },

  supabase: {
    // Only these routes require a session; the catalog is public
    redirectOptions: {
      login: '/login',
      callback: '/confirmar',
      include: ['/admin(/*)?', '/cuenta(/*)?'],
      saveRedirectToCookie: true,
    },
    types: '~~/shared/types/database.ts',
  },
})
