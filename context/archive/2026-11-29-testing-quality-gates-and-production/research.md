---
date: 2026-11-29
researcher: Claude (Sonnet 5.5), for the repository owner
git_commit: d55d263213d111e319f72cc084b081f7242775ca
branch: main
repository: HiraKana
topic: "Rollout Phase 4 — quality gates in CI and post-deploy smoke on production (risk #4)"
tags: [research, ci, deploy, cloudflare-workers, smoke, risk-4]
status: partial
last_updated: 2026-11-29
last_updated_by: Claude (Sonnet 5.5)
---

# Research: Quality gates and production smoke after deploy (test-plan Phase 4, risk #4)

**Date**: 2026-11-29 · **Git Commit**: d55d263 (working tree has uncommitted `test-plan.md` edit and this change folder) · **Branch**: main

## Research Question

Ground risk #4 from `context/foundation/test-plan.md` §2: production on Cloudflare behaves differently than locally (missing secrets, KV `SESSION`, CPU limit) and pages return 500. Verify the response guidance: after a deploy, home page, sign-in and the redirect from a protected page respond correctly on the production URL; challenge "a green CI build means a working production" (incident 2026-11-28); do not run the full smoke with account registration against the production database. Establish how deploys happen and which §5 gates are not wired in CI.

Method: local reading only (no production calls, no Cloudflare MCP, no test runs). Production behaviour below is derived from code; it was not observed.

## Summary

1. **Deploys are manual and outside CI.** `ci.yml` has two jobs (`ci`, `smoke`) and no deploy step; `AGENTS.md:69` says "Deployment is not part of CI", README and AGENTS give `npx wrangler deploy` run locally. Nothing in the repo records the production URL. So "post-deploy smoke" cannot be a CI job triggered by a deploy today; it has to be a standalone command run by whoever deploys (or a CI deploy job added first, which is a product/ops decision not made yet).
2. **The plan's guidance is right in direction but its "what proves protection" list is too weak for the incident class.** A worker deployed without `SUPABASE_URL`/`SUPABASE_KEY` does **not** return 500 on the three listed paths by this inspected code: `createClient` returns `null` when either value is falsy (`src/lib/supabase.ts:6-8`), the middleware then sets `user = null` (`src/middleware.ts:16-18`) and still redirects protected paths to `/auth/signin` (`src/middleware.ts:22-25`), the layout renders a banner instead of failing (`src/layouts/Layout.astro:22-26`, `src/lib/config-status.ts:15-22`), and `signin.ts:16` answers `not_configured` as a 302. Both secrets are `optional: true` in the env schema (`astro.config.mjs:17-18`), so the build does not fail either. Consequence: `GET /` → 200, `GET /auth/signin` → 200, `GET /dashboard` → 302 `/auth/signin` all pass on a secret-less worker. Status-code checks on exactly those three paths would have given a **false green on the 2026-11-28 incident**. The check must additionally prove Supabase is wired.
3. **Cheapest write-free proof that secrets and Supabase work** (inferred from code, not yet run against any real worker): `POST /api/auth/signin` with a well-formed, non-existent account. Outcomes by `Location`: `/auth/signin?error=invalid_credentials` = secrets present and Supabase reachable; `?error=not_configured` = secrets missing; `?error=unknown` = secret present but wrong/unreachable (`mapSupabaseError` falls to `unknown` for unlisted codes, `src/lib/auth.ts:92-96`). It creates no user and no app data. Caveat: Supabase may record a failed-login entry in its own audit log, and repeated runs count against auth rate limits (`rate_limited` is a mapped outcome, `auth.ts:82`). Also assert the home HTML does not contain the config banner text ("nie jest skonfigurowany", `config-status.ts:17`).
4. **Existing `scripts/smoke.mjs` must not be pointed at production.** It signs up two accounts (`smoke.mjs:160`, `:315`), writes sessions/answers, and needs `SUPABASE_URL` as input (`:13-14`). It already refuses a non-local `SUPABASE_URL` unless `SMOKE_ALLOW_REMOTE=1` (`:22-27`) — a guard worth keeping — but it has no "read-only" mode. The post-deploy check should be a new small script (or mode), not a subset-by-flag of the 786-line file. Its `PROTECTED_ROUTES` import (`:7`) is reusable for the anonymous-redirect steps.
5. **§5 gates still unwired in CI (this inspected `ci.yml`):** Playwright e2e, `check:ui`, post-deploy smoke. Already wired: lint, `astro check`, `check:session`, `npm test` (Vitest, which includes `routes.test.ts` per CLAUDE.md), build, smoke on production preview. The test-plan §5 "required after Phase 4" rows for unit and HTTP isolation are therefore already satisfied in CI; only e2e and post-deploy smoke are genuinely missing.
6. **KV `SESSION` is lower risk than the plan implies.** No source file uses Astro sessions (grep for `Astro.session`/`context.session` in `src`: no hits; auth uses Supabase cookies, `supabase.ts:12-21`). The adapter still emits a `SESSION` KV binding without an id in `dist/server/wrangler.json` (`kv_namespaces:[{"binding":"SESSION"}]`). Whether `wrangler deploy` provisions it automatically or fails was not verified (no deploy run). Treat as a deploy-time question, not an app-behaviour risk; CPU limit is unmeasurable by any smoke and belongs to monitoring (plan §2 already puts provider failures outside tests).

