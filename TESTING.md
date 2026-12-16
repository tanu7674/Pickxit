# Testing Pickxit

The app is still a single `index.html` with no build step. The tests load it as is.

```bash
npm install
npx playwright install chromium     # once
npm test                            # unit + e2e
npm run test:unit                   # Vitest, loads index.html into jsdom
npm run test:e2e                    # Playwright, serves the folder on :4173
```

- **Unit tests** (`tests/unit/`) run the page's inline script in jsdom and call its
  functions directly: photo spec data, size selection, custom sizes, the print sheet
  and download file names.
- **E2E tests** (`tests/e2e/`) drive Chrome through upload, convert (with and without
  a mocked Claude API), download and reset. Third-party calls are blocked.
- **Coverage**: the e2e run writes JS line coverage of `index.html` to
  `coverage/lcov.info`, `coverage/cobertura-coverage.xml` and `coverage/coverage.json`.
  The JSON records which test ran each line, so the QE gap reviewer can name the
  exact tests that exercise a change.

Known bug, kept as a failing-by-design test (`it.fails`): US 2×2 in specs are stored
as 51 mm, but 2 in is 50.8 mm, so the 4×6 in print sheet fits 2 photos instead of 6.

## Reviewing a PR for test gaps with Claude Code

This repo ships the `pr-test-gap-reviewer` skill in `.claude/skills/`. In Claude Code,
open this folder and ask:

> Review PR #2 for test gaps

This runs on your Claude plan with no API key. It reports which tests exercise the change
and what is untested, then drafts tests and verifies them against the base commit.
