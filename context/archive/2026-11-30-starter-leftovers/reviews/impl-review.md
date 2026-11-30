<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Starter leftovers and mobile Topbar

- **Plan**: context/changes/starter-leftovers/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-11-30
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | WARNING |

All automated criteria re-run on HEAD 33ec8ac: grep, files (adapted), npm ci, lint, astro check, Vitest, build, check:ui, Playwright e2e (7/7): PASS. Manual rows 1.6–1.8 and 2.5–2.9 confirmed by the user; screenshots in screens/ back 2.5, 2.6 and 2.9.

## Findings

### F1 — Plan text and Progress rows still describe the dropped favicon.svg

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: context/changes/starter-leftovers/plan.md (Phase 1 change 5, Progress 1.2 and 1.6)
- **Detail**: The user replaced the planned favicon.svg with their own logo set (favicon.png 64×64, apple-touch-icon.png, logo.png, logo.svg). Row 1.2 ("public/favicon.png no longer exist and public/favicon.svg exists") and 1.6 ("あ" icon) are checked, but their literal text is false on disk; the adaptation lives only in commit 24b3022's body. The Phase 2 kitchen-sink adaptations (longer fixture email, min-w-0 on the grid card) are likewise recorded only in commit f88818b. A later reader of the plan, or /10x-archive, sees criteria that contradict the repo.
- **Fix**: Add a short "Implementation Notes" section above Progress in plan.md listing both adaptations and what 1.2/1.6 were checked against (Progress titles stay unchanged).
- **Decision**: FIXED — "Implementation Notes" section added to plan.md

### F2 — Logo files used only by the README ship as Worker assets

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: public/logo.png, public/logo.svg
- **Detail**: logo.png (189 KB) is referenced only by README.md:1 and logo.svg by nothing; anything under public/ is uploaded with the Worker's static assets and publicly served. Harmless, but unreferenced app assets tend to linger.
- **Fix**: Leave as is if the logo will be used in the app soon; otherwise move both to a non-public folder (e.g. docs/) and update the README path.
- **Decision**: FIXED — logo.png and logo.svg moved to docs/, README image path updated

### F3 — No automated guard for the 390 px Topbar overflow

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: tests/e2e/ (no mobile-viewport test)
- **Detail**: The fix is proven by screenshots only; the e2e project runs at Desktop Chrome, so a later Topbar edit could reintroduce the clipped "Sign out" unnoticed. The plan chose a manual screenshot gate, so this is not drift.
- **Fix**: Add a Playwright test at a 390 px viewport (signed-in storage state) asserting the "Sign out" button's bounding box lies within the viewport and the page has no horizontal scroll.
- **Decision**: FIXED — tests/e2e/topbar-mobile.spec.ts (break-check: red on the pre-change Topbar, "Sign out" right edge 394.7 > 390; green after restore; full e2e 8/8)