## Detailed Findings

### Failure path for risk #4 (secrets missing at runtime)

- Secrets are runtime values, not build values: `env.schema` declares both as `context: "server", access: "secret", optional: true` (`astro.config.mjs:16-19`). `CLAUDE.md` and `infrastructure.md` say secrets live only in GitHub; CI passes them to the **build** step only (`ci.yml:24-27`). A green `ci` job therefore proves nothing about the Worker's own secrets (set with `wrangler secret put`, README deploy section). This is the concrete mechanism behind "green CI ≠ working production" (the pre-mortem in `infrastructure.md` anticipated exactly this: "build przechodził, ale runtime nie miał kluczy").
- Degraded behaviour without secrets (this inspected path): see Summary 2. Home page `/` is `index.astro` → `Layout` + `Welcome`; it renders, so 200.
- The visible symptom for users is the banner plus "Sign-in is temporarily unavailable." (`auth.ts:AUTH_ERROR_MESSAGES.not_configured`), not a 500. The test-plan risk wording "strony zwracają 500" is partly speculative for the secrets case; 500 would come from other causes (workerd incompatibility, an uncaught exception outside `withAuthErrors`, CPU limit). Hot-spot evidence (`src/`, `supabase/`, `scripts/`) is generic churn and does not point at the deploy path; the evidence that matters is the 2026-11-28 incident and `infrastructure.md`.
- The 2026-11-28 incident is corroborated only indirectly in the repo: commit `d658ed5` (2026-11-28 19:22 +0100) "rename worker to hirakana — Deploy under its own worker name…". A renamed Worker is a new Worker with no secrets, consistent with the incident description in the test plan. No incident write-up exists in `context/`; the link is inference.

### Which paths a post-deploy check should cover

| Check | Expected on healthy prod | Catches missing secrets? |
| --- | --- | --- |
| `GET /` → 200, body lacks "nie jest skonfigurowany" | 200, no banner | Yes (via banner text only) |
| `GET /auth/signin` → 200 | 200 | No |
| `GET /dashboard` (no cookie, `redirect: manual`) → 302 `/auth/signin` | 302 | No |
| `POST /api/auth/signin` bogus well-formed creds → 302 `?error=invalid_credentials` | 302 | Yes, and also wrong key / unreachable Supabase |
| `GET /dev/kitchen-sink` → 404 | 404 (`import.meta.env.PROD` guard, `src/pages/dev/kitchen-sink.astro:9-11`) | No; guards §7 assumption that dev pages never ship |

The anonymous-redirect row matches existing smoke logic (`smoke.mjs:151-156`) and uses the shared list `src/lib/routes.ts`; it exercises the Worker's middleware but, as shown above, passes on a secret-less worker. Keep it (cheap, catches a broken adapter/middleware bundle) but do not present it as the secrets check.

### Deploy path and CI today

