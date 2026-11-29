# Session result persistence — E2E proof — Plan Brief

> Full plan: `context/changes/testing-session-result-persistence/plan.md`
> Research: `context/changes/testing-session-result-persistence/research.md`

## What & Why

Show in a real browser that a finished practice session is stored on the account and appears in the results history with the right score and wrong characters, also after a reload. The summary screen cannot prove this: it can show a locally computed score.

## Starting Point

Saving runs in the background after the summary appears; the results pages read from Postgres. No E2E tests existed.

## Desired End State

`npx playwright test` runs three green specs from a cold build + preview, and they go red if the session is not closed or the stored answers are wrong.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| Plan scope | Record work as done and close | Tests already exist and pass; no new work invented | Plan |
| Proof of save | Wait for the `/complete` response, read back after reload | The "Saved" banner shows before the session is closed | Research |
| Row lookup | By session id | Parallel workers share one test user | Plan |
| Port | `E2E_PORT=4322` locally | The dev server holds 4321 | Plan |

## Scope

**In scope:** Playwright setup, seed spec, two hardening specs, break-checks.

**Out of scope:** fixing the "Saved" banner, tab-close test, CI wiring, test-data cleanup.

## Architecture / Approach

Playwright builds and previews the app, signs in a local test user once, then plays real sessions and reads results back through the UI.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Playwright setup and risk #1 specs | Config, setup project, 3 specs (done, `88cc120`, `7dd0d53`) | Test user's history grows with each run |

**Prerequisites:** local Supabase running; `.env` with `E2E_*` values.
**Estimated effort:** done (~1 session).

## Open Risks & Assumptions

- "Saved" banner appears before the session is closed (product bug, not fixed here).
- Closing the tab right after Finish loses unsent answers; untested.

## Success Criteria (Summary)

- Suite passes from a cold server.
- Breaking session completion or stored correctness fails the suite.
