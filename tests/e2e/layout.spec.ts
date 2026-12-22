import { expect, test } from '@playwright/test'
import { gotoHydrated } from './helpers'

// The carousel arrows (1024 and 1280 px) and the category tabs (phones) once stuck out
test('the home page never scrolls sideways', async ({ page, isMobile }) => {
  await gotoHydrated(page, '/')
  // The arrows only exist with several banners
  await expect(page.getByRole('region', { name: 'Promociones destacadas' })).toBeVisible()
  for (const width of isMobile ? [320, 360, 375, 412] : [640, 768, 1024, 1280, 1399, 1400, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `at ${width}px`).toBeLessThanOrEqual(0)
  }
})
