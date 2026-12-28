import { test, expect } from '@playwright/test'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
)
const ID = 'A'.repeat(22)
const KEY = 'secret-delete-key'
const STORED = `sparklets.deleteKey.${ID}`
const SPARKLET = {
  public_id: ID,
  image_filename: 'a.jpg',
  to_name: 'Ada',
  from_name: 'Grace',
  message: 'Hello',
  background_color: '#f3e3f1',
  card_color: '#ffffff',
  text_color: '#333333',
  card_rotation: 5,
  entry_animation: 'none',
  font: 'kalam',
  visibility: 'public',
  created_at: '2026-12-28T00:00:00Z'
}

let deletes // the delete key sent with each DELETE request
let deleteStatus

test.beforeEach(async ({ page }) => {
  deletes = []
  deleteStatus = 200
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.route('**/contents/imgs/*', (route) => route.fulfill({ contentType: 'image/png', body: PNG }))
  await page.route('**/api/sparklets', (route) =>
    route.fulfill({ status: 201, json: { public_id: ID, delete_key: KEY, message: 'ok' } })
  )
  await page.route(`**/api/sparklets/${ID}`, (route) => {
    if (route.request().method() !== 'DELETE') return route.fulfill({ json: SPARKLET })
    deletes.push(route.request().headers()['x-delete-key'])
    return route.fulfill({ status: deleteStatus, json: { detail: 'Nope' } })
  })
})

const create = async (page) => {
  await page.goto('/create')
  await page.locator('input[type="file"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG })
  await page.getByLabel('To', { exact: true }).fill('Ada')
  await page.getByLabel('From', { exact: true }).fill('Grace')
  await page.getByPlaceholder('Say something').fill('Hello')
  await page.getByRole('button', { name: 'Create sparklet' }).click()
  await expect(page.getByRole('heading', { name: 'Your sparklet is ready' })).toBeVisible()
}
const own = (page) => page.evaluate(([name, key]) => localStorage.setItem(name, key), [STORED, KEY])
const storedKey = (page) => page.evaluate((name) => localStorage.getItem(name), STORED)
const deleteIt = (page) => page.getByRole('button', { name: 'Delete it' })
const confirm = (page) => page.getByRole('button', { name: 'Delete sparklet' })

test('a creator can delete from the sparklet page later', async ({ page }) => {
  await create(page)
  expect(await storedKey(page)).toBe(KEY)
  await page.goto(`/s/${ID}`)
  await deleteIt(page).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  expect(deletes).toEqual([])

  await deleteIt(page).click()
  await confirm(page).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByText('Sparklet deleted')).toBeVisible()
  expect(deletes).toEqual([KEY])
  expect(await storedKey(page)).toBeNull()
})

test('a creator can delete straight after creating', async ({ page }) => {
  await create(page)
  await deleteIt(page).click()
  await confirm(page).click()
  await expect(page.getByRole('heading', { name: 'New sparklet' })).toBeVisible()
  expect(deletes).toEqual([KEY])
  expect(await storedKey(page)).toBeNull()
})

test('everyone else sees no delete option', async ({ page }) => {
  await page.goto(`/s/${ID}`)
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible()
  await expect(deleteIt(page)).toHaveCount(0)
})

test('a failed delete says so and keeps the key', async ({ page }) => {
  deleteStatus = 500
  await page.goto('/')
  await own(page)
  await page.goto(`/s/${ID}`)
  await deleteIt(page).click()
  await confirm(page).click()
  await expect(page.getByRole('alert')).toHaveText('Nope')
  await expect(confirm(page)).toBeEnabled()
  expect(await storedKey(page)).toBe(KEY)
})

test('the delete option fits on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await own(page)
  await page.goto(`/s/${ID}`)
  await deleteIt(page).scrollIntoViewIfNeeded()
  const box = await page.locator('.own-bar').boundingBox()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(320)
  await expect(deleteIt(page)).toBeInViewport()
  await deleteIt(page).click() // not covered by the tab bar
  await expect(confirm(page)).toBeVisible()
})
