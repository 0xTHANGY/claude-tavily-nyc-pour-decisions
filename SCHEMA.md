# Pour Decisions plan schema

## Hide agent output

Return one JSON object using the shape in the [11-step Park Slope sample](src/data/samplePlan.json).

| Field | Type | Meaning |
| --- | --- | --- |
| `type` | Literal `"plan"` | Identifies the native agent format |
| `summary` | Nonempty string | Reader-facing plan summary. Include location, license, target date, and today's date where available. |
| `steps` | Nonempty array of step objects | Application steps |
| `warnings` | String array | Notices displayed above the timeline. Use `[]` when there are none. |

| Step field | Type | Meaning |
| --- | --- | --- |
| `order` | Unique positive integer | Position in the plan |
| `title` | Nonempty string | Action the applicant needs to take |
| `agency` | Nonempty string | Official agency or board name |
| `form_name` | Nonempty string | Name of the form or a description of the step when no form is required |
| `form_url` | String | Absolute HTTP or HTTPS form URL, or `""` when no online form exists |
| `submit_to` | Nonempty string | Where and how to submit |
| `turnaround` | Nonempty string | Original free-text turnaround, including `"not stated"` when unknown |
| `source_url` | Absolute HTTP or HTTPS URL | Citation for the step. The card displays its hostname. |

Use official HTTPS links when available. **Paste Agent JSON** accepts the raw object, a Markdown code fence, or an object surrounded by prose. **Load Sample** fills the editor with the native Park Slope plan. **Apply Plan** validates and loads the input.

## Timeline normalization

- Steps sort by `order`. Agency keywords determine the badge. Community board and CB names map to `Community Board`. SLA, Liquor Authority, State, Department of State, NYS, and IRS map to `State · NYS SLA`. NYC, DOB, Buildings, DOHMH, Health, FDNY, DCWP, and City map to `City · NYC`. Ambiguous agency text falls back to the title and then the state badge.
- Week slots are one-based and inclusive. Week ranges use the upper bound. Calendar days round up by seven and business days round up by five. Unknown timing uses one week. The native chart adapts to the latest included week, capped at week 28. Cards and the inspector retain the original turnaround text.
- A 30-day community board notice spans five calendar-week slots. Questionnaire and committee work overlaps its end. The chart allows filing to overlap the notice period and depicts the notice as a gate on agency action. The sample summary describes the conflicting source guidance.
- Setup and certificate of occupancy checks before filing run in order. The main SLA application starts the review window. Its permanent milestone is estimated from filing and capped by the chart horizon. The headline estimate retains the original filing-relative range.
- Temporary retail permit work starts around filing and shows a four-week overlay and opening milestone. City permits, publication and deficiency responses can overlap the review window. Final issuance ends at the permanent milestone.
- The intake strip extracts location, license, and dates from the summary when recognized. Dates such as `4/1/2027` display as `Apr 2027`. The start month defaults to `Dec 2026`. Form metrics count linked forms and named forms separately. Labels beginning with “No form” are excluded from the named form count.

## Legacy normalized input

`ResultsTimelineView` and **Paste Agent JSON** also accept the existing [`LiquorLicensePlan` type](src/types/plan.ts). Supply `intake`, `metrics`, and a nonempty `steps` array with unique step IDs and numbers. Optional plan fields are `permanentMilestone`, `summary`, and `warnings`. Each step supplies its exact governing body, inclusive week bounds, track, form and submission details, required documents, and citations. An optional `fastTrack` segment stays within its parent step's week range. The optional `onUpdatePlan` callback receives the normalized plan.
