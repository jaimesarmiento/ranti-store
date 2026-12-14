import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { gotoHydrated } from './helpers'
import { E2E_EMAIL } from './test-data'

// Requires Supabase with the data from supabase/seed.sql
// The @writes test also needs the Mercado Pago test credentials in .env
test.describe('purchase flow', () => {
  test('adds to cart, completes checkout, pays and shows the confirmation', { tag: '@writes' }, async ({ page }) => {
    test.setTimeout(120_000)
    await gotoHydrated(page, '/productos/wayra-anc')
    await page.getByRole('button', { name: 'Agregar al carrito', exact: true }).click()
    await expect(page.getByText('Agregado al carrito').first()).toBeVisible()

    await gotoHydrated(page, '/carrito')
    await expect(page.getByRole('link', { name: 'Wayra ANC' })).toBeVisible()
    await page.getByRole('link', { name: 'Continuar con la compra' }).click()

    await expect(page).toHaveURL(/\/checkout/)
    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
    expect(a11y.violations, JSON.stringify(a11y.violations, null, 2)).toEqual([])

    await page.getByLabel('Correo').fill(E2E_EMAIL)
    await page.getByLabel('Celular').fill('987654321')
    await page.getByLabel('Nombre completo').fill('Prueba Automática')
    await page.getByRole('textbox', { name: /^DNI/ }).fill('12345678')
    await page.getByRole('combobox', { name: 'Departamento' }).click()
    await page.getByRole('option', { name: 'Arequipa' }).click()
    await page.getByRole('button', { name: 'Provincia' }).click()
    await page.getByRole('option', { name: 'Arequipa' }).click()
    await page.getByRole('button', { name: 'Distrito' }).click()
    await page.getByPlaceholder('Buscar', { exact: true }).fill('yana')
    await page.getByRole('option', { name: 'Yanahuara' }).click()
    await page.getByLabel('Dirección').fill('Calle Misti 456')

    // Arequipa pays the provinces rate (the product costs less than S/ 500)
    await expect(page.getByText(/S\/\s?25\.00/)).toBeVisible()

    await page.getByRole('button', { name: 'Continuar al pago' }).click()
    await expect(page).toHaveURL(/\/pedido\/pagar/)

    // Yape without enough balance: the order can still be paid
    await page.getByRole('tab', { name: 'Yape' }).click()
    await page.getByLabel('Celular de tu Yape').fill('111111113')
    await page.getByLabel('Código de aprobación').fill('123456')
    await page.getByRole('button', { name: /con Yape/ }).click()
    await expect(page.getByText('No tienes saldo suficiente')).toBeVisible({ timeout: 30_000 })

    // Approved card
    await page.getByRole('tab', { name: 'Tarjeta' }).click()
    const fillCardField = async (name: string, value: string) => {
      const input = page.frameLocator(`iframe[name="${name}"]`).locator('input:visible')
      await input.click()
      await input.pressSequentially(value, { delay: 30 })
    }
    await fillCardField('cardNumber', '5031755734530604')
    // Installments appear once the card brand is known
    const onePayment = page.getByRole('radio', { name: /^1x/ })
    await onePayment.waitFor({ state: 'attached' })
    await fillCardField('expirationDate', '1130')
    await fillCardField('securityCode', '123')
    await page.getByPlaceholder('María López').fill('APRO')
    await onePayment.check({ force: true })
    await page.getByRole('button', { name: 'Pagar', exact: true }).click()

    await expect(page).toHaveURL(/\/pedido\/confirmado/, { timeout: 40_000 })
    await expect(page.getByRole('heading', { name: '¡Gracias por tu compra!' })).toBeVisible()
    await expect(page.getByText('Pago confirmado')).toBeVisible()

    // The tracking page already knows the number and email of this order
    await page.getByRole('link', { name: 'Ver seguimiento' }).click()
    await page.getByRole('button', { name: 'Ver estado' }).click()
    await expect(page.getByRole('heading', { name: /^Pedido #\d+$/ })).toBeFocused()
    await expect(page.getByText('Estamos preparando tu pedido')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Pagar ahora' })).toBeHidden()
  })

  test('shows validation errors without submitting the order', async ({ page }) => {
    await gotoHydrated(page, '/productos/inti-keys')
    await page.getByRole('button', { name: 'Agregar al carrito', exact: true }).click()
    await expect(page.getByText('Agregado al carrito').first()).toBeVisible()
    await gotoHydrated(page, '/checkout')

    // The label depends on whether online payments are configured (not in CI)
    await page.getByRole('button', { name: /Confirmar pedido|Continuar al pago/ }).click()
    await expect(page.getByText('Ingresa un correo válido')).toBeVisible()
    await expect(page).toHaveURL(/\/checkout/)
  })
})
