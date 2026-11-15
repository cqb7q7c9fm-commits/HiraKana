# Result Detail UI Cleanup — Plan Brief

> Full plan: `context/changes/results-detail-ui-cleanup/plan.md`

## What & Why

`/results/[id]` is the last results view still built from palette and white-alpha classes, a hand-built panel and a bare-text 500. We move it onto role tokens and `Card`, add a real error state beside the 404, and extend the guard so it stays clean. It is the follow-up deferred by `results-index-ui-cleanup`.

## Starting Point

`src/pages/results/[id].astro` has 10 hard-coded scan hits, no `ui/` imports, an uncaught `getResult` throw, a bare-text 500 when Supabase is missing and no focus style on the back link. The list view (`ResultsList.astro`, `results/index.astro`) already proves the contract.

## Desired End State

The detail page shows a token-coloured `Card` with score, date, labels and the characters to review; a perfect session shows its fraction and message in `text-success`. A missing session shows the in-layout 404, a failed load shows an in-layout `role="alert"` error with "Try again" and HTTP 500. `/dev/kitchen-sink-results-detail` shows every state, and the scan, lint-staged and `CLAUDE.md` keep it that way.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| 404 vs failure | Separate: 404 "not found", 500 in-layout error with retry | Keeps smoke (404/404/200) and tells the user whether retry helps | Plan |
| Shared components | None: local `ResultDetail.astro`, local error markup | Avoids touching hot-5, mastery and the closed list; shared `BackLink`/`ErrorNotice` stay deferred | Plan |
| `score null` | Unchanged `0/N` | Cleanup, not behaviour; consistent with the list | Plan |
| Perfect session | Fraction and message in `text-success`, no badge | Matches the list; text carries meaning | Plan |
| Structure | Body in `ResultDetail.astro`, props `result`, `failed` | States render without Supabase for the kitchen sink | Plan |

## Scope

**In scope:** tokens and `Card` in `[id].astro`, new `ResultDetail.astro`, error and perfect states, `/dev/kitchen-sink-results-detail`, `check-hardcoded-ui.mjs`, lint-staged, `CLAUDE.md` rule.

**Out of scope:** `getResult`, SQL, API, `results-format.ts`, `results/index.astro` and `ResultsList.astro`, shared `BackLink`/`ErrorNotice`, null-score dash, pagination, new tokens.

## Architecture / Approach

The page resolves data (with `try/catch`, status 404 or 500) and renders the back link plus `<ResultDetail result failed />` inside a `Card`. The component owns found, not-found and failed markup using existing tokens and `buttonVariants()`; the kitchen sink renders it from `SessionResult` fixtures.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. View from tokens | Page on `Card` and tokens, `ResultDetail` extracted, scan 10 → 0 | Rows brighter than before (10% vs 5%), judged on screenshots |
| 2. States and gate | 500 error state, perfect cue, kitchen sink, screenshots | Forcing a real failure locally; keeping 404 intact |
| 3. Guard and rule | `CLEANED_VIEWS`, lint-staged, `CLAUDE.md`, review | `[id]` brackets in the lint-staged glob; shared files edited by `auth-ui-cleanup` |

**Prerequisites:** local Supabase for before/after screenshots; closed `results-index-ui-cleanup` (done).
**Estimated effort:** ~1-2 sessions across 3 phases.

## Open Risks & Assumptions

- The `[id]` path in a lint-staged brace glob may need an explicit check.
- `auth-ui-cleanup` is in flight and edits the same guard files; re-read before editing in Phase 3.
- A null score still shows `0/N` (accepted, deferred).

## Success Criteria (Summary)

- Scan on the detail files is 0 (from 10), lint, types, build and smoke pass.
- Every state (found, perfect, not found, failed) is visible on the kitchen sink and in screenshots, with focus rings.
- A staged literal in a detail file is stopped on commit.
