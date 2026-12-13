import { describe, expect, it } from 'vitest'
import { averageTicketCents, isRecurring, whatsappUrl } from '../../shared/utils/customers'

describe('customers', () => {
  it('counts as recurring from the second paid order', () => {
    expect(isRecurring({ paid_orders_count: 1 })).toBe(false)
    expect(isRecurring({ paid_orders_count: 2 })).toBe(true)
  })
  it('averages only paid orders and never divides by zero', () => {
    expect(averageTicketCents({ spent_cents: 10000, paid_orders_count: 3 })).toBe(3333)
    expect(averageTicketCents({ spent_cents: 0, paid_orders_count: 0 })).toBe(0)
  })
  it('links WhatsApp only for Peruvian mobiles', () => {
    expect(whatsappUrl('987654321')).toBe('https://wa.me/51987654321')
    expect(whatsappUrl('014445555')).toBeNull()
    expect(whatsappUrl(null)).toBeNull()
  })
})