- `ci.yml` triggers: push and PR to `main` (`ci.yml:3-7`). Jobs: `ci` (checkout → `npm ci` → `astro sync` → lint → `astro check` → `check:session` → `npm test` → `build` with repo secrets, lines 10-28) and `smoke` (local Supabase via `supabase/setup-cli@v1` `version: latest`, `.env` + `.dev.vars` from `supabase status`, build, background `npm run preview`, `npm run smoke`, lines 30-57).
- Deploy: README "Deployment" (`README.md:152-168`) and `AGENTS.md:60` say `npm run build && npx wrangler deploy` from a developer machine; `AGENTS.md:69` "Deployment is not part of CI." `infrastructure.md` risk register lists "Deploy poza CI z dowolnego brancha" (M/M) and proposes a deploy job on `main` with a Cloudflare token in GitHub Secrets; `context/archive/2026-11-07-ci-on-main-branch/plan.md:30` explicitly scoped deployment out as "osobna zmiana". No such change exists yet (this inspected tree). `infrastructure.md:69` says the worker name was still `10x-astro-starter`; that is stale, `wrangler.jsonc` now has `"name": "hirakana"` (verified in `dist/server/wrangler.json` too).
- GitHub runs: `gh run list` shows recent `CI` runs on `main` succeeded, including the rename commit (run 46175568513, 2026-11-28). So the rename deploy shipped with a green CI — direct evidence the gate did not protect production. (I read the run list only, not job logs.)
- Production URL: not in the repo (`grep workers.dev` outside `infrastructure.md`: no hits). Needed as an input (`PROD_URL`); open question.

### Existing tests relevant to risk #4

- `scripts/smoke.mjs` — builds-and-runs coverage against a **local preview with local Supabase**; it already proves the adapter bundle and middleware work on workerd (`astro preview` runs on workerd per `infrastructure.md` unknowns). It cannot detect missing production secrets by construction (it supplies its own).
- No test targets the production URL or the `not_configured` path. `grep not_configured` in the smoke steps I read (lines 150-260) found none; a full-file grep was not done.
- Playwright (`playwright.config.ts`, `tests/e2e/*`) builds + previews locally; it is not referenced in `ci.yml`. It needs `E2E_USERNAME`/`E2E_PASSWORD` for a user that exists in the local Supabase (`auth.setup.ts:8-12`). `supabase/config.toml:60-65` enables `[db.seed]` with `./seed.sql`, but `supabase/` contains no `seed.sql` (listing: `config.toml migrations snippets`), so a CI e2e job must create that user itself (sign-up with `enable_confirmations = false`, `config.toml:209`, the same way smoke does).

### §5 gate status vs CI (this inspected `ci.yml`, row by row)

| Gate (§5) | In CI? | Note |
| --- | --- | --- |
| lint + `astro check` | yes | `ci.yml:18-21` |
| `check:session` | yes | `ci.yml:22` |
| `check:ui` | **no** (only lint-staged on commit, per CLAUDE.md) | §5 lists it as "local (lint-staged) + CI" required — gap, one `run:` line |
| smoke auth flow | yes (job `smoke`) | see lesson below |
| unit (Vitest) | yes | `ci.yml:23`; include pattern `src/**/*.test.ts` (`vitest.config.ts:10`) |
| integration HTTP isolation | yes, as part of smoke | steps inside `smoke.mjs` |
| e2e (Playwright) | **no** | needs Playwright browsers install + seeded user + Supabase, can share the `smoke` job's Supabase; `retries: 2` and `workers: 1` already set for CI (`playwright.config.ts:19-21`) |
| post-deploy smoke | **no** | needs deploy trigger and `PROD_URL` |

`forbidOnly: !!process.env.CI` and `webServer.reuseExistingServer: !process.env.CI` are already CI-aware, so the Playwright config was written with CI in mind.

## Code References

- `src/lib/supabase.ts:6-8` — returns `null` when `SUPABASE_URL`/`SUPABASE_KEY` are missing (no throw).
- `src/middleware.ts:14-25` — null client → `user = null`; protected path → 302 `/auth/signin` regardless of config.
- `src/layouts/Layout.astro:22-26`, `src/lib/config-status.ts:12-22` — missing-config banner on every layout page.
- `src/pages/api/auth/signin.ts:15-17` — `not_configured` redirect; `:19-25` — maps Supabase error to code.
- `src/lib/auth.ts:92-96` — unlisted Supabase errors → `unknown`.
- `astro.config.mjs:16-19` — secrets optional, runtime-only.
- `wrangler.jsonc` — name `hirakana`, `ASSETS`, observability on; no `kv_namespaces`, no `vars`.
- `.github/workflows/ci.yml:10-57` — the two jobs.
- `scripts/smoke.mjs:7,13-27,150-160,786` — route list import, remote-Supabase guard, home + anonymous redirects, signup, exit code.
- `src/pages/dev/kitchen-sink.astro:9-11` — production 404 guard.
- `README.md:152-168`, `AGENTS.md:60,69` — manual deploy, not in CI.

