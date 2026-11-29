<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Quality gates in CI and a post-deploy production smoke

- **Plan**: context/changes/testing-quality-gates-and-production/plan.md
- **Scope**: Full plan (4 phases); only phases whose Progress rows are all `[x]` are formally reviewed
- **Reviewed phases**: 2, 3 (phases 1 and 4 still have open steps 1.7 and 4.3, which need a real deploy; their code and docs were read too, so findings below also touch them)
- **Date**: 2026-11-29
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations
- **Method**: inline review by the implementing agent (no independent subagents), so it shares the author's blind spots; success criteria re-run: workflow YAML parses, `npm run check:ui` OK (41 files), `npm run lint` clean, `npm test` 32 passed; CI on `main` (run 46297701147) green for `ci` and `smoke` incl. e2e; Playwright 4/4 locally at Phase 3.

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

## Findings

### F1 — `npm run deploy` ships before it checks `PROD_URL`

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: package.json (`deploy` script), scripts/smoke-prod.mjs:15-22
- **Detail**: `deploy` is `npm run build && wrangler deploy && npm run smoke:prod`. With `PROD_URL` unset, the Worker is already deployed when `smoke:prod` prints its usage error, so the user sees a failure for a deploy that actually went out, and the post-deploy check never ran.
- **Fix**: Add a `predeploy` script (npm runs it first) that exits 1 when `PROD_URL` is missing or not http(s), e.g. `node --env-file-if-exists=.env -e "new URL(process.env.PROD_URL)"` with a clear message.
- **Decision**: FIXED (Fix now: `predeploy` guard; accepts any parseable URL, `smoke:prod` still rejects non-http(s))

### F2 — Supabase CLI pin is duplicated and can drift from the lockfile

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: .github/workflows/ci.yml:41-43
- **Detail**: `version: 2.122.0` is hard-coded next to a comment saying it follows `package-lock.json`; nothing enforces that. A later bump of the `supabase` devDependency leaves CI on the old CLI silently (the pinning rule from `lessons.md` is met, but the second source of truth is new).
- **Fix**: Drop `supabase/setup-cli` and call `npx supabase` (already a devDependency installed by `npm ci`), so the lockfile is the only pin.
- **Decision**: FIXED (Fix now: `npx supabase`, green CI on draft PR #7)

### F3 — e2e credentials repeated in two steps

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: .github/workflows/ci.yml:73-83
- **Detail**: `E2E_USERNAME`/`E2E_PASSWORD` are set in the user-creation step and again in the test step; changing one and not the other makes the e2e login fail in a confusing way.
- **Fix**: Move both to the job-level `env:` of `smoke`.
- **Decision**: FIXED (Fix now: job-level env)

### F4 — The "invalid key" proof used an unreachable URL; a real bad key is unverified

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: scripts/smoke-prod.mjs:36-44 (hint mapping), plan step 1.6
- **Detail**: Step 1.6 asked for an invalid `SUPABASE_KEY`; local Supabase does not validate the key, so the proof used `SUPABASE_URL` on a closed port (`?error=unknown`). The user accepted this and the cookbook records it. What GoTrue returns for a wrong key on a hosted project, and whether `mapSupabaseError` maps it to `unknown`, was not observed; the hint text claims "wrong SUPABASE_KEY" for `unknown`.
- **Fix**: Keep as is; on the first real deploy (steps 1.7/4.3) or by temporarily running `smoke:prod` against a preview whose `dist/server/.dev.vars` holds the hosted URL with a wrong key, confirm the outcome and correct the hint if it differs.
  - Strength: Confirms the claim with real evidence at no extra code cost.
  - Tradeoff: Needs the hosted project URL or a real deploy.
  - Confidence: MED — GoTrue normally answers 401 with an `invalid_api_key`-style code, which this repo's map does not list, so `unknown` is likely but unconfirmed.
  - Blind spot: A wrong key might instead surface as another mapped code.
- **Decision**: FIXED + ACCEPTED-AS-RULE: Failure modes local tooling cannot reproduce are claimed, not proven

### F5 — Documents next to the edited sections are stale

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: README.md:150; context/foundation/test-plan.md:82-83, 88, 100
- **Detail**: README still says route protection lives in `src/middleware.ts` with a `PROTECTED_ROUTES` array there (it is `src/lib/routes.ts`, per CLAUDE.md). test-plan §4 still lists unit/e2e tools as "none yet" and "Profil bazy testów: none", and §5's intro still explains "Required after §3 Phase N" although no row uses it now. Pre-existing drift, not introduced by this change, but Phase 4 edited both files.
- **Fix**: Update those four spots in one docs commit.
- **Decision**: FIXED (Fix now)
