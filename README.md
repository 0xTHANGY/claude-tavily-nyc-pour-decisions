# Pour Decisions

Your liquor license steps, in order, with the right forms.

The app opens with Hide's 11-step Park Slope restaurant plan. Use **Paste Agent JSON** to preview another plan or **Load Sample** to restore the Park Slope example. The editor accepts [Hide's native schema and the legacy normalized format](SCHEMA.md).

The timeline and checklist share selection. Use the governing-body filters to emphasize matching steps. Tab into the timeline, use the arrow keys to move between bars, and press Enter or Space to select a step. On smaller screens, scroll the timeline horizontally to see later weeks.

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
