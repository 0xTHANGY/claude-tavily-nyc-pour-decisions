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

const bodyTone: Record<TimelineBody, string> = {
  'State · NYS SLA': 'state',
  'Community Board': 'community',
  'City · NYC': 'city',
}

function BodyBadge({ body }: { body: TimelineBody }) {
  return <span className={`pill body-badge body-${bodyTone[body]}`}>{body}</span>
}

function OfficialLink({ url, children, className }: { url: string; children: ReactNode; className?: string }) {
  if (!/^https?:\/\//i.test(url)) return <>{children}</>
  return <a href={url} target="_blank" rel="noopener noreferrer" className={className}>{children}<span aria-hidden="true"> ↗</span></a>
}

const filters = ['All', ...TIMELINE_BODIES] as const
type BodyFilter = (typeof filters)[number]

function Timeline({ plan, steps, filter, onFilter, selected, onSelect }: {
  plan: LiquorLicensePlan
  steps: TimelineStep[]
  filter: BodyFilter
  onFilter: (body: BodyFilter) => void
  selected: string | null
  onSelect: (id: string) => void
}) {
  const [hovered, setHovered] = useState<TimelineStep | null>(null)
  const [focused, setFocused] = useState<TimelineStep | null>(null)
  const visible = steps.filter(step => filter === 'All' || step.body === filter)
  const permanent = plan.permanentMilestone
  const latestSteps = [...steps].reverse()
  const permanentStep = permanent && (latestSteps.find(step => step.body === 'State · NYS SLA' && step.endWeek === permanent.week)
    ?? latestSteps.find(step => step.endWeek === permanent.week) ?? steps.at(-1))
  const totalWeeks = steps.reduce((max, step) => Math.max(max, step.endWeek), permanent?.week ?? 1)
  const tickInterval = Math.max(1, Math.ceil(totalWeeks / 14))
  const ticks = Array.from({ length: Math.ceil(totalWeeks / tickInterval) }, (_, index) => 1 + index * tickInterval)
    .filter(week => week === totalWeeks || totalWeeks - week >= tickInterval)
  if (ticks.at(-1) !== totalWeeks) ticks.push(totalWeeks)
  const position = (week: number) => (week - 0.5) / totalWeeks * 100
  const barStyle = (start: number, end: number) => ({
    left: `${(start - 1) / totalWeeks * 100}%`,
    width: `${(end - start + 1) / totalWeeks * 100}%`,
  })
  const inspector = [hovered, focused, visible.find(step => step.id === selected)]
    .find(step => step && visible.some(item => item.id === step.id)) ?? visible[0]

  function navigate(event: KeyboardEvent<HTMLElement>, selector: string, previous: string, next: string, wrap = false) {
    if (![previous, next, 'Home', 'End'].includes(event.key)) return
    const controls = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(selector)]
    const index = controls.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    event.preventDefault()
    const offset = index + (event.key === previous ? -1 : 1)
    const target = event.key === 'Home' ? controls[0] : event.key === 'End' ? controls.at(-1)
      : controls[wrap ? (offset + controls.length) % controls.length : Math.max(0, Math.min(offset, controls.length - 1))]
    target?.focus()
    if (wrap) target?.click()
  }

  function control(step: TimelineStep, label: string, start: number, end: number, track: string) {
    return {
      'aria-label': `${label}. ${step.body}. ${start === end ? `Week ${start}` : `Weeks ${start} to ${end}`}. ${track} track.`,
      'aria-pressed': selected === step.id,
      disabled: filter !== 'All' && step.body !== filter,
      onClick: () => onSelect(step.id),
      onPointerEnter: () => setHovered(step),
      onPointerLeave: () => setHovered(null),
      onFocus: () => setFocused(step),
      onBlur: () => setFocused(null),
    }
  }

  function milestoneStyle(week: number) {
    return { '--marker': `${position(week)}%` } as CSSProperties
  }

  return (
    <section className="panel timeline" aria-labelledby="timeline-heading">
      <div className="timeline-head">
        <div>
          <h2 id="timeline-heading">Application timeline</h2>
          <p>Starts {plan.intake.startMonth} · Bar spans estimated from turnaround text</p>
        </div>
        <div className="filters" role="radiogroup" aria-label="Governing bodies"
          onKeyDown={event => {
            const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown'
            navigate(event, '[role=radio]', vertical ? 'ArrowUp' : 'ArrowLeft', vertical ? 'ArrowDown' : 'ArrowRight', true)
          }}>
          {filters.map(body => <button key={body} type="button" role="radio" aria-checked={filter === body}
            tabIndex={filter === body ? 0 : -1} onClick={() => {
              setHovered(null)
              setFocused(null)
              onFilter(body)
            }}>{body}</button>)}
        </div>
      </div>
      <div className="legend" role="group" aria-label="Timeline legend">
        <span><i className="sequential" /> Sequential</span>
        <span><i className="gate" /> Mandatory gate</span>
        <span><i className="parallel" /> Parallel</span>
        {steps.some(step => step.fastTrack) && <span><i className="temporary" /> Temporary permit</span>}
        {permanent && <span><i className="legend-milestone" /> Permanent license</span>}
      </div>
      <p className="chart-hint">Scroll across the timeline to see later weeks.</p>
      <div className="chart-scroll" role="region" aria-label="Week-by-week timeline" tabIndex={0}
        onKeyDown={event => navigate(event, '.chart-control:not(:disabled)', 'ArrowUp', 'ArrowDown')}>
        <div className="chart" style={{ '--weeks': totalWeeks, '--touch-width': `${221 + totalWeeks * 44}px` } as CSSProperties}>
          <div className="chart-label axis-name">Licensing step</div>
          <div className="axis">
            {ticks.map(week => <span key={week} style={{ left: `${position(week)}%` }}>Wk {week}</span>)}
          </div>
          {steps.map(step => (
            <div className="chart-row" key={step.id} data-selected={selected === step.id} data-dimmed={!visible.includes(step)}>
              <div className="chart-label"><span className="row-number">{digits(step.number)}</span><span className="row-title" title={step.title}>{step.shortTitle ?? step.title}</span><BodyBadge body={step.body} /></div>
              <div className={`track ${step.fastTrack ? 'has-fast' : ''}`}>
                <button type="button" className={`chart-control timeline-bar ${step.track}`}
                  style={barStyle(step.startWeek, step.endWeek)}
                  {...control(step, `Step ${step.number}: ${step.title}`, step.startWeek, step.endWeek, step.track)}>
                  {step.isMandatoryGate && <span>{/30[ -]+days?/i.test(step.turnaroundLabel) ? 'Mandatory 30-day gate' : 'Required gate'}</span>}
                </button>
                {step.fastTrack && <div className="fast-lane">
                  <span className="temp-segment temporary" style={barStyle(step.fastTrack.startWeek, step.fastTrack.endWeek)} aria-hidden="true" />
                  <button type="button" className="chart-control milestone fast-marker" style={milestoneStyle(step.fastTrack.endWeek)}
                    data-side={position(step.fastTrack.endWeek) >= 50 ? 'left' : 'right'}
                    {...control(step, `Fast-Track ${step.fastTrack.label} milestone`, step.fastTrack.startWeek, step.fastTrack.endWeek, 'temporary permit')}>
                    <span>{step.fastTrack.milestoneLabel}</span>
                  </button>
                </div>}
              </div>
            </div>
          ))}
          {permanent && permanentStep && <>
            <div className="chart-label axis-name milestone-name">Milestone</div>
            <div className="milestones" data-dimmed={!visible.includes(permanentStep)}>
              <button type="button" className="chart-control milestone permanent-marker" style={milestoneStyle(permanent.week)}
                data-side={position(permanent.week) >= 50 ? 'left' : 'right'}
                {...control(permanentStep, permanent.label, permanent.week, permanent.week, 'permanent license')}>
                <span>{permanent.label}</span>
              </button>
            </div>
          </>}
        </div>
      </div>
      <div className="inspector" aria-label="Step details">
        {inspector ? <>
          <div className="inspector-step"><strong>{inspector.title}</strong><span>{inspector.body} · {inspector.turnaroundLabel} · Wk {inspector.startWeek}–{inspector.endWeek}</span></div>
          <div><span className="detail-label">Form to fill out</span><span>{inspector.formToFillOut.label}</span></div>
          <div><span className="detail-label">{inspector.agency ? "Official agency" : "Where to submit"}</span><span>{inspector.agency ?? inspector.whereToSubmit.name}</span></div>
        </> : <p>No steps for this governing body.</p>}
      </div>
    </section>
  )
}

