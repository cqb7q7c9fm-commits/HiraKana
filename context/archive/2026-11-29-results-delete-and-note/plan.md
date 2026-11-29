# Results: delete a result and add a note — Implementation Plan

## Overview

A signed-in user can delete one of their own practice results from the Results list (after an in-row "are you sure?") and add, change or clear a note of up to 100 characters on it. Deleting a result removes its answers, so statistics, mastery and Hot-5 are recomputed from the remaining sessions. Source: `context/foundation/prd-v2.md` (FR-001..FR-006, US-01, Guardrails: no touching another user's result, existing results and views unchanged).

## Current State Analysis

- Stored results are append-only for the user. `practice_sessions` has select/insert/update policies for the owner and no delete policy, so delete is denied (`supabase/migrations/20261114120000_practice_sessions.sql:35-47`). `session_answers` has select/insert only (`:49-65`) but references the session with `on delete cascade` (`:16`).
- Statistics, mastery and Hot-5 are computed on every request from `session_answers` by the `recent_char_stats` database function (`supabase/migrations/20261114190000_recent_char_stats_lateral.sql`), called from `getCharStats` (`src/lib/services/session-store.ts:215-224`). Nothing else reads `session_answers`, and no cache sits in between.
- The session API has create, answers, complete and read-one (`src/pages/api/practice/sessions/index.ts`, `[id].ts`, `[id]/answers.ts`, `[id]/complete.ts`). `[id].ts` exports only `GET`. Handlers use `requireUser`/`withErrors` from `src/lib/http.ts`; all queries filter by `user_id` as well as relying on RLS (`findSession`, `session-store.ts:47`), and not-owned and unknown ids both answer 404.
- The Results list lists completed sessions only (`listResults`, `session-store.ts:200`). Each row is one `<a>` (`src/components/results/ResultsList.astro`), so buttons cannot live inside it. The detail view is `ResultDetail.astro`. Both views are in `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs`) and must use role tokens and `ui/` components only.
- Isolation is already proven over HTTP with two users in `scripts/smoke.mjs` (isolation block around line 391). The e2e tests find a row by `a[href="/results/<id>"]` (`tests/e2e/seed.spec.ts`) and both carry the comment "no cleanup possible", which stops being true.
- `context/foundation/lessons.md` has no rule that this change violates; the lesson about unbounded per-user rows is eased, not worsened, by delete.

## Desired End State

On `/results` each row shows a pencil and a trash control next to the existing link. The pencil opens an inline field (counter, Save/Cancel) for the note; saving stores it, saving an empty value clears it. The trash turns the row's actions into "Delete? Yes / Cancel"; Yes removes the row and its answers, Cancel removes nothing. The note is also shown, read-only, on the result detail. Verification: the new smoke steps and one e2e spec pass, the existing suites stay green, and after a deletion `recent_char_stats` no longer counts that session's answers.

### Key Discoveries:

- `session_answers.session_id ... on delete cascade` plus the existing select policy means one new DELETE policy on `practice_sessions` is enough; foreign-key referential actions are not subject to row-level security, so no policy on `session_answers` is added. This is an assumption to prove, not trust (Phase 4 asserts the answers are gone for the owner).
- FR-003 needs no new code: stats are live queries over `session_answers`, so removing the rows is the whole mechanism.
- `findSession` already encodes the owner + uuid guard that DELETE and PATCH must reuse so a foreign or malformed id is a plain 404.
- The existing update policy lets the owner write any column of their own session (see the comment at the end of `20261114160000_session_answers_guards.sql`). The Non-Goal "only the note is editable" is therefore enforced by the API surface (PATCH accepts only `note`), not by the database.

## What We're NOT Doing

- Deleting several results at once and editing the note from the detail view (Secondary in the PRD).
- Undo, trash or grace period: deletion is permanent.
- Editing any field other than the note (answers, score, time stay immutable through the API).
- New roles, admin deletion, or any change to sign-in and the flat user model.
- A native or shadcn dialog: the confirmation is inline in the row (no new dependency).
- Hardening the update policy with column-level grants (existing gap, out of scope; recorded under risks).
- Showing or filtering unfinished sessions in the UI: the list stays completed-only; the API accepts any session the user owns (decision for Open Question 1).

## Implementation Approach

Bottom-up so each layer is proven before the next uses it: database (column + delete policy), then service and routes, then the interactive row and views, then the two-user proof. Behavior decisions made in planning: DELETE and PATCH work on any session the caller owns, answer 404 for unknown, malformed or foreign ids (no existence leak), DELETE answers 204. The note is trimmed, counted in characters, at most 100; an empty result after trimming is stored as `null` (clears the note). The row is a React island because it needs local state (editing, confirming, saving, error); the list island owns the sessions array so removing the last row can render the empty state without a reload.

