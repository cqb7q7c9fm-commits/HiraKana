# Auth UI Cleanup — Plan Brief

> Full plan: `context/changes/auth-ui-cleanup/plan.md`
> Research: `context/changes/auth-ui-cleanup/research.md`

## What & Why

Make the sign-in, sign-up and confirm-email screens use the design tokens and shared components the dashboard and practice cleanups already established, instead of hand-built cards, palette classes and a hand-built input. Fix two entry/semantics gaps found by the audit: signed-in users still see the sign-in form, and form errors are not exposed to assistive tech.

## Starting Point

The token layer, `Card`, `Button`, `Spinner` and the `buttonVariants()` pattern exist. The auth screens have 21 hard-coded scan hits in 7 files and read no token roles; only `SubmitButton` is already clean. `ui/` has no `input`.

## Desired End State

The auth screens render from tokens and `ui/` components only (scan 21 → 0). A signed-in user opening `/auth/signin` or `/auth/signup` lands on `/dashboard`. Errors are announced, password managers get `autocomplete` hints, and a long password no longer runs under the eye icon. `/dev/kitchen-sink-auth` shows the 7-state matrix, and the check, hook and `CLAUDE.md` keep it that way.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| New token | None | `--destructive`, `--ring`, `--input`, `--muted-foreground`, `--card` already cover every role | Research |
| Heading | Plain `text-foreground`, gradient dropped | Matches the dashboard choice | Research |
| Redirect for signed-in users | `AUTH_ROUTES` in `middleware.ts` (signin, signup; not confirm-email) | One list next to `PROTECTED_ROUTES`, testable in smoke | Plan |
| Input | `ui/input` via shadcn only; native `<label>` | Avoids a new Radix dependency | Plan |
| Field icons | Keep; `pl-10 pr-10` layout classes | Same look, fixes the password overlap | Plan |
| Emoji on confirm-email | Keep | Not a contract violation; stays a cleanup | Plan |
| API routes (zod, `?error=`) and `Topbar` | Deferred | Not visual / separate views | Research |

## Scope

**In scope:** 3 auth pages, `src/components/auth/*`, `ui/input`, `middleware.ts` redirect, one smoke addition, `/dev/kitchen-sink-auth`, `check:ui` + `lint-staged` + `CLAUDE.md`.

**Out of scope:** `api/auth/*`, `Topbar.astro`, emoji replacement, `ui/label`, light theme, new tokens, new npm dependencies.

## Architecture / Approach

Contract before pixels: add `ui/input` and the mapping record, rewrite the views on `Card`/`Input`/`Button`/`buttonVariants`, then fix the entry point and semantics, then show all states in a dev-only kitchen sink, then extend the guard. The scan runs after every visual phase and must only fall; "before" screenshots make every visual difference explainable.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Baseline and library | "Before" shots, `ui/input`, `tokens.md` | Shadcn CLI adds a stray `cn` dependency or palette classes |
| 2. Views from tokens | 9 files on tokens/components, scan 21 → 0 | Input + icon + eye layout; link contrast on cosmic background |
| 3. Entry point and semantics | Redirect for signed-in users, smoke steps, aria/autocomplete | Redirect must not break signout/POST routes |
| 4. States and visual gate | `/dev/kitchen-sink-auth`, 7-state matrix, "after" shots | Loading and confirm-email variants need fixtures |
| 5. Guard | `CLEANED_VIEWS`, `lint-staged`, `CLAUDE.md` | Glob mistakes leave files unchecked |

**Prerequisites:** local Supabase (`npx supabase start`) for smoke; the uncommitted hot-5/mastery changes in the tree do not touch auth files.
**Estimated effort:** ~2-3 sessions across 5 phases.

## Open Risks & Assumptions

- Link colour moves from purple-300 to `--primary`; contrast on the cosmic background is checked manually in Phase 2.
- The pending (loading) cell cannot be shown by submitting (full-page POST); the kitchen sink uses a disabled `Button` + `Spinner` fixture.
- Assumes `shadcn add input` emits a file needing only role-token fixes.

## Success Criteria (Summary)

- Auth screens look like the rest of the app and use only tokens and `ui/` components; scan returns 0.
- Signed-in users no longer see the sign-in/sign-up forms; errors are announced to screen readers.
- Kitchen sink, check, hook and rule are in place so the next auth page inherits the contract.
