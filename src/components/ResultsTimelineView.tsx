import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { samplePlan } from '../data/samplePlan'
import { parsePastedJson, parsePlan } from '../data/validatePlan'
import { TIMELINE_BODIES } from '../types/plan'
import { isAgentPlan, normalizeAgentPlan } from '../utils/normalizePlan'
import type { AgentPlan, LiquorLicensePlan, TimelineBody, TimelineStep } from '../types/plan'

type PlanInput = AgentPlan | LiquorLicensePlan
type Props = { plan: PlanInput; onUpdatePlan?: (plan: LiquorLicensePlan) => void }

const digits = (number: number) => String(number).padStart(2, '0')

const filters = ['All', ...TIMELINE_BODIES] as const
type BodyFilter = (typeof filters)[number]

const underThirty = /(?:<\s*30\s*d\b|(?:under|less than|<)\s*30[ -]*days?\b)/i
const noticeGate = /\b30[ -]+days?\b/i

function isTemporary(step: TimelineStep) {
  return /temporary retail|temp(?:orary)? permit/i.test(step.title) || !!step.fastTrack
}

function defaultStep(steps: TimelineStep[]) {
  return steps.find(step => /temporary retail permit/i.test(step.title)) ?? steps.find(isTemporary) ?? steps[0]
}

function OfficialLink({ url, children }: { url: string; children: ReactNode }) {
  if (!/^https?:\/\//i.test(url)) return <>{children}</>
  return <a href={url} target="_blank" rel="noopener noreferrer">{children}<span aria-hidden="true"> ↗</span></a>
}

function navigate(event: KeyboardEvent<HTMLElement>, selector: string, keys: string[], select = false) {
  if (![...keys, 'Home', 'End'].includes(event.key)) return
  const controls = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(selector)]
  const index = controls.indexOf(event.target as HTMLButtonElement)
  if (index < 0) return
  event.preventDefault()
  const offset = index + (keys.indexOf(event.key) % 2 === 0 ? -1 : 1)
  const target = event.key === 'Home' ? controls[0] : event.key === 'End' ? controls.at(-1)
    : controls[select ? (offset + controls.length) % controls.length : Math.max(0, Math.min(offset, controls.length - 1))]
  target?.focus()
  if (select) target?.click()
}

function Timeline({ plan, steps, filter, onFilter, selected, onSelect, tempLabel }: {
  plan: LiquorLicensePlan
  steps: TimelineStep[]
  filter: BodyFilter
  onFilter: (body: BodyFilter) => void
  selected?: string
  onSelect: (id: string) => void
  tempLabel: string
}) {
  const visible = steps.filter(step => filter === 'All' || step.body === filter)
  const permanent = plan.permanentMilestone
  const totalWeeks = steps.reduce((max, step) => Math.max(max, step.endWeek, step.fastTrack?.endWeek ?? 0), permanent?.week ?? 1)
  const interval = Math.max(1, Math.ceil(totalWeeks / 7))
  const ticks = Array.from({ length: Math.ceil(totalWeeks / interval) }, (_, index) => 1 + index * interval)
  if (ticks.at(-1) !== totalWeeks) ticks.push(totalWeeks)
  const position = (week: number) => `${(week - 0.5) / totalWeeks * 100}%`

  return (
    <section className="panel timeline" aria-label="Application timeline">
      <div className="timeline-head">
        <div className="filters" role="radiogroup" aria-label="Agency filters"
          onKeyDown={event => navigate(event, '[role=radio]', ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], true)}>
          {filters.map(body => <button key={body} type="button" role="radio" aria-checked={filter === body}
            tabIndex={filter === body ? 0 : -1} onClick={() => onFilter(body)}>{body}</button>)}
        </div>
        <div className="legend" role="group" aria-label="Timeline legend">
          <span><i className="sequential" /> Sequential</span>
          <span><i className="parallel" /> Parallel</span>
          {steps.some(step => step.track === 'gate') && <span><i className="gate" /> Notice gate</span>}
          {tempLabel && <span><i className="temporary" /> Fast-track</span>}
        </div>
      </div>
      <div className="chart-scroll" role="region" aria-label="Week-by-week timeline" tabIndex={0}
        onKeyDown={event => navigate(event, '.chart-row', ['ArrowUp', 'ArrowDown'])}>
        <div className="chart" style={{ '--weeks': totalWeeks } as CSSProperties}>
          <div className="chart-axis">
            <span>Step</span>
            <div className="axis">{ticks.map(week => <span key={week} style={{ left: position(week) }}>Wk {week}</span>)}</div>
            <span>Duration</span>
          </div>
          {visible.map(step => {
            const temporary = isTemporary(step)
            const start = step.fastTrack?.startWeek ?? step.startWeek
            const end = step.fastTrack?.endWeek ?? step.endWeek
            const gate = step.isMandatoryGate && noticeGate.test(`${step.title} ${step.turnaroundLabel}`)
            const duration = temporary ? tempLabel : gate ? '30-day CB notice' : /\bnot stated\b/i.test(step.turnaroundLabel)
              ? '—' : `${end - start + 1} wk`
            return <button type="button" className="chart-row" key={step.id} aria-pressed={selected === step.id}
              aria-label={`Step ${step.number}: ${step.title}. ${step.agency || step.body}. Weeks ${start}–${end}. ${step.turnaroundLabel}`}
              onClick={() => onSelect(step.id)}>
              <span className="chart-label"><span className="row-number">{digits(step.number)}</span><span className="row-title" title={step.title}>{step.shortTitle ?? step.title}</span></span>
              <span className="track" aria-hidden="true"><span className={`timeline-bar ${temporary ? 'temporary' : step.track}`}
                style={{ left: `${(start - 1) / totalWeeks * 100}%`, width: `${(end - start + 1) / totalWeeks * 100}%` }} /></span>
              <span className="duration" data-tone={temporary ? 'temporary' : gate ? 'gate' : undefined}>{duration}</span>
            </button>
          })}
          {!visible.length && <p className="empty">No steps for this agency.</p>}
          {permanent && filter === 'All' && <div className="chart-milestone">
            <span>{permanent.label}</span>
            <span className="milestone-track"><i style={{ left: position(permanent.week) }} /></span>
          </div>}
        </div>
      </div>
    </section>
  )
}

