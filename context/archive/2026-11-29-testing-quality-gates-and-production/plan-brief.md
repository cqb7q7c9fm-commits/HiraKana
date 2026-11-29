# Quality gates in CI and a post-deploy production smoke — Plan Brief

> Full plan: `context/changes/testing-quality-gates-and-production/plan.md`
> Research: `context/changes/testing-quality-gates-and-production/research.md`

## What & Why

Test-plan Phase 4 covers risk #4: production on Cloudflare can behave differently than local runs, and a green CI build proves nothing about the deployed Worker (incident 2026-11-28: Worker deployed without secrets). We add a write-free post-deploy check and wire the two missing CI gates (`check:ui`, Playwright e2e).

## Starting Point

Deploy is a manual `wrangler deploy` outside CI; the production URL is not in the repo. CI runs lint, typecheck, `check:session`, Vitest, build and a smoke job on a local Supabase. The app is fail-soft without secrets (banner, `not_configured`), so home, sign-in and the redirect all "work" on a secret-less Worker.

## Desired End State

`npm run deploy` builds, deploys and runs `smoke:prod`, which fails with a named cause if secrets are missing or Supabase is unreachable, and creates no data. CI also runs `check:ui` and e2e on every push and PR, in a smoke job that no longer hangs silently.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Health signal | `?error=` code from one failed sign-in, plus no config banner on `/` | Status codes alone give a false green on the incident | Research |
| Smoke vs prod | New `scripts/smoke-prod.mjs`, not a mode of `smoke.mjs` | The existing script registers accounts and writes data | Research |
| Run model | Manual deploy plus `npm run deploy` chain, no CI deploy job | Meets §5 without Cloudflare tokens in GitHub; gate is advisory | Plan (Q1) |
| Production URL | `PROD_URL` env/arg, no default, missing = error | Nothing guessed or stored in the repo | Plan (Q2) |
| Probe | One failed sign-in with a non-existent account | Distinguishes missing secrets from a bad key, writes nothing | Plan (Q3) |
| e2e in CI | Steps in the existing `smoke` job, push and PR, user created via GoTrue | Reuses the running Supabase and the §5 "e2e on PR" rule | Plan (Q4) |
| Job hygiene | Fix the `smoke` job in the same change | Applies the `lessons.md` rule before adding steps to it | Plan (Q5) |

## Scope

**In scope:** `smoke:prod`, `deploy` script, `smoke` job repair, `check:ui` and e2e in CI, docs and test-plan update.

**Out of scope:** CI deploy job, any write or e2e against production, CPU/KV checks, rollback, a stored production URL.

## Architecture / Approach

The probe is a plain Node script that reuses `PROTECTED_ROUTES` and the PASS/FAIL style of `smoke.mjs`. Phase 1 reproduces the incident locally by starting a preview without secrets and expecting red. CI work is split into repair (phase 2) and new gates (phase 3) so a regression is attributable. In CI the smoke preview is stopped before Playwright starts its own server (same port).

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. `smoke:prod` and `deploy` | Write-free production check plus chained script | Real GoTrue error code for a bad key may not map to `unknown` |
| 2. Repair `smoke` job | Timeout, explicit readiness failure, log on failure, pinned CLI | Pinned CLI version must still emit `API_URL`/`ANON_KEY` |
| 3. CI gates | `check:ui` and e2e on push and PR | Longer job; port clash with the smoke preview; browser install |
| 4. Docs and test plan | README, AGENTS, CLAUDE, §5/§6.5, status | Docs drift if the gate stays advisory |

**Prerequisites:** local Docker and Supabase for Phase 3; the production URL and a real deploy for steps 1.7 and 4.3.
**Estimated effort:** about 3-4 sessions across 4 phases.

## Open Risks & Assumptions

- Production behaviour is derived from code; Phase 1 red proofs are the first observation.
- Failed-login audit entries and auth rate limits in the production Supabase project are not verified; one request per deploy is assumed harmless.
- Anyone running `wrangler deploy` directly skips the check; enforcement would need the CI deploy job (out of scope).
- KV `SESSION` auto-provisioning on deploy is unverified.

## Success Criteria (Summary)

- `smoke:prod` is red for a Worker without secrets and for one with a bad key, green for a healthy one, and has been seen in each state.
- A broken result-saving change fails the CI e2e step.
- README tells a deployer exactly how to run the check after deploy.
