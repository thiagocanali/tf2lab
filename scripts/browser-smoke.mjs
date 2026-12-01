import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
const browser = await chromium.launch()
const base = 'http://127.0.0.1:4173'
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  await page.goto(base + '/')
  await page.locator('#hero-title').waitFor()
  assert.equal(await page.locator('html').getAttribute('lang') !== null, true)
  const search = page.locator('#player-search')
  await search.fill('76561198000000001')
  await page.locator('.hero-search button[type="submit"]').click()
  await page.waitForURL('**/search?q=76561198000000001')

  // Synthetic upstream fixtures: validate the actual Vue comparison UI without
  // depending on external logs.tf or exposing private preview credentials.
  let requested = 0
  await page.route('**/api/player/**', async route => {
    requested += 1
    const id = new URL(route.request().url()).pathname.split('/').pop()
    const isA = id === '76561198000000001'
    await route.fulfill({ status: 200, json: {
      name: isA ? 'Fixture Alpha' : 'Fixture Bravo',
      steamId: id,
      overview: { matches: 5, kdRatio: isA ? 2 : 1, totalKills: isA ? 40 : 20,
        totalDeaths: isA ? 20 : 25, totalDamage: 10000, totalHeals: 0 }
    } })
  })
  await page.goto(base + '/compare')
  await page.locator('#player-a').fill('76561198000000001')
  await page.locator('#player-b').fill('76561198000000001')
  assert.equal(await page.locator('.compare-form button[type="submit"]').isDisabled(), true)
  await page.locator('#player-b').fill('76561198000000002')
  await page.locator('.compare-form button[type="submit"]').click()
  await page.locator('.comparison-results').waitFor()
  assert.equal(await page.locator('.comparison-card').count(), 2)
  assert.match(await page.locator('.comparison-summary').innerText(), /Fixture Alpha/)
  assert.match(await page.locator('.comparison-summary').innerText(), /Fixture Bravo/)
  assert.equal(requested, 2)
  await page.locator('.clear-button').click()
  await page.locator('.empty-state').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await page.locator('.compare-form').waitFor()
  assert.equal(await page.locator('html').evaluate(node => document.documentElement.scrollWidth <= window.innerWidth + 5), true)
  console.log('Chromium home navigation, synthetic comparison, clear and mobile smoke passed')
} finally {
  await browser.close()
}
