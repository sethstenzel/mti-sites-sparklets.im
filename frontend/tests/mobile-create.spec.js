import { test, expect } from '@playwright/test'
import { fonts } from '../src/lib/fonts.js'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
)

for (const width of [320, 360, 375, 414, 480, 600, 920, 1280]) {
  test(`font names fit inside their buttons at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/create')
    await expect(page.locator('.font-option')).toHaveCount(fonts.length)
    // name widths only mean something in the real fonts
    const loaded = await page.evaluate(async (families) => {
      const faces = await Promise.all(families.map((f) => document.fonts.load(`16px ${f}`).catch(() => [])))
      return faces.every((f) => f.length > 0)
    }, fonts.map((f) => f.family.split(',')[0]))
    test.skip(!loaded, 'Google Fonts is not reachable')

    const overflowing = await page.locator('.font-option').evaluateAll((buttons) =>
      buttons
        .filter((button) => {
          const text = document.createRange()
          text.selectNodeContents(button)
          const t = text.getBoundingClientRect()
          const b = button.getBoundingClientRect()
          return t.left < b.left + 2 || t.right > b.right - 2
        })
        .map((button) => button.textContent.trim())
    )
    expect(overflowing).toEqual([])
  })
}

test.describe('preview position', () => {
  const top = async (locator) => (await locator.boundingBox()).y

  test.beforeEach(async ({ page }) => {
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  })

  test('on a phone it sits between the last field and the create button', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto('/create')
    const preview = page.locator('.preview')
    const lastField = page.getByRole('radiogroup').last()
    const submit = page.getByRole('button', { name: 'Create sparklet' })
    expect(await top(preview)).toBeGreaterThan(await top(lastField))
    expect(await top(submit)).toBeGreaterThan(await top(preview))
  })

  test('on a desktop it stays beside the form', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/create')
    const preview = await page.locator('.preview').boundingBox()
    const composer = await page.locator('.composer').boundingBox()
    expect(preview.x).toBeGreaterThan(composer.x + composer.width)
    expect(preview.y).toBeCloseTo(composer.y, 0)
  })

  test('photo framing survives a switch between phone and desktop widths', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto('/create')
    await page.locator('input[type="file"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG })
    await page.getByRole('button', { name: 'Zoom in' }).click()
    const zoomed = await page.locator('.cropper img').getAttribute('style')
    await page.setViewportSize({ width: 1280, height: 900 })
    await expect(page.locator('.composer .preview')).toHaveCount(0)
    expect(await page.locator('.cropper img').getAttribute('style')).toBe(zoomed)
    await page.setViewportSize({ width: 375, height: 800 })
    await expect(page.locator('.composer .preview')).toHaveCount(1)
    expect(await page.locator('.cropper img').getAttribute('style')).toBe(zoomed)
  })

  test('on a phone it survives creating a sparklet and starting another', async ({ page }) => {
    await page.route('**/api/sparklets', (route) =>
      route.fulfill({ status: 201, json: { public_id: 'A'.repeat(22), message: 'ok' } })
    )
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto('/create')

    for (let round = 0; round < 2; round++) {
      await expect(page.locator('.composer .form .preview')).toBeVisible()
      await page.locator('input[type="file"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG })
      await page.getByLabel('To', { exact: true }).fill('Ada')
      await page.getByLabel('From', { exact: true }).fill('Grace')
      await page.getByPlaceholder('Say something').fill('Hello')
      await expect(page.locator('.preview .message')).toHaveText('Hello')
      await page.getByRole('button', { name: 'Create sparklet' }).click()

      await expect(page.getByRole('heading', { name: 'Your sparklet is ready' })).toBeVisible()
      await expect(page.locator('.preview .cropped')).toBeVisible()
      await page.getByRole('button', { name: 'Make another' }).click()
      await expect(page.locator('.preview .photo-cta')).toBeVisible()
    }
  })
})