function StepDetail({ step, onSelect, selected }: { step: TimelineStep; onSelect?: () => void; selected?: boolean }) {
  return <section className={onSelect ? 'step-card' : 'inspector'} aria-label={onSelect ? undefined : 'Selected step details'} aria-live={onSelect ? undefined : 'polite'}>
    <div className="detail-heading">
      {onSelect && <button type="button" className="step-number" aria-label={`Highlight step ${step.number} on timeline`}
        aria-pressed={selected} onClick={onSelect}>{digits(step.number)}</button>}
      <div><h2>{step.title}</h2><p>{step.agency || step.body}</p></div>
    </div>
    <dl className="step-details">
      <div><dt>Form</dt><dd><OfficialLink url={step.formToFillOut.url}>{step.formToFillOut.label || '—'}</OfficialLink></dd></div>
      <div><dt>Submit to</dt><dd><OfficialLink url={step.whereToSubmit.url}>{step.whereToSubmit.name || '—'}</OfficialLink>
        {step.whereToSubmit.detail && <p>{step.whereToSubmit.detail}</p>}</dd></div>
      <div><dt>Turnaround</dt><dd>{step.turnaroundLabel || '—'}</dd></div>
      <div><dt>Source</dt><dd>{step.sources.length ? step.sources.map((source, index) =>
        <p key={index}><OfficialLink url={source.url}>{source.publisher || source.title}</OfficialLink></p>) : '—'}</dd></div>
    </dl>
    {onSelect && step.description && <p className="step-description">{step.description}</p>}
    {onSelect && !!step.requiredDocuments.length && <ul className="documents" aria-label="Required documents">
      {step.requiredDocuments.map((doc, index) => <li key={index}>{doc}</li>)}
    </ul>}
  </section>
}

