<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Practice UI Cleanup

- **Plan**: context/changes/practice-ui-cleanup/plan.md
- **Scope**: Full plan (phases 1-5; step 5.5 is this review)
- **Reviewed phases**: 1, 2, 3, 4, 5
- **Date**: 2026-11-15
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 7 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Evidence: all 11 planned items MATCH (plan-drift reviewer); hooks, `PracticeApp.tsx` and `middleware.ts` untouched in `9a8f90c^..a3b9630`; every Automated criterion re-run at review time (scans 0 on the 5 view files, `check:ui` OK on 10 files, `astro check` 0/0/0, build OK; scoped eslint on this change's files exit 0). Repo-wide `npm run lint` is red only because of an untracked `src/components/ui/badge.tsx` from another working session (see F8). Step 5.5 was the only open row.

## Findings

### F1 — Spinner markup copied 3 times, without `aria-hidden`

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/SetupStep.tsx:135, src/components/practice/SummaryStep.tsx:94, src/components/auth/SubmitButton.tsx:18
- **Detail**: The same `border-primary-foreground/30 border-t-primary-foreground size-4 animate-spin rounded-full border-2` span exists in three files (two added by this change), none marked `aria-hidden`. A next change would copy it again.
- **Fix**: Extract `ui/spinner.tsx` (token classes, `aria-hidden="true"`) and use it in the three places.
- **Decision**: FIXED via Fix (new ui/spinner.tsx with aria-hidden, used in SetupStep, SummaryStep and SubmitButton; added to CLEANED_VIEWS, lint-staged and CLAUDE.md; spinner re-verified in the slow-stats flow)

### F2 — Start / Practice again become `disabled` while focused

- **Severity**: 💡 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/SetupStep.tsx:124-144, src/components/practice/SummaryStep.tsx:84-100
- **Detail**: Pressing the button sets `disabled={starting}` on the focused element, so keyboard and screen-reader users can lose their place; `aria-busy` on a disabled button is rarely announced. The `disabled={starting}` behaviour exists since the baseline (`SetupStep` before this change); this change added the visible spinner and `aria-busy`, not the disabling.
- **Fix**: Accept for this change (pre-existing). If wanted later: use `aria-disabled` with an `onClick` guard, or move focus to a `role="status"` region.
- **Decision**: ACCEPTED (disabled-while-starting is pre-existing; this change only added the visible spinner and aria-busy)

### F3 — Caller overrides ChoiceButton colour although the file comment says callers pass layout only

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/ui/choice-button.tsx:9, src/components/practice/SetupStep.tsx:57,101
- **Detail**: `!checked && "text-muted-foreground"` is a colour override from the caller (wins via tailwind-merge).
- **Fix**: Reword the component comment to allow token text colour overrides, or add a muted `default` tone later.
- **Decision**: ACCEPTED (caller token text colour override is intentional; comment reword deferred)

### F4 — Disabled `default` ChoiceButton still has a hover fill

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/ui/choice-button.tsx:14
- **Detail**: `hover:bg-accent` applies to a disabled `default` button (visible only in the kitchen sink; answered options use `dimmed`).
- **Fix**: Use `enabled:hover:bg-accent` in the `default` variant.
- **Decision**: FIXED (default variant now uses enabled:hover:bg-accent)

### F5 — Kitchen-sink fixtures: score/total do not match the answers

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/dev/kitchen-sink-practice.astro (Summary fixtures)
- **Detail**: "with mistakes" has `score=7`, `total=10` and 3 wrong answers; "perfect" has `total=10` and 2 answers. Harmless but inconsistent evidence.
- **Fix**: Make `score`/`total` match the fixture answers.
- **Decision**: FIXED (fixtures aligned: with mistakes 0/3, perfect 2/2)

### F6 — Back link below the 44 px touch target

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/practice.astro:12
- **Detail**: `py-2 text-sm` is about 36 px tall; same size as before this change.
- **Fix**: Accept (unchanged); revisit with the other views' back-links (deferred C5).
- **Decision**: ACCEPTED (back link size unchanged; revisit with the other views' back-links, deferred C5)

### F7 — lint-staged glob is wider than `CLEANED_VIEWS`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: package.json:64-69, scripts/check-hardcoded-ui.mjs:8
- **Detail**: `src/components/practice/*.tsx` also matches any future file there that is not in `CLEANED_VIEWS`; consistent today.
- **Fix**: Accept; new files in `practice/` get checked on commit anyway.
- **Decision**: ACCEPTED (new files in practice/ are checked on commit anyway)

### F8 — Repo-wide lint is red because of another session's untracked file

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/components/ui/badge.tsx (untracked, not part of this change)
- **Detail**: `npx eslint .` reports 13 errors, all in `badge.tsx`, created by the parallel hot-5 work (`src/pages/hot-5.astro`, `HotFiveList.astro`, `types.ts` are also dirty). Lint on this change's files exits 0; the criterion passed at every phase.
- **Fix**: None in this change; the owner of the hot-5 work should fix `badge.tsx` before committing it.
- **Decision**: ACCEPTED (badge.tsx belongs to the parallel hot-5 work, not this change; scoped lint on this change's files exits 0)
