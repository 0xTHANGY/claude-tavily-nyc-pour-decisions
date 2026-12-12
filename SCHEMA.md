# Pour Decisions agent JSON handoff

Copy [samplePlan.json](src/data/samplePlan.json), fill in the researched plan, and return one JSON object. Use official HTTPS URLs for forms, submission instructions, and citations. Paste the JSON into **Paste Agent JSON** and select **Apply Plan** to validate and preview it.

| Field | Shape |
| --- | --- |
| `intake` | Strings `location`, `businessType`, `licenseType`, `applicationType`, `targetOpening`, `startMonth` |
| `metrics` | Display string `totalTimeline` and optional `fastTrackTimeline`. The view counts steps and linked form resources. |
| `steps` | Nonempty array of step objects with unique string `id` and unique positive integer `number`. Display order follows `number`. |
| `permanentMilestone` | Optional object with positive integer `week` and display string `label`. |

Each step needs `title`, `body`, `turnaroundLabel`, `description`, `startWeek`, `endWeek`, `track`, `isMandatoryGate`, `formToFillOut: {label, url}`, `whereToSubmit: {name, detail, url}`, `requiredDocuments: string[]`, and `sources: {title, url, publisher, retrievedVia}[]`. Use `"Tavily"` for the agent citation field. The bundled demo uses that field and the requested attribution as sample display data, with links checked against official agency pages. `shortTitle` optionally supplies a compact chart label.

Set `body` to the exact governing body label: `State · NYS SLA`, `Community Board`, or `City · NYC`. The state and city labels use the middle dot character (U+00B7).

Weeks are one-based, inclusive planning slots relative to `intake.startMonth`. A bar from week 6 through 8 occupies three slots. Durations and total estimates can span ranges or uncertainty beyond the chart. Use calendar dates to calculate statutory waits, including the full 30-day notice period. The chart horizon is the latest step or permanent milestone.

Use `sequential` for the main path, `parallel` for work that can overlap, and `gate` for a prerequisite or waiting period. Set `isMandatoryGate` to `true` for a mandatory gate. Optional `fastTrack: {startWeek, endWeek, label, milestoneLabel}` overlays a segment within its parent step. The demo assumes temporary permit eligibility, issuance, and applicable premises approvals. Its opening and review windows are illustrative estimates.
