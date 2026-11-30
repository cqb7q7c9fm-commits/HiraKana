# Data isolation and route protection proof (test-plan Phase 3) Implementation Plan

## Overview

Close the gaps that `research.md` found in the existing smoke for risks #3 (IDOR) and #6 (route-guard regression), plus the untested `recent_char_stats` rule that counting is independent of direction (FR-013). Everything runs through the dependency-free `scripts/smoke.mjs` (already in CI), plus one Vitest unit test that ties the protected-route list to the pages on disk.

## Current State Analysis

- Isolation is defence in depth: app queries filter by `user_id` (`src/lib/services/session-store.ts:54-75,169-175,196-206`), RLS has owner-only policies (`supabase/migrations/20261114120000_practice_sessions.sql:35-64`), and a trigger guards answer inserts (`20261114160000_session_answers_guards.sql:7-37`). An HTTP test through the app cannot tell which layer refused, so a broken policy stays hidden behind the app filter.
- Smoke already checks that B gets 404 on A's session read, write and complete, sees an empty list and empty stats, and gets 404 on `/results/<A's id>` (`scripts/smoke.mjs:339-363`). But B attacks only after A **completed** the session, and `saveAnswer` returns `"saved"` as a no-op on a completed session (`session-store.ts:134`). Nothing re-reads A's data afterwards, and nothing calls PostgREST directly.
- Route guards: `PROTECTED_ROUTES` / `AUTH_ROUTES` sit inline in `src/middleware.ts:4-8`, matched as an exact path or `route + "/"` prefix (`:24-32`). Smoke checks anonymous users on `/dashboard`, `/practice`, `/mastery` and `/results` only. It doesn't check `/hot-5`, `/results/<id>`, sub-paths, or the 401 on `GET /api/practice/sessions`, `GET .../<id>`, `POST .../answers`, `POST .../complete`.
- Stats: every smoke answer is `kana-to-romaji`. The function ignores direction by design (`20261114190000_recent_char_stats_lateral.sql:10-35`), and nothing pins that down.
- Vitest runs `src/**/*.test.ts` without a server (`vitest.config.ts`). Node 26.13 strips types natively (`process.features.typescript = "strip"`), so a `.mjs` script can import an erasable-syntax `.ts` module.

## Desired End State

- `npm test` fails when a page under `src/pages` (outside `api/`, `auth/`, `dev/`, `index`) isn't matched as protected, or when the auth-only rule changes.
- `npm run smoke` proves: every protected page and one sub-path of each redirect an anonymous user, every `/api/practice/*` endpoint answers 401 to anonymous users, and a signed-in user reaches every protected page. B's attempts on A's **open** session through the app are refused and leave A's answers, completion state and score unchanged. With B's own token, PostgREST returns no rows of A's, refuses B's inserts, and B's update and delete change nothing in A's data. A positive control proves B's token works. A `romaji-to-kana` answer counts in the same 5-answer window as `kana-to-romaji` answers.
- Each new assertion has been seen failing against a deliberate local break.
- Test-plan cookbook §6.2 and §6.4 describe the pattern.

### Key Discoveries:

- `findSession` returns null both for "not found" and "not owned" (`session-store.ts:54-64`), so 404 is the refusal contract for all id-taking endpoints.
- The answer trigger is `plpgsql` without `security definer`, so its `select ... from practice_sessions` runs under B's RLS. For B, a direct insert into A's session fails in the trigger (`23503 session not found`) before the insert policy's `with check` runs. A refusal is still proven, but not by the policy.
- `practice_sessions_insert_own` is a pure policy check: B inserting a session with `user_id = A` fails with `42501` and no trigger is involved.
- RLS on update/delete filters rows instead of raising: PostgREST answers 200 with `[]` (with `Prefer: return=representation`). Proof has to come from A re-reading its row.
- Smoke's CI step already has `.env` with `SUPABASE_URL` / `SUPABASE_KEY` (`.github/workflows/ci.yml`, "Configure secrets" step), so `node --env-file-if-exists=.env` needs no workflow change.

## What We're NOT Doing

- No separate integration runner or Vitest HTTP suite. Smoke stays the only HTTP layer (decision Q2).
- No e2e for route guards (test-plan anti-pattern: duplicating smoke in e2e).
- No pgTAP/SQL-level tests and no changes to migrations or policies. If a test exposes a hole, the fix is a separate change.
- No CI workflow changes. Making these gates required in CI and the post-deploy smoke are Phase 4 of the test plan.
- No "mode" (group vs whole alphabet) check for stats. The database doesn't store mode, so direction is the only variable FR-013 can break.
- No rework of existing smoke steps beyond moving user B's signup earlier.

## Implementation Approach

Phase 1 extracts the route rule into a plain module so that the unit test and smoke both use the same list. Phases 2–4 add smoke steps in order of increasing setup cost (anonymous matrix → app-level two-account attack → direct PostgREST). Each phase ends with a deliberate break that the new steps must catch.

## Critical Implementation Details

- **`routes.ts` must stay importable by plain Node**: only erasable TypeScript (no enums, no parameter properties), no `@/` imports, no Astro imports. Otherwise `scripts/smoke.mjs` can't import it.
- **Attack ordering**: B must be signed in before A completes the isolation session, and the direct-insert target must be an A session that is open, with an in-range position. Otherwise the "completed" or "out of range" guard answers first, and that hides what is being tested.
- **Positive control first**: before asserting empty arrays from PostgREST with B's token, assert that B can read one of B's own rows. Otherwise a bad token or apikey passes every isolation step as "empty".
- **Missing env is a failure, not a skip**: if `SUPABASE_URL` / `SUPABASE_KEY` are absent, the direct-RLS steps must FAIL with a clear message.

## Phase 1: Route list as a module with a unit guard

### Overview

Move the route lists and match rules out of middleware into one module, and add a unit test that checks every app page against them.

### Changes Required:

#### 1. Route rule module

**File**: `src/lib/routes.ts` (new)

**Intent**: Single source for which paths need a user and which are auth-only, so that middleware, the unit test and smoke can't drift apart.

**Contract**: exports `PROTECTED_ROUTES: readonly string[]` (same five entries), `AUTH_ROUTES: readonly string[]`, `isProtectedPath(pathname: string): boolean` (exact match or `route + "/"` prefix), `isAuthOnlyPath(pathname: string): boolean` (trailing slashes stripped, exact match). The two comments now in middleware (why `/api/practice` and `/auth/confirm-email` are not listed) move here. Plain-Node importable (see Critical Implementation Details).

#### 2. Middleware uses the module

**File**: `src/middleware.ts`

**Intent**: Replace the inline lists and conditions with `isProtectedPath` / `isAuthOnlyPath`, with no change in behaviour.

**Contract**: same redirects (`/auth/signin` for anonymous users on protected paths, `/dashboard` for signed-in users on auth-only paths).

#### 3. Unit guard

**File**: `src/lib/routes.test.ts` (new)

**Intent**: Fail when a page is added without protection, or when the match rule changes meaning.

**Contract**: enumerates pages via `Object.keys(import.meta.glob("/src/pages/**/*.astro"))` (keys only, no imports), maps file to URL (strip `.astro`, `/index` → parent, `[param]` → a sample segment), excludes `api/`, `auth/`, `dev/` and `/`, and asserts `isProtectedPath` for each. It also asserts that `/` and `/auth/confirm-email` are not protected, that `/practicex` is not protected (prefix boundary), that `/results/abc` is protected, that `isAuthOnlyPath("/auth/signin/")` is true and that `isAuthOnlyPath("/auth/confirm-email")` is false. A sanity assertion checks that the glob found at least the 7 known app pages, so an empty glob can't pass.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint and types pass: `npm run lint` and `npx astro check`
- Existing smoke still passes against a local preview: `npm run smoke`

