# Results List UI Cleanup — Plan Brief

> Full plan: `context/changes/results-index-ui-cleanup/plan.md`
> Research: `context/changes/results-index-ui-cleanup/research.md`

## What & Why

`/results` (the session history) is built from palette and white-alpha classes with a hand-built panel, CTA and row surface, so it drifts from dashboard, practice and hot-5, gives keyboard users no focus ring on its main click targets, and shows a framework error page when the query fails. This change makes it read the repo's role tokens and shared components, adds an in-layout error state, and leaves a guard so it stays that way. It is a cleanup, not a restyle.

## Starting Point

`src/pages/results/index.astro` is a 59-line page with 7 hard-coded scan lines, 0 token roles and 0 `ui/` imports. `listResults` throws on error (`session-store.ts:204`) and nothing catches it. The contract already exists and `hot-5` (same kind of list view, in-progress) is the 1:1 precedent.

## Desired End State

A `Card` with a muted back link, plain heading and token rows (`bg-muted`, hover `bg-accent`, visible focus ring); perfect sessions show their score in `text-success`; a failed load shows a message with "Try again" in the layout (HTTP 500). The scan on cleaned files is 0 (from 7), a dev kitchen sink shows every state, and `npm run check:ui` plus a `CLAUDE.md` line stop regressions.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| Contract variant | Existing design system; no new token or component | Every needed token and `Card`/`buttonVariants` exist | Research |
| Row surface | `bg-muted` + `hover:bg-accent` | Matches hot-5, zero new tokens; brighter than today, checked on screenshots | Plan |
| Perfect-session cue (C5) | `text-success` when `score === total`, fraction kept | Uses the existing token, not colour-only | Plan |
| Error state (C3) | `failed` prop in `ResultsList.astro`, same shape as `HotFiveList` | Keeps sibling active changes untouched | Plan |
| Visual gate | Separate `/dev/kitchen-sink-results` | Same pattern as hot-5 and practice | Plan |
| Out of scope views | `results/[id].astro` gets its own change | One view per change | Research |
| Deferred | C6 (cap 20, no hint), shared `BackLink`/`ErrorNotice` | Product / cross-change decisions | Research |

## Scope

**In scope:** `results/index.astro`, new `components/results/ResultsList.astro`, new `dev/kitchen-sink-results.astro`, guard lists, `CLAUDE.md` clause.

**Out of scope:** `results/[id].astro`, `listResults`, pagination, shared shell/error components, `hot-5`/`mastery`/`Topbar`, new tokens, `shadcn init`.

## Architecture / Approach

The list moves into an Astro component fed by `SessionRecord[]` and a `failed` flag so the page and the kitchen sink render the same markup without Supabase. The page wraps it in the `Card` shell used by hot-5 and catches the query error. The environment/token phase is N/A because all tokens exist.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. View from tokens and components | Scan 7 → 0, `Card`/`buttonVariants`, focus rings, `ResultsList.astro` | Brighter rows (10% vs 5% white) hurt contrast |
| 2. States and visual gate | Error state, perfect cue, kitchen sink, screenshots | Forcing a real failure locally |
| 3. Guard and rule | `CLEANED_VIEWS` + lint-staged + `CLAUDE.md` + review | Edit conflicts on lists shared with sibling changes |

**Prerequisites:** local Supabase for before/after screenshots; `hot-5-ui-cleanup` files stay as they are.
**Estimated effort:** ~2 sessions across 3 phases (smaller than hot-5).

## Open Risks & Assumptions

- `bg-muted` rows may look too bright next to the old 5% surface; fallback is a screenshot-justified shade note, not a new token.
- `package.json` and `check-hardcoded-ui.mjs` are edited by sibling changes; Phase 3 re-reads them first.
- `CLAUDE.md` changed on disk during planning (hot-5 gate already added); Phase 3 extends it.

## Success Criteria (Summary)

- `/results` uses only role tokens and `ui/` components; hard-coded scan is 0 on the cleaned files.
- A failed load shows an in-layout error with a way back, and keyboard focus is visible on every control.
- All 7 states are shown or marked N/A with a reason, and the next agent is blocked from regressing the view.
