import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { auditContrast } from './contrast.mjs'

const baseURL = process.env.VERIFY_URL ?? 'http://127.0.0.1:8796/'
const sample = JSON.parse(await readFile(new URL('../src/data/samplePlan.json', import.meta.url), 'utf8'))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  const consoleErrors = []
  const pageErrors = []
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', error => pageErrors.push(error.message))
  let contrastChecks = 0
  const contrastFailures = new Set()
  async function contrast() {
    const result = await auditContrast(page)
    contrastChecks += result.checks
    result.failures.forEach(failure => contrastFailures.add(failure))
  }
  const bars = page.locator('.timeline-bar')
  const cards = page.locator('.step-card')
  const chart = page.getByRole('region', { name: 'Week-by-week timeline' })
  const trigger = page.getByRole('button', { name: 'Paste Agent JSON' })
  const warning = page.locator('.warnings')
  const filters = page.getByRole('radiogroup', { name: 'Governing bodies' })
  const all = filters.getByRole('radio', { name: 'All', exact: true })
  const community = filters.getByRole('radio', { name: 'Community Board', exact: true })
  const inspector = page.locator('.inspector')
  const activeLabel = () => page.evaluate(() => document.activeElement.getAttribute('aria-label'))

  for (const [width, height] of [[390, 844], [768, 1024], [1280, 800], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    assert.equal((await page.goto(baseURL))?.status(), 200)
    await page.getByRole('heading', { level: 1, name: 'Pour Decisions', exact: true }).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    assert.equal(await chart.evaluate(node => node.scrollWidth > node.clientWidth), width <= 768)
    if (width === 390) {
      for (const control of [bars.first(), trigger, community, page.getByRole('button', { name: 'Show more' })]) {
        assert.equal(await control.evaluate(node => {
          const { width, height } = node.getBoundingClientRect()
          return width >= 44 && height >= 44
        }), true)
      }
    }
    await contrast()
  }

  await page.getByText('Your liquor license steps, in order, with the right forms', { exact: true }).waitFor()
  await page.getByText('Verified via Claude + Tavily', { exact: true }).waitFor()
  await page.getByRole('heading', { name: 'Your plan in brief' }).waitFor()
  await page.getByText('Park Slope, Brooklyn', { exact: true }).waitFor()
  assert.equal(await bars.count(), 11)
  assert.equal(await cards.count(), 11)
  const expectedBodies = ['State · NYS SLA', 'State · NYS SLA', 'City · NYC', 'Community Board', 'Community Board',
    'State · NYS SLA', 'State · NYS SLA', 'State · NYS SLA', 'State · NYS SLA', 'City · NYC', 'State · NYS SLA']
  assert.deepEqual(await page.locator('.chart-row .body-badge').allTextContents(), expectedBodies)
  assert.deepEqual(await page.locator('.step-card .body-badge').allTextContents(), expectedBodies)
  assert.deepEqual(await filters.getByRole('radio').allTextContents(), ['All', 'State · NYS SLA', 'Community Board', 'City · NYC'])
  assert.equal(await bars.nth(6).getAttribute('aria-pressed'), 'true')
  assert.match(await inspector.innerText(), /Temporary Retail Permit/)
  assert.equal(await warning.count(), 0)
  assert.equal(await cards.first().evaluate(node => node.getBoundingClientRect().top < innerHeight - 20), true)
  for (const [index, step] of sample.steps.entries()) {
    const card = cards.nth(index)
    assert.equal(await card.locator('.official-agency').innerText(), step.agency)
    const form = card.locator('.step-details > div').first()
    assert.equal(await form.getByRole('link').count(), Number(!!step.form_url))
    if (step.form_url) assert.equal(await form.getByRole('link').getAttribute('href'), step.form_url)
    else await form.getByText('No online form').waitFor()
    const citation = card.getByRole('link', { name: new URL(step.source_url).hostname })
    assert.equal(await citation.getAttribute('href'), step.source_url)
    assert.equal(await citation.getAttribute('target'), '_blank')
    assert.equal(await citation.getAttribute('rel'), 'noopener noreferrer')
  }

  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to main content')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-content')
  const summary = page.getByRole('button', { name: 'Show more' })
  await summary.click()
  assert.equal(await page.getByRole('button', { name: 'Show less' }).getAttribute('aria-expanded'), 'true')
  await page.getByRole('button', { name: 'Show less' }).click()
  await all.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  assert.equal(await community.getAttribute('aria-checked'), 'true')
  assert.equal(await page.locator('.chart-row[data-dimmed=true]').count(), 9)
  assert.equal(await page.locator('.step-card[data-dimmed=true]').count(), 9)
  assert.equal(await page.locator('.timeline-bar:disabled').count(), 9)
  assert.equal(await community.evaluate(node => getComputedStyle(node).outlineStyle), 'solid')
  await contrast()
  await page.keyboard.press('Home')
  assert.equal(await all.getAttribute('aria-checked'), 'true')
  await bars.nth(2).focus()
  await page.keyboard.press('ArrowDown')
  assert.match(await activeLabel(), /^Step 4:.*Community Board.*Weeks 4 to 8.*gate track/)
  assert.match(await inspector.innerText(), /SLA may not act/)
  await page.keyboard.press('Enter')
  assert.equal(await cards.nth(3).getAttribute('data-selected'), 'true')
  const temporary = chart.getByRole('button', { name: /^Fast-Track Temp Permit milestone/ })
  await temporary.focus()
  await page.keyboard.press('Space')
  assert.equal(await cards.nth(6).getAttribute('data-selected'), 'true')
  await page.keyboard.press('End')
  assert.match(await activeLabel(), /^Permanent OP/)
  await page.keyboard.press('Space')
  assert.equal(await cards.nth(10).getAttribute('data-selected'), 'true')
  await cards.first().getByRole('button').click()
  assert.equal(await bars.first().getAttribute('aria-pressed'), 'true')

  await trigger.click()
  const modal = page.getByRole('dialog')
  const textarea = modal.getByLabel('Plan JSON')
  const apply = modal.getByRole('button', { name: 'Apply Plan' })
  const close = modal.getByRole('button', { name: 'Close' })
  assert.equal(await textarea.evaluate(node => node === document.activeElement), true)
  await close.focus()
  await page.keyboard.press('Shift+Tab')
  assert.equal(await apply.evaluate(node => node === document.activeElement), true)
  await page.keyboard.press('Tab')
  assert.equal(await close.evaluate(node => node === document.activeElement), true)
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  await page.waitForFunction(() => document.activeElement.textContent.includes('Paste Agent JSON'))
  await trigger.click()
  for (const [draft, message] of [
    ['{', /Invalid JSON/],
    [JSON.stringify({ ...sample, summary: undefined }), /summary must be/],
    [JSON.stringify({ ...sample, steps: {} }), /steps must be an array/],
    [JSON.stringify({ ...sample, steps: [{ ...sample.steps[0], order: undefined }] }), /steps\[0\]\.order must be/],
    [JSON.stringify({ ...sample, warnings: [42] }), /warnings\[0\] must be a string/],
    [JSON.stringify({ ...sample, steps: [{ ...sample.steps[0], form_url: 'javascript:alert(1)' }] }), /form_url must be/],
  ]) {
    await textarea.fill(draft)
    await apply.click()
    assert.match(await modal.getByRole('alert').innerText(), message)
  }
  await contrast()
  const modified = { ...sample, warnings: ['Confirm timing with your community board.'] }
  modified.steps = [{ ...sample.steps[0], title: 'Updated address check' }]
  await textarea.fill('Here is your plan {with an update}.\n```json\n' + JSON.stringify(modified) + '\n```\nEnd of plan.')
  await apply.click()
  await page.getByRole('heading', { name: 'Updated address check' }).waitFor()
  assert.equal(await warning.getAttribute('role'), 'alert')
  assert.equal(await bars.count(), 1)
  await contrast()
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
  await page.getByRole('heading', { name: 'Legacy step' }).waitFor()
  assert.equal(await warning.count(), 0)
  await trigger.click()
  await modal.getByRole('button', { name: 'Load Sample' }).click()
  assert.deepEqual(JSON.parse(await textarea.inputValue()), sample)
  await apply.click()
  await page.getByRole('heading', { name: sample.steps[0].title }).waitFor()
  assert.equal(await warning.count(), 0)
  assert.equal(await bars.count(), 11)

  assert.deepEqual(consoleErrors, [])
  assert.deepEqual(pageErrors, [])
  assert.deepEqual([...contrastFailures], [])
  assert.equal(await page.evaluate(() => /\p{Script=Han}/u.test(document.body.innerText)), false)
  console.log(`4 viewports returned HTTP 200, 0 overflows, 0 console errors, 0 page errors, ${contrastChecks} contrast checks, 0 failures. Keyboard, links, filtering, selection, and native/legacy paste passed.`)
  if (process.argv.includes('--screenshots')) {
    await page.goto(baseURL)
    await cards.first().waitFor()
    await page.screenshot({ path: 'demo-slide-screenshot.png' })
    await page.screenshot({ path: 'demo-fullpage-screenshot.png', fullPage: true })
  }
} finally {
  await browser.close()
}
