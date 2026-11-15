# Hot 5 UI Cleanup — Plan Brief

> Full plan: `context/changes/hot-5-ui-cleanup/plan.md`
> Research: `context/changes/hot-5-ui-cleanup/research.md`

## What & Why

`/hot-5` lists the learner's five hardest characters but is built from palette classes, a hand-made panel and CTA, and a bare-text 500 on failure. This change makes it read role tokens and shared components, adds a real error state, and leaves a check and rule so it stays that way.

## Starting Point

`dashboard-ui-cleanup` and `practice-ui-cleanup` already provide cosmic token values, `Card`, `buttonVariants()`, the `### UI` rule and the `check:ui` hook. `hot-5.astro` has 8 scan lines, 0 token roles, 0 `ui/` imports, and is not covered by the check.

## Desired End State

`/hot-5` matches the dashboard and practice screens: `Card` surface, plain heading, muted back link with a focus ring, `bg-muted` rows, a `buttonVariants()` CTA in the empty state, and an in-layout error (HTTP 500) with "Try again". The scan is 0 and a dev kitchen sink shows all 7 states.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Tokens/components | No new token or component | Everything needed is published already | Research |
| Row surface | `bg-muted` + `border-border`, muted rank/romaji | Zero new tokens, same structure; 10% vs 5% brightness checked on screenshots | Plan (user) |
| Error state | Catch in page, in-layout `text-destructive` message, status 500, logged | User keeps navigation; fills the error cell | Plan (user) |
| Kitchen sink | New `dev/kitchen-sink-hot-5.astro` + `HotFiveList.astro` | States render without Supabase, same component as the page | Plan (user) |
| Back link | Local `focus-visible` fix only; shared `BackLink` deferred (C5) | One view per change | Research |
| Copy "Hot-5"/"Hot 5" | Deferred | Dashboard is another view | Plan |
| Shared guard files | Edited only in Phase 3, re-read first | Two sibling changes edit them | Plan |

## Scope

**In scope:** `hot-5.astro`, new `HotFiveList.astro`, `HotFiveItem` type, kitchen sink and screenshots, `CLEANED_VIEWS` + `lint-staged`, `CLAUDE.md` line, review.

**Out of scope:** ranking logic and `getCharStats`, other views, shared `BackLink`, `mastery.astro` error handling, new tokens, test runner.

## Architecture / Approach

Contract before pixels: view on tokens and components (list extracted into a component), then error state and gate, then guard. The hard-coded scan must only fall; before/after screenshots explain each shade shift.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. View | `Card`, tokens, `HotFiveList.astro`, before/after screenshots | Row brightness and rank colour contrast |
| 2. States and gate | Error state, `/dev/kitchen-sink-hot-5`, matrix, screenshots | Route must 404 in production; error status 500 with layout |
| 3. Guard and rule | Check list + hook, `CLAUDE.md`, review | Merge conflicts with sibling changes on shared lists |

**Prerequisites:** local Supabase for signed-in screenshots and `npm run smoke`; Node from `.nvmrc`; check the two sibling changes' state before Phase 3.
**Estimated effort:** ~1-2 sessions across 3 phases.

## Open Risks & Assumptions

- `bg-muted` makes rows brighter than today (accepted if the screenshots show readable contrast).
- Catching the error departs from the archived decision to let `getCharStats` throw; `mastery-ui-cleanup` should copy the pattern.
- Assumes `Astro.response.status` can be set after render starts in the Cloudflare adapter (verified in Phase 2).

## Success Criteria (Summary)

- A learner sees one consistent screen, a visible focus ring on every control and a usable page when loading fails.
- The scan on the cleaned files is 0 (from 8) and fails a commit if it regresses.
- The next agent finds the Hot 5 gate and component documented in `CLAUDE.md`.
