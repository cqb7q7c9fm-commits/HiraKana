---
date: 2026-11-29T00:00:00+01:00
researcher: Claude (Sonnet 5.5)
git_commit: d658ed500e15c0730f0172525097655ee245a0c1
branch: main
repository: HiraKana
topic: "How a finished practice session is persisted and read back, to ground an e2e test for risk #1"
tags: [research, codebase, practice, session-store, useAnswerSync, results, e2e]
status: complete
last_updated: 2026-11-29
last_updated_by: Claude (Sonnet 5.5)
---

# Research: Session result persistence (test-plan Phase 1, risk #1)

**Git Commit**: d658ed5 (main) · **Scope**: read-only, inspected files listed under Code References. No builds or tests run.

## Research Question

Ground the three items named for risk #1 in `context/foundation/test-plan.md` (Risk Response Guidance): when answers are saved and the session is closed; what happens on a failed save; where the results view reads its data. Also: what an e2e must do to avoid asserting only on the summary screen.

## Summary

- Persistence is client-driven and asynchronous: the browser creates the session at start (`sync.begin`, `usePracticeSession.ts:53`), enqueues one POST per answer (`:63-67`), and on the last "Finish" shows the summary immediately (`:85-88`) while `finalize()` drains the queue and calls `/complete` in the background. On this inspected path the summary therefore renders before the server has stored the result.
- The summary can show a locally computed score: `shownScore = result?.session.score ?? score` (`SummaryStep.tsx:39`), where `score` is derived from client state (`usePracticeSession.ts:32`). So a summary showing `X/10` does not prove the row was written — this confirms the test plan's "must challenge" assumption for this path.
- The only in-UI signal of saving is `SyncBanner`: "Saving…" / "Saved" / "Not saved" + Retry (`SyncBanner.tsx:15-29`). "Saved" is set after `/complete` returns ok (`useAnswerSync.ts:171`).
- The results history is server-rendered from the database, not from client state: `/results` calls `listResults` (`results/index.astro:19`), which selects `practice_sessions` rows with `completed_at IS NOT NULL`, newest first, limit 20 (`session-store.ts:196-206`). `/results/[id]` calls `getResult` (`[id].astro:19`, `session-store.ts:185-193`), which reads the session row and its `session_answers`.
- Score is computed on the server from stored answers, not trusted from the client: `completeSession` counts `is_correct` rows (`session-store.ts:168`) and writes `score` + `completed_at` only if `answers.length >= total`, otherwise 409 (`:164-166`; route `complete.ts:13-15`).
- Hence a reload of `/results` (or `/results/<id>`) after the summary is a true server read, and is the right oracle for the risk.

## Detailed Findings

### Write path (client → API → DB)

- Session creation: `POST /api/practice/sessions` (`sessions/index.ts:7-18`) → `createSession` inserts a row; refuses with 429 when ≥30 incomplete sessions were created by the user in the last hour (`session-store.ts:85-104`).
- Answer: `POST /api/practice/sessions/[id]/answers` → `saveAnswer`; idempotent upsert, `ON CONFLICT DO NOTHING` on `(session_id, position)`; a late answer on a completed session is a no-op returning 200 (`session-store.ts:124-149`). A DB trigger also rejects out-of-range positions and writes after completion (`20261114160000_session_answers_guards.sql:7-37`).
- Complete: `POST .../complete` → `completeSession` (above). For an already-completed session it returns the stored result (`:162`).
- Client queue: `useAnswerSync` retries each call up to 3 attempts, 400 ms apart, for network errors/5xx (`useAnswerSync.ts:22-23,48-56`); 401 sets `sessionExpired` and stops; other 4xx drop the answer and mark the session as failed (`:111-116,105-106`).

### Failure behaviour

- If creating the session, sending an answer or completing fails after retries, status becomes `failed`; the summary still renders with the local score and the banner reads "Not saved" with Retry (or "Sign in again" on 401) (`useAnswerSync.ts:81-85`, `SyncBanner.tsx:17-29`). In that state `/results` would not list the session (it has no `completed_at`).
- `retry()` on the summary re-runs `finalize()` (`usePracticeSession.ts:78-81`). The queue lives only in memory (`useAnswerSync.ts:69`): closing or reloading the tab before it drains loses unsent answers (inferred from the ref-only storage; not exercised).
- Leaving mid-session or "Change settings" abandons the session as incomplete on the server (`useAnswerSync.ts:175-185`); recorded in `context/foundation/lessons.md` as a known accepted pattern.

### Read path (what the e2e must read)

