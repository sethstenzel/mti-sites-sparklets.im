import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import { fonts } from '../src/lib/fonts.js'

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')

test('the backend accepts exactly the fonts the picker offers', () => {
  const block = read('../../backend/main.py').match(/^FONTS = \{([^}]*)\}/m)[1]
  const ids = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1])
  expect(ids.sort()).toEqual(fonts.map((f) => f.id).sort())
})

test('the page loads every message font', async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('/')
  const href = await page.locator('link[href*="fonts.googleapis.com/css2"]').getAttribute('href')
  const loaded = new URL(href).searchParams.getAll('family').map((f) => f.split(':')[0])
  for (const font of fonts) expect(loaded).toContain(font.family.match(/'([^']+)'/)[1])
})

test('every font can be picked and is applied to the card', async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('/create')
  for (const font of fonts) {
    await page.locator('.font-option').getByText(font.name, { exact: true }).click()
    const family = await page.locator('.preview .note').evaluate((el) => getComputedStyle(el).fontFamily)
    expect(family).toContain(font.family.match(/'([^']+)'/)[1])
  }
})
