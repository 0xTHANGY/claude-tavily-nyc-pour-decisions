import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { samplePlan } from '../data/samplePlan'
import { parsePlan } from '../data/validatePlan'
import { TIMELINE_BODIES } from '../types/plan'
import type { LiquorLicensePlan, TimelineBody, TimelineStep } from '../types/plan'

type Props = { plan: LiquorLicensePlan; onUpdatePlan?: (plan: LiquorLicensePlan) => void }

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
  return <a href={url} target="_blank" rel="noopener" className={className}>{children}<span aria-hidden="true"> ↗</span></a>
}

function Timeline({ plan, steps, selected, onSelect }: {
  plan: LiquorLicensePlan
  steps: TimelineStep[]
  selected: string | null
  onSelect: (id: string) => void
}) {
  const totalWeeks = steps.reduce((max, step) => Math.max(max, step.endWeek), plan.permanentMilestone?.week ?? 1)
  const tickInterval = Math.max(1, Math.ceil(totalWeeks / 7))
  const ticks = Array.from({ length: Math.ceil(totalWeeks / tickInterval) }, (_, index) => 1 + index * tickInterval)
    .filter(week => week === 1 || totalWeeks - week >= tickInterval / 2)
  if (totalWeeks > 1) ticks.push(totalWeeks)
  const position = (week: number) => (week - 1) / totalWeeks * 100
  const barStyle = (start: number, end: number) => ({
    left: `${position(start)}%`,
    width: `${(end - start + 1) / totalWeeks * 100}%`,
  })
  const permanent = plan.permanentMilestone
  const showFast = steps.some(step => step.fastTrack)
  return (
    <section className="panel timeline" aria-labelledby="timeline-heading">
      <div className="timeline-head">
        <div>
          <h2 id="timeline-heading">From paperwork to opening day</h2>
          <p>Application timeline <span className="dot">·</span> Starts {plan.intake.startMonth}</p>
        </div>
        <div className="timeline-legends">
          <div className="legend" role="group" aria-label="Timeline legend">
            <span><i className="sequential" /> Sequential</span>
            <span><i className="gate" /> Mandatory gate</span>
            <span><i className="parallel" /> Parallel</span>
            {showFast && <span><i className="temporary" /> Temp permit</span>}
          </div>
          <div className="body-legend" role="group" aria-label="Governing bodies">
            {TIMELINE_BODIES.map(body => <BodyBadge key={body} body={body} />)}
          </div>
        </div>
      </div>
      <div className="chart-scroll" role="region" aria-label="Week-by-week timeline" tabIndex={0}>
        <div className="chart" style={{ '--weeks': totalWeeks } as CSSProperties}>
          <div className="chart-label axis-name">Licensing step</div>
          <div className="axis">
            {ticks.map(week => <span key={week} className={week === totalWeeks && totalWeeks > 1 ? 'last-tick' : ''} style={{ left: week === totalWeeks && totalWeeks > 1 ? '100%' : `${position(week)}%` }}>Wk {week}</span>)}
          </div>
          {steps.map(step => (
            <div className="chart-row" key={step.id} data-selected={selected === step.id}>
              <div className="chart-label"><span className="row-number">{digits(step.number)}</span><span className="row-title">{step.shortTitle ?? step.title}</span><BodyBadge body={step.body} /></div>
              <div className={`track ${step.fastTrack ? 'has-fast' : ''}`}>
                <button
                  type="button"
                  className={`timeline-bar ${step.track}`}
                  style={barStyle(step.startWeek, step.endWeek)}
                  aria-label={`Step ${step.number}: ${step.title}, weeks ${step.startWeek} to ${step.endWeek}`}
                  aria-pressed={selected === step.id}
                  title={step.turnaroundLabel}
                  onClick={() => onSelect(step.id)}
                >
                  {step.isMandatoryGate && <span>▣ <span>{step.turnaroundLabel === 'Mandatory 30-day wait' ? '30-day gate' : 'Required gate'}</span></span>}
                  {step.fastTrack && <span className="bar-caption">{step.turnaroundLabel}</span>}
                </button>
                {step.fastTrack && <>
                  <button type="button" className="temp-segment temporary" style={barStyle(step.fastTrack.startWeek, step.fastTrack.endWeek)}
                    aria-label={`${step.fastTrack.label}, weeks ${step.fastTrack.startWeek} to ${step.fastTrack.endWeek}`}
                    aria-pressed={selected === step.id} onClick={() => onSelect(step.id)} />
                  <span className="fast-marker" style={{ '--marker': `${step.fastTrack.endWeek / totalWeeks * 100}%` } as CSSProperties}>{step.fastTrack.milestoneLabel}</span>
                </>}
              </div>
            </div>
          ))}
          {permanent && <>
            <div className="chart-label axis-name milestone-name">Milestone</div>
            <div className="milestones">
              <span className="permanent-marker" style={{ '--marker': `${permanent.week / totalWeeks * 100}%` } as CSSProperties}><i />{permanent.label}</span>
            </div>
          </>}
        </div>
      </div>
    </section>
  )
}

