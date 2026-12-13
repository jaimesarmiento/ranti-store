import { describe, expect, it } from 'vitest'
import {
  backInStockEmail,
  complaintCopyEmail,
  contactReceivedEmail,
  escapeHtml,
  orderConfirmationEmail,
  orderShippedEmail,
  paymentConfirmedEmail,
  paymentRefundedEmail,
  staffComplaintNotification,
  staffContactNotification,
  type StoreInfo,
} from '../../server/utils/email-templates'

// formatPEN uses a non-breaking space after S/
const plain = (value: string) => value.replace(/\s/g, ' ')

const store: StoreInfo = {
  siteUrl: 'https://ranti.jaimesarmiento.dev',
  companyName: 'Ranti Store S.A.C.',
  companyRuc: '20123456789',
  companyAddress: 'Av. Ejemplo 123, Miraflores',
  contactEmail: 'contact@ranti.jaimesarmiento.dev',
}

describe('escapeHtml', () => {
  it('neutralizes markup typed by customers', () => {
    expect(escapeHtml('<script>alert("x")</script> & \'y\''))
      .toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;')
  })
})

describe('paymentConfirmedEmail', () => {
  it('states the amount and escapes the name', () => {
    const email = paymentConfirmedEmail({ number: 1061, customerName: '<b>Ana', totalCents: 27300 }, store)
    expect(email.subject).toBe('Pago confirmado: pedido #1061')
    expect(plain(email.html)).toContain('S/ 273.00')
    expect(email.html).not.toContain('<b>Ana')
    expect(email.html).toContain('/pedido/seguimiento?pedido=1061"')
    expect(email.text).toContain('/pedido/seguimiento?pedido=1061')
  })
})

describe('paymentRefundedEmail', () => {
  it('states the amount and escapes the name', () => {
    const email = paymentRefundedEmail({ number: 1061, customerName: '<b>Ana', totalCents: 27300 }, store)
    expect(email.subject).toBe('Devolvimos el pago de tu pedido #1061')
    expect(plain(email.html)).toContain('S/ 273.00')
    expect(email.html).not.toContain('<b>Ana')
  })
})

describe('orderShippedEmail', () => {
  const address = { direccion: 'Av. Larco <1>', distrito: 'Miraflores', provincia: 'Lima', departamento: 'Lima' }

  it('links to the tracking page and escapes what the customer typed', () => {
    const email = orderShippedEmail({ number: 1061, customerName: '<b>Ana Quispe', address }, store)
    expect(email.subject).toBe('Tu pedido #1061 está en camino')
    expect(email.html).toContain('/pedido/seguimiento?pedido=1061"')
    expect(email.html).toContain('Av. Larco &lt;1&gt; — Miraflores, Lima, Lima')
    expect(email.html).not.toContain('<b>Ana')
    expect(email.text).toContain('/pedido/seguimiento?pedido=1061')
  })

  it('works without a name or address', () => {
    const email = orderShippedEmail({ number: 1061, customerName: null, address: {} }, store)
    expect(email.html).toContain('Tu pedido está en camino')
    expect(email.html).not.toContain('undefined')
  })
})

describe('orderConfirmationEmail', () => {
  const email = orderConfirmationEmail({
    number: 1061,
    customerName: 'Ana <b>Quispe</b>',
    createdAt: '2026-12-07T15:00:00Z',
    documentType: 'boleta',
    documentNumber: '12345678',
    items: [{ name: 'Inti Charge 65W', quantity: 2, unitPriceCents: 12900 }],
    subtotalCents: 25800,
    shippingCents: 1500,
    totalCents: 27300,
    address: { direccion: 'Av. Larco 100', distrito: 'Miraflores', provincia: 'Lima', departamento: 'Lima' },
  }, store)

  it('names the order in the subject', () => {
    expect(email.subject).toBe('Tu pedido #1061 en Ranti Store')
  })

  it('lists the items and totals in soles', () => {
    expect(email.html).toContain('Inti Charge 65W')
    expect(plain(email.html)).toContain('S/ 258.00')
    expect(plain(email.html)).toContain('S/ 273.00')
    expect(plain(email.text)).toContain('Total (IGV incluido): S/ 273.00')
  })

  it('escapes the customer name', () => {
    expect(email.html).not.toContain('<b>Quispe</b>')
  })

  it('says it is a demo store', () => {
    expect(email.text).toContain('tienda de demostración')
  })
})