function PlanDialog({ plan, onApply, onClose }: { plan: PlanInput; onApply: (plan: PlanInput) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(() => JSON.stringify(plan, null, 2))
  const [error, setError] = useState('')
  useEffect(() => {
    dialog.current?.showModal()
    dialog.current?.querySelector('textarea')?.focus()
  }, [])
  function apply() {
    let next: PlanInput
    try { next = parsePlan(parsePastedJson(draft)) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The plan structure is invalid.')
      return
    }
    onApply(next)
  }
  return <dialog ref={dialog} className="plan-dialog" role="dialog" aria-modal="true"
    onKeyDown={event => {
      if (event.key !== 'Tab') return
      const controls = event.currentTarget.querySelectorAll<HTMLButtonElement | HTMLTextAreaElement>('button, textarea')
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (event.shiftKey && event.target === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault()
        first.focus()
      }
    }} aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="dialog-head"><h2 id="dialog-title">Paste JSON</h2><button className="button" type="button" onClick={onClose}>Close</button></div>
    <label htmlFor="plan-json">Plan JSON</label>
    <textarea id="plan-json" spellCheck={false} value={draft} aria-invalid={!!error} aria-describedby={error ? 'json-error' : undefined}
      onChange={event => { setDraft(event.target.value); setError('') }} />
    {error && <p className="error" id="json-error" role="alert">{error}</p>}
    <div className="dialog-actions">
      <button className="button" type="button" onClick={() => { setDraft(JSON.stringify(samplePlan, null, 2)); setError('') }}>Load Sample</button>
      <button className="button primary" type="button" onClick={apply}>Apply Plan</button>
    </div>
  </dialog>
}

export function ResultsTimelineView({ plan, onUpdatePlan }: Props) {
  const [localPlan, setLocalPlan] = useState<{ input: PlanInput; value: PlanInput }>()
  const input = localPlan?.input === plan && !onUpdatePlan ? localPlan.value : plan
  const activePlan = useMemo(() => isAgentPlan(input) ? normalizeAgentPlan(input) : input, [input])
  const [selection, setSelection] = useState<{ plan: LiquorLicensePlan; id: string }>()
  const [filter, setFilter] = useState<BodyFilter>('All')
  const [editing, setEditing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const pasteButton = useRef<HTMLButtonElement>(null)
  const steps = [...activePlan.steps].sort((a, b) => a.number - b.number)
  const visible = steps.filter(step => filter === 'All' || step.body === filter)
  const selected = visible.find(step => selection?.plan === activePlan && step.id === selection.id) ?? defaultStep(visible)
  const temporary = steps.filter(isTemporary)
  const tempLabel = temporary.length ? (temporary.some(step => underThirty.test(step.turnaroundLabel))
    || underThirty.test(activePlan.metrics.fastTrackTimeline ?? '') ? '<30d Temp Permit' : 'Temp Permit') : ''
  const { intake } = activePlan
  const location = intake.location.split(',')[0].trim()
  const licenseCode = [intake.licenseType, activePlan.summary ?? '', ...steps.map(step => step.title)]
    .map(value => value.match(/\b(?:OP|RW|TW|HL|RL|TL|ST|EB|AX|DX)\s*[- ]?\s*\d{2,4}\b/i)?.[0]).find(Boolean)
  const agencies = new Set(steps.map(step => step.body)).size
  const summary = [
    /unspecified/i.test(location) ? '' : location,
    licenseCode?.toUpperCase().replace(/[-\s]+/g, '').replace(/^(\D+)/, '$1 ') ??
      (/unspecified/i.test(intake.licenseType) ? '' : intake.licenseType),
    `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`,
    `${agencies} ${agencies === 1 ? 'agency' : 'agencies'}`,
    tempLabel,
  ].filter(Boolean).join(' · ')

  function closeDialog() {
    setEditing(false)
    requestAnimationFrame(() => pasteButton.current?.focus())
  }

  function select(id: string) {
    setSelection({ plan: activePlan, id })
  }

  return <>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <header className="topbar">
      <div className="shell topbar-content">
        <h1>Pour Decisions</h1>
        <p className="plan-summary">{summary}</p>
        <button type="button" ref={pasteButton} className="button" onClick={() => setEditing(true)}>Paste JSON</button>
      </div>
    </header>
    <main id="main-content" className="shell" tabIndex={-1}>
      {!!activePlan.warnings?.length && <ul className="warnings" role="alert" aria-label="Plan warnings">
        {activePlan.warnings.map((warning, index) => <li key={index}>{warning}</li>)}
      </ul>}
      <Timeline plan={activePlan} steps={steps} filter={filter} onFilter={setFilter}
        selected={selected?.id} onSelect={select} tempLabel={tempLabel} />
      {selected && <StepDetail step={selected} />}
      <button className="button list-toggle" type="button" aria-expanded={expanded} aria-controls="all-steps"
        onClick={() => setExpanded(value => !value)}>{expanded ? 'Hide all steps' : `Show all steps (${visible.length})`}</button>
      <div id="all-steps" className="steps" hidden={!expanded}>
        {expanded && visible.map(step => <StepDetail key={step.id} step={step} selected={selected?.id === step.id} onSelect={() => select(step.id)} />)}
      </div>
    </main>
    {editing && <PlanDialog plan={input} onClose={closeDialog} onApply={next => {
      if (onUpdatePlan) onUpdatePlan(isAgentPlan(next) ? normalizeAgentPlan(next) : next)
      else setLocalPlan({ input: plan, value: next })
      setSelection(undefined)
      setExpanded(false)
      setFilter('All')
      closeDialog()
    }} />}
  </>
}

export default ResultsTimelineView
