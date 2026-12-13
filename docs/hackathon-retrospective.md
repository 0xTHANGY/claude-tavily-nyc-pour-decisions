# Pour Decisions hackathon retrospective

## Project and event

Pour Decisions was built at Claude Community x Tavily Build Day in New York on
December 12, 2026. The first commit, `ac05ab5`, was titled
"Add NYC Liquor License Navigator results view + timeline infographic."

The [pitch deck](presentation/README.md) lists Nate, Tony, and Hide on the
opening slide and Nathaniel, Rickie, and Hide on the closing slide.

## Contract-first integration

The team agreed on a native agent JSON plan with four top-level fields:
`type`, `summary`, `steps`, and `warnings`. The contract is documented in
[SCHEMA.md](../SCHEMA.md). The
[normalizer](../src/utils/normalizePlan.ts) converts native plans into the
format used by the timeline.

**Paste JSON** accepts:

- A raw native JSON object.
- A native object in a Markdown code fence.
- A native object surrounded by prose.
- A plan in the legacy normalized format.

The lesson was to agree on the contract first so frontend and backend/agent
work could proceed independently during the sprint.

## Parallel UI tracks and the live demo

A teammate built another version of the website. The team used that version
for the final live demo, and it is deployed at the
[Netlify site](https://pour-decisions-nyc.netlify.app/).

This repository preserves the minimal single-screen timeline in
[`ResultsTimelineView.tsx`](../src/components/ResultsTimelineView.tsx).

## A single screen for recording

Two commits reduced the default view to one 1440 x 900 screen:

- `a853afc` Make Pour Decisions a minimal single-screen view
- `ffcedc6` Strip Pour Decisions to the minimal single-screen view

The timeline highlights the 30-day Community Board gate with the label
`30-day CB gate`. It highlights the temporary retail permit with
`<30d Temp Permit` when the turnaround is under 30 days. Keeping those
milestones visible on one screen made the view clearer for slide and video
recording.

## Verification and archive

- `npm run build` runs `tsc --noEmit` followed by `vite build`.
- `npm run test:normalize` runs the normalization tests.
- [The Playwright checks](../scripts/verify.mjs) verify that the default view fits
  in a 1440 x 900 viewport without horizontal overflow, and check for console
  and page errors. They exercise raw, fenced, legacy, and invalid JSON and
  check the rendered page text for Han characters with `\p{Script=Han}`.

The [offline pitch deck archive](presentation/README.md) contains a PDF, a
PPTX, per-slide PNGs, and a Markdown gallery. The gallery keeps the deck
viewable on GitHub even if the external Google Slides link is deleted.
