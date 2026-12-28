import { test, expect } from '@playwright/test'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
)

const NAMES = {
  short: 'cat.png',
  'long unbroken': `${'IMG_20261228_family_holiday_'.repeat(6)}.png`,
  'long with spaces': `${'Screenshot of our family holiday '.repeat(5).trim()}.png`
}

const VIEWPORTS = {
  desktop: { width: 1280, height: 900 },
  tablet: { width: 920, height: 900 },
  mobile: { width: 375, height: 800 }
}

/** The first few elements that stick out of a container's content box (empty when all fit). */
const spills = (container) =>
  container.evaluate((panel) => {
    const box = panel.getBoundingClientRect()
    const cs = getComputedStyle(panel)
    const left = box.left + parseFloat(cs.paddingLeft) - 1
    const right = box.right - parseFloat(cs.paddingRight) + 1
    return [...panel.querySelectorAll('*')]
      .filter((el) => !el.closest('.visually-hidden, svg, .preview, .edit-preview'))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.left < left || r.right > right))
      .slice(0, 5)
      .map(({ el, r }) => `${el.tagName}.${el.className} ${Math.round(r.left)}–${Math.round(r.right)}`)
  })

// Layout width: unlike boundingBox(), not affected by the dialog's scale-up animation.
const layoutWidth = (locator) => locator.evaluate((el) => el.offsetWidth)

/** Pick a photo and check that the form around the picker neither overflows nor changes width. */
const checkPhotoPick = async (page, container, form, name) => {
  await expect(container.locator('.drop')).toBeVisible()
  expect(await spills(container), 'before picking a photo').toEqual([])
  const before = await layoutWidth(form)

  await container.locator('input[type="file"]').setInputFiles({ name, mimeType: 'image/png', buffer: PNG })
  await expect(container.locator('.drop .name')).toHaveText(name)
  await expect(page.locator('.cropper img')).toBeVisible()

  expect(await spills(container), 'after picking a photo').toEqual([])
  expect(await layoutWidth(form), 'form width').toBe(before)
}

const mockAdminApi = async (page) => {
  await page.route('**/api/admin/check', (route) => route.fulfill({ json: { ok: true } }))
  await page.route('**/contents/imgs/**', (route) => route.fulfill({ contentType: 'image/png', body: PNG }))
  await page.route('**/api/sparklets', (route) =>
    route.fulfill({
      json: [
        {
          public_id: 'test-id',
          to_name: 'Ada',
          from_name: 'Grace',
          message: 'Hello',
          background_color: '#ffd6e0',
          card_color: '#ffffff',
          text_color: '#333333',
          card_rotation: 5,
          entry_animation: 'drop',
          font: 'kalam',
          visibility: 'public',
          image_filename: 'test.png',
          created_at: '2026-01-01T00:00:00Z'
        }
      ]
    })
  )
}

test.beforeEach(async ({ page }) => {
  // no third-party requests: keeps runs offline-safe and repeatable
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
})

for (const [size, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(size, () => {
    test.use({ viewport })

    for (const [kind, name] of Object.entries(NAMES)) {
      test(`create: a ${kind} photo name keeps the form in its panel`, async ({ page }) => {
        await page.goto('/create')
        const composer = page.locator('.composer')
        await checkPhotoPick(page, composer, composer.locator('.form'), name)

        const scrolls = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth
        )
        expect(scrolls, 'page scrolls sideways').toBe(false)
      })

      test(`manage: a ${kind} photo name keeps the edit form in its dialog`, async ({ page }) => {
        await mockAdminApi(page)
        await page.goto('/manage')
        await page.getByPlaceholder('Admin token').fill('test-token')
        await page.getByRole('button', { name: 'Unlock' }).click()
        await page.getByRole('button', { name: 'Edit' }).click()
        // the dialog scales up as it opens: measure it only once that has finished
        await expect(page.locator('.overlay:not(.modal-enter-active)')).toBeVisible()
        await checkPhotoPick(page, page.locator('.dialog .body'), page.locator('.edit-fields'), name)
      })
    }
  })
}