function StepCard({ step, selected, onSelect, register }: {
  step: TimelineStep; selected: boolean; onSelect: () => void; register: (node: HTMLElement | null) => void
}) {
  return (
    <article ref={register} className="panel step-card" data-step-id={step.id} data-selected={selected}
      onClick={event => { if (!(event.target as HTMLElement).closest('a, button')) onSelect() }}>
      <div className="step-head">
        <button type="button" className="step-number" aria-pressed={selected} aria-label={`Highlight step ${step.number} on timeline`} onClick={onSelect}>{digits(step.number)}</button>
        <div>
          <div className="step-tags">
            <BodyBadge body={step.body} />
            <span className="pill timing">{step.turnaroundLabel}</span>
            {step.track === 'parallel' && <span className="pill sage">Parallel</span>}
            {step.track === 'gate' && <span className="pill amber">{step.isMandatoryGate ? 'Mandatory gate' : 'Gate'}</span>}
          </div>
          <h3>{step.title}</h3>
        </div>
      </div>
      <p className="step-description">{step.description}</p>
      <div className="step-details">
        <div><h4>Form to fill out</h4><OfficialLink url={step.formToFillOut.url}>{step.formToFillOut.label}</OfficialLink></div>
        <div><h4>Where to submit</h4><OfficialLink url={step.whereToSubmit.url}>{step.whereToSubmit.name}</OfficialLink><p>{step.whereToSubmit.detail}</p></div>
      </div>
      {!!step.requiredDocuments.length && <div className="documents"><h4>Required documents</h4><ul>
        {step.requiredDocuments.map((doc, index) => <li key={index}>{doc}</li>)}
      </ul></div>}
      {!!step.sources.length && <div className="sources">
        {step.sources.map((source, index) => <OfficialLink key={index} url={source.url} className="source-chip">
          <strong>{source.retrievedVia}</strong> · {source.title} <span className="sr-only">({source.publisher})</span>
        </OfficialLink>)}
      </div>}
    </article>
  )
}

function PlanDialog({ plan, onApply, onClose }: { plan: LiquorLicensePlan; onApply: (plan: LiquorLicensePlan) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(() => JSON.stringify(plan, null, 2))
  const [error, setError] = useState('')
  useEffect(() => { dialog.current?.showModal() }, [])
  function apply() {
    let data: unknown
    try { data = JSON.parse(draft) } catch {
      setError('Invalid JSON. Check quotes, commas, and brackets.')
      return
    }
    let next: LiquorLicensePlan
    try { next = parsePlan(data) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The plan structure is invalid.')
      return
    }
    onApply(next)
  }
  return <dialog ref={dialog} className="plan-dialog" aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); onClose() }}>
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
  const [localPlan, setLocalPlan] = useState<{ input: LiquorLicensePlan; value: LiquorLicensePlan }>()
  const activePlan = localPlan?.input === plan && !onUpdatePlan ? localPlan.value : plan
  const [selected, setSelected] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const pasteButton = useRef<HTMLButtonElement>(null)
  const cards = useRef(new Map<string, HTMLElement>())
  const steps = [...activePlan.steps].sort((a, b) => a.number - b.number)
  const { intake, metrics } = activePlan
  const metricCards = [
    { label: 'Total est. timeline', value: metrics.totalTimeline, detail: 'Permanent on-premises license', tone: 'total' },
    { label: 'Fast-track w/ temp permit', value: metrics.fastTrackTimeline ?? '—', detail: 'If eligible and approved', tone: 'fast' },
    { label: 'Total steps', value: `${steps.length} ${steps.length === 1 ? 'Step' : 'Steps'}`, detail: 'From setup to issuance', tone: '' },
    { label: 'Official forms', value: `${steps.length} ${steps.length === 1 ? 'Form' : 'Forms'}`, detail: 'One form link per step', tone: '' },
  ]
  function closeDialog() {
    setEditing(false)
    requestAnimationFrame(() => pasteButton.current?.focus())
  }
  return <>
    <header className="topbar">
      <div className="shell topbar-content">
        <div className="brand"><span className="brand-icon" aria-hidden="true">▥</span><div><h1>Pour Decisions</h1><p>Your liquor license steps, in order, with the right forms</p></div></div>
        <div className="header-actions">
          <span className="verification" title="Demo attribution. The bundled sample uses official agency sources."><span aria-hidden="true">✦</span> Verified via Claude + Tavily</span>
          <button type="button" ref={pasteButton} className="button" onClick={() => setEditing(true)}><span aria-hidden="true">{'{ }'}</span> Paste Agent JSON</button>
        </div>
      </div>
    </header>
    <main className="shell">
      <div className="intro">
        <p className="eyebrow">City Hall Decoded <span> / </span> Licensing roadmap</p>
        <h2>Your liquor license plan</h2>
      </div>
      <ul className="intake" aria-label="Intake summary">
        {[intake.location, intake.businessType, intake.licenseType, intake.applicationType, `Target opening ${intake.targetOpening}`].map((item, index) => <li key={index}>{item}</li>)}
      </ul>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 metrics" aria-label="Plan metrics">
        {metricCards.map(metric => <div key={metric.label} className={`panel metric ${metric.tone}`}>
          <div className="metric-label">{metric.label}</div><strong>{metric.value}</strong><p>{metric.detail}</p>
        </div>)}
      </div>
      <Timeline plan={activePlan} steps={steps} selected={selected} onSelect={id => {
        setSelected(id)
        cards.current.get(id)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
      }} />
      <p className="disclaimer">Planning estimates only. Verify requirements and processing times with the official agencies.</p>
      <section className="steps" aria-labelledby="steps-heading">
        <div className="section-head"><h2 id="steps-heading">Step-by-step checklist</h2><span>{steps.length} steps</span></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {steps.map(step => <StepCard key={step.id} step={step} selected={selected === step.id}
            onSelect={() => setSelected(step.id)} register={node => {
              if (node) cards.current.set(step.id, node)
              else cards.current.delete(step.id)
            }} />)}
        </div>
      </section>
    </main>
    {editing && <PlanDialog plan={activePlan} onClose={closeDialog} onApply={next => {
      if (onUpdatePlan) onUpdatePlan(next)
      else setLocalPlan({ input: plan, value: next })
      setSelected(null)
      closeDialog()
    }} />}
  </>
}

export default ResultsTimelineView