## Architecture Insights

- The app is deliberately fail-soft on missing config (banner, `not_configured`). That is good UX and the reason "no 500" is not a usable health signal: **health must be asserted on content/redirect codes, not HTTP status alone**.
- Auth-code design (`?error=<code>`, fixed copy) gives a free, stable, write-free probe of the Supabase wiring from outside, with three distinguishable outcomes.
- Plan §2 guidance "smoke po deployu, bez zapisu danych" is the cheapest layer; e2e on production is unjustified (needs a real account, writes sessions).

## Historical Context (from prior changes)

- `context/archive/2026-11-07-ci-on-main-branch/plan.md:14,30` — supported: no deploy in workflow at that time, deploy scoped out as a separate change; still true now.
- `context/foundation/infrastructure.md` pre-mortem (secrets set only in GitHub), risk register rows "Sekrety nie ustawione w Workers" mitigation "smoke test na URL produkcji" and "Deploy poza CI z dowolnego brancha" — supported by current state; mitigation "smoke on production URL" never implemented. "Nazwa Workera… nadal 10x-astro-starter" — contradicted by `wrangler.jsonc` (now `hirakana`).
- `context/foundation/lessons.md` entry "CI smoke job: unbounded wait, no log on failure, unpinned tooling" — directly applicable and still open in `ci.yml`: the `smoke` job has no `timeout-minutes`, the readiness loop (`ci.yml:54`) falls through silently, preview output is not kept, and `supabase/setup-cli` uses `version: latest` (`ci.yml:37-39`). Any e2e step added to that job inherits these defects; fix them in the same change.
- `context/archive/2026-11-29-testing-session-result-persistence/plan.md:27` — "Wiring E2E into CI (test-plan Phase 4)" was deferred to this phase.
- Test-plan §6.2/§6.4 cookbook: smoke refuses non-local Supabase by default; keep.

## Related Research

- `context/changes/testing-data-isolation-and-routes/research.md` (Phase 3; route list and smoke structure) — not re-read beyond the smoke script itself.

## Open Questions

1. **Production URL** (`*.workers.dev` or custom domain) is unknown to the repo → input for the script (`PROD_URL` env or argument). Owner must supply/confirm.
2. **Who deploys and when?** Decide between (a) keep manual `wrangler deploy` and add `npm run smoke:prod` that the deployer runs immediately after, optionally enforced via a package script `deploy` = build + `wrangler deploy` + smoke:prod, or (b) add a CI deploy job on `main` (needs `CLOUDFLARE_API_TOKEN` + secrets, an approval decision per `infrastructure.md` "Approval: Człowiek: deploy na produkcję"). Test plan only requires the check to exist "po `wrangler deploy`", so (a) satisfies §5 but is advisory, not a gate.
3. **Does a secret-less Worker really answer as derived?** Not observed. Cheap confirmation without touching production: build, then `npm run preview` with `.dev.vars`/`.env` absent (or empty) and run the four probes. This would also serve as the negative test (red-first) for the post-deploy script. Not run in this research.
4. **Is SUPABASE_KEY wrong/expired distinguishable?** `unknown` outcome is inferred (code path + `console.error` at `signin.ts:21`), actual GoTrue error code for an invalid API key was not checked.
5. **Failed-login side effects / rate limits** in the production Supabase project (audit log, per-IP limit) not verified; one request per deploy is assumed harmless.
6. **KV `SESSION` auto-provisioning on `wrangler deploy`** and **CPU limit** (free plan) unverified; the latter cannot be covered by a smoke.
7. Should e2e run on every PR (plan §5: "CI on PR") given added minutes (Playwright browser install, build twice)? Cheapest option is reusing the `smoke` job's local Supabase and build; decision for planning.
