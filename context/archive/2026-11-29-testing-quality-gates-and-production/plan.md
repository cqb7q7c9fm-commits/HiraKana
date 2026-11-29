# Quality gates in CI and a post-deploy production smoke — Implementation Plan

## Overview

Test-plan Phase 4 (risk #4): production on Cloudflare can differ from local runs, and a green CI build says nothing about the deployed Worker. We add (1) a write-free `smoke:prod` that proves a freshly deployed Worker has its secrets and reaches Supabase, wired to a `deploy` script, and (2) the two missing CI gates, `check:ui` and Playwright e2e, after repairing the known defects of the `smoke` job.

## Current State Analysis

- Deploys are manual: `npm run build && npx wrangler deploy` from a developer machine (`README.md:152-168`, `AGENTS.md:60`); `AGENTS.md:69` says "Deployment is not part of CI". The production URL is not in the repo.
- A Worker without `SUPABASE_URL`/`SUPABASE_KEY` does not fail: `createClient` returns `null` (`src/lib/supabase.ts:6-8`), the middleware still redirects protected paths (`src/middleware.ts:22-25`), the layout shows a banner (`src/layouts/Layout.astro:22-26`), `signin.ts:16` answers `?error=not_configured`. So `GET /`, `GET /auth/signin` and the anonymous redirect all pass on a secret-less Worker (research, Summary 2).
- `scripts/smoke.mjs` registers accounts and writes sessions; it only guards against a remote `SUPABASE_URL` (`:22-27`). It is not usable against production.
- `ci.yml` runs lint, `astro check`, `check:session`, `npm test`, build, and a `smoke` job on a production preview with local Supabase. Missing: `check:ui`, Playwright e2e, post-deploy smoke. The `smoke` job has the defects recorded in `context/foundation/lessons.md` (no `timeout-minutes`, silent readiness loop `ci.yml:54`, no preview log, `version: latest` at `ci.yml:39`).
- Playwright config is already CI-aware (`playwright.config.ts:19-21`, `reuseExistingServer: !CI`) but it starts its own build + preview on `E2E_PORT` (default 4321) and needs `E2E_USERNAME`/`E2E_PASSWORD` for an existing user (`tests/e2e/auth.setup.ts:8-12`). `supabase/seed.sql` does not exist although `config.toml:60-65` enables seeding.

## Desired End State

- `npm run smoke:prod` with `PROD_URL` set exits 0 only when: home is 200 and shows no config banner; `/auth/signin` is 200; every route in `PROTECTED_ROUTES` redirects an anonymous user to `/auth/signin`; `/dev/kitchen-sink` is 404; one failed sign-in with a well-formed non-existent account redirects to `?error=invalid_credentials`. `not_configured` and `unknown` outcomes fail with a message naming the likely cause. It creates no accounts and writes no data.
- `npm run deploy` builds, runs `wrangler deploy`, then `smoke:prod`.
- CI runs `check:ui` in job `ci`; job `smoke` has a timeout, fails explicitly when the preview never starts, prints the preview log on failure, pins the Supabase CLI version, and runs Playwright e2e on push and PR against the local Supabase.
- `test-plan.md` §5 gate rows, §6.5 notes and Phase 4 status, `README.md` and `AGENTS.md` reflect the new reality.

### Key Discoveries:

- Fail-soft config (`src/lib/supabase.ts:6-8`) is why HTTP status alone is not a health signal; the `?error=` code is a stable, write-free probe of the Supabase wiring (`src/lib/auth.ts:21-34`, `:92-96`).
- `scripts/smoke.mjs:7` already imports `PROTECTED_ROUTES` from `src/lib/routes.ts` via Node type stripping; the new script reuses that.
- The dev-only page guard `src/pages/dev/kitchen-sink.astro:9-11` returns 404 when `import.meta.env.PROD`.
- A preview already running on 4321 (from the smoke step) would collide with Playwright's own `webServer` in CI, because `reuseExistingServer` is false there.

## What We're NOT Doing

- No deploy job in CI and no Cloudflare token in GitHub (decision: manual deploy plus `deploy` script; the gate is advisory for anyone calling `wrangler deploy` directly).
- No e2e, sign-up or any data-writing step against production; no PostgREST read with the production key.
- No CPU-limit or KV `SESSION` checks (not observable by a smoke; provider/monitoring territory per test-plan §2).
- No change to `scripts/smoke.mjs` behaviour, no new product code, no rollback tooling.
- No default production URL stored in the repo.

## Implementation Approach

Phase 1 is independent of CI and proves the script red-then-green on a local preview with and without secrets, so the secret-less incident is reproduced locally instead of assumed. Phases 2 and 3 split CI repair from new gates so a `ci.yml` regression is attributable. Phase 4 updates docs and the test plan last, so they describe what exists.

## Phase 1: `smoke:prod` and `deploy` scripts

### Overview

A dependency-free Node script that checks a deployed Worker without writing data, plus package scripts that chain it after deploy.

### Changes Required:

#### 1. Post-deploy probe

**File**: `scripts/smoke-prod.mjs` (new)

**Intent**: Prove the paths from the Desired End State against `PROD_URL`, failing with a message that names the cause when the sign-in probe returns `not_configured` (secrets missing on the Worker) or `unknown` (wrong key or Supabase unreachable). Follow the PASS/FAIL step style and `redirect: "manual"` fetch of `scripts/smoke.mjs`.

**Contract**: Reads `PROD_URL` (env or first argument); missing or non-http(s) value exits 1 with a usage message, no default. Imports `PROTECTED_ROUTES` from `../src/lib/routes.ts`. Sign-in probe: `POST /api/auth/signin` form with `Origin` set to `PROD_URL`, email like `smoke-prod-probe@example.invalid`-style non-existent address that passes `EMAIL_PATTERN`, fixed password; expects 302 `Location` starting `/auth/signin?error=invalid_credentials`. Exactly one such request per run. Never sends a sign-up request, never prints cookies or bodies. Exit code 1 on any failed step.

#### 2. Package scripts

**File**: `package.json`

**Intent**: Expose the probe and chain it after deploy so the safe path is one command.

**Contract**: `"smoke:prod": "node --env-file-if-exists=.env scripts/smoke-prod.mjs"`; `"deploy": "npm run build && wrangler deploy && npm run smoke:prod"`.

### Success Criteria:

#### Automated Verification:

- Script rejects a missing `PROD_URL`: `node scripts/smoke-prod.mjs` exits 1 with the usage message
- Green against a local preview built with secrets (`.env`/`.dev.vars` from local Supabase): `PROD_URL=http://localhost:4321 npm run smoke:prod` exits 0
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

#### Manual Verification:

- Red proof: preview started with `.env` and `.dev.vars` temporarily moved away, `smoke:prod` exits 1, the home or sign-in step names the missing-secrets cause (restore files afterwards)
- Red proof for a wrong key: preview with a deliberately invalid `SUPABASE_KEY` fails the sign-in step with the `unknown` message (confirms the actual GoTrue error code lands in `unknown`; if it maps elsewhere, adjust the message, not the check)
- First real run against production after the next deploy: exits 0 and Supabase auth audit log shows at most one failed-login entry per run

**Implementation Note**: After automated verification passes, pause for human confirmation of the manual red proofs before Phase 2.

---

## Phase 2: Repair the `smoke` job

### Overview

Apply the `lessons.md` rule "CI smoke job: unbounded wait, no log on failure, unpinned tooling" so later steps in this job inherit a sound base.

### Changes Required:

#### 1. Job hygiene

**File**: `.github/workflows/ci.yml` (job `smoke`)

**Intent**: Bound runtime, fail loudly when the preview never answers, keep the server log and print it on failure, and stop parsing `supabase status -o env` from an unpinned CLI.

**Contract**: `timeout-minutes` on the job (and on the readiness wait); the readiness loop exits 1 when 60 attempts fail; preview stdout/stderr redirected to a file and printed in an `if: failure()` step; `supabase/setup-cli` `version` pinned to the CLI version resolved from `package.json` devDependency `supabase` (currently `^2.122.0`) or an exact released version verified to still emit `API_URL` and `ANON_KEY`.

### Success Criteria:

#### Automated Verification:

- Workflow file parses: `npx --yes @action-validator/cli .github/workflows/ci.yml` or `gh workflow view ci.yml` after push
- CI run on a branch/PR is green: `gh run watch` on the pushed run
- Readiness failure is explicit: a deliberately broken preview start (temporary commit on a branch) fails the job within the timeout and the log shows the preview output

#### Manual Verification:

- Reviewed the diff: no unrelated workflow changes

**Implementation Note**: Pause for confirmation before Phase 3.

---

## Phase 3: Missing CI gates (`check:ui`, e2e)

### Overview

Wire the two §5 gates that are not in CI.

### Changes Required:

#### 1. `check:ui` in job `ci`

**File**: `.github/workflows/ci.yml`

**Intent**: Run the hard-coded UI check on every push and PR (`scripts/check-hardcoded-ui.mjs` without args scans `CLEANED_VIEWS`).

**Contract**: one `run: npm run check:ui` step next to `check:session`.

#### 2. Playwright e2e in job `smoke`

**File**: `.github/workflows/ci.yml`

**Intent**: After the existing smoke step, run e2e against the same local Supabase, on push and PR. Create the e2e user directly through GoTrue (`$API_URL/auth/v1/signup` with the anon key; `enable_confirmations = false`, `supabase/config.toml:209`) so no server is needed for setup. Stop the background preview before Playwright starts its own (`reuseExistingServer` is false in CI and both want port 4321).

**Contract**: job env `E2E_USERNAME`/`E2E_PASSWORD` with a throwaway address and password; steps: install Chromium (`npx playwright install --with-deps chromium`), create user, kill preview, `npx playwright test`; on failure upload `playwright-report` and `test-results` as artifacts. Reuses `.env` already written for the build. No repository secrets.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` passes locally and in CI
- Full CI run on a PR is green, including the e2e step: `gh run watch`
- Local equivalent passes: `npx playwright test` with local Supabase running
- Break proof: a temporary change that stops `/complete` from saving (as in the Phase 1 e2e plan) makes the CI e2e step fail, then is reverted

#### Manual Verification:

- Total job time is acceptable (compare with the pre-change run time of about 2-3 minutes; note the new figure in the epilogue)
- Failure artifacts are downloadable from a deliberately failing run

**Implementation Note**: Pause for confirmation before Phase 4.

---

## Phase 4: Docs and test plan

### Overview

Make the documents match the new state and close the rollout phase.

### Changes Required:

#### 1. Operator docs

**Files**: `README.md`, `AGENTS.md`, `CLAUDE.md`

**Intent**: Replace "Deployment is not part of CI" with the real flow; document `npm run deploy`, `npm run smoke:prod` and `PROD_URL`; list what CI runs now (including `check:ui` and e2e). Keep CLAUDE.md and AGENTS.md in sync where they overlap. Fix the README "CI … on `master`" wording only if it touches these sections.

**Contract**: sections "Deployment", "Smoke test", "CI" in README; Commands and CI sections in AGENTS.md and CLAUDE.md.

#### 2. Test plan

**File**: `context/foundation/test-plan.md`

**Intent**: Update §5 rows (e2e, unit, integration, post-deploy smoke now wired; note the post-deploy gate is advisory), add §6.5 Phase 4 lines (a green build proves nothing about Worker secrets; assert on the `?error=` code, not status codes; sign-in probe is the write-free Supabase check), set Phase 4 status to `complete`, refresh the ledger date.

**Contract**: table rows and bullets only; no change to §1-§3 strategy text.

### Success Criteria:

#### Automated Verification:

- Prettier passes on changed docs: `npx prettier --check README.md AGENTS.md CLAUDE.md context/foundation/test-plan.md`
- Lint-staged hooks pass on commit

#### Manual Verification:

- After the next real deploy, `npm run deploy` ends with `smoke:prod` green on production
- A reader unfamiliar with the incident can find how to run the post-deploy check from README alone

---

## Testing Strategy

### Unit Tests:

- None added: the probe is I/O glue. The behavioural proof is the red/green runs in Phase 1 against a secret-less and a keyed preview.

### Integration Tests:

- `smoke:prod` against local preview (green with secrets, red without, red with invalid key).
- CI e2e on local Supabase (Phase 3), with a break proof.

### Manual Testing Steps:

1. Move `.env` and `.dev.vars` aside, `npm run build && npm run preview`, run `PROD_URL=http://localhost:4321 npm run smoke:prod`, expect a named missing-secrets failure; restore files.
2. Restore files, rerun, expect all steps PASS.
3. After the next deploy run `PROD_URL=<worker url> npm run smoke:prod`.

## Performance Considerations

E2E adds Chromium install and a second build/preview to the `smoke` job; accept the extra minutes for this change and record the measured total.

## Migration Notes

None (no schema or product code). Existing manual `wrangler deploy` still works but skips the check.

## References

- Related research: `context/changes/testing-quality-gates-and-production/research.md`
- Smoke style and route import: `scripts/smoke.mjs:7`, `:150-156`
- Rule applied in Phase 2: `context/foundation/lessons.md` ("CI smoke job: unbounded wait, no log on failure, unpinned tooling")

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: `smoke:prod` and `deploy` scripts

#### Automated

- [x] 1.1 Script rejects a missing `PROD_URL` — c6aecce
- [x] 1.2 Green against a local preview built with secrets — c6aecce
- [x] 1.3 Lint passes — c6aecce
- [x] 1.4 Type check passes — c6aecce

#### Manual

- [x] 1.5 Red proof: preview without secrets fails with a named missing-secrets cause — c6aecce
- [x] 1.6 Red proof: preview with an invalid `SUPABASE_KEY` fails the sign-in step — c6aecce
- [ ] 1.7 First real run against production exits 0 with at most one failed-login audit entry per run

### Phase 2: Repair the `smoke` job

#### Automated

- [x] 2.1 Workflow file parses — b19960b
- [x] 2.2 CI run on a branch or PR is green — b19960b
- [x] 2.3 Readiness failure is explicit and shows the preview log — b19960b

#### Manual

- [x] 2.4 Reviewed the diff: no unrelated workflow changes — b19960b

### Phase 3: Missing CI gates (`check:ui`, e2e)

#### Automated

- [x] 3.1 `npm run check:ui` passes locally and in CI — 82e6f6a
- [x] 3.2 Full CI run on a PR is green, including e2e — 82e6f6a
- [x] 3.3 Local `npx playwright test` passes — 82e6f6a
- [x] 3.4 Break proof: a temporary save-breaking change fails the CI e2e step, then is reverted — 82e6f6a

#### Manual

- [x] 3.5 Total `smoke` job time is acceptable and recorded — 82e6f6a
- [x] 3.6 Failure artifacts are downloadable from a deliberately failing run — 82e6f6a

### Phase 4: Docs and test plan

#### Automated

- [x] 4.1 Prettier passes on changed docs — 15774c1
- [x] 4.2 Lint-staged hooks pass on commit — 15774c1

#### Manual

- [ ] 4.3 After the next real deploy, `npm run deploy` ends with `smoke:prod` green on production
- [x] 4.4 README alone explains how to run the post-deploy check — 15774c1