## Critical Implementation Details

- **Ordering:** `SESSION_COLUMNS` will select `note`, so the new migration must be applied to the hosted database **before** the code is deployed; otherwise every results read fails on an unknown column. Also, the README line stating that no migrations are needed is stale; the migration folder is the source of truth.
- **User experience spec:** after Yes on delete, focus moves to the next row's link (or the previous one, or the "Start practice" link when the list is empty); entering edit mode focuses the field; Escape cancels edit and confirm. Errors are shown in-row with `role="alert"`, never as a bare alert box.

## Phase 1: Database

### Overview

Add the note column and let an owner delete their own session; answers follow by cascade.

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/20261129210000_session_note_and_delete.sql`

**Intent**: Give a session an optional note and allow the owner to delete it, without touching `session_answers` policies.

**Contract**: `alter table public.practice_sessions add column note text null` with a check that, when present, it is 1..100 characters (`char_length`). `create policy "practice_sessions_delete_own" on public.practice_sessions for delete to authenticated using (user_id = (select auth.uid()))`. No change to `session_answers` policies. The file's header comment states that answers are removed by the foreign-key cascade and why no delete policy is added there.

### Success Criteria:

#### Automated Verification:

- Migration applies on a clean local database: `npx supabase db reset`
- The check rejects a 101-character note and an empty string and accepts 100 characters and null (one-off `psql` statements against the local database)

#### Manual Verification:

- The policy list for `practice_sessions` shows select, insert, update and delete (all owner-only) and `session_answers` is unchanged

**Implementation Note**: After this phase and its automated verification pass, pause for manual confirmation before proceeding. Phase blocks use plain bullets; the checkboxes live in `## Progress`.

---

## Phase 2: Service and API

### Overview

Expose delete and note over the session API and carry `note` through the read model.

### Changes Required:

#### 1. Read model

**Files**: `src/types.ts`, `src/lib/services/session-store.ts`

**Intent**: Return the note wherever a session record is returned.

**Contract**: `SessionRecord` gains `note: string | null`. `SESSION_COLUMNS`, `SessionRow` and `toSessionRecord` include `note`. Every other place that builds a `SessionRecord` (kitchen-sink fixtures, tests) is updated to compile.

#### 2. Service functions and schema

**File**: `src/lib/services/session-store.ts`

**Intent**: Owner-scoped delete and note update that behave like the existing functions (explicit `user_id` filter plus RLS, errors thrown, not-found returned as a value).

**Contract**: `export const noteSchema` = trimmed string, at most 100 characters (empty allowed). `deleteSession(supabase, userId, sessionId): Promise<boolean>` returns whether a row was deleted (delete with `.eq("id")`, `.eq("user_id")`, selecting the id; a malformed uuid returns false without a query). `setNote(supabase, userId, sessionId, note: string): Promise<SessionRecord | null>` stores `null` for an empty trimmed note and returns the updated record, or null when no owned session matched.

#### 3. Routes

**File**: `src/pages/api/practice/sessions/[id].ts`

**Intent**: Add `DELETE` and `PATCH` next to the existing `GET`, same wrappers.

**Contract**: `DELETE` → 204 on success, 404 `{error:"Session not found"}` otherwise. `PATCH` with JSON `{ note: string }` validated by zod → 200 `{ session }` (the record), 400 `{error:"Invalid input"}` for a missing/non-string/over-100 note or a non-JSON body, 404 as above. Unauthenticated → 401 via `requireUser`. `PATCH` reads only `note`; any other field in the body is ignored.

#### 4. Unit tests

**File**: `src/lib/services/session-store.test.ts` (new)

**Intent**: Pin the note rule where it can be tested without a database.

**Contract**: cases for `noteSchema`: exactly 100 characters accepted, 101 rejected, surrounding whitespace trimmed before counting, whitespace-only becomes empty, a non-string is rejected.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Production build passes: `npm run build`

#### Manual Verification:

- With `npm run dev` signed in, `fetch` in the browser console: `PATCH` on an own session returns 200 with the note; `DELETE` returns 204 and `/results/<id>` then shows "Result not found"

**Implementation Note**: Pause for manual confirmation after this phase.

---

## Phase 3: Results UI

### Overview

Make the list interactive (note edit, delete with confirmation) and show the note.

### Changes Required:

#### 1. Interactive list and row

**Files**: `src/components/results/ResultsListItems.tsx` (list island), `src/components/results/ResultRow.tsx`, `src/components/hooks/useResultRowActions.ts`

**Intent**: A row keeps today's link to the detail and adds a pencil and a trash control as siblings of that link. The list island holds the sessions in state, removes a row on successful delete and renders the empty state when none are left.

