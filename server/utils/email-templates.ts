import { formatPEN } from '../../shared/utils/money'
import { waitingLabel } from '../../shared/utils/stock'

// Transactional email templates. Plain HTML with inline styles and tables,
// the only layout email clients (Outlook, Gmail) render reliably. Every value
// that comes from a customer goes through escapeHtml.

export interface EmailContent {
  subject: string
  html: string
  text: string
}

export interface StoreInfo {
  siteUrl: string
  companyName: string
  companyRuc: string
  companyAddress: string
  contactEmail: string
}

const BLUE = '#2563eb'
const NAVY = '#0b1b5c'
const MUTED = '#475569'
const BORDER = '#e2e8f0'

const DEMO_NOTE = 'Ranti Store es una tienda de demostración: no se realizan cobros ni envíos reales.'

export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;')
}

const limaDate = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' })

export function formatLimaDate(iso: string): string {
  return limaDate.format(new Date(iso))
}

function layout(store: StoreInfo, preheader: string, body: string): string {
  return `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f1f5fb;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5fb;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid ${BORDER};">
<tr><td style="background:${NAVY};padding:20px 28px;">
<a href="${escapeHtml(store.siteUrl)}" style="color:#ffffff;font-size:22px;font-weight:bold;text-decoration:none;">ranti<span style="color:#60a5fa;">.</span></a>
</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6;">${body}</td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid ${BORDER};font-size:12px;line-height:1.5;color:${MUTED};">
${escapeHtml(store.companyName)} · RUC ${escapeHtml(store.companyRuc)}<br>${escapeHtml(store.companyAddress)}<br>
¿Dudas? Responde a este correo o escríbenos a ${escapeHtml(store.contactEmail)}.<br><br>${DEMO_NOTE}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

function heading(text: string): string {
  return `<h1 style="margin:0 0 12px;font-size:22px;color:${NAVY};">${escapeHtml(text)}</h1>`
}

function button(href: string, label: string): string {
  return `<p style="margin:24px 0 0;"><a href="${escapeHtml(href)}" style="display:inline-block;background:${BLUE};color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;">${escapeHtml(label)}</a></p>`
}

function detailRows(rows: [string, string | null | undefined][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:collapse;font-size:14px;">${rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<tr><td style="padding:6px 12px 6px 0;color:${MUTED};vertical-align:top;width:40%;">${escapeHtml(label)}</td><td style="padding:6px 0;vertical-align:top;white-space:pre-line;">${escapeHtml(value)}</td></tr>`)
    .join('')}</table>`
}

function textRows(rows: [string, string | null | undefined][]): string {
  return rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join('\n')
}

/** The page asks for the email: it must not travel in the link. */
const trackingUrl = (store: StoreInfo, number: number) => `${store.siteUrl}/pedido/seguimiento?pedido=${number}`

// ---------------------------------------------------------------------------
// Order confirmation
// ---------------------------------------------------------------------------

export interface ShippingAddress { direccion?: string, distrito?: string, provincia?: string, departamento?: string }

function addressLine(address: ShippingAddress): string {
  return [address.direccion, [address.distrito, address.provincia, address.departamento].filter(Boolean).join(', ')]
    .filter(Boolean)
    .join(' — ')
}

export interface OrderEmailData {
  number: number
  customerName: string | null
  createdAt: string
  documentType: 'boleta' | 'factura'
  documentNumber: string | null
  items: { name: string, quantity: number, unitPriceCents: number }[]
  subtotalCents: number
  shippingCents: number
  totalCents: number
  address: ShippingAddress
}

export function orderConfirmationEmail(order: OrderEmailData, store: StoreInfo): EmailContent {
  const name = order.customerName?.split(' ')[0] ?? ''
  const address = addressLine(order.address)
  const shipping = order.shippingCents ? formatPEN(order.shippingCents) : 'Gratis'
  const receipt = `${order.documentType === 'factura' ? 'Factura' : 'Boleta'}${order.documentNumber ? ` · ${order.documentType === 'factura' ? 'RUC' : 'DNI'} ${order.documentNumber}` : ''}`

  const items = order.items
    .map(i => `<tr><td style="padding:10px 0;border-bottom:1px solid ${BORDER};">${escapeHtml(i.name)}<br><span style="color:${MUTED};font-size:13px;">${i.quantity} × ${formatPEN(i.unitPriceCents)}</span></td><td align="right" style="padding:10px 0;border-bottom:1px solid ${BORDER};white-space:nowrap;">${formatPEN(i.unitPriceCents * i.quantity)}</td></tr>`)
    .join('')

  const totals = `<tr><td style="padding:8px 0 2px;color:${MUTED};">Subtotal</td><td align="right" style="padding:8px 0 2px;">${formatPEN(order.subtotalCents)}</td></tr>
