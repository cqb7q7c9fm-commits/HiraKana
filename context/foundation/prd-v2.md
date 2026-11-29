---
project: "HiraKana"
version: 2
status: draft
created: 2026-11-29
context_type: brownfield
product_type: web-app
target_scale:
  users: small
  qps: # TODO: target_scale.qps — see Open Questions
  data_volume: # TODO: target_scale.data_volume — see Open Questions
timeline_budget:
  delivery_weeks: 3
  hard_deadline: 2027-01-10
  after_hours_only: true
---

## Current System Overview

- **Purpose:** HiraKana is a web app for learning hiragana and katakana by recognition (character <-> Latin transcription).
- **Key architecture:** server-rendered web app with interactive islands, deployed to a serverless edge platform.
- **Tech stack (as it exists):** Astro SSR with React islands, Tailwind, Supabase (auth, Postgres with row-level security), deployed to Cloudflare Workers.
- **Current user base:** adult self-learner, beginner in Japanese, signed in via OAuth; flat user model, each user sees only their own results; small scale.
- **Core functionality:** practice sessions with stored results, results history (`/results`, `/results/[id]`), Hot-5, mastery view, error-weighted repetition.
- **Session API today:** create session, record answers, complete session (the only update), read one result, list results. No delete and no edit of a stored result; the database has no delete policy on sessions (delete is denied).

## Problem Statement & Motivation

A stored practice result can only be created and read; once saved it cannot be removed or annotated.

Moments of pain named by the user: keeping the history tidy, getting rid of an accidental or failed session, and having control over one's own data (privacy).

Change category: significant feature (new capability inside the existing results module).

# TODO: why this change is needed now (trigger) and the current workaround and its cost — see Open Questions

## User & Persona

Primary: the existing user — adult self-learner, beginner in Japanese, who reviews their own results history. Their experience of the Results view changes: entries become removable and annotatable.

## Success Criteria

### Primary
- A signed-in user can add a note (max 100 characters) to one of their own results from the Results list and the note is saved.
- A signed-in user can delete one of their own results after confirming; the deleted result's answers also disappear from statistics, mastery and Hot-5, which then reflect only the remaining sessions.

### Secondary
- A user can delete several results at once.
- A user can edit the note from the result detail view, not only from the list.

### Guardrails
- A user can never delete or edit another user's result, even when they know its identifier.
- Existing results and their display keep working unchanged; existing results need no conversion.

## User Stories

### US-01: User deletes one of their results

Delta flow as described by the user: (1) the user opens Results; (2) next to each entry there is a pencil icon: the user types a short note (max 100 characters) and saves it; (3) next to each entry there is a trash icon: after clicking, the user is asked whether they are sure, and on confirmation the entry is removed.

- **Given** a signed-in user with at least one stored result
- **When** they click the trash icon next to an entry in Results and confirm
- **Then** the entry disappears from the history, and its answers no longer appear in statistics, mastery and Hot-5

#### Acceptance Criteria
- Before anything is removed, the user is asked whether they are sure.
- Cancelling the prompt removes nothing.
- Before this change a stored result could not be deleted at all.

## Scope of Change

### Notes on results
- [new] FR-001: Signed-in user can add a note (max 100 characters) to one of their own results and save it. Priority: must-have.
  > Socrates: No counter-argument; it stands as written.

### Deleting results
- [new] FR-002: Signed-in user can delete one of their own results after confirming a "are you sure?" prompt. Priority: must-have.
  > Socrates: Counter-argument considered: "deleting weak sessions deprives error-focused repetition of data." Resolution: kept; it is the user's choice (control over own data outweighs completeness of repetition data).
- [modified] FR-003: Signed-in user sees statistics, mastery and Hot-5 recalculated without the answers of a deleted result. Priority: must-have. Was: built from all stored answers; now: deleted sessions' answers are excluded.
  > Socrates: Counter-argument considered: "recalculation may change a character's mastery position after one deletion." Resolution: kept; consistency matters more than statistics based on deleted data.

### Preserved behavior
- [preserved] FR-004: Signed-in user can view the results list and a single result's details as today. Priority: must-have.
  > Socrates: No counter-argument; it stands as written.
- [preserved] FR-005: Signed-in user can complete a practice session as today. Priority: must-have.
  > Socrates: Counter-argument considered: "deletion changes session state; the FR does not say what happens to an unfinished session." Resolution: kept; open question recorded (see Open Questions).
- [preserved] FR-006: Signed-in user can have each answer recorded during a session as today. Priority: must-have.
  > Socrates: Counter-argument considered: "deleting a session deletes its answers, so 'as today' is incomplete for the answers' lifecycle." Resolution: kept; recording stays as today, and removal of answers on deletion is covered by FR-003.

No capability is removed by this change.

## Constraints & Compatibility

- **Backward compatibility:** no additional guarantees were requested.
- **Existing data:** existing results need no conversion; they stay untouched.
- **Existing integrations:** none named.
- **Preserved behavior:** results list and result details, session completion, recording of each answer (FR-004..FR-006).
- **Must never happen:** one user deleting or editing another user's result.

### Non-functional requirements (externally observable)
- A deleted session and its answers do not reappear in any view (history, statistics, mastery, Hot-5).
- The content of a note is visible only to the user who owns the result.
- Response time of the results list and of the statistics views is not noticeably worse than before this change.

## Business Logic Changes

Currently the system builds statistics, mastery and Hot-5 from all stored answers; after this change it no longer includes the answers of deleted sessions.

## Access Control Changes

Current model: OAuth sign-in; flat user model, no roles; each user sees only their own results.

Change: no new roles and no change to who is a user. The owner of a session gains the ability to delete it and to add a note to it; nobody can delete or edit another user's session. No other changes planned — current model preserved.

## Non-Goals

- No editing of any field of a result other than the note: the answers, score and time of a session stay immutable.
- No trash / restore of deleted sessions: deletion is permanent, with no undo and no grace period.
- No admin and no deleting of other users' results: no new roles; only the owner manages their own results.
- No change to the authorization model or sign-in: OAuth and the flat user model stay as they are.

## Open Questions

1. **Can an unfinished (not completed) session be deleted or annotated, or only completed results?** — Owner: user. Raised by the challenge to FR-005.
2. **Why is this change needed now, and what is the current workaround and its cost?** — Owner: user. Block: no. Not captured during shaping.
3. **What is the target_scale.qps ballpark?** — Owner: user. Not captured during shaping.
4. **What is the target_scale.data_volume ballpark?** — Owner: user. Not captured during shaping.