#### Manual Verification:

- Deliberate break: removing `/hot-5` from `PROTECTED_ROUTES` makes `routes.test.ts` fail; restore it
- `node -e 'import("./src/lib/routes.ts").then(m => console.log(m.PROTECTED_ROUTES))'` prints the list (plain-Node import works)

**Implementation Note**: After automated verification passes, pause for manual confirmation before Phase 2.

---

## Phase 2: Route matrix in smoke (#6)

### Overview

Build the anonymous and signed-in route checks from the shared list instead of picking routes by hand.

### Changes Required:

#### 1. Smoke imports the route list

**File**: `scripts/smoke.mjs`

**Intent**: Generate steps from `PROTECTED_ROUTES` so a newly protected page is checked over HTTP automatically.

**Contract**: `import { PROTECTED_ROUTES } from "../src/lib/routes.ts"`. Generated steps: for each route, an anonymous request to `route` and to `${route}/x` → 302 to `/auth/signin`, plus an anonymous request to `/results/<a uuid>` → 302. For each route, user A signed in → not a redirect to `/auth/signin` (200 for list pages). The existing hand-written anonymous redirect steps for `/dashboard`, `/practice` and `/mastery`, and the `/results` step, are replaced by the generated ones (no duplicates).

#### 2. Anonymous 401 on every practice API endpoint

