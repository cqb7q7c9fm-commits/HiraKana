---
project: "HiraKana"
context_type: brownfield
created: 2026-11-29
updated: 2026-11-29
timeline_budget:
  delivery_weeks: 3
  hard_deadline: 2027-01-10
  after_hours_only: true
checkpoint:
  current_phase: 8
  phases_completed: [1, 2, 3, 4, 5, 6, 7]
  gray_areas_resolved:
    - topic: "change category"
      decision: "significant feature in the results module"
    - topic: "pain"
      decision: "tidy history + accidental/failed session + privacy/control over own data"
    - topic: "must preserve"
      decision: "statistics, mastery and Hot-5 stay consistent; data isolation between users"
    - topic: "edit scope"
      decision: "user can add a note to a session"
  frs_drafted: 6
  quality_check_status: accepted
---

# Shape notes (brownfield change: CRUD for practice results)

Previous session (initial product shaping) archived at `context/foundation/archive/shape-notes-2026-11-29-2051.md`.

## Seed idea (verbatim, scoped to this change)

> **CRUD**: API ma tylko POST i GET, jedno UPDATE (zakończenie sesji). Dodać **usuwanie** wyniku (`DELETE /api/practice/sessions/[id]` + przycisk w historii) oraz realną **edycję** (np. nazwa lub notatka sesji), z testem i sprawdzeniem RLS/IDOR.

Out of scope for this shaping session (not product changes, tracked separately): a code-review job in CI, architecture documentation artifacts, confirming the production URL.

## Current System

- **System:** HiraKana — web app for learning hiragana/katakana by recognition (character <-> Latin transcription). Practice sessions with stored results, results history (`/results`, `/results/[id]`), Hot-5, mastery view, error-weighted repetition.
- **Tech stack (as it exists):** Astro SSR with React islands, Tailwind, Supabase (auth, Postgres with row-level security), deployed to Cloudflare Workers.
- **Users today:** adult self-learner, beginner in Japanese, signed in via OAuth; flat user model, each user sees only their own results.
- **Session API today:** create session, record answers, complete session (the only update), read one result, list results. No delete and no edit of a stored result; the database has no delete policy on sessions (delete is denied).

## Vision & Problem Statement

Delta: a stored practice result can only be created and read; once saved it cannot be removed or annotated.

Moments of pain named by the user (multiple): keeping the history tidy, getting rid of an accidental or failed session, and having control over one's own data (privacy).

Change category: significant feature (new capability inside the existing results module).

## User & Persona

Primary: the existing user — adult self-learner, beginner in Japanese, who reviews their own results history.

## Access Control

Current model: OAuth sign-in; flat user model, no roles; each user sees only their own results.

Change: no new roles and no change to who is a user. The owner of a session gains the ability to delete it and to add a note to it; nobody can delete or edit another user's session. No other changes planned — current model preserved.

## Success Criteria

Delta flow (as described by the user):
1. User opens Results.
2. Next to each entry there is a pencil icon: the user types a short note (max 100 characters) and saves it.
3. Next to each entry there is a trash icon: after clicking, the user is asked whether they are sure; on confirmation the entry is removed.

### Primary
- A signed-in user can add a note (max 100 characters) to one of their own results from the Results list and the note is saved.
- A signed-in user can delete one of their own results after confirming; the deleted result's answers also disappear from statistics, mastery and Hot-5, which then reflect only the remaining sessions.

### Secondary
- A user can delete several results at once.
- A user can edit the note from the result detail view, not only from the list.

### Guardrails
- A user can never delete or edit another user's result, even when they know its identifier.
- Existing results and their display keep working unchanged (preserved behavior; no data migration of existing sessions).

## Timeline

Delivery estimate: 3 weeks or less of after-hours work; no longer-timeline acknowledgment needed.

## Functional Requirements

### Notes on results
- FR-001: Signed-in user can add a note (max 100 characters) to one of their own results and save it. Priority: must-have. Change: new
  > Socrates: No counter-argument; it stands as written.

### Deleting results
- FR-002: Signed-in user can delete one of their own results after confirming a "are you sure?" prompt. Priority: must-have. Change: new
  > Socrates: Counter-argument considered: "deleting weak sessions deprives error-focused repetition of data." Resolution: kept; it is the user's choice (control over own data outweighs completeness of repetition data).
- FR-003: Signed-in user sees statistics, mastery and Hot-5 recalculated without the answers of a deleted result. Priority: must-have. Change: modified
  > Socrates: Counter-argument considered: "recalculation may change a character's mastery position after one deletion." Resolution: kept; consistency matters more than statistics based on deleted data.

### Preserved behavior
- FR-004: Signed-in user can view the results list and a single result's details as today. Priority: must-have. Change: preserved
  > Socrates: No counter-argument; it stands as written.
- FR-005: Signed-in user can complete a practice session as today. Priority: must-have. Change: preserved
  > Socrates: Counter-argument considered: "deletion changes session state; the FR does not say what happens to an unfinished session." Resolution: kept; open question recorded (see Open Questions).
- FR-006: Signed-in user can have each answer recorded during a session as today. Priority: must-have. Change: preserved
  > Socrates: Counter-argument considered: "deleting a session deletes its answers, so 'as today' is incomplete for the answers' lifecycle." Resolution: kept; recording stays as today, and removal of answers on deletion is covered by FR-003.

## User Stories

### US-01: User deletes one of their results

- **Given** a signed-in user with at least one stored result
- **When** they click the trash icon next to an entry in Results and confirm
- **Then** the entry disappears from the history, and its answers no longer appear in statistics, mastery and Hot-5

#### Acceptance Criteria
- Before anything is removed, the user is asked whether they are sure.
- Cancelling the prompt removes nothing.
- Before this change a stored result could not be deleted at all.

## Business Logic

Currently the system builds statistics, mastery and Hot-5 from all stored answers; after this change it no longer includes the answers of deleted sessions.

## Constraints & Preserved Behavior

- No data migration: existing results are untouched.
- No additional backward-compatibility guarantees were requested.
- Preserved: results list and result details, session completion, recording of each answer (FR-004..FR-006).
- Never: one user deleting or editing another user's result (see Guardrails).
- Existing-system constraints: the existing CI (lint, tests, build, smoke, e2e) must stay green; the change ships through the current manual deploy process.

## Non-Functional Requirements

- A deleted session and its answers do not reappear in any view (history, statistics, mastery, Hot-5).
- The content of a note is visible only to the user who owns the result.
- Response time of the results list and of the statistics views is not noticeably worse than before this change.

## Product framing

- Product type: No change — existing web app.
- User base / scale: No change — small.
- Timeline: hard deadline 2027-01-10; after-hours work only.

## Non-Goals

- No editing of any field of a result other than the note: the answers, score and time of a session stay immutable.
- No trash / restore of deleted sessions: deletion is permanent, with no undo and no grace period.
- No admin and no deleting of other users' results: no new roles; only the owner manages their own results.
- No change to the authorization model or sign-in: OAuth and the flat user model stay as they are.

## Open Questions

1. **Can an unfinished (not completed) session be deleted or annotated, or only completed results?** — Owner: user. Raised by the challenge to FR-005.

## Quality cross-check

All items present (Access Control, Business Logic, Timeline-cost, Non-Goals, Preserved behavior). Status: accepted. One open question carried forward (unfinished sessions).
