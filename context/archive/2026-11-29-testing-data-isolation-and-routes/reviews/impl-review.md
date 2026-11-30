<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Data isolation, route protection and stat aggregation — HTTP proof (test-plan Phase 3)

- **Plan**: context/changes/testing-data-isolation-and-routes/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-11-29
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 5 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | WARNING |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | WARNING |

Automated criteria re-run at review time: `npm test` 32 passed, `npm run lint` clean, `astro check` 0 errors, build ok, smoke 128 steps pass. Progress has no unchecked rows. The CI smoke job was not run (nothing pushed).

## Findings

### F1 — Smoke has no guard against a non-local Supabase

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: scripts/smoke.mjs:9-11, 63, 75
- **Detail**: `SUPABASE_URL` comes from `.env` via `--env-file-if-exists=.env`. `.env` is also used for builds, so a developer whose `.env` holds hosted project values would create smoke accounts, sessions and answers there. `BASE_URL` and `SUPABASE_URL` are never checked against each other.
- **Fix**: Abort with a clear message unless the `SUPABASE_URL` host is `localhost`, `127.0.0.1` or `::1`, with an explicit `SMOKE_ALLOW_REMOTE=1` override.
  - Strength: Prevents polluting a hosted database; one small check at the top of the file.
  - Tradeoff: One more env switch for the rare remote case.
  - Confidence: HIGH — the check is local and testable by pointing the URL elsewhere.
  - Blind spot: CI uses the local `API_URL`; not run on CI yet.
- **Decision**: FIXED — Fix now (local-only guard with SMOKE_ALLOW_REMOTE override; `URL` added to the scripts ESLint globals)

### F2 — A throwing step aborts the run without naming the step

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/smoke.mjs:850-852
- **Detail**: `await run()` has no try/catch. A rejected fetch (server down, connection reset) is an unhandled rejection: exit code is still non-zero, but the output is a bare stack trace with no step name or summary.
- **Fix**: Wrap `run()` in try/catch and record a FAIL with the step name and `err.message` only.
- **Decision**: FIXED — Fix now (per-step try/catch reports the step name and message)

### F3 — Earlier-plan open-session attack block duplicates later steps

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Scope Discipline
- **Location**: scripts/smoke.mjs:332-480
- **Detail**: A second attack on the main session while open (app 404s, direct select/patch/insert/delete, A re-reads) was written against an older plan and kept. It duplicates the planned isolation block (500-513) and the Phase 4 steps (702-768, 775-814). About 17 extra steps and extra requests; it also hard-codes `total === 3` and exactly 2 stats rows. Only the 409 `missing === 1` and the "A's stats unchanged" step are not duplicated. The plan said no rework beyond moving B's signup.
- **Fix A ⭐ Recommended**: Remove the duplicated steps, keep the two unique ones.
  - Strength: Matches the plan, shorter and less brittle run.
  - Tradeoff: Loses a direct-insert check at position 2 of an open session with total 3 (covered by the target-session steps at position 0).
  - Confidence: HIGH — the review compared every step against the later block.
  - Blind spot: Re-run of the break-checks is needed to confirm the same steps still go red.
- **Fix B**: Keep as extra defence and add a plan addendum.
  - Strength: No work lost, more coverage.
  - Tradeoff: Plan drifts from code; slower, more brittle smoke.
  - Confidence: MEDIUM — depends on how much value the duplicate adds.
  - Blind spot: None significant.
- **Decision**: FIXED via Fix A (duplicate block removed; smoke 128 -> 115 steps; select-policy break still turns the direct select step red)

### F4 — Several assertions can pass on wrong behaviour

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs:770-773, 712-719, 723-753
- **Detail**: (a) the `rpc/recent_char_stats` check uses `every(...)` and passes on `[]`, although B has one "ma" answer; (b) the `practice_sessions` insert as A accepts status 401, which means the request ran as anon (bad-token symptom), not a policy refusal; (c) the direct answer inserts accept 403 or 409 without pinning `body.code` (23503 or 42501), so an unrelated 409/403 passes.
- **Fix**: Assert `b.length === 1 && b[0].romaji === "ma"` for the rpc; accept only 403 for the session insert; pin the expected `code` in the answer-insert steps.
- **Decision**: FIXED — Fix now (rpc length 1 and romaji ma, session insert 403 only, answer inserts pin code 23503/42501)

### F5 — Stale and contradictory documentation

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: scripts/smoke.mjs:2, CLAUDE.md (Auth flow, middleware bullet), plan.md Phase 4 manual criterion 4.4
- **Detail**: The smoke header still says to run `node scripts/smoke.mjs` (which no longer loads `.env`). CLAUDE.md still says `PROTECTED_ROUTES`/`AUTH_ROUTES` live in `src/middleware.ts`; they are in `src/lib/routes.ts`. Plan criterion 4.4 says a wrong `SUPABASE_KEY` fails the control, but §6.2 of test-plan.md (correctly) says local Supabase does not check the key, so the plan text is wrong.
- **Fix**: Update the smoke header to `npm run smoke` plus the env note, fix the CLAUDE.md pointer, and add a one-line addendum to plan 4.4 saying the break uses an invalid token. Titles in Progress stay unchanged.
- **Decision**: FIXED — Fix now (smoke header, CLAUDE.md pointer, plan 4.4 addendum)

### F6 — CI smoke job is fragile (outside this plan's scope)

- **Severity**: 💡 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: .github/workflows/ci.yml (smoke job)
- **Detail**: No job timeout, the server wait loop falls through silently, the preview log is discarded on failure, and `supabase/setup-cli` uses `version: latest`. The `SUPABASE_URL`/`SUPABASE_KEY` hand-off via `.env` reads correct but is unconfirmed on a real run. The plan deliberately left CI to test-plan Phase 4.
- **Fix**: Carry into test-plan Phase 4 (CI gates): job timeout, explicit wait failure, log on failure, pinned CLI version; confirm on the first CI run of this branch.
- **Decision**: ACCEPTED-AS-RULE: CI smoke job: unbounded wait, no log on failure, unpinned tooling (lesson only; CI left for test-plan Phase 4)

### F7 — Minor test hygiene

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/routes.test.ts:5-14, scripts/smoke.mjs:849-865
- **Detail**: The glob sanity check uses `arrayContaining` over known pages instead of the plan's count (an empty glob still fails). Public pages are an implicit allowlist (`/`, `/api`, `/auth`, `/dev`), so a new public top-level page fails with a generic message. The smoke failure print has no redaction should a future step return a token-bearing body. Smoke has no `engines`/comment about needing Node 22.18+ type stripping.
- **Fix**: Optional; make the public set explicit in the test and add a redaction on the failure print when convenient.
- **Decision**: FIXED — Fix now (explicit public set in routes.test.ts, token redaction, Node type-stripping note)