function StepCard({ step, selected, dimmed, onSelect, register }: {
  step: TimelineStep; selected: boolean; dimmed: boolean; onSelect: () => void; register: (node: HTMLElement | null) => void
}) {
  return (
    <article ref={register} className="panel step-card" data-step-id={step.id} data-selected={selected} data-dimmed={dimmed}
      onClick={event => { if (!dimmed && !(event.target as HTMLElement).closest('a, button')) onSelect() }}>
      <div className="step-head">
        <button type="button" className="step-number" disabled={dimmed} aria-pressed={selected} aria-label={`Highlight step ${step.number} on timeline`} onClick={onSelect}>{digits(step.number)}</button>
        <div>
          <div className="step-tags">
            <BodyBadge body={step.body} />
            {!step.agency && <span className="pill timing">{step.turnaroundLabel}</span>}
            {step.track === 'parallel' && <span className="pill sage">Parallel</span>}
            {step.track === 'gate' && <span className="pill amber">{step.isMandatoryGate ? 'Mandatory gate' : 'Gate'}</span>}
          </div>
          <h3>{step.title}</h3>
        </div>
      </div>
      {step.agency && <p className="official-agency">{step.agency}</p>}
      {step.agency && <p className="turnaround"><strong>Turnaround</strong> · {step.turnaroundLabel}</p>}
      {step.description && <p className="step-description">{step.description}</p>}
      <div className="step-details">
        <div><h4>Form to fill out</h4>{step.formToFillOut.url
          ? <OfficialLink url={step.formToFillOut.url}>{step.formToFillOut.label}</OfficialLink>
          : <><p>{step.formToFillOut.label}</p><small>No online form</small></>}</div>
        <div><h4>Where to submit</h4><OfficialLink url={step.whereToSubmit.url}>{step.whereToSubmit.name}</OfficialLink>{step.whereToSubmit.detail && <p>{step.whereToSubmit.detail}</p>}</div>
      </div>
      {!!step.requiredDocuments.length && <div className="documents"><h4>Required documents</h4><ul>
        {step.requiredDocuments.map((doc, index) => <li key={index}>{doc}</li>)}
      </ul></div>}
      {!!step.sources.length && <div className="sources">
        {step.sources.map((source, index) => <OfficialLink key={index} url={source.url} className="source-chip">
          {step.agency ? source.publisher : <><strong>{source.retrievedVia}</strong> · {source.title} <span className="sr-only">({source.publisher})</span></>}
        </OfficialLink>)}
      </div>}
    </article>
  )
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
    <div className="dialog-head"><h2 id="dialog-title">Paste Agent JSON</h2><button className="button" type="button" onClick={onClose}>Close</button></div>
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
  const initialSelection = activePlan.steps.find(step => step.fastTrack)?.id ?? null
  const [selected, setSelected] = useState<string | null>(initialSelection)
  const [filter, setFilter] = useState<BodyFilter>('All')
  const [editing, setEditing] = useState(false)
  const pasteButton = useRef<HTMLButtonElement>(null)
  const cards = useRef(new Map<string, HTMLElement>())
  const steps = [...activePlan.steps].sort((a, b) => a.number - b.number)
  const visible = steps.filter(step => filter === 'All' || step.body === filter)
  const [expanded, setExpanded] = useState(false)
  const linkedForms = steps.filter(step => step.formToFillOut.url.trim()).length
  const namedForms = steps.filter(step => step.formToFillOut.label.trim() && !/^no form\b/i.test(step.formToFillOut.label)).length
  const { intake, metrics } = activePlan
  const metricCards = [
    { label: 'Total estimated timeline', value: metrics.totalTimeline, detail: activePlan.permanentMilestone ? 'Permanent license estimate' : 'Estimated schedule', tone: 'total' },
    { label: 'Fast-track opening', value: metrics.fastTrackTimeline ?? '—', detail: 'If eligible and approved', tone: 'fast' },
    { label: 'Total steps', value: `${steps.length} ${steps.length === 1 ? 'Step' : 'Steps'}`, detail: 'From setup to issuance', tone: '' },
    { label: 'Forms', value: `${linkedForms} linked ${linkedForms === 1 ? 'form' : 'forms'}`, detail: `${namedForms} named ${namedForms === 1 ? 'form' : 'forms'}`, tone: '' },
  ]
  function closeDialog() {
    setEditing(false)
    requestAnimationFrame(() => pasteButton.current?.focus())
  }
  return <>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <header className="topbar">
      <div className="shell topbar-content">
        <div className="brand"><span className="brand-icon" aria-hidden="true">▥</span><div><h1>Pour Decisions</h1><p>Your liquor license steps, in order, with the right forms</p></div></div>
        <div className="header-actions">
          <span className="verification" title="Demo attribution. The bundled sample uses official agency sources."><span aria-hidden="true">✦</span><span>Verified via Claude + Tavily</span></span>
          <button type="button" ref={pasteButton} className="button" onClick={() => setEditing(true)}><span aria-hidden="true">{'{ }'}</span> Paste Agent JSON</button>
        </div>
      </div>
    </header>
    <main id="main-content" className="shell" tabIndex={-1}>
      <ul className="intake" aria-label="Intake summary">
        {[intake.location, intake.businessType, intake.licenseType, intake.applicationType, `Target opening ${intake.targetOpening}`].map((item, index) => <li key={index}>{item}</li>)}
      </ul>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 metrics" aria-label="Plan metrics">
        {metricCards.map(metric => <div key={metric.label} className={`panel metric ${metric.tone}`}>
          <div className="metric-label">{metric.label}</div><strong>{metric.value}</strong><p>{metric.detail}</p>
        </div>)}
      </div>
      {activePlan.summary && <section className="panel brief" aria-labelledby="brief-heading">
        <div><h2 id="brief-heading">Your plan in brief</h2>
          <button className="summary-toggle" type="button" aria-expanded={expanded} aria-controls="plan-brief"
            onClick={() => setExpanded(value => !value)}>{expanded ? 'Show less' : 'Show more'}</button></div>
        <p id="plan-brief" className={expanded ? '' : 'brief-clamped'}>{activePlan.summary}</p>
      </section>}
      {!!activePlan.warnings?.length && <section className="warnings" role="alert" aria-labelledby="warnings-heading">
        <h2 id="warnings-heading">Plan warnings</h2>
        <ul>{activePlan.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
      </section>}
      <Timeline plan={activePlan} steps={steps} filter={filter} onFilter={body => {
        setFilter(body)
        if (body !== 'All' && !steps.some(step => step.id === selected && step.body === body)) setSelected(null)
      }} selected={selected} onSelect={id => {
        setSelected(id)
        cards.current.get(id)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
      }} />
      <section className="steps" aria-labelledby="steps-heading">
        <div className="section-head"><h2 id="steps-heading">Step-by-step checklist</h2><span>{visible.length} {visible.length === 1 ? 'step' : 'steps'}</span></div>
        {!visible.length && <p className="disclaimer">No checklist steps for this governing body.</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {steps.map(step => <StepCard key={step.id} step={step} dimmed={!visible.includes(step)} selected={selected === step.id}
            onSelect={() => setSelected(step.id)} register={node => {
              if (node) cards.current.set(step.id, node)
              else cards.current.delete(step.id)
            }} />)}
        </div>
      </section>
    </main>
    <footer className="shell footer">Planning estimates only. Verify requirements and processing times with the official agencies.</footer>
    {editing && <PlanDialog plan={input} onClose={closeDialog} onApply={next => {
      const normalized = isAgentPlan(next) ? normalizeAgentPlan(next) : next
      if (onUpdatePlan) onUpdatePlan(normalized)
      else setLocalPlan({ input: plan, value: next })
      setSelected(normalized.steps.find(step => step.fastTrack)?.id ?? null)
      setExpanded(false)
      setFilter('All')
      closeDialog()
    }} />}
  </>
}

export default ResultsTimelineView
