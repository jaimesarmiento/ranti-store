# Ranti Store

Tienda virtual de tecnología para Perú y Latinoamérica, hecha con **Nuxt 4 + Supabase** y desplegada en **Cloudflare Workers**. Proyecto de portafolio con catálogo, carrito, checkout peruano, panel de administración, analíticas, SEO, accesibilidad y pruebas automatizadas.

### 🌐 Demo en vivo: **[ranti.jaimesarmiento.dev](https://ranti.jaimesarmiento.dev)**

> **Panel de administración:** entra a [/login](https://ranti.jaimesarmiento.dev/login) y usa el botón **"Usar cuenta demo"**. La cuenta demo ve todo el panel en modo solo lectura.
>
> Los productos, marcas y datos de empresa son ficticios. Los pagos con tarjeta y Yape funcionan en modo de prueba con Mercado Pago: no se cobra dinero real.

## Funcionalidades

**Tienda**
- Portada con carrusel, promociones, categorías, ofertas de la semana con cuenta regresiva (hora de Lima) y pestañas por categoría
- Catálogo con filtros por categoría, marca y ofertas, orden por precio o nombre, y buscador
- Ficha de producto con galería, especificaciones, ahorro, IGV desglosado y productos relacionados
- **Comparador de productos:** hasta 4 de la misma categoría, con las especificaciones lado a lado, las diferencias resaltadas y el mejor precio marcado
- Carrito persistente (sobrevive a recargas y se sincroniza entre pestañas)
- Checkout peruano: boleta (DNI) o factura (RUC validado), envío por departamento, con listas de provincia y distrito (S/ 15 Lima y Callao, S/ 25 provincias, gratis desde S/ 500)
- Pedidos creados en el servidor con precios de la base de datos y bloqueo de stock (función SQL `create_order`)
- Contacto, Nosotros, Preguntas frecuentes y **Libro de Reclamaciones virtual** (obligatorio en Perú) con número correlativo
- **Correos transaccionales** con Resend: confirmación de pedido, pago confirmado, pedido en camino, pago devuelto, copia de la hoja de reclamación y acuse de los mensajes de contacto (máximo 3 por dirección y hora, para evitar spam)
- **Avísame cuando llegue:** en un producto agotado el visitante deja su correo; una tarea programada de Cloudflare (cada 15 minutos) le escribe una sola vez cuando vuelve el stock
- **Asistente de compras con IA** (Claude Haiku 5.5): recomienda productos del catálogo con enlace y precio, y responde dudas con las preguntas frecuentes. Pide Turnstile al abrirse, da 5 respuestas con IA por visitante al día y la tienda tiene un tope diario (máximo 100). Sin clave de Anthropic o al llegar al tope, responde buscando en las preguntas frecuentes y el catálogo, sin IA
- Newsletter, botón de WhatsApp y modo claro / oscuro

**Panel de administración**
- Dashboard de ventas: ingresos, pedidos, ticket promedio y clientes comparados con el periodo anterior, ventas por día, productos más vendidos, pedidos recientes y alertas de stock bajo
- **Pedidos:** lista con búsqueda y filtro por estado, detalle con comprobante, envío y pago, y cambio de estado con reglas en la base de datos (el stock se descuenta al confirmar el pago y vuelve si se cancela antes del envío)
- **Envíos:** zonas con tarifa base, costo por kilo extra y plazo; a qué zona pertenece cada departamento y desde qué monto el envío es gratis
- **Asistente:** respuestas con IA usadas hoy y tope diario editable (de 0 a 100)
- Productos (publicar u ocultar), mensajes de contacto y reclamos con el plazo legal de 15 días hábiles calculado
- Roles: `admin` (control total) y `demo_admin` (solo lectura)
- Recuperación de contraseña por correo (`/recuperar` → `/nueva-clave`); la cuenta demo no puede cambiar la suya

**Calidad**
- SEO: SSR, sitemap con productos, `robots.txt`, datos estructurados (Product, Offer, Breadcrumb, FAQPage)
- Accesibilidad WCAG 2.2 AA verificada con axe en cada página pública
- Seguridad: políticas RLS en todas las tablas, claves secretas solo en el servidor y campos trampa contra bots
- Rendimiento: caché SWR en Cloudflare KV (el catálogo responde en menos de medio segundo)

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Nuxt 4 (Vue 3, TypeScript estricto), SSR + caché SWR |
| UI | Nuxt UI 4 (Reka UI) + Tailwind CSS 4 |
| Estado | Pinia |
| Backend | Supabase: Postgres, Auth, Storage, RLS y funciones SQL |
| Hosting | Cloudflare Workers (static assets + KV para caché) |
| Validación | Zod (los mismos esquemas en formularios y servidor) |
| SEO | `@nuxtjs/sitemap`, `@nuxtjs/robots`, `nuxt-schema-org` |
| Calidad | ESLint (+ `vuejs-accessibility`), Vitest, Playwright + axe-core, GitHub Actions |

## Arquitectura

```
app/
  pages/          tienda, secciones informativas, checkout y panel (/admin)
  components/     layout (header, footer), portada (home/) y componentes de la tienda
  services/       única capa que habla con Supabase (catálogo, analíticas)
  stores/         carrito (Pinia + localStorage)
  middleware/     staff: protege el panel (la seguridad real está en RLS)
server/api/       checkout, contacto, reclamaciones, newsletter y sitemap
shared/
  schemas/        validación Zod compartida (checkout, contacto, reclamaciones)
  types/          tipos de la base de datos
  utils/          dinero (PEN, IGV), envíos, ofertas y validaciones peruanas (DNI, RUC)
supabase/
  migrations/     esquema, RLS, permisos y funciones (pedidos y analíticas)
  seed.sql        datos de demostración (17 productos, pedidos, banners, preguntas frecuentes)
tests/
  unit/  nuxt/    Vitest
  e2e/            Playwright: compra, formularios, SEO y accesibilidad (escritorio y móvil)
```

**Resiliencia:** en producción el catálogo se sirve desde caché. Si Supabase falla, la página responde 503 y la caché sigue sirviendo la última versión buena.

**Correos:** la tienda envía los correos de pedidos, reclamos y contacto con la API de Resend, después de responder al cliente (`event.waitUntil`), así que un fallo del proveedor nunca bloquea una compra. Los correos de cuenta (recuperar contraseña) los envía Supabase Auth por SMTP con la misma cuenta de Resend; la plantilla en español está en `supabase/templates/recovery.html`.

**Pagos:** el pedido se crea como pendiente y se paga en `/pedido/pagar` con Mercado Pago (API de Orders). El navegador convierte la tarjeta o el código de Yape en un token de un solo uso, así que los datos de la tarjeta nunca pasan por la tienda; `POST /api/pagos` cobra con el monto guardado en la base de datos y, si se aprueba, el pedido pasa a pagado y se descuenta el stock. Si el stock se agotó justo en ese momento, el cobro se devuelve solo. `POST /api/webhooks/mercadopago` recibe lo que cambia después (pagos en revisión, devoluciones hechas desde Mercado Pago) y verifica la firma de cada aviso. Desde el panel, "Devolver el pago" pide la devolución total a Mercado Pago, y el pedido solo pasa a reembolsado cuando se confirma.

**Imágenes:** se guardan en el bucket público `media` de Supabase Storage; la base de datos solo guarda la ruta relativa.

**Reinicio nocturno de la demo:** cada día a las 3:00 a. m. (hora de Lima), `pg_cron` ejecuta la función `reset_demo()` dentro de Supabase. Borra los pedidos, mensajes, reclamos y suscripciones que dejan los visitantes y genera 60 pedidos de ejemplo de los últimos 30 días, para que el dashboard siempre tenga actividad. El catálogo y el contenido que edita el administrador (productos, banners, preguntas frecuentes) se conservan. Para una tienda real se desactiva con `select cron.unschedule('reset-demo');`.

## Requisitos

- Node.js **24.15 o superior** (ver `.nvmrc`)
- pnpm
- Cuentas gratis en [Supabase](https://supabase.com) y [Cloudflare](https://dash.cloudflare.com)

> **Windows:** si PowerShell bloquea `pnpm` ("la ejecución de scripts está deshabilitada"), usa `pnpm.cmd` en su lugar.

## Puesta en marcha

```bash
pnpm install
cp .env.example .env        # completa las claves de Supabase
```

### 1. Base de datos (Supabase)

1. Crea un proyecto en Supabase (región recomendada: São Paulo, la más cercana a Perú).
2. Copia en `.env` la **Project URL** (sin `/rest/v1/` al final), la **Publishable key** y la **Secret key**.
3. Vincula el proyecto y sube el esquema con los datos demo:

```bash
pnpm exec supabase login
pnpm exec supabase link --project-ref TU_PROJECT_REF
pnpm db:push               # migraciones + seed.sql
```

4. Crea el bucket público `media` en Storage y sube las imágenes con las rutas que usa `seed.sql` (`products/…`, `categories/…`, `banners/…`).
5. Crea usuarios en *Authentication → Users* y asigna su rol en el *SQL Editor*:

```sql
update public.profiles set role = 'admin'      where id = (select id from auth.users where email = 'tu@correo.com');
update public.profiles set role = 'demo_admin' where id = (select id from auth.users where email = 'demo@correo.com');
```

### 2. Desarrollo

```bash
pnpm dev                   # http://localhost:3000
```

### 3. Despliegue en Cloudflare

```bash
pnpm exec wrangler login
pnpm build
pnpm exec wrangler deploy --secrets-file secretos.json   # primera vez
```

`secretos.json` contiene `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_KEY`, `NUXT_SUPABASE_SECRET_KEY`, `NUXT_RESEND_API_KEY` (opcional, para los correos), `NUXT_MERCADOPAGO_ACCESS_TOKEN` y `NUXT_MERCADOPAGO_WEBHOOK_SECRET` (pagos), `NUXT_ANTHROPIC_API_KEY` y `NUXT_ASSISTANT_TURNSTILE_SECRET` (opcionales, para el asistente con IA; sin ambas responde sin IA) y, si quieres el botón de la cuenta demo, `NUXT_PUBLIC_DEMO_EMAIL` y `NUXT_PUBLIC_DEMO_PASSWORD`. **No lo subas al repositorio** y bórralo después. Luego define la URL pública:

```bash
pnpm exec wrangler secret put NUXT_PUBLIC_SITE_URL
```

Después de eso, **cada push a `master` se publica solo** (ver CI abajo). Para desplegar a mano: `pnpm deploy`; los secretos se conservan.

## Scripts

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo |
| `pnpm preview` | Build y ejecución local en el runtime de Cloudflare (`wrangler dev`) |
| `pnpm deploy` | Build y despliegue a Cloudflare |
| `pnpm lint` / `pnpm lint:fix` | ESLint (incluye reglas de accesibilidad) |
| `pnpm typecheck` | Verificación de tipos |
| `pnpm test` | Pruebas unitarias y de componentes (Vitest) |
| `pnpm test:e2e` | Pruebas E2E, SEO y accesibilidad (Playwright + axe). Con `E2E_BASE_URL` se ejecutan contra el sitio publicado |
| `pnpm test:e2e:readonly` | Las mismas, sin las marcadas `@writes` (las que crean pedidos, mensajes o reclamos) |
| `pnpm db:push` / `pnpm db:types` | Subir migraciones y datos a Supabase / regenerar tipos |

## CI (GitHub Actions)

- **`ci.yml`:** en cada PR y en cada push a `master`: lint, tipos, pruebas unitarias y build; luego las **E2E de solo lectura** (`pnpm test:e2e:readonly`) con los secrets `NUXT_PUBLIC_SUPABASE_URL` y `NUXT_PUBLIC_SUPABASE_KEY`. Las pruebas que escriben datos (`@writes`) no corren en el CI para no ensuciar la base de datos de la demo; se ejecutan a mano con `pnpm test:e2e`. Los PR desde *forks* no tienen acceso a los secrets y omiten las E2E.
- **Despliegue automático:** en cada push a `master`, si pasaron todas las verificaciones anteriores, el trabajo `deploy` construye la tienda, la publica en Cloudflare con `wrangler deploy` y comprueba que el sitio responda. Necesita los secrets `CLOUDFLARE_API_TOKEN` (token con la plantilla *Edit Cloudflare Workers*) y `CLOUDFLARE_ACCOUNT_ID`. Los despliegues aparecen en el entorno *production* del repositorio.
- **`keep-alive.yml`:** consulta Supabase cada 3 días para que el plan gratis no pause la demo. Necesita los mismos dos secrets. GitHub desactiva las tareas programadas tras 60 días sin actividad en el repositorio; si pasa, reactívala desde la pestaña *Actions*.

## Hoja de ruta

- [x] Catálogo, ficha de producto, carrito y checkout con boleta/factura y envío por departamento
- [x] Rediseño (modo claro y oscuro), fotos reales y 17 productos de ejemplo
- [x] Contacto, Nosotros, Preguntas frecuentes y Libro de Reclamaciones virtual
- [x] Despliegue en Cloudflare Workers
- [x] Reinicio nocturno de la demo (pg_cron)
- [x] Pagos en modo prueba con Mercado Pago (tarjeta y Yape)
- [x] Clientes en el panel: pedidos y total comprado por cada uno
- [x] Seguimiento de pedido sin cuenta, con número y correo (`/pedido/seguimiento`)
- [x] Envíos por zona y peso, con tarifas editables desde el panel (`/admin/envios`)
- [x] Devolución de pagos con Mercado Pago desde el panel
- [x] Asistente de compras con IA que responde con el catálogo y las preguntas frecuentes
- [x] Correos transaccionales (confirmación de pedido, copia del reclamo y contacto)
- [ ] Edición completa de productos, banners, preguntas frecuentes e imágenes en el panel
- [x] Comparador de productos (misma categoría, hasta 4)
- [x] Aviso de reposición de stock ("Avísame cuando llegue")
- [x] Selector completo de ubigeo (provincias y distritos)
- [ ] Analíticas de comportamiento con PostHog
- [ ] Facturación electrónica en modo demo (Nubefact)

## Créditos

Provincias y distritos: lista generada a partir de [peru-ubigeo](https://github.com/Komarcalabs/ubigeoperu) (MIT) y [ubigeo-peru](https://github.com/peru-code-dev/ubigeo-peru) (MIT).

Fotos de productos, categorías y banners: [Unsplash](https://unsplash.com) (licencia Unsplash, uso comercial permitido). Las marcas Andes Tech, Kallpa, Wayra Audio e Inti Devices son ficticias.
