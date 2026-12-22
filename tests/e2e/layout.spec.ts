import { expect, test } from '@playwright/test'
import { gotoHydrated } from './helpers'

// The carousel arrows (1024 and 1280 px) and the category tabs (phones) once stuck out
test('the home page never scrolls sideways', async ({ page, isMobile }) => {
  await gotoHydrated(page, '/')
  // The arrows only exist with several banners
  await expect(page.getByRole('region', { name: 'Promociones destacadas' })).toBeVisible()
  for (const width of isMobile ? [320, 360, 375, 412] : [640, 768, 1024, 1280, 1399, 1400, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    const { overflow, elements } = await page.evaluate(() => {
      const page = document.documentElement
      return {
        overflow: page.scrollWidth - page.clientWidth,
        // Innermost elements past the edge, to tell what to fix
        elements: [...document.querySelectorAll('body *')]
          .filter(el => !el.childElementCount && el.getBoundingClientRect().right > page.clientWidth)
          .map(el => `${el.tagName} "${el.textContent?.trim().slice(0, 30)}"`)
          .slice(0, 10),
      }
    })
    expect(overflow, `at ${width}px: ${elements.join(', ')}`).toBeLessThanOrEqual(0)
  }
})
