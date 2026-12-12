import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { transformWithEsbuild } from 'vite'

const file = new URL('../src/utils/normalizePlan.ts', import.meta.url)
const { code } = await transformWithEsbuild(await readFile(file, 'utf8'), file.pathname, { format: 'esm' })
const { normalizeAgentPlan } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
const sample = JSON.parse(await readFile(new URL('../src/data/samplePlan.json', import.meta.url), 'utf8'))
const plan = normalizeAgentPlan(sample)
assert.deepEqual(plan, normalizeAgentPlan(sample))
assert.equal(plan.steps.length, 11)
assert.equal(plan.intake.location, 'Park Slope, Brooklyn')
assert.equal(plan.intake.licenseType, 'On Premises (OP 252) full bar')
assert.equal(plan.intake.targetOpening, 'Apr 2027')
assert.equal(plan.intake.startMonth, 'Dec 2026')
assert.equal(plan.steps.filter(step => step.formToFillOut.url).length, 7)
const [check, entity, occupancy, gate, board, filing, temp, publication, deficiency, health, issuance] = plan.steps
assert.deepEqual([check.startWeek, entity.startWeek, occupancy.startWeek], [1, 2, 3])
assert.deepEqual([gate.startWeek, gate.endWeek, gate.track, gate.isMandatoryGate], [4, 8, 'gate', true])
assert.equal(board.endWeek, gate.endWeek)
assert.equal(temp.startWeek, filing.startWeek)
assert.equal(temp.fastTrack.endWeek - filing.startWeek + 1, 4)
assert.equal(issuance.endWeek, plan.permanentMilestone.week)
assert.equal(filing.endWeek, plan.permanentMilestone.week)
assert.ok(plan.permanentMilestone.week <= 28)
for (const step of [publication, deficiency, health]) {
  assert.ok(step.startWeek >= filing.startWeek && step.endWeek <= filing.endWeek)
}
assert.equal(health.track, 'parallel')
assert.equal(health.endWeek - health.startWeek + 1, 4)
assert.equal(deficiency.endWeek - deficiency.startWeek + 1, 2)
const six = normalizeAgentPlan({ ...sample, steps: sample.steps.slice(0, 6).reverse() })
assert.deepEqual(six.steps.map(step => step.number), [1, 2, 3, 4, 5, 6])
assert.equal(six.metrics.fastTrackTimeline, undefined)
const single = normalizeAgentPlan({
  ...sample, summary: 'A license plan', warnings: ['Confirm requirements.'],
  steps: [{ ...sample.steps[0], turnaround: 'Timing varies wildly', form_url: '' }],
})
assert.equal(single.steps.length, 1)
assert.equal(single.steps[0].endWeek, 1)
assert.equal(single.steps[0].formToFillOut.url, '')
assert.deepEqual(single.warnings, ['Confirm requirements.'])
for (const [turnaround, weeks] of [['3–5 weeks', 5], ['3 weeks', 3], ['22 days', 4], ['10 business days', 2], ['30 days', 5], ['not stated', 1]]) {
  assert.equal(normalizeAgentPlan({ ...sample, steps: [{ ...sample.steps[0], turnaround }] }).steps[0].endWeek, weeks)
}
console.log('Normalization passed for 11, 6, and 1 steps, warnings, blank links, and varied turnaround text.')