**Contract**: Row modes: idle, editing note (field, character counter `n/100`, Save/Cancel, trimmed length used for the limit), confirming delete ("Delete? Yes / Cancel"), busy (controls disabled, `ui/spinner` where a button waits), error (in-row `role="alert"` with retry by clicking the action again). The hook owns the two `fetch` calls (PATCH note, DELETE) and the state machine. The link keeps `href="/results/<id>"` and the existing visual (date, alphabet · direction, score); the note sits under it in muted text. Icon buttons have accessible names ("Edit note", "Delete result"). Only role tokens and `ui/` components (`Button`, `Input`, `Spinner`); no palette classes.

#### 2. Astro wiring and detail view

**Files**: `src/components/results/ResultsList.astro`, `src/components/results/ResultDetail.astro`

**Intent**: Render the island for a non-empty list; keep the failed state untouched; show the note on the detail, read-only.

**Contract**: `ResultsList.astro` passes `sessions` to `ResultsListItems` with `client:load`; the empty state and the `failed` state keep their current markup. `ResultDetail.astro` shows the note under the date only when present.

#### 3. Visual gate and checks

**Files**: `src/pages/dev/kitchen-sink-results.astro`, `src/pages/dev/kitchen-sink-results-detail.astro`, `scripts/check-hardcoded-ui.mjs`, `package.json` (`lint-staged`)

**Intent**: Cover the new states in the dev gate and keep the token check on the new files.

**Contract**: fixtures gain `note` values (with and without); the gate shows rows with a note, without, and the new interactive states (editing, confirming, busy, error) in addition to the existing ones. The two new `.tsx` files are added to `CLEANED_VIEWS` and to `lint-staged`. Screenshots go to `context/changes/results-delete-and-note/screens/`. _Note (impl review F2): no images were saved; the gate page was checked visually. The Progress row keeps its original title._

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- UI token check passes: `npm run check:ui`
- Production build passes: `npm run build`

#### Manual Verification:

- On `/results` add a note, reload (it persists), edit it, clear it with an empty save; the 101st character cannot be saved
- Trash → "Delete?" → Cancel removes nothing; Yes removes the row; deleting the last row shows the empty state
- Keyboard only: focus order, Escape cancels, focus lands on the next row after delete; checked at iPhone Safari width
- `/dev/kitchen-sink-results` shows the new states and screenshots are saved to the change folder

**Implementation Note**: Pause for manual confirmation after this phase.

---

## Phase 4: Proof and release

### Overview

Prove isolation, cascade and statistics over HTTP with two users, add one browser flow, and ship the migration before the code.

### Changes Required:

#### 1. Smoke: two-user proof

**File**: `scripts/smoke.mjs`

**Intent**: Extend the existing isolation block so a guarantee is not accepted just because RLS is enabled: the API and the database must both refuse.

**Contract**: with the existing user A and user B: B's `DELETE` and `PATCH` on A's session answer 404 and A's session and note are unchanged; B's direct PostgREST `DELETE` on A's session removes nothing (the same refusal at the RLS layer); A's `PATCH` stores a note that `GET` returns, a 101-character note answers 400 and the stored note is unchanged; A deletes a session with stored answers → 204, a repeat answers 404, `GET` answers 404, A's own PostgREST read of that session's `session_answers` is empty; and `recent_char_stats` for A no longer counts the deleted session's answers (use characters answered only in that session). Each step is named like the existing `[app]` steps.

#### 2. E2E: one flow

**Files**: `tests/e2e/results-delete-and-note.spec.ts` (new), `tests/e2e/seed.spec.ts`, `tests/e2e/session-result-persistence.spec.ts`

**Intent**: Show the user-facing flow through the real UI and correct the now-false comments.

**Contract**: play a session with the existing helper, find its row by `a[href="/results/<id>"]`, add a note, reload and see it; cancel a delete and still see the row after reload; confirm a delete and see the row gone after reload. The two existing specs replace "no cleanup possible / no delete policy" with a note that a delete exists but is deliberately not used (each run uses unique sessions).

#### 3. Release

**Intent**: Apply the migration to the hosted database first, then deploy.

**Contract**: apply `20261129210000_session_note_and_delete.sql` to the hosted project, then `PROD_URL=<worker url> npm run deploy` (runs `smoke:prod`). Correct the stale README sentence about migrations.

### Success Criteria:

#### Automated Verification:

- Smoke passes with the new steps against the production preview and local database: `npm run smoke`
- New e2e spec passes: `npx playwright test tests/e2e/results-delete-and-note.spec.ts`
- Whole suite stays green: `npm test` and `npm run lint` and `npx astro check`

#### Manual Verification:

- After deleting a result with mistakes in the app, `/hot-5` and `/mastery` no longer reflect that session
- Migration applied to the hosted database before the deploy; `smoke:prod` passes after `npm run deploy`
- One real note and one real delete on production, as the owner

**Implementation Note**: Pause for manual confirmation after this phase.

---

## Testing Strategy

### Unit Tests:

- `noteSchema`: boundary 100/101, trimming, whitespace-only, non-string (Phase 2).

### Integration Tests:

- `smoke.mjs` two-user flow against local Supabase: foreign delete/patch refused at API and database, own note stored and bounded, own delete cascades to answers and `recent_char_stats` (Phase 4).
- Playwright: add note, cancel delete, confirm delete, with a reload after each to read back from the server (Phase 4).

### Manual Testing Steps:

1. Complete a session with at least one mistake, add a note, reload `/results`.
2. Delete that result; check `/hot-5` and `/mastery` no longer include its mistake.
3. Try the whole flow keyboard-only at phone width in Safari.

## Performance Considerations

None expected: both queries are single-row by primary key and `user_id`. The cascade deletes at most 50 answer rows per session. The results and statistics queries are unchanged, so their response time stays as today.

## Migration Notes

Existing sessions get `note = null`; no data conversion. Rollback of the code alone is safe (the column is nullable and unused by old code); the migration is additive. See Critical Implementation Details for the apply-before-deploy ordering.

## References

- PRD: `context/foundation/prd-v2.md`; shape notes: `context/foundation/shape-notes.md`
- Owner policies and cascade: `supabase/migrations/20261114120000_practice_sessions.sql:16,35-65`
- Live statistics: `supabase/migrations/20261114190000_recent_char_stats_lateral.sql`, `src/lib/services/session-store.ts:215`
- Route and error pattern: `src/pages/api/practice/sessions/[id].ts`, `src/lib/http.ts`
- Existing two-user proof to extend: `scripts/smoke.mjs` (isolation block, ~line 391)
- Update-policy gap: comment at the end of `supabase/migrations/20261114160000_session_answers_guards.sql`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Database

#### Automated

- [x] 1.1 Migration applies on a clean local database: `npx supabase db reset` — 76014cd
- [x] 1.2 The check rejects a 101-character note and an empty string and accepts 100 characters and null (one-off `psql` statements against the local database) — 76014cd

#### Manual

- [x] 1.3 The policy list for `practice_sessions` shows select, insert, update and delete (all owner-only) and `session_answers` is unchanged — 76014cd

### Phase 2: Service and API

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — fd8ac0f
- [x] 2.2 Lint passes: `npm run lint` — fd8ac0f
- [x] 2.3 Type check passes: `npx astro check` — fd8ac0f
- [x] 2.4 Production build passes: `npm run build` — fd8ac0f

#### Manual

- [x] 2.5 With `npm run dev` signed in, `fetch` in the browser console: `PATCH` on an own session returns 200 with the note; `DELETE` returns 204 and `/results/<id>` then shows "Result not found" — fd8ac0f

### Phase 3: Results UI

#### Automated

- [x] 3.1 Unit tests pass: `npm test` — 7e81d43
- [x] 3.2 Lint passes: `npm run lint` — 7e81d43
- [x] 3.3 Type check passes: `npx astro check` — 7e81d43
- [x] 3.4 UI token check passes: `npm run check:ui` — 7e81d43
- [x] 3.5 Production build passes: `npm run build` — 7e81d43

#### Manual

- [x] 3.6 On `/results` add a note, reload (it persists), edit it, clear it with an empty save; the 101st character cannot be saved — 7e81d43
- [x] 3.7 Trash → "Delete?" → Cancel removes nothing; Yes removes the row; deleting the last row shows the empty state — 7e81d43
- [x] 3.8 Keyboard only: focus order, Escape cancels, focus lands on the next row after delete; checked at iPhone Safari width — 7e81d43
- [x] 3.9 `/dev/kitchen-sink-results` shows the new states and screenshots are saved to the change folder — 7e81d43

### Phase 4: Proof and release

#### Automated

- [x] 4.1 Smoke passes with the new steps against the production preview and local database: `npm run smoke` — a4de3ce
- [x] 4.2 New e2e spec passes: `npx playwright test tests/e2e/results-delete-and-note.spec.ts` — a4de3ce
- [x] 4.3 Whole suite stays green: `npm test` and `npm run lint` and `npx astro check` — a4de3ce

#### Manual

- [x] 4.4 After deleting a result with mistakes in the app, `/hot-5` and `/mastery` no longer reflect that session — a4de3ce
- [x] 4.5 Migration applied to the hosted database before the deploy; `smoke:prod` passes after `npm run deploy` — a4de3ce
- [x] 4.6 One real note and one real delete on production, as the owner — a4de3ce