<tr><td style="padding:2px 0;color:${MUTED};">Envío</td><td align="right" style="padding:2px 0;">${shipping}</td></tr>
<tr><td style="padding:8px 0 0;font-weight:bold;font-size:16px;">Total (IGV incluido)</td><td align="right" style="padding:8px 0 0;font-weight:bold;font-size:16px;">${formatPEN(order.totalCents)}</td></tr>`

  const html = layout(store, `Pedido #${order.number} por ${formatPEN(order.totalCents)}`, `
${heading(`¡Gracias por tu compra${name ? `, ${name}` : ''}!`)}
<p style="margin:0;">Registramos tu pedido <strong>#${order.number}</strong> el ${escapeHtml(formatLimaDate(order.createdAt))}. Está <strong>pendiente de pago</strong>; te avisaremos cuando se confirme.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0;border-collapse:collapse;font-size:14px;">${items}${totals}</table>
${detailRows([['Comprobante', receipt], ['Dirección de entrega', address]])}
${button(trackingUrl(store, order.number), 'Ver mi pedido')}`)

  const text = [
    `¡Gracias por tu compra${name ? `, ${name}` : ''}!`,
    `Registramos tu pedido #${order.number} el ${formatLimaDate(order.createdAt)}. Está pendiente de pago.`,
    '',
    ...order.items.map(i => `- ${i.name} (${i.quantity} × ${formatPEN(i.unitPriceCents)}): ${formatPEN(i.unitPriceCents * i.quantity)}`),
    '',
    `Subtotal: ${formatPEN(order.subtotalCents)}`,
    `Envío: ${shipping}`,
    `Total (IGV incluido): ${formatPEN(order.totalCents)}`,
    '',
    textRows([['Comprobante', receipt], ['Dirección de entrega', address]]),
    '',
    `Ver mi pedido: ${trackingUrl(store, order.number)}`,
    '',
    DEMO_NOTE,
  ].join('\n')

  return { subject: `Tu pedido #${order.number} en Ranti Store`, html, text }
}

export interface PaymentEmailData {
  number: number
  customerName: string | null
  totalCents: number
}

export function paymentConfirmedEmail(p: PaymentEmailData, store: StoreInfo): EmailContent {
  const name = p.customerName?.split(' ')[0] ?? ''
  const title = `¡Pago confirmado${name ? `, ${name}` : ''}!`

  const html = layout(store, `Recibimos tu pago de ${formatPEN(p.totalCents)}`, `
${heading(title)}
<p style="margin:0;">Recibimos tu pago de <strong>${formatPEN(p.totalCents)}</strong> por el pedido <strong>#${p.number}</strong>. Ya lo estamos preparando; te avisaremos cuando salga a reparto.</p>
${button(trackingUrl(store, p.number), 'Ver mi pedido')}`)

  const text = [
    title,
    `Recibimos tu pago de ${formatPEN(p.totalCents)} por el pedido #${p.number}. Ya lo estamos preparando; te avisaremos cuando salga a reparto.`,
    '',
    `Ver su avance: ${trackingUrl(store, p.number)}`,
    '',
    DEMO_NOTE,
  ].join('\n')

  return { subject: `Pago confirmado: pedido #${p.number}`, html, text }
}

export function paymentRefundedEmail(p: PaymentEmailData, store: StoreInfo): EmailContent {
  const name = p.customerName?.split(' ')[0] ?? ''
  const title = `${name ? `${name}, devolvimos` : 'Devolvimos'} tu pago`
  const note = 'Vuelve al mismo medio de pago que usaste. Según tu banco, puede tardar unos días en aparecer.'

  const html = layout(store, `Devolvimos ${formatPEN(p.totalCents)} de tu pedido #${p.number}`, `
${heading(title)}
<p style="margin:0;">Devolvimos <strong>${formatPEN(p.totalCents)}</strong> por el pedido <strong>#${p.number}</strong>. ${note}</p>
${button(trackingUrl(store, p.number), 'Ver mi pedido')}`)

  const text = [
    title,
    `Devolvimos ${formatPEN(p.totalCents)} por el pedido #${p.number}. ${note}`,
    '',
    `Ver mi pedido: ${trackingUrl(store, p.number)}`,
    '',
    DEMO_NOTE,
  ].join('\n')

  return { subject: `Devolvimos el pago de tu pedido #${p.number}`, html, text }
}

