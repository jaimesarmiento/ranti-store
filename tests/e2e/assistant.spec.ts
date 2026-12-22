import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { gotoHydrated } from './helpers'

// The API is mocked: Turnstile and the daily AI quota stay out of the tests
test('the assistant opens as a window, answers and closes with Escape', async ({ page, isMobile }) => {
  await page.route('**/api/asistente/sesion', route => route.fulfill({ json: { ticket: 'test', ai: false } }))
  await page.route('**/api/asistente/mensaje', route => route.fulfill({
    json: { answer: 'Sí, aceptamos Yape.', products: [{ slug: 'andes-pro-14', name: 'Andes Pro 14', priceCents: 429900 }], mode: 'search', reason: 'off' },
  }))
  // As if the visitor had already passed Turnstile in this tab
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('ranti-assistant')) sessionStorage.setItem('ranti-assistant', JSON.stringify({ ticket: 'test', ai: false, entries: [] }))
  })
  await gotoHydrated(page, '/contacto')

  const opener = page.getByRole('button', { name: /^Asistente/ })
  await opener.click()
  const chat = page.getByRole('dialog', { name: 'Asistente de compras' })
  await chat.getByLabel('Tu pregunta').fill('¿Puedo pagar con Yape?')
  await chat.getByRole('button', { name: 'Enviar' }).click()
  await expect(chat.getByText('Sí, aceptamos Yape.')).toBeVisible()

  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([])

  // On desktop the store stays usable with the chat open; on phones it covers the page
  await chat.getByRole('link', { name: /Andes Pro 14/ }).click()
  await expect(page).toHaveURL(/\/productos\/andes-pro-14$/)
  await expect(chat).toBeVisible({ visible: !isMobile })
  if (isMobile) await opener.click()

  await page.keyboard.press('Escape')
  await expect(chat).toBeHidden()
})