describe('complaintCopyEmail', () => {
  const email = complaintCopyEmail({
    code: 'R-2026-000001',
    createdAt: '2026-12-07T15:00:00Z',
    consumerName: 'Luis Ramos',
    documentType: 'DNI',
    documentNumber: '12345678',
    address: 'Jr. Lima 200',
    phone: null,
    email: 'luis@ejemplo.pe',
    guardianName: null,
    itemType: 'producto',
    itemDescription: 'Audífonos',
    orderReference: '1061',
    claimedAmountCents: 19900,
    claimType: 'reclamo',
    detail: 'Llegaron sin el estuche de carga.',
    consumerRequest: 'Que me envíen el estuche.',
    responseDays: 15,
  }, store)

  it('includes the sheet number, seller and legal deadline', () => {
    expect(email.subject).toContain('R-2026-000001')
    expect(email.html).toContain('RUC 20123456789')
    expect(email.html).toContain('15 días hábiles')
    expect(plain(email.text)).toContain('Monto reclamado: S/ 199.00')
  })

  it('skips empty fields', () => {
    expect(email.text).not.toContain('Teléfono:')
  })
})

describe('contactReceivedEmail', () => {
  it('greets by first name and echoes the message', () => {
    const email = contactReceivedEmail({
      name: 'Ana Quispe',
      subjectLabel: 'Consulta de ventas',
      message: '¿Tienen la laptop en stock?',
      businessHours: 'Lunes a sábado de 9:00 a. m. a 7:00 p. m.',
    }, store)
    expect(email.text).toContain('Hola, Ana')
    expect(email.html).toContain('¿Tienen la laptop en stock?')
    expect(email.html).toContain('lunes a sábado')
  })
})

describe('store notifications', () => {
  it('summarizes a contact message with a link to the panel', () => {
    const email = staffContactNotification({
      name: 'Ana Quispe',
      email: 'ana@correo.pe',
      phone: '987654321',
      subjectLabel: 'Consulta de ventas',
      message: '¿Tienen stock?',
    }, store)
    expect(email.subject).toBe('Nuevo mensaje: Consulta de ventas - Ana Quispe')
    expect(email.html).toContain('ana@correo.pe')
    expect(email.text).toContain('https://ranti.jaimesarmiento.dev/admin/mensajes')
  })

  it('reminds the legal deadline for a complaint', () => {
    const email = staffComplaintNotification({
      code: 'R-2026-000002',
      claimType: 'queja',
      consumerName: 'Luis Ramos',
      email: 'luis@correo.pe',
      itemDescription: 'Atención en tienda',
      detail: 'Demoraron en responder.',
      responseDays: 15,
    }, store)
    expect(email.subject).toBe('Nueva queja R-2026-000002 - Luis Ramos')
    expect(email.text).toContain('Plazo: 15 días hábiles.')
  })
})

describe('backInStockEmail', () => {
  const email = backInStockEmail({
    name: 'Inti Power 20000',
    slug: 'inti-power-20000',
    priceCents: 14900,
    imageUrl: 'https://cdn.ejemplo.pe/power.jpg',
  }, store)

  it('links to the product page with its price', () => {
    expect(email.subject).toBe('Inti Power 20000 ya está disponible - Ranti Store')
    expect(email.html).toContain('https://ranti.jaimesarmiento.dev/productos/inti-power-20000')
    expect(plain(email.text)).toContain('S/ 149.00')
  })

  it('says it is the only notice for that product', () => {
    expect(email.text).toContain('único aviso')
  })
})