export interface ShippedEmailData {
  number: number
  customerName: string | null
  address: ShippingAddress
}

export function orderShippedEmail(o: ShippedEmailData, store: StoreInfo): EmailContent {
  const name = o.customerName?.split(' ')[0] ?? ''
  const title = `${name ? `${name}, tu` : 'Tu'} pedido está en camino`
  const address = addressLine(o.address)

  const html = layout(store, `Tu pedido #${o.number} salió a reparto`, `
${heading(title)}
<p style="margin:0;">Tu pedido <strong>#${o.number}</strong> ya salió a reparto. Lo entregaremos en la dirección que indicaste al comprar.</p>
${detailRows([['Dirección de entrega', address]])}
${button(trackingUrl(store, o.number), 'Ver mi pedido')}`)

  const text = [
    title,
    `Tu pedido #${o.number} ya salió a reparto. Lo entregaremos en la dirección que indicaste al comprar.`,
    '',
    textRows([['Dirección de entrega', address]]),
    '',
    `Ver mi pedido: ${trackingUrl(store, o.number)}`,
    '',
    DEMO_NOTE,
  ].join('\n')

  return { subject: `Tu pedido #${o.number} está en camino`, html, text }
}

// ---------------------------------------------------------------------------
// Libro de Reclamaciones: copy of the complaint sheet for the consumer
// ---------------------------------------------------------------------------

export interface ComplaintEmailData {
  code: string
  createdAt: string
  consumerName: string
  documentType: string
  documentNumber: string
  address: string
  phone: string | null
  email: string
  guardianName: string | null
  itemType: 'producto' | 'servicio'
  itemDescription: string
  orderReference: string | null
  claimedAmountCents: number | null
  claimType: 'reclamo' | 'queja'
  detail: string
  consumerRequest: string
  responseDays: number
}

export function complaintCopyEmail(c: ComplaintEmailData, store: StoreInfo): EmailContent {
  const kind = c.claimType === 'reclamo' ? 'Reclamo' : 'Queja'
  const rows: [string, string | null | undefined][] = [
    ['Hoja de reclamación', c.code],
    ['Fecha', formatLimaDate(c.createdAt)],
    ['Proveedor', `${store.companyName} · RUC ${store.companyRuc}`],
    ['Consumidor', c.consumerName],
    ['Documento', `${c.documentType} ${c.documentNumber}`],
    ['Domicilio', c.address],
    ['Teléfono', c.phone],
    ['Correo', c.email],
    ['Padre, madre o apoderado', c.guardianName],
    ['Bien contratado', `${c.itemType === 'producto' ? 'Producto' : 'Servicio'}: ${c.itemDescription}`],
    ['Pedido', c.orderReference],
    ['Monto reclamado', c.claimedAmountCents != null ? formatPEN(c.claimedAmountCents) : null],
    ['Tipo', kind],
    ['Detalle', c.detail],
    ['Pedido del consumidor', c.consumerRequest],
  ]

  const html = layout(store, `Copia de tu hoja de reclamación ${c.code}`, `
${heading('Recibimos tu hoja de reclamación')}
<p style="margin:0;">Esta es la copia de tu ${kind.toLowerCase()} registrado en nuestro Libro de Reclamaciones virtual. Te responderemos en un plazo máximo de <strong>${c.responseDays} días hábiles</strong>.</p>
${detailRows(rows)}
<p style="margin:0;font-size:13px;color:${MUTED};">Reclamo: disconformidad relacionada con los productos o servicios. Queja: disconformidad no relacionada con los productos o servicios, o malestar respecto a la atención al público. La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.</p>`)

  const text = [
    'Recibimos tu hoja de reclamación',
    `Te responderemos en un plazo máximo de ${c.responseDays} días hábiles.`,
    '',
    textRows(rows),
    '',
    DEMO_NOTE,
  ].join('\n')

  return { subject: `Hoja de reclamación ${c.code} - Ranti Store`, html, text }
}

// ---------------------------------------------------------------------------
// Libro de Reclamaciones: seller's answer to the consumer
// ---------------------------------------------------------------------------

export interface ComplaintResponseEmailData {
  code: string
  createdAt: string
  respondedAt: string
  consumerName: string
  claimType: 'reclamo' | 'queja'
  detail: string
  consumerRequest: string
  response: string
}

