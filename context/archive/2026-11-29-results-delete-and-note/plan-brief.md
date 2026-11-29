# Results: delete a result and add a note — Plan Brief

> Full plan: `context/changes/results-delete-and-note/plan.md`
> Source: `context/foundation/prd-v2.md` (no frame or research document was used)

## What & Why

A signed-in user can delete one of their own practice results and add a note of up to 100 characters to it, from the Results list. Today a stored result can only be created and read, so there is no way to tidy the history, drop an accidental session or control one's own data.

## Starting Point

Results are append-only: `practice_sessions` has no delete policy and no note column. Statistics, mastery and Hot-5 are live queries over `session_answers`, which is linked to its session with a cascading foreign key. The Results list is a list of single links (no controls), and the two-user isolation proof already exists in the smoke script.

## Desired End State

Each row on `/results` has a pencil (inline note field with counter, Save/Cancel; empty save clears) and a trash (in-row "Delete? Yes / Cancel"). Deleting removes the row and its answers, and statistics, mastery and Hot-5 reflect only what remains. The note is also shown on the result detail. Nobody can delete or edit another user's result.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Unfinished sessions | API deletes/annotates any session the caller owns; UI still lists completed only | One rule, and abandoned sessions can be cleaned up | Plan |
| Delete mechanism | One owner-only delete policy on `practice_sessions`; answers follow by cascade | Keeps `session_answers` policies untouched and statistics correct for free | Plan |
| Delete confirmation | Inline "Delete? Yes / Cancel" in the row | No new dependency, uses project tokens and components | Plan |
| Note rule | Trimmed, at most 100 characters, empty save clears (stored as null), explicit Save | Same rule in UI and API; user can always undo a note | Plan |
| Foreign or bad id | 404 for unknown, malformed and foreign ids; DELETE answers 204 | No existence leak, matches existing routes | Plan |
| Proof | Extend two-user smoke (API and database refusals, cascade, statistics) plus one e2e | Tests the guarantees on a real database, not a mock | Plan |
| Editable fields | Only the note; Non-Goal enforced by what PATCH reads | Existing update policy already lets the owner write any column | PRD |

## Scope

**In scope:** migration (note column, delete policy); delete and note in service and API; interactive row and note display; smoke and e2e proof; apply migration before deploy.

**Out of scope:** bulk delete, editing the note from the detail view, undo/trash, editing other fields, admin or new roles, column-level hardening of the update policy.

## Architecture / Approach

Bottom-up: database, then service and routes (`DELETE` and `PATCH` on `/api/practice/sessions/[id]`), then a React list island that holds the rows and a row component with idle, editing, confirming, busy and error modes, then the two-user smoke and one Playwright flow. The Astro list renders the island; the detail view shows the note read-only.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Database | `note` column with a 1..100 check and the owner delete policy | Cascade is assumed to bypass RLS; proven in Phase 4 |
| 2. Service and API | `deleteSession`, `setNote`, `noteSchema`, DELETE/PATCH, `note` in the read model | Every `SessionRecord` builder must be updated to compile |
| 3. Results UI | Interactive row, note on list and detail, dev gate, token check | Row state machine, focus and keyboard behavior |
| 4. Proof and release | Two-user smoke steps, one e2e spec, migration applied before deploy | Deploying code before the migration breaks every results read |

**Prerequisites:** local Supabase (Docker) for migration, smoke and e2e; access to the hosted Supabase project for the migration; Cloudflare access for the deploy.
**Estimated effort:** about 3 sessions across 4 phases, well inside the 3-week budget (deadline 2027-01-10).

## Open Risks & Assumptions

- Assumption: foreign-key cascade deletes `session_answers` despite there being no delete policy on it. Phase 4 asserts the owner's answers are gone.
- Release ordering: the hosted migration must be applied before the code deploy, because reads select the new column.
- The owner can still change `score` or `completed_at` directly through the database API (existing gap); "only the note is editable" holds for the app API only.
- A delete in one tab while that session is still being answered in another makes later answer writes answer 404.
- The README says no migrations are required; it is stale and is corrected in Phase 4.

## Success Criteria (Summary)

- A user adds, edits and clears a note (max 100) and deletes a result after confirming, and both survive a reload as expected.
- After deleting, Hot-5 and mastery no longer count that session's answers.
- User B's attempts to delete or edit user A's result fail at the API and at the database, and A's data is unchanged.
