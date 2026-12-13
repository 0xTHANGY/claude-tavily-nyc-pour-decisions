# Pour Decisions

Your liquor license steps, in order, with the right forms.

The app opens with Hide's 11-step Park Slope restaurant plan. Use **Paste JSON** to preview another plan or **Load Sample** to restore the Park Slope example. The editor accepts [Hide's native schema and the legacy normalized format](SCHEMA.md).

The timeline opens on the temporary permit when available. Use the agency filters to limit the visible steps, and use **Show all steps** to expand the details list. Tab into the timeline, use the arrow keys to move between rows, and press Enter or Space to select a step.

## Live demo

[Final deployed live site](https://pour-decisions-nyc.netlify.app/). A teammate built this version, and the team used it for the final live demo.

## Presentation

[Slide archive and transcripts](docs/presentation/README.md) · [Download the PDF](docs/presentation/pour-decisions-deck.pdf)

![Slide 1](docs/presentation/slides/slide-01.png)

## Retrospective

[Hackathon retrospective](docs/hackathon-retrospective.md)

## Local development and verification

Run `npm run dev` for development and `npm run test:normalize` for the normalization tests. To verify the production build with Playwright Chromium, run `npm run build`, serve `dist`, then run the browser checks from a separate terminal.

```sh
python3 -m http.server 8796 --directory dist
```

```sh
npm run verify
npm run verify -- --screenshots
```

The screenshot option refreshes the 1440 × 900 slide and 1440-wide full-page images. The app uses local system fonts.
