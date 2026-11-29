# Session selection rule and stat attribution — unit tests — Plan Brief

> Full plan: `context/changes/testing-session-selection-rule/plan.md`
> Research: `context/changes/testing-session-selection-rule/research.md`

## What & Why

Prove with fast unit tests that a practice session follows the PRD rule (10–15 characters, at most 3 repeats, errors return more often than mastered characters) and that per-character statistics, group strength and Hot 5 are computed correctly. A wrong rule here silently teaches the wrong characters.

## Starting Point

The logic is pure TypeScript (`buildSession`, `strengthOf`, `buildGroupMastery`, `rankHotFive`). A Node script `check:session` already checks parts of it in CI; Hot 5 ranking is untested and no unit runner exists.

## Desired End State

`npm test` runs Vitest unit tests in CI. They go red when the length or repeat rule breaks, when weighting stops favouring errored characters, or when Hot 5 order, thresholds or group attribution drift.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| Runner | Add Vitest, keep `check:session` | Test plan names it; Phase 4 gates on a unit runner | Plan |
| "Mastered" | No errors in the last 5 answers | Matches how selection already treats errors | Plan |
| Hot 5 "hardest" | Error rate over last ≤5, then count, then romaji | Matches current code and UI | Plan |
| Length rule | Assert 10–15 range, not exactly 10 | Encodes the PRD, not the constant | Plan |
| SQL aggregation | Out of scope, goes to Phase 3 integration | Needs a database | Research |
| Oracles | From the PRD, not the weight formula | Avoids the oracle problem | Research |

## Scope

**In scope:** Vitest setup and CI step, session property tests, Hot 5 and mastery tests, break-checks.

**Out of scope:** SQL `recent_char_stats`, changing length 10 or definitions, removing `check-session.mjs`, e2e.

## Architecture / Approach

Tests sit beside the pure logic. Seeded PRNG loops over generated error histories check properties; separate tests pin ordering and thresholds. Each rule is verified by deliberately breaking the code and restoring it.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Vitest setup and CI wiring | `npm test` + CI step | Overlap and slower CI |
| 2. Session rule tests (#2) | Composition and weighting properties | Flaky statistical margins |
| 3. Stats attribution and Hot 5 tests (#5) | Ranking, thresholds, group attribution | Fixtures copied from implementation |

**Prerequisites:** none; local Node only.
**Estimated effort:** ~2 sessions across 3 phases.

## Open Risks & Assumptions

- Statistical "returns more often" tests need enough runs to be stable without being slow.
- "Mastered" in selection and in the mastery view differ (4/5 correct); the tests pin selection's definition.
- Fixed length 10 means the 11–15 range is never exercised.

## Success Criteria (Summary)

- `npm test` green in CI beside `check:session`.
- Breaking cap, weighting, Hot 5 order or a threshold turns the suite red.
