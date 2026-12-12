import { TIMELINE_BODIES } from '../types/plan'
import type { LiquorLicensePlan } from '../types/plan'

function fail(path: string, expected: string): never {
  throw new Error(`${path} must be ${expected}.`)
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'an object')
  return value as Record<string, unknown>
}

function string(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(path, 'a nonempty string')
  return value
}

function fields(value: unknown, path: string, keys: string[]) {
  const entry = object(value, path)
  for (const key of keys) string(entry[key], `${path}.${key}`)
  return entry
}

function list(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, 'an array')
  return value
}

function url(value: unknown, path: string) {
  const address = string(value, path)
  try {
    const parsed = new URL(address)
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return
  } catch {
    // Report malformed URLs with the same field-specific message.
  }
  fail(path, 'an absolute HTTPS URL')
}

function positiveInteger(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) fail(path, 'a positive integer')
  return value
}

function range(entry: Record<string, unknown>, path: string) {
  const start = positiveInteger(entry.startWeek, `${path}.startWeek`)
  const end = positiveInteger(entry.endWeek, `${path}.endWeek`)
  if (end < start) fail(`${path}.endWeek`, 'at or after startWeek')
  return { start, end }
}

export function parsePlan(input: unknown): LiquorLicensePlan {
  const plan = object(input, 'Plan')
  fields(plan.intake, 'intake', ['location', 'businessType', 'licenseType', 'applicationType', 'targetOpening', 'startMonth'])
  const metrics = fields(plan.metrics, 'metrics', ['totalTimeline'])
  if (metrics.fastTrackTimeline !== undefined) string(metrics.fastTrackTimeline, 'metrics.fastTrackTimeline')

  const ids = new Set<string>()
  const numbers = new Set<number>()
  const steps = list(plan.steps, 'steps')
  if (!steps.length) fail('steps', 'a nonempty array')
  steps.forEach((item, index) => {
    const path = `steps[${index}]`
    const step = fields(item, path, ['id', 'title', 'turnaroundLabel', 'description'])
    const id = string(step.id, `${path}.id`)
    const number = positiveInteger(step.number, `${path}.number`)
    if (ids.has(id)) fail(`${path}.id`, 'unique')
    if (numbers.has(number)) fail(`${path}.number`, 'unique')
    ids.add(id)
    numbers.add(number)
    if (!TIMELINE_BODIES.some(body => body === step.body))
      fail(`${path}.body`, TIMELINE_BODIES.map(body => JSON.stringify(body)).join(', '))
    if (step.shortTitle !== undefined) string(step.shortTitle, `${path}.shortTitle`)
    if (step.track !== 'sequential' && step.track !== 'parallel' && step.track !== 'gate')
      fail(`${path}.track`, 'sequential, parallel, or gate')
    if (typeof step.isMandatoryGate !== 'boolean') fail(`${path}.isMandatoryGate`, 'a boolean')
    if (step.isMandatoryGate && step.track !== 'gate') fail(`${path}.track`, 'gate for a mandatory gate')
    const { start, end } = range(step, path)
    const form = fields(step.formToFillOut, `${path}.formToFillOut`, ['label'])
    url(form.url, `${path}.formToFillOut.url`)
    const submit = fields(step.whereToSubmit, `${path}.whereToSubmit`, ['name', 'detail'])
    url(submit.url, `${path}.whereToSubmit.url`)
    list(step.requiredDocuments, `${path}.requiredDocuments`).forEach((doc, i) =>
      string(doc, `${path}.requiredDocuments[${i}]`))
    list(step.sources, `${path}.sources`).forEach((source, i) => {
      const sourcePath = `${path}.sources[${i}]`
      const citation = fields(source, sourcePath, ['title', 'publisher'])
      url(citation.url, `${sourcePath}.url`)
      if (citation.retrievedVia !== 'Tavily') fail(`${sourcePath}.retrievedVia`, '"Tavily"')
    })
    if (step.fastTrack !== undefined) {
      const fastPath = `${path}.fastTrack`
      const fast = fields(step.fastTrack, fastPath, ['label', 'milestoneLabel'])
      const segment = range(fast, fastPath)
      if (segment.start < start || segment.end > end) fail(fastPath, 'within the parent step’s week range')
    }
  })
  if (plan.permanentMilestone !== undefined) {
    const milestone = fields(plan.permanentMilestone, 'permanentMilestone', ['label'])
    positiveInteger(milestone.week, 'permanentMilestone.week')
  }
  return input as LiquorLicensePlan
}
