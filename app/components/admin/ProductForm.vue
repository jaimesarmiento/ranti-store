<script setup lang="ts">
import type { FormErrorEvent, FormSubmitEvent } from '@nuxt/ui'
import { listBrands, listCategories } from '~/services/catalog'
import {
  createProduct,
  deleteProduct,
  removeProductImages,
  updateProduct,
  uploadProductImage,
} from '~/services/admin-products'
import { validateImageFile } from '~/services/media'
import {
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_SPECS,
  productSchema,
  slugify,
  toProductRecord,
  type ProductData,
  type ProductFormState,
} from '~~/shared/schemas/product'

const props = defineProps<{
  initial: ProductFormState
  /** Present when editing an existing product. */
  productId?: number
}>()

const emit = defineEmits<{ saved: [id: number] }>()

const client = useSupabaseClient()
const toast = useToast()
const mediaUrl = useMediaUrl()
const { isReadOnly } = useStaff()

const state = reactive<ProductFormState>(structuredClone(toRaw(props.initial)))
const isNew = computed(() => props.productId === undefined)

const [{ data: categories }, { data: brands }] = await Promise.all([
  useAsyncData('admin-categories', () => listCategories(client), { default: () => [] }),
  useAsyncData('admin-brands', () => listBrands(client), { default: () => [] }),
])

const categoryItems = computed(() => categories.value.map(c => ({ label: c.name, value: c.id })))
const brandItems = computed(() => [
  { label: 'Sin marca', value: 0 },
  ...brands.value.map(b => ({ label: b.name, value: b.id })),
])
const brandModel = computed({
  get: () => state.brandId ?? 0,
  set: (value: number) => { state.brandId = value || null },
})

// The URL follows the name until it is edited by hand (new products only:
// changing the URL of a published product breaks shared links)
const slugTouched = ref(!isNew.value)
watch(() => state.name, (name) => {
  if (!slugTouched.value) state.slug = slugify(name ?? '')
})

const discount = computed(() => discountPercent(
  Math.round((state.price ?? 0) * 100),
  state.compareAt ? Math.round(state.compareAt * 100) : null,
))

// --- Photos ---------------------------------------------------------------
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
const uploading = ref(0)
// Uploaded in this visit and not saved yet: removed if the form is left
const unsavedUploads = new Set<string>()

async function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  const room = MAX_PRODUCT_IMAGES - state.images.length
  if (files.length > room) {
    toast.add({ title: `Máximo ${MAX_PRODUCT_IMAGES} fotos por producto`, color: 'warning' })
  }
  await Promise.all(files.slice(0, Math.max(0, room)).map(async (file) => {
    const invalid = validateImageFile(file)
    if (invalid) {
      toast.add({ title: 'Foto no válida', description: invalid, color: 'error' })
      return
    }
    uploading.value++
    try {
      const path = await uploadProductImage(client, file, state.slug || slugify(state.name ?? ''))
      unsavedUploads.add(path)
      state.images.push(path)
    }
    catch (e) {
      toast.add({ title: 'No se pudo subir la foto', description: (e as Error).message, color: 'error' })
    }
    finally {
      uploading.value--
    }
  }))
}

function moveImage(index: number, offset: -1 | 1) {
  const target = index + offset
  if (target < 0 || target >= state.images.length) return
  const [image] = state.images.splice(index, 1)
  state.images.splice(target, 0, image!)
}

function removeImage(index: number) {
  state.images.splice(index, 1)
}

// --- Specs ----------------------------------------------------------------
function addSpec() {
  state.specs.push({ key: '', value: '' })
}

function removeSpec(index: number) {
  state.specs.splice(index, 1)
}

// --- Save -----------------------------------------------------------------
const saving = ref(false)
let saved = false

async function onSubmit(event: FormSubmitEvent<ProductData>) {
  saving.value = true
  try {
    const record = toProductRecord(event.data)
    const id = props.productId ?? await createProduct(client, record)
    if (props.productId !== undefined) await updateProduct(client, props.productId, record)

    // Photos taken out of the product are deleted once the change is saved
    const dropped = props.initial.images.filter(path => !record.images.includes(path))
    await removeProductImages(client, dropped)

    saved = true
    unsavedUploads.clear()
    toast.add({
      title: isNew.value ? 'Producto creado' : 'Cambios guardados',
      description: record.is_published ? 'En la tienda puede tardar hasta 10 minutos en actualizarse.' : undefined,
      color: 'success',
      icon: 'i-lucide-check',
    })
    await refreshNuxtData('admin-products')
    emit('saved', id)
  }
  catch (e) {
    toast.add({ title: 'No se pudo guardar', description: (e as Error).message, color: 'error' })
  }
  finally {
    saving.value = false
  }
}

function onError(event: FormErrorEvent) {
  const first = event.errors[0]
  if (first?.id) document.getElementById(first.id)?.focus()
  toast.add({ title: 'Revisa los campos marcados', color: 'warning' })
}

