import { test, expect } from '@playwright/test'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
)
const PHONE = { width: 375, height: 800 }

test.use({ viewport: PHONE })

test.beforeEach(async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
})

const tray = (page) => page.locator('.tray')
const show = (page) => page.getByRole('button', { name: 'Show preview' })
const hide = (page) => page.getByRole('button', { name: 'Hide preview' })
const scrollToPreview = (page) => page.locator('.preview').evaluate((el) => el.scrollIntoView({ block: 'center' }))
const scrollTo = (page, y) => page.evaluate((top) => window.scrollTo(0, top), y)

test('the tray replaces the tab bar on the create page only', async ({ page }) => {
  await page.goto('/create')
  await expect(tray(page)).toBeVisible()
  await expect(page.locator('.tabbar')).toBeHidden()

  await page.getByRole('link', { name: 'Sparklets home' }).click()
  await expect(page.locator('.tabbar')).toBeVisible()
  await expect(tray(page)).toHaveCount(0)
})

test('open, it takes 40% of the screen with the whole card in view', async ({ page }) => {
  await page.goto('/create')
  const card = tray(page).locator('.sparklet')
  await expect(card).toBeVisible()
  // most tilt = tallest card; set directly, because fill() would scroll the page to the slider
  await page.getByRole('slider').evaluate((el) => {
    el.value = '10'
    el.dispatchEvent(new Event('input'))
  })
  await expect(card).toHaveCSS('--tilt', '10deg')
  await expect.poll(async () => Math.round((await tray(page).boundingBox()).height)).toBe(PHONE.height * 0.4)

  const bar = await hide(page).boundingBox()
  const box = await card.boundingBox()
  expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height)
  expect(box.y + box.height).toBeLessThanOrEqual(PHONE.height)
})

test('it starts open and collapses on the first scroll down', async ({ page }) => {
  await page.goto('/create')
  await expect(hide(page)).toHaveAttribute('aria-expanded', 'true')
  await page.mouse.move(180, 200)
  await page.mouse.wheel(0, 120)
  await expect(show(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(tray(page).locator('.sparklet')).toBeHidden()
})

test('reopened by hand, it stays open while scrolling until it is closed', async ({ page }) => {
  await page.goto('/create')
  await expect(hide(page)).toBeVisible() // rendered, so there is something to scroll
  await scrollTo(page, 120)
  await show(page).click()
  await scrollTo(page, 400)
  await scrollTo(page, 100)
  await scrollTo(page, 600)
  await page.waitForTimeout(200) // give a wrong collapse the chance to happen
  await expect(hide(page)).toBeVisible()
  await hide(page).click()
  await scrollTo(page, 200)
  await expect(show(page)).toBeVisible()
})

test('it makes way for the real preview and comes back collapsed', async ({ page }) => {
  await page.goto('/create')
  await expect(hide(page)).toBeVisible() // rendered, so there is something to scroll
  await scrollTo(page, 120)
  await show(page).click()
  await scrollToPreview(page)
  await expect(tray(page)).toBeHidden()
  await scrollTo(page, 0)
  await expect(tray(page)).toBeVisible()
  await expect(show(page)).toHaveAttribute('aria-expanded', 'false')
})

test('it mirrors the note, including how the photo is framed', async ({ page }) => {
  await page.goto('/create')
  await page.getByPlaceholder('Say something').fill('Hello there')
  await page.getByLabel('To', { exact: true }).fill('Ada')
  await expect(tray(page).locator('.message')).toHaveText('Hello there')
  await expect(tray(page).locator('.signature')).toContainText('To: Ada')

  await page.locator('input[type="file"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG })
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.locator('.cropper').press('ArrowLeft')
  const framed = await page.locator('.cropper img').getAttribute('style')
  expect(framed).toContain('width: 120%')
  await expect(tray(page).locator('.photo img')).toHaveAttribute('style', framed)
})

test('it never covers the create button, even when a short screen scrolls past the preview', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 420 })
  await page.goto('/create')
  await expect(tray(page)).toBeVisible()
  await scrollTo(page, 100_000) // jumps straight past the preview
  await expect(page.getByRole('button', { name: 'Create sparklet' })).toBeInViewport()
  await expect(tray(page)).toBeHidden()
})

test('the tab bar is back once the sparklet is created, and the tray for the next one', async ({ page }) => {
  await page.route('**/api/sparklets', (route) =>
    route.fulfill({ status: 201, json: { public_id: 'A'.repeat(22), message: 'ok' } })
  )
  await page.goto('/create')
  await page.locator('input[type="file"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG })
  await page.getByLabel('To', { exact: true }).fill('Ada')
  await page.getByLabel('From', { exact: true }).fill('Grace')
  await page.getByPlaceholder('Say something').fill('Hello')
  await page.getByRole('button', { name: 'Create sparklet' }).click()
  await expect(page.getByRole('heading', { name: 'Your sparklet is ready' })).toBeVisible()
  await expect(page.locator('.tabbar')).toBeVisible()
  await expect(tray(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Make another' }).click()
  await scrollTo(page, 0)
  await expect(tray(page)).toBeVisible()
  await scrollToPreview(page)
  await expect(tray(page)).toBeHidden()
})

test('there is no tray beside the desktop preview', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/create')
  await expect(page.locator('.preview')).toBeVisible()
  await expect(tray(page)).toHaveCount(0)
})
