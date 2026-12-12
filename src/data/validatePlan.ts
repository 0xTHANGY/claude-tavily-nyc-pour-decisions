import { TIMELINE_BODIES } from '../types/plan'
import type { AgentPlan, LiquorLicensePlan } from '../types/plan'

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

function url(value: unknown, path: string, allowHttp = false) {
  const address = string(value, path)
  try {
    const parsed = new URL(address)
    if ((parsed.protocol === 'https:' || (allowHttp && parsed.protocol === 'http:')) && !parsed.username && !parsed.password) return
  } catch {
    // Report malformed URLs with the same field-specific message.
  }
  fail(path, allowHttp ? 'an absolute HTTP or HTTPS URL' : 'an absolute HTTPS URL')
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

export function parsePastedJson(draft: string): unknown {
  const text = draft.trim()
  try {
    return JSON.parse(text)
  } catch {
    const candidates = []
    let start = -1
    let depth = 0
    let quoted = false
    let escaped = false
    for (let index = 0; index < text.length; index++) {
      const character = text[index]
      if (!depth) {
        if (character === '{') {
          start = index
          depth = 1
        }
      } else if (quoted) {
        if (escaped) escaped = false
        else if (character === '\\') escaped = true
        else if (character === '"') quoted = false
      } else if (character === '"') {
        quoted = true
      } else if (character === '{') {
        depth++
      } else if (character === '}' && --depth === 0) {
        try {
          candidates.push(JSON.parse(text.slice(start, index + 1)))
        } catch {
          // Braces in surrounding prose may enclose text that is not JSON.
        }
      }
    }
    if (candidates.length === 1) return candidates[0]
    throw new Error('Invalid JSON. Paste one JSON object and check quotes, commas, and brackets.')
  }
}

function warnings(value: unknown) {
  list(value, 'warnings').forEach((warning, index) => {
    if (typeof warning !== 'string') fail(`warnings[${index}]`, 'a string')
  })
}

export function parsePlan(input: unknown): AgentPlan | LiquorLicensePlan {
  const plan = object(input, 'Plan')
  if (plan.type === 'plan') {
    string(plan.summary, 'summary')
    const steps = list(plan.steps, 'steps')
    if (!steps.length) fail('steps', 'a nonempty array')
    const orders = new Set<number>()
    steps.forEach((value, index) => {
      const path = `steps[${index}]`
      const step = fields(value, path, ['title', 'agency', 'form_name', 'submit_to', 'turnaround'])
      const order = positiveInteger(step.order, `${path}.order`)
      if (orders.has(order)) fail(`${path}.order`, 'unique')
      orders.add(order)
      if (step.form_url !== '') url(step.form_url, `${path}.form_url`, true)
      url(step.source_url, `${path}.source_url`, true)
    })
    warnings(plan.warnings)
    return input as AgentPlan
  }

  if (plan.summary !== undefined) string(plan.summary, 'summary')
  if (plan.warnings !== undefined) warnings(plan.warnings)
  fields(plan.intake, 'intake', ['location', 'businessType', 'licenseType', 'applicationType', 'targetOpening', 'startMonth'])
  const metrics = fields(plan.metrics, 'metrics', ['totalTimeline'])
  if (metrics.fastTrackTimeline !== undefined) string(metrics.fastTrackTimeline, 'metrics.fastTrackTimeline')

  const ids = new Set<string>()
  const numbers = new Set<number>()
  const steps = list(plan.steps, 'steps')
  if (!steps.length) fail('steps', 'a nonempty array')
  steps.forEach((item, index) => {
    const path = `steps[${index}]`
    const step = fields(item, path, ['id', 'title', 'turnaroundLabel'])
    if (typeof step.description !== 'string') fail(`${path}.description`, 'a string')
    if (step.agency !== undefined) string(step.agency, `${path}.agency`)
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
    if (form.url !== '') url(form.url, `${path}.formToFillOut.url`, true)
    const submit = fields(step.whereToSubmit, `${path}.whereToSubmit`, ['name'])
    if (typeof submit.detail !== 'string') fail(`${path}.whereToSubmit.detail`, 'a string')
    if (submit.url !== '') url(submit.url, `${path}.whereToSubmit.url`)
    list(step.requiredDocuments, `${path}.requiredDocuments`).forEach((doc, i) =>
      string(doc, `${path}.requiredDocuments[${i}]`))
    list(step.sources, `${path}.sources`).forEach((source, i) => {
      const sourcePath = `${path}.sources[${i}]`
      const citation = fields(source, sourcePath, ['title', 'publisher'])
      url(citation.url, `${sourcePath}.url`, true)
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
