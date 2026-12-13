import { z } from './zod'

// Admin product form. Prices are typed in soles and stored in cents.

export const MAX_PRODUCT_IMAGES = 8
export const MAX_PRODUCT_SPECS = 30
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/** "Laptop Andes Pro 14\"" -> "laptop-andes-pro-14" (no accents, ñ -> n). */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '')
}

const soles = z.number('Ingresa un monto').min(0, 'No puede ser negativo').max(1_000_000, 'Monto demasiado alto')
  .refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Máximo 2 decimales')

export const productSpecSchema = z.object({
  key: z.string().trim().min(1, 'Ingresa el nombre').max(60),
  value: z.string().trim().min(1, 'Ingresa el valor').max(200),
})

export const productSchema = z
  .object({
    name: z.string().trim().min(3, 'Ingresa el nombre del producto').max(120),
    slug: z.string().trim().min(3, 'Mínimo 3 caracteres').max(80)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Solo minúsculas, números y guiones'),
    description: z.string().trim().max(5000).optional(),
    categoryId: z.number('Elige una categoría').int().positive('Elige una categoría'),
    brandId: z.number().int().positive().nullable().optional(),
    price: soles.refine(v => v > 0, 'El precio debe ser mayor a 0'),
    compareAt: soles.nullable().optional(),
    stock: z.number('Ingresa el stock').int('Debe ser un número entero').min(0, 'No puede ser negativo').max(100_000),
    weightGrams: z.number('Ingresa el peso').int('Gramos, sin decimales').min(1, 'Debe ser mayor a 0').max(100_000, 'Máximo 100 kg'),
    specs: z.array(productSpecSchema).max(MAX_PRODUCT_SPECS),
    images: z.array(z.string().min(1)).max(MAX_PRODUCT_IMAGES, `Máximo ${MAX_PRODUCT_IMAGES} fotos`),
    isPublished: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.compareAt != null && data.compareAt > 0 && data.compareAt <= data.price) {
      ctx.addIssue({ code: 'custom', path: ['compareAt'], message: 'El precio anterior debe ser mayor al precio actual' })
    }
    const keys = data.specs.map(s => s.key.trim().toLowerCase())
    keys.forEach((key, i) => {
      if (keys.indexOf(key) !== i) {
        ctx.addIssue({ code: 'custom', path: ['specs', i, 'key'], message: 'Especificación repetida' })
      }
    })
    if (data.isPublished && data.images.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['images'], message: 'Agrega al menos una foto para publicar' })
    }
  })

export type ProductInput = z.input<typeof productSchema>
/** Form values: the category starts empty (undefined) so the select shows its placeholder. */
export type ProductFormState = Omit<ProductInput, 'categoryId'> & { categoryId: number | undefined }
export type ProductData = z.output<typeof productSchema>

/** Database columns (snake_case, cents) for insert/update. */
export interface ProductRecord {
  name: string
  slug: string
  description: string | null
  category_id: number
  brand_id: number | null
  price_cents: number
  compare_at_cents: number | null
  stock: number
  weight_grams: number
  specs: Record<string, string>
  images: string[]
  is_published: boolean
}

const toCents = (soles: number) => Math.round(soles * 100)

export function toProductRecord(data: ProductData): ProductRecord {
  return {
    name: data.name,
    slug: data.slug,
    description: data.description || null,
    category_id: data.categoryId,
    brand_id: data.brandId ?? null,
    price_cents: toCents(data.price),
    compare_at_cents: data.compareAt ? toCents(data.compareAt) : null,
    stock: data.stock,
    weight_grams: data.weightGrams,
    specs: Object.fromEntries(data.specs.map(s => [s.key, s.value])),
    images: data.images,
    is_published: data.isPublished,
  }
}

export interface ProductRowLike {
  name: string
  slug: string
  description: string | null
  category_id: number | null
  brand_id: number | null
  price_cents: number
  compare_at_cents: number | null
  stock: number
  weight_grams: number
  specs: unknown
  images: string[]
  is_published: boolean
}

export function fromProductRecord(row: ProductRowLike): ProductFormState {
  const specs = row.specs && typeof row.specs === 'object' && !Array.isArray(row.specs)
    ? Object.entries(row.specs as Record<string, unknown>).map(([key, value]) => ({ key, value: String(value) }))
    : []
  return {
    name: row.name,
    slug: row.slug,
    description: row.description ?? '',
    categoryId: row.category_id ?? undefined,
    brandId: row.brand_id,
    price: row.price_cents / 100,
    compareAt: row.compare_at_cents == null ? null : row.compare_at_cents / 100,
    stock: row.stock,
    weightGrams: row.weight_grams,
    specs,
    images: [...row.images],
    isPublished: row.is_published,
  }
}

export function emptyProduct(): ProductFormState {
  return {
    name: '',
    slug: '',
    description: '',
    categoryId: undefined,
    brandId: null,
    price: 0,
    compareAt: null,
    stock: 0,
    weightGrams: 500,
    specs: [],
    images: [],
    isPublished: false,
  }
}