**File**: `scripts/smoke.mjs`

**Intent**: Cover the API endpoints that smoke doesn't yet check for anonymous access.

**Contract**: anonymous `GET /api/practice/sessions`, `GET /api/practice/sessions/<A's id>`, `POST .../<A's id>/answers` (valid body), `POST .../<A's id>/complete` → 401 each. They run after A's session exists, so the id is real.

#### 3. `npm run smoke` loads `.env`

**File**: `package.json`, `CLAUDE.md`

**Intent**: Prepare env loading for Phase 4 now, so the script change ships with its doc.

**Contract**: `"smoke": "node --env-file-if-exists=.env scripts/smoke.mjs"`. The CLAUDE.md Commands line says smoke reads `SUPABASE_URL` / `SUPABASE_KEY` from `.env` for its direct-database steps.

### Success Criteria:

#### Automated Verification:

- Smoke passes against a local preview with a local Supabase: `npm run build && npm run preview` then `npm run smoke`
- Lint passes: `npm run lint`

#### Manual Verification:

- Smoke output lists one anonymous redirect step per protected route and per sub-path, plus `/results/<uuid>`
- Deliberate break: changing the prefix match in `isProtectedPath` to an exact match only makes the sub-path steps fail; restore it

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: App-level isolation on an open session (#3) and direction-independent stats (FR-013)

### Overview

Attack A's session while it is still open, then prove from A's side that nothing changed. Pin down that stats count answers regardless of direction.

### Changes Required:

#### 1. Move user B's signup earlier

**File**: `scripts/smoke.mjs`

**Intent**: B has to exist before A completes the isolation session.

**Contract**: the "user B signup creates account" and "user B signin accepts correct password" steps move ahead of the new isolation block. The later B steps on A's completed session stay as they are.

#### 2. Attack on an open session and re-read by A

**File**: `scripts/smoke.mjs`

**Intent**: Remove the "completed session is a no-op" ambiguity and prove A's data is untouched.

**Contract**: new block: A creates an isolation session (`total: 2`) and saves answer 0. B gets 404 on `GET`, on `POST answers` at position 1 and on `POST complete` for that id. A then reads the session (`completedAt === null`), and A's complete returns 409 with `missing === 1` (B's answer wasn't stored). A saves position 1, completes, and gets the score and mistakes expected from A's own two answers.

#### 3. Direction-independent window

**File**: `scripts/smoke.mjs`

**Intent**: Prove FR-013: a `romaji-to-kana` answer counts in the same per-character window.

**Contract**: after the existing "window covers only the 5 most recent" step, A creates a `romaji-to-kana` session (`total: 1`) and answers `"ha"` wrong. A's stats for `"ha"` are then `answers === 5`, `errors === 1`.

### Success Criteria:

#### Automated Verification:

- Smoke passes: `npm run smoke` against a local preview
- Lint passes: `npm run lint`

#### Manual Verification:

- Deliberate break: changing `recent_char_stats` locally to filter `a.direction = 'kana-to-romaji'` (SQL in the local database) makes the FR-013 step fail; restore with `npx supabase db reset`
- Deliberate break: with both the app `user_id` filter removed from `findSession` and `practice_sessions_select_own` set to `using (true)` locally, the open-session attack steps fail; restore both

**Implementation Note**: Pause for manual confirmation before Phase 4.

---

## Phase 4: RLS directly through PostgREST (#3) and cookbook

### Overview

With B's own access token, try to read, insert, update and delete A's data at the database API, then prove from A's side that nothing changed.

### Changes Required:

#### 1. Direct database client in smoke

**File**: `scripts/smoke.mjs`

**Intent**: Get B's token and call PostgREST without dependencies.

**Contract**: reads `SUPABASE_URL` / `SUPABASE_KEY` from `process.env`. Steps fail with a clear message when they are missing. B's token comes from `POST {SUPABASE_URL}/auth/v1/token?grant_type=password` (`apikey` header, JSON `{ email, password }`) → `access_token`. Calls to `{SUPABASE_URL}/rest/v1/...` send `apikey` + `Authorization: Bearer <token>` and `Prefer: return=representation` on writes.

#### 2. Direct-access steps

**File**: `scripts/smoke.mjs`

**Intent**: Prove the RLS layer on its own, with no app filter in the way.

**Contract**: A creates an open target session (`total: 2`, no answers) through the app. Then, with B's token:

- positive control: B creates a session through the app, and a direct select of `practice_sessions?id=eq.<B's id>` returns 1 row
- select `practice_sessions?id=eq.<A's completed id>` and `session_answers?session_id=eq.<A's completed id>` → 200 `[]`
- insert `practice_sessions` with `user_id = A` → 4xx with code `42501`
- insert `session_answers` into A's open session at position 0 (with `user_id` A and with B) → 4xx, no row
- patch `practice_sessions?id=eq.<A's completed id>` with `{ score: 0, completed_at: null }` → `[]`
- delete `practice_sessions?id=eq.<A's completed id>` → `[]`
- `POST rpc/recent_char_stats` → only B's characters (`[]` when B has no answers)

Then A, through the app: the completed session reads with its original score and `completedAt`, the open target session has no answers (complete → 409 `missing === 2`), and A's stats match the last earlier stats step.

#### 3. Cookbook

**File**: `context/foundation/test-plan.md`

**Intent**: Fill §6.2 and §6.4 so the next endpoint follows the pattern.

**Contract**: §6.2: two accounts in `scripts/smoke.mjs`, the attack on an open resource, a re-read by the owner, and direct PostgREST with the attacker's token plus a positive control, each assertion checked by a deliberate break. §6.4: every endpoint with an id in its path gets a not-owned 404 step and an anonymous 401 step, and every new page gets added to `PROTECTED_ROUTES` (guarded by `routes.test.ts`).

### Success Criteria:

#### Automated Verification:

- Smoke passes with `.env` from local Supabase: `npm run smoke` against a local preview
- Unit tests and lint pass: `npm test` and `npm run lint`

#### Manual Verification:

- Deliberate break: setting `practice_sessions_select_own` locally to `using (true)` (app filter intact) leaves the app-level steps green and makes the direct select step fail; restore with `npx supabase db reset`
- Deliberate break: a wrong `SUPABASE_KEY` makes the positive-control step fail (not a silent pass of the empty-array steps)
  - Addendum (impl review F5): local Supabase does not validate `apikey` when Authorization carries a valid user token, so a wrong `SUPABASE_KEY` stays green. The break that was run uses an invalid bearer token instead, which fails the positive control and the empty-array steps.
- Test-plan §6.2 and §6.4 read correctly and match the implemented steps

**Implementation Note**: Pause for manual confirmation; then the test-plan Phase 3 status can move to `complete` via the orchestrator.

---

## Testing Strategy

### Unit Tests:

- `src/lib/routes.test.ts`: every page on disk is protected; prefix boundary; auth-only trailing slash; confirm-email stays reachable.

### Integration Tests:

- Smoke route matrix (anonymous redirect, anonymous 401, signed-in reachability).
- Smoke two-account attack on an open session with a re-read by the owner.
- Smoke direct PostgREST attempts with a positive control and a re-read by the owner.
- Smoke FR-013 window across directions.

### Manual Testing Steps:

1. Run each phase's deliberate break, watch the named step fail, then restore.
2. Run the full smoke once more against a fresh `npx supabase db reset`.

## Performance Considerations

Smoke grows by about 40 steps of single HTTP calls against local services, a few seconds in CI. Smoke creates 5 extra sessions per run, which is within `OPEN_SESSION_LIMIT` (30/hour, `session-store.ts:86`) because each run uses fresh accounts.

## Migration Notes

None. No schema or policy changes.

## References

- Related research: `context/changes/testing-data-isolation-and-routes/research.md`
- Test plan: `context/foundation/test-plan.md` (§2 risks #3, #6; §3 Phase 3; §6.2, §6.4)
- Existing two-account steps: `scripts/smoke.mjs:325-363`
- Policies and trigger: `supabase/migrations/20261114120000_practice_sessions.sql:35-64`, `20261114160000_session_answers_guards.sql`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Route list as a module with a unit guard

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — c93d585
- [x] 1.2 Lint and types pass: `npm run lint` and `npx astro check` — c93d585
- [x] 1.3 Existing smoke still passes against a local preview: `npm run smoke` — c93d585

#### Manual

- [x] 1.4 Deliberate break: removing `/hot-5` from `PROTECTED_ROUTES` makes `routes.test.ts` fail; restore it — c93d585
- [x] 1.5 Plain-Node import of `src/lib/routes.ts` prints the list — c93d585

### Phase 2: Route matrix in smoke (#6)

#### Automated

- [x] 2.1 Smoke passes against a local preview with a local Supabase — d87a5d2
- [x] 2.2 Lint passes: `npm run lint` — d87a5d2

#### Manual

- [x] 2.3 Smoke output lists one anonymous redirect step per protected route and per sub-path, plus `/results/<uuid>` — d87a5d2
- [x] 2.4 Deliberate break: exact-only match in `isProtectedPath` makes the sub-path steps fail; restore it — d87a5d2

### Phase 3: App-level isolation on an open session (#3) and direction-independent stats (FR-013)

#### Automated

- [x] 3.1 Smoke passes: `npm run smoke` against a local preview — 760806e
- [x] 3.2 Lint passes: `npm run lint` — 760806e

#### Manual

- [x] 3.3 Deliberate break: direction filter in `recent_char_stats` makes the FR-013 step fail; restore with `npx supabase db reset` — 760806e
- [x] 3.4 Deliberate break: app filter removed and select policy opened makes the open-session attack steps fail; restore both — 760806e

### Phase 4: RLS directly through PostgREST (#3) and cookbook

#### Automated

- [x] 4.1 Smoke passes with `.env` from local Supabase: `npm run smoke` against a local preview — 1f7367a
- [x] 4.2 Unit tests and lint pass: `npm test` and `npm run lint` — 1f7367a

#### Manual

- [x] 4.3 Deliberate break: opened select policy with app filter intact makes only the direct select step fail; restore with `npx supabase db reset` — 1f7367a
- [x] 4.4 Deliberate break: a wrong `SUPABASE_KEY` makes the positive-control step fail — 1f7367a
- [x] 4.5 Test-plan §6.2 and §6.4 read correctly and match the implemented steps — 1f7367a