export function complaintResponseEmail(c: ComplaintResponseEmailData, store: StoreInfo): EmailContent {
  const kind = c.claimType === 'reclamo' ? 'reclamo' : 'queja'
  const rows: [string, string | null | undefined][] = [
    ['Hoja de reclamación', c.code],
    ['Registrada el', formatLimaDate(c.createdAt)],
    ['Respondida el', formatLimaDate(c.respondedAt)],
    ['Proveedor', `${store.companyName} · RUC ${store.companyRuc}`],
    ['Tu detalle', c.detail],
    ['Lo que solicitaste', c.consumerRequest],
  ]

  const html = layout(store, `Respuesta a tu hoja de reclamación ${c.code}`, `
${heading(`Respuesta a tu ${kind}`)}
<p style="margin:0;">Hola ${escapeHtml(c.consumerName)}, esta es nuestra respuesta a tu ${kind} registrado en el Libro de Reclamaciones.</p>
<div style="margin:20px 0;padding:16px;border-left:4px solid ${BLUE};background:#f1f5fb;white-space:pre-line;">${escapeHtml(c.response)}</div>
${detailRows(rows)}
<p style="margin:0;font-size:13px;color:${MUTED};">Si no estás conforme con la respuesta, puedes responder a este correo o acudir al INDECOPI. La formulación del reclamo no impide acudir a otras vías de solución de controversias.</p>`)

  const text = [
    `Respuesta a tu ${kind} ${c.code}`,
    '',
    c.response,
    '',
    textRows(rows),
    '',
    'Si no estás conforme con la respuesta, puedes responder a este correo o acudir al INDECOPI.',
    DEMO_NOTE,
  ].join('\n')

  return { subject: `Respuesta a tu hoja de reclamación ${c.code} - Ranti Store`, html, text }
}

// ---------------------------------------------------------------------------
// Contact form acknowledgement
// ---------------------------------------------------------------------------

export interface ContactEmailData {
  name: string
  subjectLabel: string
  message: string
  businessHours: string
}

export function contactReceivedEmail(m: ContactEmailData, store: StoreInfo): EmailContent {
  const name = m.name.split(' ')[0]
  const html = layout(store, 'Recibimos tu mensaje', `
${heading(`Hola, ${name}`)}
<p style="margin:0;">Recibimos tu mensaje y te responderemos lo antes posible. Nuestro horario de atención es ${escapeHtml(m.businessHours.charAt(0).toLowerCase() + m.businessHours.slice(1))}.</p>
${detailRows([['Asunto', m.subjectLabel], ['Tu mensaje', m.message]])}
${button(`${store.siteUrl}/preguntas-frecuentes`, 'Ver preguntas frecuentes')}`)

  const text = [
    `Hola, ${name}`,
    'Recibimos tu mensaje y te responderemos lo antes posible.',
    '',
    textRows([['Asunto', m.subjectLabel], ['Tu mensaje', m.message]]),
    '',
    DEMO_NOTE,
  ].join('\n')

  return { subject: 'Recibimos tu mensaje - Ranti Store', html, text }
}

// ---------------------------------------------------------------------------
// Notifications for the store (sent to the contact address)
// ---------------------------------------------------------------------------

export interface StaffContactData {
  name: string
  email: string
  phone: string | null
  subjectLabel: string
  message: string
}

export function staffContactNotification(m: StaffContactData, store: StoreInfo): EmailContent {
  const rows: [string, string | null | undefined][] = [
    ['Nombre', m.name],
    ['Correo', m.email],
    ['Celular', m.phone],
    ['Asunto', m.subjectLabel],
    ['Mensaje', m.message],
  ]
  const html = layout(store, `${m.subjectLabel}: ${m.name}`, `
${heading('Nuevo mensaje de contacto')}
<p style="margin:0;">Responde a este correo para contestarle directamente a ${escapeHtml(m.name)}.</p>
${detailRows(rows)}
${button(`${store.siteUrl}/admin/mensajes`, 'Ver en el panel')}`)

  return {
    subject: `Nuevo mensaje: ${m.subjectLabel} - ${m.name}`,
    html,
    text: ['Nuevo mensaje de contacto', '', textRows(rows), '', `Panel: ${store.siteUrl}/admin/mensajes`].join('\n'),
  }
}

export interface StaffComplaintData {
  code: string
  claimType: 'reclamo' | 'queja'
  consumerName: string
  email: string
  itemDescription: string
  detail: string
  responseDays: number
}

