<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Landing UI Cleanup

- **Plan**: context/changes/landing-ui-cleanup/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-11-29
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | WARNING |

## Findings

### F1 — Screenshots for 2.5 and 3.5 were never saved

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: context/changes/landing-ui-cleanup/screens/ (missing)
- **Detail**: Plan items 2.5 (before/after of `/`, signed out/in, banner) and 3.5 (7-state matrix, screenshots listed in change.md) are still open: there is no `screens/` folder. The plan explicitly warned about this after the previous change shipped without screenshots. The orb blur change (100–140px to blur-3xl) and the heading/CTA/card differences have no visual evidence.
- **Fix**: Capture the screenshots (the "before" from commit 4cc8629) and tick 2.5/3.5, or record in change.md that they were not captured.
- **Decision**: FIXED via Fix (recorded in change.md; 2.5 and 3.5 stay open)

### F2 — Code of phases 2 and 4 sits in other sessions' commits

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: git history: 88cc120 (chore: set up Playwright E2E), 8a0817c (docs(test-plan): add e2e cookbook pattern)
- **Detail**: While files were staged, parallel sessions committed and swept them in. The phase 2 views (`Welcome`, `Topbar`, `Banner`, `global.css`) are in 88cc120 and the phase 4 guard files (`check-hardcoded-ui.mjs`, `package.json`, `CLAUDE.md`) are in 8a0817c; `0356d5b` carries only Progress ticks. Contents are correct, but history for this change is not self-contained and the SHA rows point at unrelated commit subjects. change.md notes it for phase 2 only.
- **Fix**: Add a note to change.md for phase 4 as well; do not rewrite history.
- **Decision**: FIXED via Fix (phase 4 note added to change.md)

### F3 — Kitchen-sink "feature card as used in Welcome" is a simplified fixture

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/dev/kitchen-sink-landing.astro (feature card fixture)
- **Detail**: The label says "as used in Welcome" but the fixture has no icon (`text-primary` icon is not exercised) and uses `mt-2` that Welcome does not have.
- **Fix**: Relabel to "Feature card (simplified)" or add the icon.
- **Decision**: FIXED via Fix (relabelled)

### F4 — Redundant text-muted-foreground in Topbar

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/Topbar.astro:11, :14, :28
- **Detail**: The wrapper already sets `text-muted-foreground`; the email and "Not signed in" spans repeat it.
- **Fix**: Drop the class from the two spans.
- **Decision**: FIXED via Fix (classes removed)

### F5 — Deferrals required by 4.6 are not in change.md

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/landing-ui-cleanup/change.md
- **Detail**: Plan 4.6 requires recording the deferred items: `Topbar` navigation without Hot 5/Mastery, the Polish banner message in `config-status.ts`, the low destructive-button contrast (`--destructive` light red with `text-foreground`).
- **Fix**: Add a Deferred section to change.md with the three items and reasons.
- **Decision**: FIXED via Fix (Deferred section added to change.md)
