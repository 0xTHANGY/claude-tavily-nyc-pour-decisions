import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const baseURL = process.env.VERIFY_URL ?? 'http://127.0.0.1:8796'
const sample = JSON.parse(await readFile(new URL('../src/data/samplePlan.json', import.meta.url), 'utf8'))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const consoleErrors = []
  const pageErrors = []
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', error => pageErrors.push(error.message))

  async function checkOverflow() {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  }

  assert.equal((await page.goto(baseURL))?.status(), 200)
  assert.equal(await page.title(), 'Pour Decisions')
  await page.getByRole('heading', { level: 1, name: 'Pour Decisions', exact: true }).waitFor()
  await page.getByText('Your liquor license steps, in order, with the right forms', { exact: true }).waitFor()
  const expectedBodies = ['City · NYC', 'Community Board', 'Community Board', 'State · NYS SLA', 'City · NYC', 'State · NYS SLA']
  assert.deepEqual(await page.locator('.chart-row .body-badge').allTextContents(), expectedBodies)
  assert.deepEqual(await page.locator('.step-card .body-badge').allTextContents(), expectedBodies)
  assert.deepEqual(await page.getByRole('group', { name: 'Governing bodies' }).locator('.body-badge').allTextContents(),
    ['State · NYS SLA', 'Community Board', 'City · NYC'])
  assert.equal(await page.locator('.chart-scroll').evaluate(node => node.scrollWidth <= node.clientWidth), true)
  await checkOverflow()
  const card = page.locator('[data-step-id="notice"]')
  const bar = page.getByRole('button', { name: /^Step 2:/ })
  await bar.click()
  assert.equal(await card.getAttribute('data-selected'), 'true')
  assert.equal(await bar.getAttribute('aria-pressed'), 'true')
  assert.equal(await card.evaluate(node => {
    const bounds = node.getBoundingClientRect()
    return bounds.top >= 0 && bounds.bottom <= innerHeight
  }), true)

  const entity = page.locator('[data-step-id="entity"]')
  await entity.getByRole('heading', { level: 3 }).click()
  assert.equal(await page.getByRole('button', { name: /^Step 1:/ }).getAttribute('aria-pressed'), 'true')

  await page.getByRole('button', { name: 'Paste Agent JSON' }).click()
  const modal = page.getByRole('dialog')
  const textarea = modal.getByLabel('Plan JSON')
  const apply = modal.getByRole('button', { name: 'Apply Plan' })
  await textarea.fill('{')
  await apply.click()
  assert.match(await modal.getByRole('alert').innerText(), /Invalid JSON/)
  await textarea.fill('{}')
  await apply.click()
  assert.match(await modal.getByRole('alert').innerText(), /intake must be an object/)
  await modal.getByRole('button', { name: 'Load Sample' }).click()
  assert.deepEqual(JSON.parse(await textarea.inputValue()), sample)
  const modified = structuredClone(sample)
  delete modified.steps[0].body
  await textarea.fill(JSON.stringify(modified))
  await apply.click()
  assert.match(await modal.getByRole('alert').innerText(), /steps\[0\]\.body must be/)
  modified.steps[0].body = 'State - NYS SLA'
  await textarea.fill(JSON.stringify(modified))
  await apply.click()
  assert.match(await modal.getByRole('alert').innerText(), /steps\[0\]\.body must be/)
  modified.steps[0].body = 'State · NYS SLA'
  modified.steps[0].title = 'Updated entity paperwork'
  await textarea.fill(JSON.stringify(modified))
  await apply.click()
  await page.getByRole('heading', { name: 'Updated entity paperwork' }).waitFor()
  assert.equal(await modal.isVisible(), false)
  assert.equal(await entity.locator('.body-badge').innerText(), 'State · NYS SLA')
  assert.equal(await page.locator('.chart-row .body-badge').first().innerText(), 'State · NYS SLA')

  assert.equal((await page.reload())?.status(), 200)
  await page.getByRole('heading', { name: sample.steps[0].title }).waitFor()
  assert.equal(await page.evaluate(() => scrollY), 0)
  await page.screenshot({ path: new URL('../demo-slide-screenshot.png', import.meta.url).pathname })
  await page.screenshot({ path: new URL('../demo-fullpage-screenshot.png', import.meta.url).pathname, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await checkOverflow()
  assert.deepEqual(consoleErrors, [])
  assert.deepEqual(pageErrors, [])
  console.log('HTTP 200, zero console or page errors, no desktop or mobile page overflow, title and governing body badges verified, linked selection and scrolling, valid and invalid JSON, sample reload, and screenshots captured.')
} finally {
  await browser.close()
}
