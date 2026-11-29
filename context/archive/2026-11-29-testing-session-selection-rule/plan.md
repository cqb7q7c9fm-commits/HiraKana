# Session selection rule and stat attribution — unit tests (test-plan Phase 2) Implementation Plan

## Overview

Add Vitest and unit tests that prove (#2) a session is composed according to the PRD rule and (#5) character statistics are attributed to the right character and group and ranked correctly in Hot 5. Oracles come from the PRD, not from the implementation's own formulas.

## Current State Analysis

- `buildSession(entries, alphabet, direction, random, stats, group)` is pure with injectable random and stats (`src/lib/services/session.ts:73-80`); length is fixed at `SESSION_LENGTH = 10` (`:3`); a character with `answers > 0 && errors > 0` may appear up to `MAX_REPEATS = 3` times, others up to `ceil(10 / pool)` (`:35-39`).
- `strengthOf` / `buildGroupMastery` (`src/lib/mastery.ts:32-69`) and `rankHotFive` (`src/lib/hot-five.ts:4-15`) are pure.
- Per-character stats are computed in SQL by `recent_char_stats` over the last 5 answers, keyed by romaji only (`supabase/migrations/20261114190000_recent_char_stats_lateral.sql:10-35`); group membership is a static lookup at read time (`mastery.ts:50-57`).
- `scripts/check-session.mjs` (CI: `.github/workflows/ci.yml`, step `npm run check:session`) already covers length, caps, aggregate weighting, groups, thresholds; `rankHotFive` is not referenced in it.
- No unit runner is installed (`package.json`). Research: `context/changes/testing-session-selection-rule/research.md`.

## Desired End State

`npm test` runs Vitest unit tests in CI next to `check:session`. They fail when: a session leaves 10–15 or repeats a character more than 3 times; characters with errors stop returning more often than error-free ones; Hot 5 orders wrongly; strength thresholds or group attribution drift.

### Key Discoveries:

- Selection's "errored" (any error in the window, `session.ts:38`) differs from the mastery view's "strong" (≥80% over ≥3 answers, `mastery.ts:32-38`); decision: tests use selection's definition (no errors in window = mastered for FR-006).
- Hot 5 ranks by error rate over the last ≤5 answers (`hot-five.ts:7-11`); decision: pin that, not raw error count.
- `mastery.ts:2` keeps a `.ts` import extension so Node type stripping works; Vitest handles both forms.

## What We're NOT Doing

- Testing the SQL `recent_char_stats` window or attribution (needs a database; belongs to Phase 3 integration).
- Changing the fixed length of 10 or the definitions of "mastered" / "hardest" (product decisions, PRD `prd.md:127`).
- Removing `scripts/check-session.mjs` (kept; overlap accepted).
- Component, e2e or UI tests.

## Implementation Approach

Install Vitest once (Phase 1), then add test files beside the logic: property-style loops over seeded PRNG runs and random error histories (Phase 2), then boundary and ordering tests for stats (Phase 3). Each assertion is checked by temporarily breaking the production code and restoring it.

## Phase 1: Vitest setup and CI wiring

### Overview

A working, CI-wired unit runner with one smoke test.

### Changes Required:

#### 1. Runner and script

**File**: `package.json`, `vitest.config.ts`

**Intent**: Add `vitest` as a dev dependency, an `npm test` script, and a config that finds `src/**/*.test.ts` and resolves the `@/` alias.

**Contract**: `npm test` exits non-zero on failure; test files are excluded from the Astro build output and from `tests/e2e` (Playwright keeps its own `testDir`).

#### 2. CI step

**File**: `.github/workflows/ci.yml`

**Intent**: Run `npm test` in the `ci` job next to `npm run check:session`.

**Contract**: a `- run: npm test` step like its neighbours; no new secrets.

#### 3. Smoke test

**File**: `src/lib/services/session.test.ts`

**Intent**: One trivial passing test proving the runner and imports work, replaced by real tests in Phase 2.

**Contract**: imports `buildSession` from the module under test.

### Success Criteria:

#### Automated Verification:

- Vitest installed and `npm test` passes: `npm test`
- CI workflow runs the unit step: `grep -n "npm test" .github/workflows/ci.yml`
- Lint and typecheck pass: `npm run lint && npx astro check`
- Production build still passes: `npm run build`

#### Manual Verification:

- A deliberately failing test makes `npm test` exit non-zero (then removed)

**Implementation Note**: pause here for manual confirmation before Phase 2.

---

## Phase 2: Session rule tests (risk #2)

### Overview

Prove the composition rule over many inputs, with the PRD as the oracle.

### Changes Required:

#### 1. Composition properties

**File**: `src/lib/services/session.test.ts`

**Intent**: For many seeds and random error histories, across the whole alphabet and every group, in both alphabets and directions, assert: length within 10–15; no character exceeds 3 occurrences; no character exceeds its own cap when it has no errors; every question's correct option equals its answer; builds throw for unknown or too-small pools.

**Contract**: the random source is a seeded PRNG passed to `buildSession`; error histories are generated, not hand-fitted to current output; the length assertion uses the range 10..15, not `SESSION_LENGTH`.

#### 2. Errors return more often

**File**: `src/lib/services/session.test.ts`

**Intent**: Over many sessions, a character whose window has errors appears on average more often than an otherwise identical error-free character (mastered = no errors in the window), across several error rates and group sizes.

**Contract**: compare mean occurrences per session of the two characters; the margin is derived from the PRD statement (more often), not from the weight formula.

### Success Criteria:

#### Automated Verification:

- Session tests pass: `npm test -- session`
- Breaking the repeat cap (for example raising `MAX_REPEATS` to 4) makes them fail, then is restored
- Disabling the error weighting (for example `weightOf` returning 1) makes them fail, then is restored
- Lint passes: `npm run lint`

#### Manual Verification:

- Review the generated histories and margins for realism

**Implementation Note**: pause here for manual confirmation before Phase 3.

---

## Phase 3: Stats attribution and Hot 5 tests (risk #5)

### Overview

Prove the TypeScript side of attribution and the Hot 5 ranking.

### Changes Required:

#### 1. Hot 5 ranking

**File**: `src/lib/hot-five.test.ts`

**Intent**: Assert order by error rate over the window, then error count, then romaji; characters without errors are excluded; at most 5 returned; generated lists are sorted consistently with that rule.

**Contract**: expected order computed independently from the stated rule (sort with a separate comparator in the test), covering 2/2 vs 3/5 and equal rates with different counts.

#### 2. Strength and group attribution

**File**: `src/lib/mastery.test.ts`

**Intent**: Assert `strengthOf` at the thresholds (fewer than 3 answers is new; ≥80% strong; ≥40% medium; below weak) and that `buildGroupMastery` attributes each stat to its own character's group and to no other, with group strength following the rule (any weak wins, then medium, then new, else strong), for generated stat sets.

**Contract**: stats are keyed by romaji only; the same stats yield the same group results regardless of which alphabet or session mode produced them (no mode input exists).

### Success Criteria:

#### Automated Verification:

- Stats tests pass: `npm test -- hot-five mastery`
- Reversing Hot 5 sort order makes them fail, then is restored
- Changing a strength threshold by one percentage point makes them fail, then is restored
- Full suite, lint and typecheck pass: `npm test && npm run lint && npx astro check`

#### Manual Verification:

- Review that no test copies a formula or fixture from the implementation

---

## Testing Strategy

### Unit Tests:

- Session composition properties and weighting; Hot 5; mastery and group attribution.

### Integration Tests:

- None here; the SQL aggregation goes to test-plan Phase 3.

### Manual Testing Steps:

1. Break each rule in turn as listed in the criteria and confirm a red test; restore.

## Performance Considerations

Property loops stay in the low thousands of builds so `npm test` finishes in seconds.

## Migration Notes

None. `check:session` stays and runs alongside.

## References

- Related research: `context/changes/testing-session-selection-rule/research.md`
- Test plan: `context/foundation/test-plan.md` (Phase 2, risks #2 and #5)
- PRD: `context/foundation/prd.md` FR-005, FR-006, FR-011–FR-013

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Vitest setup and CI wiring

#### Automated

- [x] 1.1 Vitest installed and `npm test` passes: `npm test` — 209d505
- [x] 1.2 CI workflow runs the unit step: `grep -n "npm test" .github/workflows/ci.yml` — 209d505
- [x] 1.3 Lint and typecheck pass: `npm run lint && npx astro check` — 209d505
- [x] 1.4 Production build still passes: `npm run build` — 209d505

#### Manual

- [x] 1.5 A deliberately failing test makes `npm test` exit non-zero (then removed) — 209d505

### Phase 2: Session rule tests (risk #2)

#### Automated

- [x] 2.1 Session tests pass: `npm test -- session` — 7c3f31f
- [x] 2.2 Breaking the repeat cap (for example raising `MAX_REPEATS` to 4) makes them fail, then is restored — 7c3f31f
- [x] 2.3 Disabling the error weighting (for example `weightOf` returning 1) makes them fail, then is restored — 7c3f31f
- [x] 2.4 Lint passes: `npm run lint` — 7c3f31f

#### Manual

- [x] 2.5 Review the generated histories and margins for realism — 7c3f31f

### Phase 3: Stats attribution and Hot 5 tests (risk #5)

#### Automated

- [x] 3.1 Stats tests pass: `npm test -- hot-five mastery` — 7fa578b
- [x] 3.2 Reversing Hot 5 sort order makes them fail, then is restored — 7fa578b
- [x] 3.3 Changing a strength threshold by one percentage point makes them fail, then is restored — 7fa578b
- [x] 3.4 Full suite, lint and typecheck pass: `npm test && npm run lint && npx astro check` — 7fa578b

#### Manual

- [x] 3.5 Review that no test copies a formula or fixture from the implementation — 7fa578b