- `/results` and `/results/[id]` are in `PROTECTED_ROUTES` (`middleware.ts:5`); anonymous requests redirect to `/auth/signin`.
- List row shows date, alphabet · direction, and `score/total` (`ResultsList.astro:33-55`); detail is `ResultDetail.astro` (score + mistakes derived from `session_answers` where `is_correct = false`, `session-store.ts:77-82`). Detail was not read line-by-line for this note.
- Distinct mistake characters are deduplicated on the summary (`uniqueRomaji`, `SummaryStep.tsx:41-45`), so "wrong answers" on summary/detail are a list of unique characters, not a count; the count of wrong answers is `total − score`.

### Test-driving constraints (observed UI)

- Session length is `SESSION_LENGTH = 10` (`lib/services/session.ts:3`); `createSessionSchema` allows total 1–50 (`session-store.ts:8-12`).
- Questions are random (`Math.random`, `usePracticeSession.ts:47`) and the DOM does not mark the correct option before answering; after answering it shows "Correct"/"Incorrect" (`QuestionStep.tsx:79-81`) and sr-only `(correct answer)` / `(your answer)` text (`:69-70`). A test can therefore tally expected correct/incorrect by reading feedback after each click, without knowing the answer in advance — or can deliberately choose a known-wrong option after the first answer reveals the correct one (design choice left to planning).
- The button after an answer is "Next" or "Finish" (`QuestionStep.tsx:93`); summary heading is "Session complete" and the score paragraph is `{score}/{total}` (`SummaryStep.tsx:56-60`).
- Sign-up requires no email confirmation locally: `enable_confirmations = false` (`supabase/config.toml:209`); `scripts/smoke.mjs:76-77` already signs up via `POST /api/auth/signup` with form fields `email`, `password`. A per-test unique account avoids history pollution.

## Code References

- `src/components/hooks/usePracticeSession.ts:32,53,57-69,72-75,83-93` — score derivation, session begin, answer enqueue, finalize, summary-before-save
- `src/components/hooks/useAnswerSync.ts:22-56,87-124,157-173` — retries, drain loop, complete
- `src/components/practice/SummaryStep.tsx:39-61` — local-vs-server score fallback, banner
- `src/components/practice/SyncBanner.tsx:12-33` — Saving / Saved / Not saved
- `src/lib/services/session-store.ts:124-206` — saveAnswer, completeSession, getResult, listResults
- `src/pages/api/practice/sessions/index.ts`, `[id]/answers.ts`, `[id]/complete.ts` — API routes
- `src/pages/results/index.astro:11-26`, `src/pages/results/[id].astro:11-28` — server-side reads, 500/404 handling
- `src/middleware.ts:5,24-28` — protected routes
- `supabase/migrations/20261114120000_practice_sessions.sql`, `20261114160000_session_answers_guards.sql` — schema, RLS, trigger

## Architecture Insights

- Save is optimistic UI + background sync: the summary is not a persistence proof by design. The authoritative source is Postgres, read server-side on each `/results` request.
- Score integrity is enforced server-side (derived from answers; 409 when answers are missing), so a correct e2e assertion on `/results` checks both that the row exists (completed) and that `score/total` equals the number of "Correct" feedbacks observed.
- No Playwright/e2e config exists yet (`playwright.config.*` not found; `context/foundation/test-stack.md` not present); `/10x-e2e-setup` is the planned entry point (test-plan §4).

## Historical Context (from prior changes)

- `context/archive/2026-11-14-save-session-results/` — the change that introduced this save pipeline (contains plan.md, plan-brief.md, reviews). Not read in this pass; planning should consult it for intended failure semantics.
- `context/foundation/lessons.md` — one entry: unbounded per-user session creation (partially supported by the 30/hour cap at `session-store.ts:85`; abandoned incomplete rows are still never cleaned up — not verified beyond the code inspected).

## Related Research

None in `context/changes/`. Archived changes were not searched beyond directory names.

## Open Questions

1. Should the e2e also cover the failure path (e.g. intercept `/answers` or `/complete` to return 500 and assert "Not saved" and absence from `/results`)? The risk statement requires only the happy path; test-plan marks failure behaviour as context to ground — planning decision.
2. Mid-drain reload (closing the tab right after "Finish") loses queued answers by construction; whether to test or accept it is a product/plan decision.
3. Confirm `ResultDetail.astro` rendering of mistakes before asserting on the detail page (not read here).
4. Playwright setup (webServer via build + preview, local Supabase, seeded account vs per-test sign-up) is unresolved until `/10x-e2e-setup`.
