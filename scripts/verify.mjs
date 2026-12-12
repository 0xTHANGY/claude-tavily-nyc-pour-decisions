import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const baseURL = process.env.VERIFY_URL ?? 'http://127.0.0.1:8796/'
const sample = JSON.parse(await readFile(new URL('../src/data/samplePlan.json', import.meta.url), 'utf8'))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(3000)
  const consoleErrors = []
  const pageErrors = []
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', error => pageErrors.push(error.message))
  assert.equal((await page.goto(baseURL))?.status(), 200)
  await page.getByRole('heading', { level: 1, name: 'Pour Decisions' }).waitFor()
  const rows = page.locator('.chart-row')
  const cards = page.locator('.step-card')
  const detail = page.getByRole('region', { name: 'Selected step details' })
  const warnings = page.locator('.warnings')
  const show = page.getByRole('button', { name: 'Show all steps (11)', exact: true })
  const trigger = page.getByRole('button', { name: 'Paste JSON', exact: true })
  const fits = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    bottom: Math.ceil(document.querySelector('#main-content').getBoundingClientRect().bottom),
  }))
  assert.equal(fits.overflow, 0)
  assert.ok(fits.bottom <= 900, `Content ends at ${fits.bottom}px`)
  assert.equal(await page.locator('.chart-scroll').evaluate(node => node.scrollWidth - node.clientWidth), 0)
  assert.equal(await page.locator('.plan-summary').innerText(), 'Park Slope · OP 252 · 11 steps · 3 agencies · <30d Temp Permit')
  assert.equal(await rows.count(), 11)
  assert.equal(await cards.count(), 0)
  assert.equal(await warnings.count(), 0)
  assert.equal(await rows.nth(6).getAttribute('aria-pressed'), 'true')
  await detail.getByRole('heading', { name: sample.steps[6].title, exact: true }).waitFor()
  await page.getByText('30-day CB notice', { exact: true }).waitFor()
  assert.equal(await detail.getByRole('link').first().getAttribute('href'), sample.steps[6].form_url)

  await rows.first().click()
  await detail.getByRole('heading', { name: sample.steps[0].title, exact: true }).waitFor()
  await detail.getByText(sample.steps[0].form_name, { exact: true }).waitFor()
  assert.equal(await detail.getByRole('link').count(), 1)
  assert.equal(await detail.getByRole('link').getAttribute('href'), sample.steps[0].source_url)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await detail.getByRole('heading', { name: sample.steps[1].title, exact: true }).waitFor()
  await show.click()
  assert.equal(await cards.count(), 11)
  await cards.nth(3).getByRole('button').click()
  assert.equal(await rows.nth(3).getAttribute('aria-pressed'), 'true')
  await detail.getByRole('heading', { name: sample.steps[3].title, exact: true }).waitFor()
  const all = page.getByRole('radio', { name: 'All', exact: true })
  await all.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.getByRole('radio', { name: 'Community Board' }).getAttribute('aria-checked'), 'true')
  assert.equal(await rows.count(), 2)
  assert.equal(await cards.count(), 2)
  await page.keyboard.press('Home')
  await page.getByRole('button', { name: 'Hide all steps' }).click()
  assert.equal(await cards.count(), 0)
  assert.equal(await show.getAttribute('aria-expanded'), 'false')

  const modal = page.getByRole('dialog')
  const textarea = modal.getByLabel('Plan JSON')
  const apply = modal.getByRole('button', { name: 'Apply Plan' })
  await trigger.click()
  assert.equal(await textarea.evaluate(node => node === document.activeElement), true)
  await textarea.fill('{')
  await apply.click()
  assert.match(await modal.getByRole('alert').innerText(), /Invalid JSON/)
  await textarea.fill(JSON.stringify({ ...sample, steps: {} }))
  await apply.click()
  assert.match(await modal.getByRole('alert').innerText(), /steps must be an array/)
  const modified = {
    ...sample,
    steps: [{ ...sample.steps[0], title: 'Updated address check' }],
    warnings: ['Confirm timing with your community board.'],
  }
  await textarea.fill('```json\n' + JSON.stringify(modified) + '\n```')
  await apply.click()
  await modal.waitFor({ state: 'hidden' })
  await detail.getByRole('heading', { name: 'Updated address check' }).waitFor()
  assert.equal(await warnings.getAttribute('role'), 'alert')
  assert.equal(await rows.count(), 1)
  const legacy = {
    intake: { location: 'Brooklyn', businessType: 'Restaurant', licenseType: 'On Premises', applicationType: 'New', targetOpening: 'Apr 2027', startMonth: 'Dec 2026' },
    metrics: { totalTimeline: '1 week' },
    steps: [{
      id: 'legacy', number: 1, title: 'Legacy step', body: 'City · NYC', turnaroundLabel: '1 week',
      startWeek: 1, endWeek: 1, track: 'sequential', isMandatoryGate: false, description: 'Legacy description',
      formToFillOut: { label: 'Legacy form', url: 'https://www.nyc.gov/' },
      whereToSubmit: { name: 'NYC', detail: 'Submit online', url: 'https://www.nyc.gov/' },
      requiredDocuments: [], sources: [],
    }],
  }
  await trigger.click()
  await textarea.fill(JSON.stringify(legacy))
  await apply.click()
  await detail.getByRole('heading', { name: 'Legacy step' }).waitFor()
  assert.equal(await warnings.count(), 0)
  await trigger.click()
  await textarea.fill(JSON.stringify(sample))
  await apply.click()
  await show.waitFor()
  await trigger.click()
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  await page.waitForFunction(() => document.activeElement.textContent === 'Paste JSON')
  assert.equal(await page.evaluate(() => /\p{Script=Han}/u.test(document.body.innerText)), false)

  if (process.argv.includes('--screenshots')) {
    await page.goto(baseURL)
    await show.waitFor()
    await page.screenshot({ path: 'demo-slide-screenshot.png' })
    await page.screenshot({ path: 'demo-fullpage-screenshot.png', fullPage: true })
  }
  assert.deepEqual(consoleErrors, [])
  assert.deepEqual(pageErrors, [])
  console.log(`1440×900: HTTP 200, content bottom ${fits.bottom}px, 0 overflow, 0 console errors, 0 page errors. Selection, filters, expansion, and raw/fenced/legacy/invalid JSON passed.`)
} finally {
  await browser.close()
}
