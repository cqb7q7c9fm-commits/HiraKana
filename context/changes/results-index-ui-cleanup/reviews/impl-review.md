<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Results List UI Cleanup

- **Plan**: context/changes/results-index-ui-cleanup/plan.md
- **Scope**: Full plan, completed phases only (Phase 3 still has 3.4-3.6 pending)
- **Reviewed phases**: 1, 2
- **Date**: 2026-11-15
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warnings, 5 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Findings

### F1 — Session row link has no spoken "score" and reads "10 slash 10"

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/results/ResultsList.astro:35-55
- **Detail**: The accessible name of each row link is the concatenated date, label and fraction, so a screen reader says "10 slash 10" with no word "score". HotFiveList solves the same with an aria-label on the row (HotFiveList.astro:35). An aria-label on the link would drop the visible text from the name, so a visually hidden prefix is safer.
- **Fix**: Add `<span class="sr-only">Score </span>` before the fraction.
- **Decision**: FIXED (Fix now: visually hidden "Score" prefix)

### F2 — Kitchen sink back link points at the page itself

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/dev/kitchen-sink-results.astro:105
- **Detail**: The fixture back link says "Back to dashboard" but links to `/dev/kitchen-sink-results` (copied from kitchen-sink-hot-5.astro:60). Clicking it just reloads the dev page. Dev only.
- **Fix**: Point it at `/dashboard`, as the real page does.
- **Decision**: FIXED (Fix now: fixture back link points at /dashboard)

### F3 — Plan promised a long-label fixture; none exists

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/dev/kitchen-sink-results.astro:25-31
- **Detail**: Phase 2 listed "long labels" in the fixtures. Labels come from two fixed enums (ALPHABET_LABELS, DIRECTION_LABELS), so the longest text is bounded; the mobile screenshot at 390 px shows no overflow. `break-words` / `min-w-0` remain unexercised only for hypothetical longer labels.
- **Fix**: Accept: the mobile kitchen-sink screenshot is the evidence; note it in change.md.
- **Decision**: ACCEPTED (no long-label fixture; labels are fixed enums, mobile screenshots show no overflow; noted in change.md)

### F4 — Unplanned `self-start` on the back link

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/pages/results/index.astro:34
- **Detail**: Added in phase 1 after the focus screenshot showed the ring stretching across the Card (flex-col). Same as mastery.astro:22; hot-5.astro:40 lacks it and has the same stretched ring.
- **Fix**: Keep; record the reason in change.md and list hot-5's missing `self-start` as deferred.
- **Decision**: ACCEPTED (self-start kept, reason and hot-5 gap recorded in change.md)

### F5 — Completed session with null score shows "0/10"

- **Severity**: 💬 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/results/ResultsList.astro:53
- **Detail**: `score ?? 0` hides missing data; `listResults` only returns rows with `completed_at` set, where the complete endpoint also writes the score, so null is not expected. The behaviour is unchanged from before the cleanup.
- **Fix**: Keep as is (behaviour preserved); record as deferred.
- **Decision**: DEFERRED (behaviour unchanged by the cleanup; recorded in change.md)

### F6 — Failure handling differs across sibling views

- **Severity**: 💬 OBSERVATION
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Architecture
- **Location**: src/pages/mastery.astro:9-13
- **Detail**: results and hot-5 render failures in-layout with HTTP 500; mastery still has an uncaught `getCharStats` and a bare-text 500, and `results/[id].astro` has the same bare-text guard. The markup of the error block is now copied in two components (HotFiveList, ResultsList).
- **Fix**: Defer to `mastery-ui-cleanup` / `results-detail-ui-cleanup`; revisit a shared ErrorNotice once three views use it.
- **Decision**: DEFERRED (to mastery-ui-cleanup and results-detail-ui-cleanup; recorded in change.md)

## Not findings (checked, no problem)

- Supabase error boundary, 500 status before render, no error text leaked; auth via PROTECTED_ROUTES and `user_id` filter; dev page 404 in production and not linked; focus rings use `ring-3`; lint-staged glob matches the three CLEANED_VIEWS entries; CLAUDE.md edit matches the code.
- `role="alert"` on server-rendered content is not announced by most screen readers; it matches the project rule, no change.
- Cap of 20 sessions without a hint is charge C6 (already deferred).
