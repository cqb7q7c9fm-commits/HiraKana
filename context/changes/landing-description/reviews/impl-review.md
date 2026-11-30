<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Landing page that describes HiraKana

- **Plan**: context/changes/landing-description/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-11-30
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | WARNING |

All 7 planned changes match the plan (MATCH); nothing outside the plan was changed. Automated criteria re-run on 2026-11-30 against a production preview on 127.0.0.1:4322: grep, lint, astro check, check:ui, 38/38 unit tests, build, smoke (both home steps) and e2e 7/7 all pass. During implementation, `localhost:4321` resolved to the user's dev server on `[::1]`, so the Phase 1/2 smoke, e2e and screenshots ran against live source rather than the build; the re-run above closes that gap.

## Findings

### F1 — Landing claims 10–15 questions; sessions are always 10

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/components/Welcome.astro:78
- **Detail**: The first card says "Answer 10–15 questions". `SESSION_LENGTH = 10` (src/lib/services/session.ts:3) and every session draws exactly 10. The figure was copied from PRD FR-005 into the plan, so the plan carried the error; the page promises something the app does not do.
- **Fix**: Change the copy to "Answer 10 questions with four options each".
- **Decision**: FIXED

### F2 — Guest smoke step cannot fail if the hero regresses

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs:156
- **Detail**: `html.includes("HiraKana")` always passes because Layout now sets `<title>HiraKana</title>` on every page, and `href="/auth/signup"` is also rendered by the signed-out Topbar. Only `!includes("Astro Starter")` can fail, and only on a full revert. The signed-in step (line 263) is sound: "Start practice" appears only in the hero.
- **Fix**: Assert hero-only text instead, e.g. `html.includes("Learn hiragana and katakana")`, keeping the `!includes("Astro Starter")` check.
- **Decision**: FIXED

### F3 — Kitchen sink hand-copies the landing instead of rendering Welcome

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Pattern Consistency
- **Location**: src/pages/dev/kitchen-sink-landing.astro:108-127, src/components/Welcome.astro:6-10
- **Detail**: Welcome gained a `user` prop for fixtures, but nothing passes it: index.astro renders `<Welcome />` and the kitchen sink re-types the CTA markup and a simplified card. Other kitchen sinks render the real component on fixtures (e.g. `ResultsList` in kitchen-sink-results.astro), so this gate can drift from the real landing. The plan itself prescribed the hand-copied CTAs.
- **Fix A ⭐ Recommended**: Render `<Welcome user={null} />` and `<Welcome user={{ email: "demo@example.com" }} />` in the kitchen sink and drop the hand-copied CTA and card samples
  - Strength: The gate shows the real component in both states, as the other kitchen sinks do, and gives the prop a caller.
  - Tradeoff: Each Welcome is a full-height page (`min-h-screen`, orbs, Topbar), so the kitchen sink becomes long.
  - Confidence: HIGH — the prop already mirrors Topbar's fixture pattern, which this kitchen sink already uses.
  - Blind spot: Two `min-h-screen` blocks with absolute orbs stacked on one page were not tried visually.
- **Fix B**: Keep the hand copy and remove the unused `user` prop (and Topbar pass-through)
  - Strength: Smallest diff; the kitchen sink stays compact.
  - Tradeoff: The gate keeps duplicating landing markup and can silently drift.
  - Confidence: MED — works today, but drift is the failure this pattern exists to prevent.
  - Blind spot: None significant.
- **Decision**: FIXED (Fix A; both Welcome fixtures render cleanly in bordered, overflow-hidden frames, screenshot refreshed)

### F4 — Heading levels skip from h1 to h3

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/Welcome.astro:76, 100, 125
- **Detail**: Card titles are `<h3>` directly under the `<h1>` (kept from the starter). Screen-reader heading navigation reports a missing level.
- **Fix**: Change the three card titles to `<h2>` with the same classes.
- **Decision**: FIXED

### F5 — "Three-level scale" omits the "New" state

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/components/Welcome.astro:127
- **Detail**: Mastery has weak/medium/strong plus "new" (src/lib/mastery.ts:12, MasteryGrid legend). The three strength levels match FR-011, so the claim is defensible but loose.
- **Fix**: Optionally say "a three-level strength scale".
- **Decision**: FIXED

### F6 — Starter leftovers and a pre-existing Topbar clip outside this change

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: README.md:1, package.json:2, public/favicon.png, src/components/Topbar.astro
- **Detail**: README still titled "10x Astro Starter" with the template screenshot (visible on GitHub); package name `10x-astro-starter` (not user-visible); favicon possibly the starter's (not checked). Signed-in Topbar clips "Sign out" at 390 px (present before this change, see screens/landing-before-signedin-mobile.png). All out of this plan's scope.
- **Fix**: Track as a separate small change (`/10x-new`).
- **Decision**: FIXED (tracked as separate change `context/changes/starter-leftovers/`, status new)
