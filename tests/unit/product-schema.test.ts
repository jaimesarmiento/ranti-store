import { describe, expect, it } from 'vitest'
import {
  emptyProduct,
  fromProductRecord,
  productSchema,
  slugify,
  toProductRecord,
  type ProductInput,
} from '../../shared/schemas/product'

const paths = (r: { success: boolean, error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.success ? [] : r.error!.issues.map(i => i.path.join('.'))

const valid: ProductInput = {
  name: 'Laptop Andes Pro 14',
  slug: 'laptop-andes-pro-14',
  description: 'Ligera y potente.',
  categoryId: 1,
  brandId: 2,
  price: 4299.9,
  compareAt: 4799,
  stock: 12,
  weightGrams: 2400,
  specs: [{ key: 'Procesador', value: 'Intel Core i7' }, { key: 'RAM', value: '16 GB' }],
  images: ['products/andes-pro-14-1.webp'],
  isPublished: true,
}

describe('slugify', () => {
  it('removes accents, symbols and extra dashes', () => {
    expect(slugify('Audífonos Ñusta  Pro 2" (Negro)')).toBe('audifonos-nusta-pro-2-negro')
    expect(slugify('  --Hola--  ')).toBe('hola')
  })

  it('keeps URLs short without a trailing dash', () => {
    const slug = slugify(`${'a'.repeat(79)} b`)
    expect(slug.length).toBeLessThanOrEqual(80)
    expect(slug.endsWith('-')).toBe(false)
  })
})

describe('productSchema', () => {
  it('accepts a complete product', () => {
    expect(productSchema.safeParse(valid).success).toBe(true)
  })

  it('requires name, category and a positive price', () => {
    expect(paths(productSchema.safeParse({ ...valid, name: 'a', categoryId: 0, price: 0 })))
      .toEqual(expect.arrayContaining(['name', 'categoryId', 'price']))
  })

  it('rejects invalid URLs and more than two decimals', () => {
    expect(paths(productSchema.safeParse({ ...valid, slug: 'Con Espacios', price: 10.999 })))
      .toEqual(expect.arrayContaining(['slug', 'price']))
  })

  it('needs the previous price to be higher than the current one', () => {
    expect(paths(productSchema.safeParse({ ...valid, compareAt: 4299.9 }))).toContain('compareAt')
    expect(productSchema.safeParse({ ...valid, compareAt: null }).success).toBe(true)
  })

  it('flags repeated specs and a published product without photos', () => {
    const result = productSchema.safeParse({
      ...valid,
      images: [],
      specs: [{ key: 'RAM', value: '16 GB' }, { key: 'ram', value: '32 GB' }],
    })
    expect(paths(result)).toEqual(expect.arrayContaining(['specs.1.key', 'images']))
  })

  it('lets a draft be saved without photos', () => {
    expect(productSchema.safeParse({ ...valid, images: [], isPublished: false }).success).toBe(true)
  })

  it('rejects the empty form', () => {
    expect(productSchema.safeParse(emptyProduct()).success).toBe(false)
  })
})

describe('product record mapping', () => {
  it('stores prices in cents and specs as an object', () => {
    const record = toProductRecord(productSchema.parse(valid))
    expect(record).toMatchObject({
      price_cents: 429990,
      compare_at_cents: 479900,
      category_id: 1,
      brand_id: 2,
      weight_grams: 2400,
      specs: { Procesador: 'Intel Core i7', RAM: '16 GB' },
      is_published: true,
    })
  })

  it('stores an empty description and no offer as null', () => {
    const record = toProductRecord(productSchema.parse({ ...valid, description: '', compareAt: null, brandId: null }))
    expect(record).toMatchObject({ description: null, compare_at_cents: null, brand_id: null })
  })

  it('round-trips a database row', () => {
    const record = toProductRecord(productSchema.parse(valid))
    expect(fromProductRecord({ ...record, specs: record.specs })).toEqual(valid)
  })
})