export function staffComplaintNotification(c: StaffComplaintData, store: StoreInfo): EmailContent {
  const kind = c.claimType === 'reclamo' ? 'Reclamo' : 'Queja'
  const title = c.claimType === 'reclamo' ? 'Nuevo reclamo' : 'Nueva queja'
  const rows: [string, string | null | undefined][] = [
    ['Hoja', c.code],
    ['Tipo', kind],
    ['Consumidor', c.consumerName],
    ['Correo', c.email],
    ['Bien contratado', c.itemDescription],
    ['Detalle', c.detail],
  ]
  const html = layout(store, `${kind} ${c.code} de ${c.consumerName}`, `
${heading(`${title} en el Libro de Reclamaciones`)}
<p style="margin:0;">El plazo legal para responder es de <strong>${c.responseDays} días hábiles</strong>.</p>
${detailRows(rows)}
${button(`${store.siteUrl}/admin/reclamos`, 'Ver en el panel')}`)

  return {
    subject: `${title} ${c.code} - ${c.consumerName}`,
    html,
    text: [`${title} en el Libro de Reclamaciones`, `Plazo: ${c.responseDays} días hábiles.`, '', textRows(rows), '', `Panel: ${store.siteUrl}/admin/reclamos`].join('\n'),
  }
}

// ---------------------------------------------------------------------------
// "Avísame cuando llegue": the product is back in stock
// ---------------------------------------------------------------------------

export interface BackInStockData {
  name: string
  slug: string
  priceCents: number
  imageUrl: string | null
}

export function backInStockEmail(p: BackInStockData, store: StoreInfo): EmailContent {
  const url = `${store.siteUrl}/productos/${encodeURIComponent(p.slug)}`
  const image = p.imageUrl
    ? `<p style="margin:20px 0 0;text-align:center;"><img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" width="240" style="max-width:100%;height:auto;border-radius:8px;"></p>`
    : ''

  const html = layout(store, `${p.name} volvió a estar disponible`, `
${heading('¡Ya llegó!')}
<p style="margin:0;">El producto que esperabas volvió a tener stock. Las unidades son limitadas, así que te recomendamos no esperar mucho.</p>
${image}
<p style="margin:16px 0 0;text-align:center;font-size:17px;font-weight:bold;">${escapeHtml(p.name)}</p>
<p style="margin:4px 0 0;text-align:center;font-size:17px;color:${BLUE};font-weight:bold;">${formatPEN(p.priceCents)}</p>
<div style="text-align:center;">${button(url, 'Ver producto')}</div>
<p style="margin:24px 0 0;font-size:13px;color:${MUTED};">Recibes este correo porque pediste que te avisáramos. Es el único aviso que te enviaremos por este producto.</p>`)

  const text = [
    '¡Ya llegó!',
    `${p.name} volvió a tener stock: ${formatPEN(p.priceCents)}.`,
    `Míralo aquí: ${url}`,
    '',
    'Es el único aviso que te enviaremos por este producto.',
    DEMO_NOTE,
  ].join('\n')

  return { subject: `${p.name} ya está disponible - Ranti Store`, html, text }
}

// ---------------------------------------------------------------------------
// Staff: products running low
// ---------------------------------------------------------------------------

export interface LowStockItem {
  id: number
  name: string
  stock: number
  /** People waiting with "Avísame cuando llegue" */
  waiting: number
}

function stockLabel(stock: number): string {
  if (stock === 0) return 'Agotado'
  return stock === 1 ? 'Queda 1 unidad' : `Quedan ${stock} unidades`
}

export function staffLowStockNotification(items: LowStockItem[], threshold: number, store: StoreInfo): EmailContent {
  const title = items.length === 1 ? `Stock bajo: ${items[0]!.name}` : `${items.length} productos con stock bajo`
  const rows: [string, string][] = items.map(item => [
    item.name,
    item.waiting ? `${stockLabel(item.stock)} · ${waitingLabel(item.waiting)}` : stockLabel(item.stock),
  ])

  const html = layout(store, title, `
${heading(items.length === 1 ? 'Un producto se está agotando' : 'Productos que se están agotando')}
<p style="margin:0;">Estos productos bajaron a ${threshold} unidades o menos. Te avisaremos otra vez solo si se reponen y vuelven a bajar.</p>
${detailRows(rows)}
${button(`${store.siteUrl}/admin/productos`, 'Ver en el panel')}`)

  return {
    subject: title,
    html,
    text: [
      'Productos que se están agotando',
      `Bajaron a ${threshold} unidades o menos.`,
      '',
      textRows(rows),
      '',
      `Panel: ${store.siteUrl}/admin/productos`,
    ].join('\n'),
  }
}
