import { describe, expect, it } from 'vitest'
import { orderTrackingSchema } from '../../shared/schemas/order-tracking'
import { isPayable, isPaymentInReview, trackingSteps } from '../../shared/utils/order-tracking'

describe('orderTrackingSchema', () => {
  it('accepts the number with or without #', () => {
    for (const number of ['1024', '#1024', ' # 1024 ']) {
      expect(orderTrackingSchema.parse({ number, email: 'ana@ejemplo.pe' }).number).toBe(1024)
    }
  })

  it('rejects anything else', () => {
    for (const number of ['', '#', 'abc', '10 24', '1234567890']) {
      expect(orderTrackingSchema.safeParse({ number, email: 'ana@ejemplo.pe' }).success).toBe(false)
    }
    expect(orderTrackingSchema.safeParse({ number: '1024', email: 'ana' }).success).toBe(false)
  })
})

describe('payment of a tracked order', () => {
  const now = Date.parse('2026-12-12T15:00:00Z')
  const order = { status: 'pending', payment_state: null, payment_attempts: 0, payment_started_at: null } as const

  it('can be paid while pending, also after a rejection', () => {
    expect(isPayable(order, now)).toBe(true)
    expect(isPayable({ ...order, payment_state: 'rejected', payment_attempts: 3 }, now)).toBe(true)
  })

  it('cannot be paid twice, when it is settled or out of attempts', () => {
    expect(isPayable({ ...order, payment_state: 'in_review' }, now)).toBe(false)
    expect(isPayable({ ...order, status: 'paid', payment_state: 'approved' }, now)).toBe(false)
    expect(isPayable({ ...order, status: 'cancelled' }, now)).toBe(false)
    expect(isPayable({ ...order, payment_state: 'rejected', payment_attempts: 10 }, now)).toBe(false)
  })

  it('waits for a charge in progress, but not forever', () => {
    const started = (minutes: number) => ({ ...order, payment_state: 'processing' as const, payment_attempts: 1, payment_started_at: new Date(now - minutes * 60_000).toISOString() })
    expect(isPaymentInReview(started(1), now)).toBe(true)
    expect(isPayable(started(1), now)).toBe(false)
    expect(isPayable(started(3), now)).toBe(true)
  })
})

describe('trackingSteps', () => {
  const dates = { createdAt: '2026-12-01T15:00:00Z', statusChangedAt: '2026-12-03T15:00:00Z' }

  it('marks the steps reached and dates the current one', () => {
    const steps = trackingSteps({ status: 'shipped', ...dates })!
    expect(steps.map(s => s.done)).toEqual([true, true, true, false])
    expect(steps.map(s => s.date)).toEqual([dates.createdAt, null, dates.statusChangedAt, null])
  })

  it('has no steps for a cancelled or refunded order', () => {
    expect(trackingSteps({ status: 'cancelled', ...dates })).toBeNull()
    expect(trackingSteps({ status: 'refunded', ...dates })).toBeNull()
  })
})
