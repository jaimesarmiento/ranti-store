import { describe, expect, it } from 'vitest'
import { formatOrderNumber, hasOnlinePayment, nextOrderStatuses, ORDER_STATUSES, percentChange } from '../../shared/utils/orders'

describe('nextOrderStatuses', () => {
  it('refunds an order paid online instead of cancelling it', () => {
    expect(nextOrderStatuses('paid', true)).toEqual(['shipped', 'refunded'])
    expect(nextOrderStatuses('pending')).toContain('cancelled')
  })

  it('knows which orders were charged online', () => {
    expect(hasOnlinePayment({ payment_provider: 'mercadopago', payment_state: 'approved' })).toBe(true)
    expect(hasOnlinePayment({ payment_provider: 'mercadopago', payment_state: 'refunded' })).toBe(false)
    // Sample orders name a provider but were never charged
    expect(hasOnlinePayment({ payment_provider: 'mercadopago', payment_state: null })).toBe(false)
  })

  it('lets a pending order be paid or cancelled', () => {
    expect(nextOrderStatuses('pending')).toEqual(['paid', 'cancelled'])
  })

  it('moves a paid order forward to shipped', () => {
    expect(nextOrderStatuses('paid')).toContain('shipped')
  })

  it('treats cancelled and refunded orders as final', () => {
    expect(nextOrderStatuses('cancelled')).toEqual([])
    expect(nextOrderStatuses('refunded')).toEqual([])
  })

  it('never goes back to pending', () => {
    for (const status of ORDER_STATUSES) {
      expect(nextOrderStatuses(status)).not.toContain('pending')
    }
  })
})

describe('percentChange', () => {
  it('rounds the change between periods', () => {
    expect(percentChange(112, 100)).toBe(12)
    expect(percentChange(96, 100)).toBe(-4)
  })

  it('returns 0 when both periods are empty', () => {
    expect(percentChange(0, 0)).toBe(0)
  })

  it('returns null when there is nothing to compare with', () => {
    expect(percentChange(50, 0)).toBeNull()
  })
})

describe('formatOrderNumber', () => {
  it('prefixes a hash', () => {
    expect(formatOrderNumber(1024)).toBe('#1024')
  })
})
