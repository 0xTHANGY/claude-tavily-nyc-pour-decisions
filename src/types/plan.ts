export interface IntakeProfile {
  location: string
  businessType: string
  licenseType: string
  applicationType: string
  targetOpening: string
  startMonth: string
}
export interface FormLink { label: string; url: string }
export interface SubmitLocation { name: string; detail: string; url: string }
export interface SourceCitation { title: string; url: string; publisher: string; retrievedVia: 'Tavily' }
export const TIMELINE_BODIES = ['State · NYS SLA', 'Community Board', 'City · NYC'] as const
export type TimelineBody = (typeof TIMELINE_BODIES)[number]
export type TimelineTrack = 'sequential' | 'parallel' | 'gate'
export interface FastTrack {
  startWeek: number
  endWeek: number
  label: string
  milestoneLabel: string
}
export interface TimelineStep {
  agency?: string
  id: string
  number: number
  title: string
  body: TimelineBody
  shortTitle?: string
  turnaroundLabel: string
  startWeek: number
  endWeek: number
  track: TimelineTrack
  isMandatoryGate: boolean
  description: string
  formToFillOut: FormLink
  whereToSubmit: SubmitLocation
  requiredDocuments: string[]
  sources: SourceCitation[]
  fastTrack?: FastTrack
}
export interface PlanMetrics {
  totalTimeline: string
  fastTrackTimeline?: string
}
export interface PlanMilestone { week: number; label: string }
export interface LiquorLicensePlan {
  summary?: string
  warnings?: string[]
  intake: IntakeProfile
  metrics: PlanMetrics
  steps: TimelineStep[]
  permanentMilestone?: PlanMilestone
}

export interface AgentPlanStep {
  order: number
  title: string
  agency: string
  form_name: string
  form_url: string
  submit_to: string
  turnaround: string
  source_url: string
}

export interface AgentPlan {
  type: 'plan'
  summary: string
  steps: AgentPlanStep[]
  warnings: string[]
}
