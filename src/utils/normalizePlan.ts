import type { AgentPlan, AgentPlanStep, LiquorLicensePlan, TimelineBody, TimelineStep } from '../types/plan'

const horizon = 28
const clamp = (week: number) => Math.min(horizon, Math.max(1, week))
const community = /\b(?:community board|cb\s*\d*)\b/i
const state = /\b(?:sla|liquor authority|state|department of state|nys|irs)\b/i
const city = /\b(?:nyc|dob|buildings|dohmh|health|fdny|dcwp|city)\b/i

export function isAgentPlan(plan: AgentPlan | LiquorLicensePlan): plan is AgentPlan {
  return ('type' in plan && plan.type === 'plan') || (plan.steps.length > 0 && 'order' in plan.steps[0])
}

function governingBody({ agency, title }: AgentPlanStep): TimelineBody {
  for (const text of [agency, title]) {
    if (community.test(text)) return 'Community Board'
    if (state.test(text)) return 'State · NYS SLA'
    if (city.test(text)) return 'City · NYC'
  }
  return 'State · NYS SLA'
}

function duration(text: string) {
  const weeks = text.match(/\b(\d+)(?:\s*[-–—]\s*(\d+))?\s*weeks?\b/i)
  if (weeks) return clamp(Number(weeks[2] ?? weeks[1]))
  const days = text.match(/\b(\d+)\s*[- ]\s*(?:(business)\s+)?days?\b/i)
  return days ? clamp(Math.ceil(Number(days[1]) / (days[2] ? 5 : 7))) : 1
}

function safeUrl(value: string) {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? value : ''
  } catch {
    return ''
  }
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function monthLabel(date: RegExpMatchArray | null, fallback: string) {
  const month = date && months[Number(date[1]) - 1]
  return month ? `${month} ${date[2]}` : fallback
}

