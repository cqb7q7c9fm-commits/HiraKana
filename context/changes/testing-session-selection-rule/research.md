---
date: 2026-11-29T00:00:00+01:00
researcher: Claude (Sonnet 5.5)
git_commit: 8a0817c
branch: main
repository: HiraKana
topic: "How session composition and character stats work, to ground unit tests for risks #2 and #5"
tags: [research, codebase, session, buildSession, mastery, hot-five, recent_char_stats]
status: complete
last_updated: 2026-11-29
last_updated_by: Claude (Sonnet 5.5)
---

# Research: Session selection rule and stat attribution (test-plan Phase 2, risks #2 and #5)

**Scope**: read-only, files listed under Code References; no tests or builds run.

## Research Question

Ground the items the test plan names for #2 (is the selection a pure function; source of randomness; definition of "mastered"; groups smaller than 10) and #5 (where stats are aggregated; strength thresholds; both directions counted), plus what already covers them.

## Summary

- **Selection is a pure function with injectable inputs.** `buildSession(entries, alphabet, direction, random = Math.random, stats = new Map(), group = null)` (`src/lib/services/session.ts:73-80`) takes the random source and the stats map as arguments, so a seeded PRNG and arbitrary error histories can be passed in. The caller passes `Math.random` and fetched stats (`usePracticeSession.ts:47`).
- **Size is fixed at 10 on this inspected path.** `SESSION_LENGTH = 10` (`session.ts:3`) and the draw loop stops at it (`:44`); no code path produces 11–15 questions. PRD FR-005 says 10–15 (`prd.md:74`), so 10 satisfies the lower bound only; whether 11–15 is wanted is not stated anywhere I read.
- **Repeat cap.** A character may be drawn at most `MAX_REPEATS = 3` times when its stat has `answers > 0 && errors > 0`; otherwise at most `ceil(10 / pool size)` times (`session.ts:35-39`). Pools smaller than 4 throw (`:85-87`); `scripts/check-session.mjs` asserts every group has ≥5 members, so the plain cap is 2 for the smallest groups and 1 for the whole alphabet (71 entries, `check-session.mjs` assertion on `KANA.length === 71`).
- **Weighting.** `weightOf` = `1 + 3 * errors/answers` (1 without history, up to 4) (`session.ts:20-23`). Selection is proportional to weight among candidates with remaining cap, excluding the previous target when possible (`:44-61`).
- **"Mastered" is not what the selection uses.** Selection treats any character with ≥1 error in its window as "errored" (`session.ts:38`). The mastery view uses a different notion: strong = ≥80% correct over ≥3 answers (`mastery.ts:6-10,32-38`). So a character at 4/5 correct is "strong" in the view yet "errored" (cap 3, weight 1.6) in selection. PRD leaves the definition open (`prd.md:127`).
- **Stats attribution (#5) lives in the database, keyed by romaji only.** `recent_char_stats` groups `session_answers` by `romaji` over the user's last 5 answers per character (`supabase/migrations/20261114190000_recent_char_stats_lateral.sql:10-35`); direction and practice mode are not part of the key, and answers are stored with `romaji` regardless of group or full-alphabet mode (`session-store.ts:136-145`). `getCharStats` calls it with no window argument, so the default of 5 applies (`session-store.ts:218-224`). The group of a character is derived at read time from the static `KANA` table (`mastery.ts:50-57`).
- **Hot 5.** `rankHotFive` keeps characters with ≥1 error and sorts by error rate (cross-multiplied), then error count, then romaji (`hot-five.ts:4-15`). "Hardest" is therefore a rate over the last ≤5 answers, not a lifetime count; PRD FR-012 says "najczęściej się myli" (`prd.md:92`), the test plan says "największą liczbą błędów" — the two readings differ for e.g. 2/2 wrong vs 3/5 wrong.
- **Existing coverage is substantial.** `scripts/check-session.mjs` runs in CI (`.github/workflows/ci.yml:22`) with a seeded PRNG and checks: session length, per-character repeat limits, adjacent duplicates, an errored character appearing ≥2× as often as an error-free one in aggregate, all 13 groups in four modes, `weightOf` values, `strengthOf` thresholds and `buildGroupMastery` aggregation. I found no reference to `rankHotFive` in that script (grep of the file), so Hot 5 ordering appears untested.
- **No unit runner exists.** `package.json` has no Vitest/Jest entry; `check-session.mjs` imports `.ts` sources via Node type stripping, which is why `mastery.ts:2` keeps the `.ts` extension.

## Detailed Findings

### Session builder (#2)

- Targets drawn sequentially (`session.ts:30-67`); throws "could not select enough questions" if caps are exhausted (`:49-51`). With pool ≥4 and SESSION_LENGTH 10, caps of ceil(10/n) (n=4 → 3) guarantee capacity; this is inferred from the formula, not exercised here.
- Distractors come from the same pool (`:95-99`), so options look plausible within a group.

### Stats and mastery (#5)

- `CharStat` = `{ romaji, answers, errors }` with `answers` the considered last ≤5 (`types.ts:34-39`); client rejects malformed stats and falls back to an empty map (uniform selection) (`charStats.ts:5-30`).
- `buildGroupMastery` returns one entry per group; group strength: any weak wins, then medium, then new, else strong (`mastery.ts:41-46`).
- The SQL function cannot be exercised by a unit runner; its behaviour would need a database (the project has a local Supabase and `scripts/smoke.mjs`, which already creates accounts and answers).

## Code References

- `src/lib/services/session.ts:3-5,20-67,73-108` — constants, weighting, target draw, buildSession
- `src/lib/mastery.ts:6-69` — thresholds, strengthOf, buildGroupMastery
- `src/lib/hot-five.ts:4-15` — rankHotFive
- `src/lib/services/session-store.ts:136-145,218-224` — answer insert, getCharStats
- `supabase/migrations/20261114190000_recent_char_stats_lateral.sql:10-35` — per-romaji window aggregation
- `src/components/hooks/usePracticeSession.ts:39-47`, `charStats.ts:25-` — stats fetch and session build call
- `scripts/check-session.mjs` — existing invariant script; `.github/workflows/ci.yml:22` runs it
- `context/foundation/prd.md:74,76,92,94,127,129` — FR-005, FR-006, FR-012, FR-013, open definitions

## Architecture Insights

- Logic is already separated from I/O (`buildSession`, `strengthOf`, `buildGroupMastery`, `rankHotFive` take plain data), which makes them testable without a browser or database.
- Stats are per character, windowed to 5, with group membership a static lookup; attribution "to character and group in both modes" holds by construction on this path, because the aggregation never reads mode or direction.

## Historical Context (from prior changes)

- `context/archive/2026-11-14-error-weighted-repeats/` (plan, reviews) — introduced weighting and `recent_char_stats`; not read in this pass.
- `context/archive/2026-11-14-group-mastery-view/` and `2026-11-14-hot-five-difficult-chars/` — mastery and Hot 5; not read in this pass.

## Related Research

- `context/archive/2026-11-29-testing-session-result-persistence/research.md` (Phase 1; unrelated code path).

## Open Questions

1. Is the "10–15" rule satisfied by a fixed 10, or should tests also pin that 11–15 is never produced (decision for planning)?
2. Which definition of "mastered" should the "errored returns more often than mastered" test use — selection's (no errors in window) or the view's (≥80% correct over ≥3)? They disagree for 4/5 correct.
3. Hot 5 "hardest": rate over the last ≤5 answers (current code) or error count (test-plan wording)?
4. Unit tests vs `check:session`: extend that script, or add Vitest and migrate/overlap? Decision needed; Vitest is not installed.
5. #5's SQL aggregation needs a database to test; Vitest cannot cover it — place it in Phase 3's HTTP integration, or add a DB-level check.