onBeforeUnmount(() => {
  if (!saved && unsavedUploads.size) removeProductImages(client, [...unsavedUploads])
})

// --- Delete ---------------------------------------------------------------
const confirmingDelete = ref(false)
const deleting = ref(false)

async function onDelete() {
  if (props.productId === undefined) return
  deleting.value = true
  try {
    await deleteProduct(client, props.productId, [...new Set([...props.initial.images, ...state.images])])
    saved = true
    toast.add({ title: 'Producto eliminado', color: 'success', icon: 'i-lucide-trash-2' })
    await navigateTo('/admin/productos')
  }
  catch (e) {
    toast.add({ title: 'No se pudo eliminar', description: (e as Error).message, color: 'error' })
  }
  finally {
    deleting.value = false
    confirmingDelete.value = false
  }
}
</script>

<template>
  <UForm
    :schema="productSchema"
    :state="state"
    :disabled="isReadOnly"
    class="space-y-6"
    @submit="onSubmit"
    @error="onError"
  >
    <div class="grid gap-6 lg:grid-cols-3">
      <div class="space-y-6 lg:col-span-2">
        <UCard>
          <template #header>
            <h2 class="font-semibold text-highlighted">
              Información general
            </h2>
          </template>
          <div class="space-y-4">
            <UFormField
              label="Nombre"
              name="name"
              required
            >
              <UInput
                v-model="state.name"
                placeholder="Laptop Andes Pro 14"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="URL del producto"
              name="slug"
              required
              :help="`/productos/${state.slug || '…'}${isNew ? '' : ' · Si la cambias, los enlaces compartidos dejarán de funcionar.'}`"
            >
              <UInput
                v-model="state.slug"
                class="w-full"
                @update:model-value="slugTouched = true"
              />
            </UFormField>
            <UFormField
              label="Descripción"
              name="description"
            >
              <UTextarea
                v-model="state.description"
                :rows="5"
                autoresize
                class="w-full"
              />
            </UFormField>
          </div>
        </UCard>

        <UCard>
          <template #header>
            <div class="flex items-center justify-between gap-3">
              <div>
                <h2 class="font-semibold text-highlighted">
                  Fotos
                </h2>
                <p class="text-sm text-muted">
                  La primera es la principal. Se optimizan a WebP al subirlas.
                </p>
              </div>
              <UButton
                label="Subir fotos"
                icon="i-lucide-upload"
                color="neutral"
                variant="outline"
                :loading="uploading > 0"
                :disabled="isReadOnly || state.images.length >= MAX_PRODUCT_IMAGES"
                @click="fileInput?.click()"
              />
              <input
                ref="fileInput"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                class="sr-only"
                tabindex="-1"
                aria-hidden="true"
                @change="onFiles"
              >
            </div>
          </template>

          <UFormField name="images">
            <ul
              v-if="state.images.length"
              class="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              <li
                v-for="(image, i) in state.images"
                :key="image"
                class="group relative overflow-hidden rounded-lg border border-default bg-elevated"
              >
                <img
                  :src="mediaUrl(image)"
                  :alt="`Foto ${i + 1} de ${state.name || 'el producto'}`"
                  class="aspect-square w-full object-contain p-2"
                  loading="lazy"
                >
                <UBadge
                  v-if="i === 0"
                  label="Principal"
                  size="sm"
                  class="absolute left-2 top-2"
                />
                <div class="flex justify-between gap-1 border-t border-default bg-default p-1">
                  <div class="flex gap-1">
                    <UButton
                      icon="i-lucide-chevron-left"
                      size="xs"
                      color="neutral"
                      variant="ghost"
                      :disabled="isReadOnly || i === 0"
                      :aria-label="`Mover foto ${i + 1} a la izquierda`"
                      @click="moveImage(i, -1)"
                    />
                    <UButton
                      icon="i-lucide-chevron-right"
                      size="xs"
                      color="neutral"
                      variant="ghost"
                      :disabled="isReadOnly || i === state.images.length - 1"
                      :aria-label="`Mover foto ${i + 1} a la derecha`"
                      @click="moveImage(i, 1)"
                    />
                  </div>
                  <UButton
                    icon="i-lucide-trash-2"
                    size="xs"
                    color="error"
                    variant="ghost"
                    :disabled="isReadOnly"
                    :aria-label="`Quitar foto ${i + 1}`"
                    @click="removeImage(i)"
                  />
                </div>
              </li>
            </ul>
            <button
              v-else
              type="button"
              class="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-default p-8 text-sm text-muted transition hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-60"
              :disabled="isReadOnly"
              @click="fileInput?.click()"
            >
              <UIcon
                name="i-lucide-image-plus"
                class="size-8"
              />
              Sube hasta {{ MAX_PRODUCT_IMAGES }} fotos (JPG, PNG, WebP o AVIF)
            </button>
          </UFormField>
        </UCard>

        <UCard>
          <template #header>
            <div class="flex items-center justify-between gap-3">
              <div>
                <h2 class="font-semibold text-highlighted">
                  Especificaciones
                </h2>
                <p class="text-sm text-muted">
                  Se muestran en la ficha y en el comparador.
                </p>
              </div>
              <UButton
                label="Agregar"
                icon="i-lucide-plus"
                color="neutral"
                variant="outline"
                :disabled="isReadOnly || state.specs.length >= MAX_PRODUCT_SPECS"
                @click="addSpec"
              />
            </div>
          </template>

          <ul
            v-if="state.specs.length"
            class="space-y-3"
          >
            <li
              v-for="(spec, i) in state.specs"
              :key="i"
              class="flex items-start gap-2"
            >
              <UFormField
                :name="`specs.${i}.key`"
                class="w-2/5"
              >
                <UInput
                  v-model="spec.key"
                  placeholder="Procesador"
                  :aria-label="`Nombre de la especificación ${i + 1}`"
                  class="w-full"
                />
              </UFormField>
              <UFormField
                :name="`specs.${i}.value`"
                class="flex-1"
              >
                <UInput
                  v-model="spec.value"
                  placeholder="Intel Core i7-1355U"
                  :aria-label="`Valor de la especificación ${i + 1}`"
                  class="w-full"
                />
              </UFormField>
              <UButton
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                :disabled="isReadOnly"
                :aria-label="`Quitar especificación ${i + 1}`"
                @click="removeSpec(i)"
              />
            </li>
          </ul>
          <p
            v-else
            class="text-sm text-muted"
          >
            Sin especificaciones todavía.
          </p>
        </UCard>
      </div>

      <div class="space-y-6">
        <UCard>
          <template #header>
            <h2 class="font-semibold text-highlighted">
              Estado
            </h2>
          </template>
          <UFormField
            name="isPublished"
            description="Visible en la tienda y en el buscador."
          >
            <USwitch
              v-model="state.isPublished"
              label="Publicado"
            />
          </UFormField>
        </UCard>

        <UCard>
          <template #header>
            <h2 class="font-semibold text-highlighted">
              Precio e inventario
            </h2>
          </template>
          <div class="space-y-4">
            <UFormField
              label="Precio (S/)"
              name="price"
              required
              help="Incluye IGV."
            >
              <UInputNumber
                v-model="state.price"
                :min="0"
                :step="0.01"
                :format-options="{ minimumFractionDigits: 2, maximumFractionDigits: 2 }"
                locale="es-PE"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="Precio anterior (S/)"
              name="compareAt"
              :help="discount ? `Se mostrará como oferta: -${discount}%` : 'Opcional: llénalo para mostrar una oferta.'"
            >
              <UInputNumber
                v-model="state.compareAt"
                :min="0"
                :step="0.01"
                :format-options="{ minimumFractionDigits: 2, maximumFractionDigits: 2 }"
                locale="es-PE"
                placeholder="Sin oferta"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="Stock"
              name="stock"
              required
            >
              <UInputNumber
                v-model="state.stock"
                :min="0"
                :step="1"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="Peso con empaque (g)"
              name="weightGrams"
              required
              help="Se usa para calcular el envío."
            >
              <UInputNumber
                v-model="state.weightGrams"
                :min="1"
                :step="100"
                :step-snapping="false"
                class="w-full"
              />
            </UFormField>
          </div>
        </UCard>

        <UCard>
          <template #header>
            <h2 class="font-semibold text-highlighted">
              Organización
            </h2>
          </template>
          <div class="space-y-4">
            <UFormField
              label="Categoría"
              name="categoryId"
              required
            >
              <USelect
                v-model="state.categoryId"
                :items="categoryItems"
                placeholder="Elige una categoría"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="Marca"
              name="brandId"
            >
              <USelect
                v-model="brandModel"
                :items="brandItems"
                class="w-full"
              />
            </UFormField>
          </div>
        </UCard>
      </div>
    </div>

    <div class="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-default bg-default/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <UButton
        v-if="!isNew"
        label="Eliminar producto"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :disabled="isReadOnly"
        @click="confirmingDelete = true"
      />
      <span v-else />
      <div class="flex gap-2">
        <UButton
          to="/admin/productos"
          label="Cancelar"
          color="neutral"
          variant="outline"
        />
        <UButton
          type="submit"
          :label="isNew ? 'Crear producto' : 'Guardar cambios'"
          icon="i-lucide-save"
          :loading="saving"
          :disabled="isReadOnly || uploading > 0"
        />
      </div>
    </div>

    <UModal
      v-model:open="confirmingDelete"
      :title="`Eliminar ${initial.name}`"
      description="Se borran el producto y sus fotos. Los pedidos anteriores conservan el nombre y el precio. No se puede deshacer."
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Volver"
            color="neutral"
            variant="outline"
            @click="confirmingDelete = false"
          />
          <UButton
            label="Eliminar"
            color="error"
            :loading="deleting"
            @click="onDelete"
          />
        </div>
      </template>
    </UModal>
  </UForm>
</template>
