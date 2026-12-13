import { expect, test } from '@playwright/test'
import { gotoHydrated } from './helpers'

test.describe('category menu', () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, 'The dropdown is only shown on desktop')
  })

  // [address, the only option that should look selected]
  const cases: [string, string[]][] = [
    ['/productos?categoria=laptops', ['Laptops']],
    ['/productos?categoria=audio&orden=precio-asc', ['Audio']],
    ['/productos', ['Ver todo el catálogo']],
    ['/', []],
  ]

  for (const [path, expected] of cases) {
    test(`highlights ${expected[0] ?? 'nothing'} on ${path}`, async ({ page }) => {
      await gotoHydrated(page, path)
      await page.getByRole('button', { name: 'Categorías' }).click()
      await expect(page.getByRole('menuitem')).toHaveCount(5)
      await expect(page.locator('[role="menuitem"][aria-current="page"], [role="menuitem"].before\\:bg-elevated')).toHaveText(expected)
    })
  }
})
