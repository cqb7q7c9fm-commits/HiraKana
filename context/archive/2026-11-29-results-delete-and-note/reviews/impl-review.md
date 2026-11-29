<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Results: delete a result and add a note

- **Plan**: context/changes/results-delete-and-note/plan.md
- **Scope**: Full plan (Phase 4 of 4)
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-11-29
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | WARNING |

Automated criteria re-run on the committed code: `npm test` 37 passed, `npm run lint` clean, `npx astro check` 0 errors, `npm run check:ui` OK (43 files), `npm run build` OK, `npm run smoke` all steps passed (135 PASS), `npx playwright test` 7 passed. Phase 1.1/1.2 (db reset, note check) were run at implementation time.

## Findings

### F1 — Stale list state can bring back a row whose delete already succeeded

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/results/ResultsListItems.tsx:28-34 (with src/components/hooks/useResultRowActions.ts:98)
- **Detail**: `handleDeleted` builds the new list from the `sessions` captured at render time and calls `setSessions(remaining)`, while the hook calls the `onDeleted` it captured when Yes was clicked. Two rows can be in "Delete?" at once. If the user confirms row A and then row B before A's request returns, whichever callback runs last sets the list from an old array, so a row already deleted on the server reappears. Clicking it again shows "This result no longer exists. Reload the page." UI-only (reload fixes it), and `handleNoteSaved` in the same file already uses the functional form.
- **Fix**: Read the latest list from a ref (or use `setSessions((current) => ...)`) when removing a row, and derive the focus target from that same latest list.
- **Decision**: FIXED via Fix now — list island keeps the latest list in a ref (`sessionsRef`); delete and note updates work from it, so concurrent deletes cannot overwrite each other.

### F2 — Screenshots promised by the plan are not in the change folder

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: context/changes/results-delete-and-note/screens/ (missing); plan item 3.9
- **Detail**: Plan Phase 3 (item 3 and manual step 3.9) says screenshots of the new states go to `context/changes/results-delete-and-note/screens/`. The folder does not exist in the working tree or in git, yet 3.9 is ticked. The dev gate itself and the states exist; only the evidence artifact is missing.
- **Fix**: Add the screenshots from `/dev/kitchen-sink-results` to `screens/`, or amend the plan wording to say the gate was checked visually without saved images.
- **Decision**: FIXED via Fix now — plan Phase 3 now records that no images were saved and the gate page was checked visually (Progress row title left unchanged).

### F3 — A repeated delete or an unparsable success body is reported as a failure

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/hooks/useResultRowActions.ts:76-102
- **Detail**: A DELETE answering 404 (already deleted in another tab, or a repeated click) shows an error although the wanted end state is reached. Separately, `response.json()` sits in the same `try` as the PATCH fetch, so a successful save with an unreadable body would say "Couldn't save the note". Both are unlikely and recoverable by reload.
- **Fix**: Treat a 404 on delete as success (call `onDeleted`), and parse the PATCH body outside the failure path.
- **Decision**: FIXED via Fix now — a 404 on delete removes the row; the saved note is read through `savedNote`, which falls back to the sent value when the body cannot be read.

### F4 — Icon buttons have identical accessible names on every row

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/results/ResultRow.tsx:81-102
- **Detail**: Every row exposes buttons named only "Edit note" and "Delete result". A screen-reader user listing buttons cannot tell which result each acts on.
- **Fix**: Include the row's date and score in the label (e.g. "Edit note for 29 Nov 2026, 7/10"). The e2e spec uses role queries whose name matching is by substring, so it keeps working; confirm by running it.
- **Decision**: FIXED via Fix now — icon buttons are named "Edit note for <date>, <score>" and "Delete result for <date>, <score>"; e2e still passes.

### F5 — Clearing a note and a non-JSON PATCH are not exercised by an integration test

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/smoke.mjs (new steps); src/lib/services/session-store.test.ts
- **Detail**: FR-001 and the plan decide that an empty or whitespace-only note clears the stored note, but no test proves it end to end. A non-JSON body (expected 400) and a non-UUID id (expected 404) are also unproven.
- **Fix**: Add smoke steps: PATCH `{note:"   "}` gives 200 with `note === null`; a non-JSON body gives 400; PATCH on a non-UUID id gives 404.
- **Decision**: FIXED via Fix now — smoke steps: whitespace-only note clears (200, note null) and GET agrees; non-JSON body -> 400; malformed id -> 404. Break check: with `setNote` not mapping empty to null the clearing steps go red.

### F6 — The 100-character limit is defined in three places

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/hooks/useResultRowActions.ts:4-5, src/lib/services/session-store.ts:22, supabase/migrations/20261129210000_session_note_and_delete.sql
- **Detail**: `NOTE_LIMIT` (client), `NOTE_MAX_LENGTH` (server) and the database check all say 100. The client copy exists because the server module cannot be imported into client code. JS and zod count UTF-16 units and Postgres counts code points, so the database is never stricter than the API (safe). Drift between the copies is the only risk.
- **Fix**: Move the constant to a dependency-free shared module imported by both, or add a unit test asserting the two values are equal.
- **Decision**: FIXED via Fix now — unit test asserts NOTE_LIMIT equals NOTE_MAX_LENGTH equals 100. Break check: a client limit of 99 turns it red.