export function normalizeAgentPlan(agent: AgentPlan): LiquorLicensePlan {
  const entries = [...agent.steps].sort((a, b) => a.order - b.order).map(step => {
    const body = governingBody(step)
    const text = `${step.title} ${step.turnaround} ${step.agency}`
    return {
      step, body,
      gate: body === 'Community Board' && /notice/i.test(text) && /\b30[ -]+days?\b/i.test(text),
      boardReview: body === 'Community Board' && /questionnaire|committee/i.test(step.title),
      temporary: /temporary retail|(?:<\s*|less than |under )30[ -]+days?/i.test(text) && body === 'State · NYS SLA',
      cityPermit: body === 'City · NYC' && !/certificate of occupancy|letter of no objection/i.test(step.title),
      publication: /publish|publication/i.test(step.title),
      deficiency: /deficien/i.test(step.title),
      issuance: /issu(?:ance|ed|e)|serve alcohol only/i.test(step.title),
    }
  })
  const mainIndex = entries.findIndex(({ step, body, temporary, issuance, publication, deficiency }) =>
    body === 'State · NYS SLA' && !temporary && !issuance && !publication && !deficiency &&
    (/\b22\s*[-–—]\s*26\s*weeks?/i.test(step.turnaround) || /\b(?:file|submit)\b.*\bapplication\b/i.test(step.title)))
  const filingIndex = mainIndex < 0 ? entries.findIndex(entry => entry.temporary) : mainIndex
  let cursor = 1
  let gateStart = 0
  let gateEnd = 0
  let filing = 1
  let permanentWeek: number | undefined
  const filingRange = mainIndex < 0 ? null : entries[mainIndex].step.turnaround.match(/\b(\d+)\s*[-–—]\s*(\d+)\s*weeks?/i)
  const permanentLabel = filingRange ? `Permanent OP ~Wk ${filingRange[1]}–${filingRange[2]} after filing` : 'Permanent license estimate'

  const steps: TimelineStep[] = entries.map((entry, index) => {
    const { step, body, gate, temporary } = entry
    let start = cursor
    let span = duration(step.turnaround)
    let track: TimelineStep['track'] = 'sequential'
    if (index === filingIndex) {
      filing = gateStart || cursor
      if (mainIndex >= 0) permanentWeek = clamp(filing + span - 1)
    }
    const afterFiling = filingIndex >= 0 && index >= filingIndex
    if (gate) {
      start = Math.min(start, horizon - 4)
      gateStart = start
      span = 5
      track = 'gate'
    } else if (entry.boardReview && gateEnd) {
      start = Math.max(1, gateEnd - span + 1)
      track = 'parallel'
    } else if (index === mainIndex || temporary) {
      if (afterFiling) start = filing
      if (temporary) {
        span = 4
        track = 'parallel'
      }
    } else if (afterFiling && (entry.cityPermit || entry.publication || entry.deficiency || entry.issuance)) {
      const reviewEnd = permanentWeek ?? clamp(filing + 4)
      start = entry.issuance ? Math.max(filing, reviewEnd - span + 1) :
        Math.min(reviewEnd, filing + (entry.deficiency ? 5 : 1))
      span = Math.min(span, reviewEnd - start + 1)
      track = entry.issuance ? 'sequential' : 'parallel'
    } else if (entry.cityPermit && filingIndex >= 0) {
      track = 'parallel'
    }
    const end = clamp(start + span - 1)
    if (gate) gateEnd = end
    if (track !== 'parallel') cursor = clamp(Math.max(cursor, end + 1))
    const source = safeUrl(step.source_url)
    const hostname = source ? new URL(source).hostname : ''
    return {
      id: `agent-step-${index + 1}`, number: step.order, title: step.title, agency: step.agency, body,
      turnaroundLabel: step.turnaround, startWeek: start, endWeek: end, track, isMandatoryGate: gate,
      description: '', requiredDocuments: [],
      formToFillOut: { label: step.form_name, url: safeUrl(step.form_url) },
      whereToSubmit: { name: step.submit_to, detail: '', url: '' },
      sources: source ? [{ title: hostname, publisher: hostname, url: source, retrievedVia: 'Tavily' }] : [],
      fastTrack: temporary ? { startWeek: start, endWeek: end, label: 'Temp Permit', milestoneLabel: 'Fast-Track open (Temp Permit)' } : undefined,
    }
  })

  // City permits may appear before the filing entry in the agent's display order.
  steps.slice(0, Math.max(0, filingIndex)).forEach((step, index) => {
    if (!entries[index].cityPermit) return
    const reviewEnd = permanentWeek ?? clamp(filing + 4)
    step.startWeek = Math.min(reviewEnd, filing + 1)
    step.endWeek = Math.min(reviewEnd, step.startWeek + duration(step.turnaroundLabel) - 1)
  })

  const { summary, warnings } = agent
  const borough = summary.match(/\b(Brooklyn|Queens|Manhattan|Bronx|Staten Island)\b/i)?.[0]
  const neighborhood = summary.match(/\bin\s+([A-Z][\w-]*(?:\s+[A-Z][\w-]*)*)/)?.[1]
  const opening = summary.match(/\b(\d{1,2})\/\d{1,2}\/(\d{4})\s+(?:target|opening)/i)
    ?? summary.match(/(?:target|open(?:ing)?)(?:\s+\w+){0,4}\s+(\d{1,2})\/\d{1,2}\/(\d{4})/i)
  const today = summary.match(/\btoday\s*\(?\s*(\d{1,2})\/\d{1,2}\/(\d{4})/i)
  const onPremises = /on[ -]premises|\bOP\s*252\b/i.test(summary)
  const durationLabel = steps.reduce((end, step) => Math.max(end, step.endWeek), 0)
  return {
    summary, warnings,
    intake: {
      location: [neighborhood, borough].filter((part, index, list) => part && list.indexOf(part) === index).join(', ') || 'Location unspecified',
      businessType: /restaurant/i.test(summary) ? 'Restaurant' : 'Business type unspecified',
      licenseType: onPremises ? `On Premises${/\bOP\s*252\b/i.test(summary) ? ' (OP 252)' : ''}${/full[ -]bar/i.test(summary) ? ' full bar' : ''}` : 'License type unspecified',
      applicationType: /\bnew\b/i.test(summary) ? 'New application' : 'Application type unspecified',
      targetOpening: monthLabel(opening, 'Unspecified'),
      startMonth: monthLabel(today, 'Dec 2026'),
    },
    metrics: {
      totalTimeline: filingRange ? `~${filingRange[1]}–${filingRange[2]} wks after filing` : durationLabel ? `~${durationLabel} wk${durationLabel === 1 ? '' : 's'}` : 'Unspecified',
      fastTrackTimeline: steps.some(step => step.fastTrack) ? 'Under 30 days with Temp Permit' : undefined,
    },
    steps,
    permanentMilestone: permanentWeek ? { week: permanentWeek, label: permanentLabel } : undefined,
  }
}
