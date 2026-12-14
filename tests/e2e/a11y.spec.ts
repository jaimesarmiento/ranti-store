import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { gotoHydrated } from './helpers'

// Fails if any public page has WCAG 2.2 A/AA accessibility issues
const pages = ['/', '/productos', '/productos/kallpa-neo', '/login']

for (const mode of ['light', 'dark']) {
  test(`keeps enough contrast on hover in ${mode} mode`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'Touch screens have no hover')
    await page.addInitScript(mode => localStorage.setItem('nuxt-color-mode', mode), mode)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await gotoHydrated(page, '/productos/kallpa-neo')
    const button = page.getByRole('button', { name: 'Agregar al carrito', exact: true })
    const restColor = await button.evaluate(el => getComputedStyle(el).backgroundColor)
    await button.hover()
    await expect(button).not.toHaveCSS('background-color', restColor)
    const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([])
  })
}

for (const path of pages) {
  test(`has no accessibility violations on ${path}`, async ({ page }) => {
    await gotoHydrated(page, path)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()

    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([])
  })
}
