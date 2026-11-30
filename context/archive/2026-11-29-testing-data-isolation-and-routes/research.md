---
date: 2026-11-29T00:00:00+01:00
researcher: Claude (Sonnet 5.5)
git_commit: 0f979be
branch: main
repository: HiraKana
topic: "What already protects data isolation and route guards, and what is missing, for test-plan Phase 3 (risks #3, #6, plus the recent_char_stats SQL)"
tags: [research, codebase, smoke, middleware, rls, session-store, recent_char_stats]
status: complete
last_updated: 2026-11-29
last_updated_by: Claude (Sonnet 5.5)
---

# Research: Data isolation, route protection and stat aggregation coverage (test-plan Phase 3)

**Scope**: read-only; `src/middleware.ts`, `src/lib/http.ts`, `src/pages/api/practice/**`, `src/lib/services/session-store.ts`, `scripts/smoke.mjs`, `.github/workflows/ci.yml`, the practice migrations. No code or tests run.

## Research Question

Which endpoints and pages take an identifier, what the existing smoke already proves for two accounts and for route guards, and what is left for an HTTP integration layer (risks #3 and #6), including the untested `recent_char_stats` SQL carried over from Phase 2.

## Summary

- **Two layers guard cross-user access.** The app filters every session query by `user_id` (`session-store.ts:54-64` `findSession`, `:66-75` `loadAnswers`, `:196-206` `listResults`; completion update also `.eq("user_id", userId)` at `:169-175`), and Postgres RLS has owner-only select/insert/update policies on `practice_sessions` and select/insert on `session_answers` (`20261114120000_practice_sessions.sql:35-64`). A trigger also rejects answer inserts for out-of-range positions or completed sessions (`20261114160000_session_answers_guards.sql:7-37`). Because the app layer adds its own filter, an HTTP test through the app cannot tell which layer refused.
- **Identifier-taking surface** (the set inspected): `GET /api/practice/sessions/[id]` (`[id].ts:7-14`), `POST .../[id]/answers` (`answers.ts:7-18`), `POST .../[id]/complete` (`complete.ts:7-17`), page `/results/[id]` (`results/[id].astro:19`). `POST /api/practice/sessions`, `GET /api/practice/sessions` and `GET /api/practice/stats` take no id and use the caller's identity. Not found and not owned both return 404 (`findSession` returns null for either).
- **API auth is 401 JSON, not a redirect**: `requireUser` (`http.ts:12-18`); `/api/practice` is deliberately not in `PROTECTED_ROUTES` (`middleware.ts:4`).
- **Route guards.** `PROTECTED_ROUTES = ["/dashboard", "/practice", "/results", "/hot-5", "/mastery"]`, matched as exact path or `route + "/"` prefix (`middleware.ts:5,24-28`); `AUTH_ROUTES = ["/auth/signin", "/auth/signup"]`, trailing slashes stripped, signed-in users redirected to `/dashboard` (`:8,30-32`).
- **Existing smoke covers much of #3 and part of #6** (`scripts/smoke.mjs`, run in CI with a local Supabase against the production preview, `ci.yml` smoke job):
  - #3 covered: user B gets 404 on A's session read, answer write and complete; B's list and stats are empty; B gets 404 on `/results/<A's id>` and anonymous gets 401 on create and on stats.
  - #6 covered: anonymous redirected from `/dashboard`, `/practice`, `/mastery`, `/results`; signed-in redirected from `/auth/signin`, `/auth/signup`, `/auth/signin/`; `/auth/confirm-email` reachable signed in; after signout `/dashboard` redirects.
- **Gaps in what smoke proves** (this inspected file only):
  1. B's write and complete attempts hit a session A has *already completed* before B starts (smoke order: A completes, then B signs up), so a refusal cannot be told apart from the "completed session is a no-op" path (`saveAnswer` returns "saved" for completed sessions, `session-store.ts:133-134`). An attack on A's *open* session, and a check afterwards that A's data is unchanged, are not exercised.
  2. Nothing verifies A's session, answers or stats after B's attempts.
  3. No direct-to-PostgREST attempt with B's token against A's rows (the RLS layer alone), even though the guard migration comment says a signed-in user can reach PostgREST directly (`20261114160000_session_answers_guards.sql:1-2`).
  4. Anonymous access is not checked for `/hot-5`, `/results/<id>`, nor for `GET /api/practice/sessions`, `GET /api/practice/sessions/<id>`, `POST .../answers`, `POST .../complete`; `/api/auth/*` reachability when signed in is not asserted.
  5. Only the `"ha"` window and one dakuten answer are checked for stats; every smoke answer is saved in a `kana-to-romaji` session, so the "independent of direction/mode" rule (FR-013, `prd.md:94`) is not exercised against `romaji-to-kana`. The stats window (5 most recent) is covered.
- **`recent_char_stats`** groups by romaji over the last 5 answers per character by `answered_at desc, position desc, session_id desc`, `security invoker`, filtering on `auth.uid()` (`20261114190000_recent_char_stats_lateral.sql:10-35`). `getCharStats` takes no user id and uses the default window (`session-store.ts:218-224`). Cross-user separation of its output is covered by smoke ("user B does not see A's stats").
- **No integration runner besides smoke.** Smoke is a dependency-free Node script with its own cookie-jar client (`smoke.mjs:12-49`); Vitest (added in Phase 2's change) is configured for `src/**/*.test.ts` only (`vitest.config.ts`) and runs without a server.

## Detailed Findings

### Where an extension would plug in

- Smoke steps are an ordered array of `[name, run, expected]` tuples with shared mutable ids (`smoke.mjs:63-80`); extending means inserting steps in the right order (for example B attacks before A completes).
- To hit PostgREST with a user's token you would need that user's access token; the smoke client keeps only Supabase cookies from `Set-Cookie` (`smoke.mjs:19-27`). Whether the cookie value can be decoded into a bearer token was not checked.
- CI already provides local Supabase and the preview server for the smoke job (`ci.yml` smoke job), so any HTTP integration test that needs both would run there.

### Page-level protection

- `/hot-5` and `/mastery` and `/dashboard` and `/practice` sit under the same middleware list; their pages additionally read `Astro.locals.user` (`results/index.astro:8-13`, same pattern in `[id].astro`). No page was found that takes an identifier other than `/results/[id]` (the pages directory listing: dashboard, hot-5, index, mastery, practice, results/{index,[id]}, auth/*, dev/*).

## Code References

- `src/middleware.ts:4-8,24-32` — protected and auth route lists and redirects
- `src/lib/http.ts:12-18` — `requireUser` 401 JSON
- `src/lib/services/session-store.ts:54-75,124-193,196-224` — owner filters, save/complete/get/list, stats call
- `src/pages/api/practice/sessions/[id].ts`, `[id]/answers.ts`, `[id]/complete.ts`, `index.ts`, `stats.ts` — handlers
- `src/pages/results/[id].astro:11-28` — result detail read, 404/500
- `supabase/migrations/20261114120000_practice_sessions.sql:35-64` — RLS policies; `20261114160000_session_answers_guards.sql` — trigger; `20261114190000_recent_char_stats_lateral.sql` — stats function
- `scripts/smoke.mjs:63-340` — existing steps; `.github/workflows/ci.yml` — smoke job

## Architecture Insights

- Isolation is defence in depth (app filter + RLS + trigger), which is exactly why an app-level HTTP test alone under-proves the RLS layer; the test-plan's challenge ("RLS is enabled so the API is safe") applies in the other direction too (the app filter can mask a broken policy).
- Route guards are a single middleware list, so a regression is a list edit or a changed match rule; per-route coverage matters because the list is explicit.

## Historical Context (from prior changes)

- `context/archive/2026-11-14-save-session-results/` — introduced the tables, policies and smoke two-account steps; not read in this pass.
- `context/archive/2026-11-29-testing-session-selection-rule/research.md` — flagged the SQL aggregation for this phase.

## Related Research

- `context/archive/2026-11-29-testing-session-selection-rule/research.md`, `context/archive/2026-11-29-testing-session-result-persistence/research.md`

## Open Questions

1. Extend `scripts/smoke.mjs` (dependency-free, already in CI, test-plan wording "rozszerzenie smoke") or add a separate HTTP integration suite? Decision for planning.
2. Should the RLS layer be tested directly through PostgREST with B's token? Needs a way to obtain a bearer token (sign-in via Supabase auth API with the local anon key) — feasibility not verified here.
3. Does "A's data untouched" mean re-reading A's session, answers and stats after B's attempts (recommended reading of the test plan) — and should B also try writing to A's *open* session?
4. Which direction/mode case should pin FR-013 in the stats check: add a `romaji-to-kana` session answering the same romaji?
5. Full list of protected routes for #6: the five in `PROTECTED_ROUTES` plus sub-paths, or also API routes expecting 401 — the plan decides the matrix.
