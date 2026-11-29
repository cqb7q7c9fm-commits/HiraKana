# Session result persistence — E2E proof (test-plan Phase 1) Implementation Plan

## Overview

Prove, in a real browser, that a finished practice session is saved to the user's account and appears in the results history with the correct good/bad answers, also after a reload. This plan was written after the work landed (decision: "record done + close"); Phase 1 is recorded as already implemented.

## Current State Analysis

- Persistence is client-driven: session created at start, one POST per answer, then `/complete`; the summary renders before the server has stored anything and falls back to a client-side score (`src/components/practice/SummaryStep.tsx:39`, `src/components/hooks/usePracticeSession.ts:83-93`).
- `/results` and `/results/[id]` are server-rendered from Postgres (`src/lib/services/session-store.ts:185-206`).
- Before this change there was no E2E layer (research: `context/changes/testing-session-result-persistence/research.md`).

## Desired End State

`npx playwright test` builds the app, starts a preview on `E2E_PORT`, signs in once, and runs three green specs that fail when saving or reading back the result breaks.

### Key Discoveries:

- The "Saved" banner is set by the queue drain before the session is closed (`src/components/hooks/useAnswerSync.ts:105`), so it is not proof of persistence; specs wait for the `/complete` response instead.
- Parallel workers share one test user, so a spec must find its row by session id, not "newest row".
- `astro preview` under Astro 7 needs `ASTRO_PREVIEW_BACKGROUND=1` to stay in the foreground.

## What We're NOT Doing

- Fixing the premature "Saved" banner (product bug, separate change).
- Testing a tab close right after Finish (expected behaviour is an open product decision).
- Wiring E2E into CI (test-plan Phase 4).
- Cleaning up test data: sessions are append-only for the user (no delete policy).

## Implementation Approach

Set up Playwright once (`/10x-e2e-setup`), then write one risk-bound seed plus two hardening specs with `/10x-e2e`, each verified by deliberately breaking the production code.

## Phase 1: Playwright setup and risk #1 specs

### Overview

Infrastructure plus the tests, already implemented.

### Changes Required:

#### 1. Playwright infrastructure

**File**: `playwright.config.ts`, `tests/e2e/auth.setup.ts`, `context/foundation/test-stack.md`, `package.json`, `.gitignore`, `.env.example`

**Intent**: Build + preview web server on `E2E_PORT`, a setup project that signs in a local test user and saves `storageState`, and a recorded `## E2E` section.

**Contract**: base URL `http://localhost:${E2E_PORT ?? 4321}`; credentials from `E2E_USERNAME`/`E2E_PASSWORD` in the gitignored `.env`.

#### 2. Specs for risk #1

**File**: `tests/e2e/seed.spec.ts`, `tests/e2e/session-result-persistence.spec.ts`, `tests/e2e/practice-helpers.ts`

**Intent**: Play a full session, wait for the server's `/complete` response, then read the result back after a reload; check score and wrong characters on the detail page; check that a forced 500 on `/complete` shows "Not saved", keeps the session out of `/results`, and that Retry persists it.

**Contract**: rows located by `a[href="/results/<id>"]`; id taken from the app's own `POST /api/practice/sessions` response.

### Success Criteria:

#### Automated Verification:

- Playwright setup is installed and configured, and the config, setup project and test-stack record exist and are committed
- The full suite passes from a cold server: `npx playwright test`
- Deliberately breaking `completeSession` (not closing the session) turns the specs red, and so does inverting the stored `is_correct`
- Lint and format pass: `npx eslint tests playwright.config.ts && npx prettier --check tests playwright.config.ts`

#### Manual Verification:

- A human reviewed `tests/e2e/seed.spec.ts` and `playwright.config.ts` before merging

---

## Testing Strategy

### Unit Tests:

- None; this change adds the E2E layer only.

### Integration Tests:

- The three E2E specs above against a local Supabase.

### Manual Testing Steps:

1. Run `npx playwright test` with local Supabase running and nothing on `E2E_PORT`.
2. Temporarily break `completeSession` and confirm the suite goes red (restore afterwards).

## References

- Related research: `context/changes/testing-session-result-persistence/research.md`
- Test plan: `context/foundation/test-plan.md` (Phase 1, risk #1)
- Commits: `88cc120` (setup), `7dd0d53` (specs)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Playwright setup and risk #1 specs

#### Automated

- [x] 1.1 Playwright setup is installed and configured, and the config, setup project and test-stack record exist and are committed — 88cc120
- [x] 1.2 The full suite passes from a cold server: `npx playwright test` — 7dd0d53
- [x] 1.3 Deliberately breaking `completeSession` (not closing the session) turns the specs red, and so does inverting the stored `is_correct` — 7dd0d53
- [x] 1.4 Lint and format pass: `npx eslint tests playwright.config.ts && npx prettier --check tests playwright.config.ts` — 7dd0d53

#### Manual

- [ ] 1.5 A human reviewed `tests/e2e/seed.spec.ts` and `playwright.config.ts` before merging
