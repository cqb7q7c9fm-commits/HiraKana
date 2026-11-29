# Data isolation and route protection proof — Plan Brief

> Full plan: `context/changes/testing-data-isolation-and-routes/plan.md`
> Research: `context/changes/testing-data-isolation-and-routes/research.md`

## What & Why

Test-plan Phase 3 covers risks #3 (user A reads or changes user B's session by its id) and #6 (an anonymous user gets into a protected page, or a signed-in user gets thrown out of the app). It also covers the untested FR-013 rule that stats count answers regardless of direction. The existing smoke covers much of this, but it attacks only completed sessions, never re-reads the owner's data, and can't tell an app filter from a working RLS policy.

## Starting Point

`scripts/smoke.mjs` runs in CI with two accounts and already checks a 404 on another user's session, list, stats and result page. The route lists sit inline in `src/middleware.ts`, and smoke checks 4 of the 5 protected pages and none of their sub-paths. Isolation is app filter + RLS + trigger, so app-level tests can't prove RLS on its own.

## Desired End State

`npm test` fails if a page is added without protection. `npm run smoke` proves the full route matrix, refuses B's attempts on A's **open** session (A's data re-read and unchanged), refuses B's direct PostgREST reads and writes against A's rows (with a positive control), and counts a `romaji-to-kana` answer in the same stats window. Each assertion has been seen failing against a deliberate break.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Test location | Extend `scripts/smoke.mjs` | Already in CI, no dependencies, and no duplication of the existing two-account steps | Plan (Q2) |
| RLS layer | Direct PostgREST with B's token (password-login API, `.env` keys) | An app filter can mask a broken policy; the test plan rejects "RLS on = safe" | Plan (Q3) |
| Route-list drift | `src/lib/routes.ts` + Vitest test over `import.meta.glob` of pages | A forgotten page fails `npm test`; smoke imports the same list (Node strips types natively) | Plan (Q4) |
| Attack target | A's **open** session, then a re-read by A | A completed session's no-op path hides refusals | Research |
| FR-013 case | `romaji-to-kana` answer for `"ha"` in the same window | Direction is the only variable; mode isn't stored | Research |
| Missing Supabase env | Direct steps FAIL, never skip | A silent skip would let isolation regressions pass | Plan |

## Scope

**In scope:**
- Route module + unit guard; middleware uses it
- Smoke: anonymous redirect matrix (route + sub-path + `/results/<uuid>`), anonymous 401 on all practice API endpoints, signed-in reachability
- Smoke: open-session attack + owner re-read; direct PostgREST select/insert/update/delete/RPC with a positive control
- Smoke: FR-013 window across directions; `npm run smoke` loads `.env`; cookbook §6.2/§6.4

**Out of scope:**
- A new integration runner, e2e route tests, pgTAP
- Migration or policy changes (a hole found → separate change)
- CI workflow changes and the post-deploy smoke (test-plan Phase 4)

## Architecture / Approach

One module (`src/lib/routes.ts`) holds the route rule and is shared by middleware, a Vitest test (pages on disk ↔ list) and smoke (list ↔ HTTP). Smoke adds a second client for PostgREST using B's own token, so each isolation claim is checked at both the app layer and the RLS layer, always followed by the owner re-reading their data.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Route module + unit guard | `routes.ts`, middleware refactor, `routes.test.ts` | `routes.ts` must stay importable by plain Node |
| 2. Route matrix in smoke | Generated redirect/401/reachability steps; `.env` loading | Duplicating existing hand-written steps |
| 3. Open-session attack + FR-013 | B attacks before A completes; A re-reads; cross-direction window | Step order (B must exist before A completes) |
| 4. Direct RLS + cookbook | PostgREST attempts with a positive control; §6.2/§6.4 | The trigger answers before the insert policy; the token must be proven working |

**Prerequisites:** local Supabase (`npx supabase start`) and `.env` with its `SUPABASE_URL` / `SUPABASE_KEY`; a production preview build.
**Estimated effort:** ~2 sessions across 4 small phases.

## Open Risks & Assumptions

- The direct insert into A's answers is refused by the trigger (`23503`, security invoker under B's RLS) before the insert policy runs. A refusal is proven, but not by the policy alone; the `practice_sessions` insert with `user_id = A` is the pure policy check.
- Assumes the local `SUPABASE_KEY` works as the `apikey` for both the auth and the rest endpoints (true for the anon/publishable key).
- If a step exposes a real hole, this change stops at the failing test; the fix is a separate change.

## Success Criteria (Summary)

- A new unprotected page or a changed match rule fails `npm test` or smoke.
- B can't read, write, complete, update or delete A's data through either the app or PostgREST, and A's data is re-read unchanged.
- The stats window counts answers in both directions.
