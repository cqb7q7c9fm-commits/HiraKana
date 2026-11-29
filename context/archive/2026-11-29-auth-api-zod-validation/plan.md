# Auth API Zod Validation Implementation Plan

## Overview

Validate the sign-in and sign-up form posts with zod on the server, and replace the free-text `?error=` message with a closed set of error codes that the auth pages map to fixed copy. This closes the two deferred items from `auth-ui-cleanup` (research charge D1, review finding F6): `form.get(...) as string` with no validation, and attacker-controllable text rendered in an announced alert. No visual restyle, no change to the Supabase flow, no new dependency (`zod` is already in `package.json:38`).

## Current State Analysis

- `src/pages/api/auth/signin.ts:6-7` and `signup.ts:6-7` cast `form.get("email") as string` and `form.get("password") as string`; a missing field reaches Supabase as `null`. `CLAUDE.md` requires zod on API routes and `export const prerender = false`; none of the three auth routes (`signin`, `signup`, `signout`) exports it.
- Errors are redirects: `signin.ts:11,16` and `signup.ts:11,16` send `?error=<encodeURIComponent(error.message)>` where `message` is Supabase's text (or "Supabase is not configured"). `signin.astro:7,20` and `signup.astro:7,20` pass `Astro.url.searchParams.get("error")` straight to the form, and `ServerError.tsx` renders it in a `role="alert"` paragraph. React escapes it (no XSS), but any link can show arbitrary, unbounded text on the trusted domain.
- `SignUpForm` posts `confirmPassword` (`SignUpForm.tsx` field `name="confirmPassword"`); the server ignores it. Client rules live in the forms: `MIN_PASSWORD_LENGTH = 6` (`SignUpForm.tsx:8`) and the email pattern `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` (`SignInForm.tsx:22`, `SignUpForm.tsx:27`). Supabase local config has `minimum_password_length = 6` (`supabase/config.toml:175`).
- Existing zod pattern: `src/lib/services/session-store.ts:2,8-16` (`z.object` + `safeParse` in the route, `json({ error }, 400)`); `src/lib/http.ts` helpers are JSON-oriented (`json`, `readJson`, `withErrors`), so the auth routes need a redirect-oriented error path instead.
- `scripts/smoke.mjs` already drives the auth routes: signup (`:75-79`, `:255`), wrong password expects `location: "/auth/signin?error="` as a prefix (`:81-84`), and the runner checks `location` with `startsWith`, status, and an optional `body` predicate on parsed JSON (`:296-298`). It has no way to assert on HTML text.
- `context/foundation/lessons.md` has one rule (per-user resource creation caps); it does not apply here.

## Desired End State

Posting invalid data to `/api/auth/signin` or `/api/auth/signup` (no JS, or before hydration) redirects back to the form with a short error code (`?error=invalid_email`, `password_too_short`, `passwords_mismatch`, `invalid_credentials`, `user_already_exists`, …) and the page shows a fixed message for it. An unknown or free-text `?error=` value shows a generic message and the injected text never appears in the HTML. Unknown Supabase failures are logged server-side with `console.error` and shown as a generic message. The server enforces the same email pattern and minimum password length as the client, and checks `confirmPassword` on sign-up. All three auth routes export `prerender = false`. Smoke covers the new redirects and proves that arbitrary `?error=` text is not rendered.

### Key Discoveries:

- Smoke compares `location` with `startsWith`, so `?error=invalid_credentials` still satisfies the existing wrong-password step (`scripts/smoke.mjs:81-84`, `:297`).
- Zod issue messages can carry the error code themselves, so the route maps `parsed.error.issues[0].message` to a code without a second lookup table.
- Both smoke signup calls (`scripts/smoke.mjs:75-76`, `:255`) post only `email` and `password`; they must add `confirmPassword` once the server checks it.
- Supabase `AuthError` exposes `error.code` (for example `invalid_credentials`, `user_already_exists`, `weak_password`, `email_not_confirmed`, `over_request_rate_limit`); the exact values must be confirmed against the local Supabase in Phase 2 (the smoke steps do that).
- `ServerError` is rendered inside the `client:load` form island with the SSR value (`signin.astro:20`), so SSR HTML contains the message; that is where the smoke text check looks.

## What We're NOT Doing

- No change to `src/pages/api/practice/*` or to `src/lib/http.ts` (JSON helpers stay as they are).
- No rate limiting, CAPTCHA, lockout or enumeration hardening beyond fixed copy; "account already exists" is shown as today (the old text said "User already registered").
- No zod in the client bundle; the forms keep hand-written validation, they only import shared constants (`MIN_PASSWORD_LENGTH`, email pattern). Zod stays server-only.
- No changes to the visual design of the forms or to `ServerError.tsx`.
- No new npm dependency and no Supabase config change.
- No migration of existing bookmarked `?error=<text>` links; they show the generic message.

## Implementation Approach

Server and page change together as one contract (`?error=<code>`), so phases 2 and 3 are one deploy unit: do not push between them (after phase 2 alone, pages would show raw codes). Phase 1 only adds the shared module and moves the client constants; it changes no behaviour. Schemas live in one module so the routes, the pages and the forms read the same limits. The email check uses the same regular expression as the client (not `z.email()`, which is stricter) so the server never rejects an address the form accepted. The server trims the email, which the client does not do today.

## Phase 1: Shared auth module

### Overview

Create the single source for validation rules, error codes and their messages; point the forms at the shared constants.

### Changes Required:

#### 1. Auth module

**File**: `src/lib/auth.ts`

**Intent**: One module for the sign-in and sign-up schemas, the closed set of error codes, their fixed copy, and the mapping from a Supabase error to a code.

**Contract**:
- Exports `MIN_PASSWORD_LENGTH = 6`, `EMAIL_PATTERN` (the existing regex), `signInSchema` and `signUpSchema` (zod). Sign-in: trimmed email matching `EMAIL_PATTERN`, password non-empty, max 128. Sign-up: same email, password `MIN_PASSWORD_LENGTH`..72, `confirmPassword` equal to `password` (`refine`). Each rule's message is the error code (`invalid_email`, `password_required`, `password_too_short`, `passwords_mismatch`); a missing field or any other failure falls back to `invalid_input`.
- Exports `AUTH_ERROR_CODES` (closed list: `invalid_input`, `invalid_email`, `password_required`, `password_too_short`, `passwords_mismatch`, `invalid_credentials`, `email_not_confirmed`, `user_already_exists`, `weak_password`, `rate_limited`, `not_configured`, `unknown`) and the type `AuthErrorCode`.
- `authErrorCode(parsedError)` returns the first issue's code or `invalid_input`; `mapSupabaseError(error)` maps `error.code` to a code and returns `unknown` otherwise.
- `authErrorMessage(value: string | null)` returns the fixed copy for a known code, a generic "Something went wrong. Try again." for any other non-empty value, and `null` for no value. Copy must not interpolate the input.
- Server-only imports are fine (`zod`), but nothing here may import `astro:env/server`; the forms import only the constants from this file.

#### 2. Forms use the shared constants

**File**: `src/components/auth/SignInForm.tsx`, `src/components/auth/SignUpForm.tsx`

**Intent**: Remove the duplicated email regex and `MIN_PASSWORD_LENGTH` so client and server read the same values.

**Contract**: Import `EMAIL_PATTERN` and `MIN_PASSWORD_LENGTH` from `@/lib/auth`; validation logic and messages unchanged. Importing the module must not pull zod into the client bundle: if the bundler cannot tree-shake the schemas out of the island, move the two constants to `src/lib/auth-constants.ts` and re-export them from `auth.ts`.

### Success Criteria:

#### Automated Verification:

- `src/lib/auth.ts` exports `signInSchema`, `signUpSchema`, `AUTH_ERROR_CODES`, `mapSupabaseError`, `authErrorMessage`: `grep -c "export" src/lib/auth.ts`
- The forms import the shared constants and no longer define them: `grep -n "MIN_PASSWORD_LENGTH =\|\\^\\[\\^" src/components/auth/*.tsx` returns nothing
- No `zod` in the client chunks of the auth forms: `grep -rl "zod" dist/client` returns no auth chunk
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- Sign-up still shows "N more characters needed" and the same field errors; sign-in empty submit still shows the same field errors

**Implementation Note**: After automated verification passes, pause for manual confirmation before Phase 2.

---

## Phase 2: API routes

### Overview

Validate with the schemas, redirect with codes, and cover it in smoke. Do not push before Phase 3.

### Changes Required:

#### 1. Sign-in and sign-up routes

**File**: `src/pages/api/auth/signin.ts`, `src/pages/api/auth/signup.ts`

**Intent**: Replace the `as string` casts with `safeParse` and send every failure back to the form as an error code.

**Contract**: `export const prerender = false`. Build the input from `formData()` (`email`, `password`, and `confirmPassword` for sign-up); on `safeParse` failure redirect to `/auth/signin?error=<code>` or `/auth/signup?error=<code>` using `authErrorCode`. Supabase not configured → `not_configured`. A Supabase `error` → `mapSupabaseError`; for `unknown` log it with `console.error` (same disable-comment style as `src/lib/http.ts:36`). Use the parsed (trimmed) values for Supabase. Success redirects unchanged (`/` for sign-in, `/auth/confirm-email` for sign-up). A shared helper `authErrorRedirect(context, page, code)` in `src/lib/auth.ts` may build the redirect URL to keep the two routes identical.

#### 2. Sign-out route

**File**: `src/pages/api/auth/signout.ts`

**Intent**: Meet the API-route rule from `CLAUDE.md`.

**Contract**: add `export const prerender = false`; behaviour unchanged.

#### 3. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Prove the new redirects and keep the existing flow green with the new sign-up contract.

**Contract**: Add `confirmPassword: password` to the sign-up form posts (`signup creates account`, `user B signup creates account`). New steps, anonymous, each `status: 302` with the exact `location` shown (the runner uses `startsWith`): sign-in with empty email → `/auth/signin?error=invalid_email`; sign-in with a valid email and no password → `/auth/signin?error=password_required`; wrong password → `/auth/signin?error=invalid_credentials` (replaces the `?error=` prefix expectation); sign-up with a 3-character password → `/auth/signup?error=password_too_short`; sign-up with mismatching `confirmPassword` → `/auth/signup?error=passwords_mismatch`; sign-up again with the already-registered email → `/auth/signup?error=user_already_exists`. If the local Supabase returns a different `code` for the duplicate or wrong-password case, adjust `mapSupabaseError` (not the step) and record the observed code in a comment.

### Success Criteria:

#### Automated Verification:

- No casts left and `prerender` present: `grep -c "as string" src/pages/api/auth/*.ts` is `0` for every file, `grep -L "prerender = false" src/pages/api/auth/*.ts` returns nothing
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`
- `npm run smoke` passes against a production preview with the new steps and the updated sign-up posts

#### Manual Verification:

- With JavaScript disabled, submitting an empty sign-in form lands on `/auth/signin?error=invalid_email` (the page copy is fixed in Phase 3)
- A real sign-up with a new e-mail still reaches `/auth/confirm-email` and signing in still reaches `/`

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: Pages and rule

### Overview

Render fixed copy from the code on the two pages, prove that injected text is not rendered, and document the contract.

### Changes Required:

#### 1. Pages

**File**: `src/pages/auth/signin.astro`, `src/pages/auth/signup.astro`

**Intent**: Stop passing the raw query string to the form; pass the fixed message for the code.

**Contract**: `const error = authErrorMessage(Astro.url.searchParams.get("error"))`; `SignInForm`/`SignUpForm` still take `serverError={error}` (a string or `null`). No change to the form components or markup.

#### 2. Smoke HTML check

**File**: `scripts/smoke.mjs`

**Intent**: Assert on rendered text, which the runner cannot do today.

**Contract**: `request()` also returns the response `text`; the runner supports an optional `expected.text` predicate next to `body`. Steps (anonymous GET): `/auth/signin?error=invalid_credentials` renders the fixed credentials copy; `/auth/signin?error=<script>alert(1)</script>Call%20555-0100` returns 200, does not contain `555-0100` and contains the generic copy; same pair for `/auth/signup`.

#### 3. Rule

**File**: `CLAUDE.md`

**Intent**: Keep the next agent on the contract.

**Contract**: One sentence in "Auth flow": auth API routes redirect with an error code from `src/lib/auth.ts` (`?error=<code>`), pages render only fixed copy from `authErrorMessage`; never put `error.message` or user input in the URL or the alert. Outside any `10x-cli` managed block.

### Success Criteria:

#### Automated Verification:

- Pages no longer pass the raw param: `grep -n 'searchParams.get("error")' src/pages/auth/*.astro` shows it only inside `authErrorMessage(...)`
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`
- `npm run smoke` passes with the new HTML steps, including the injected-text steps, against a production preview
- `npm run check:ui` still passes: `npm run check:ui`

#### Manual Verification:

- A wrong password shows "Invalid email or password" style fixed copy (no Supabase text); an existing e-mail on sign-up and a too-short password show their fixed messages
- Opening `/auth/signin?error=anything-you-like` shows only the generic message
- `CLAUDE.md` names the `?error=<code>` contract

**Implementation Note**: After this phase, run `/10x-impl-review auth-api-zod-validation`; review findings are fixed or deferred with a reason.

**Commit note**: the phase 3 code (pages, smoke, `CLAUDE.md`) was staged for its own commit but was swept into `0471a58` (`docs(testing-session-result-persistence)…`), committed by a parallel session that ran `git commit` with a shared index. Progress rows for phase 3 therefore carry `0471a58`; `78bec7c` only closes the Progress checkboxes.

---

## Testing Strategy

### Unit Tests:

- None: the repo has no unit-test runner; the dependency-free smoke script is the test layer (`CLAUDE.md`).

### Integration Tests:

- `npm run smoke`: invalid sign-in/sign-up posts redirect with exact codes; wrong password and duplicate e-mail map to `invalid_credentials` and `user_already_exists`; page HTML shows fixed copy and never reflects arbitrary `?error=` text.

### Manual Testing Steps:

1. Disable JS, submit empty and invalid forms on both pages; confirm the redirect code and message.
2. Register a new account, sign out, sign in; confirm the happy path.
3. Open `/auth/signin?error=<script>x</script>Call 555` and confirm only the generic copy.

## Performance Considerations

None: one `safeParse` per auth POST; the pages call a pure function. Confirming that zod stays out of the client bundle is a Phase 1 check.

## Migration Notes

The `?error=` contract changes from free text to codes. Old bookmarked links with text show the generic message. Phases 2 and 3 ship together.

## References

- Deferred from: `context/archive/2026-11-15-auth-ui-cleanup/research.md` (D1), `context/archive/2026-11-15-auth-ui-cleanup/reviews/impl-review.md` (F6)
- Zod pattern: `src/lib/services/session-store.ts:8-16`, `src/pages/api/practice/sessions/index.ts:11-12`
- Smoke runner: `scripts/smoke.mjs:27-47,293-302`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Shared auth module

#### Automated

- [x] 1.1 `src/lib/auth.ts` exports the schemas, error codes, `mapSupabaseError` and `authErrorMessage` — f01d215
- [x] 1.2 The forms import the shared constants and no longer define them — f01d215
- [x] 1.3 No zod in the client chunks of the auth forms — f01d215
- [x] 1.4 Linting, types and build pass (`npm run lint`, `npx astro check`, `npm run build`) — f01d215

#### Manual

- [x] 1.5 Sign-up hint and field errors, and sign-in field errors, behave as before — f01d215

### Phase 2: API routes

#### Automated

- [x] 2.1 No `as string` casts left and `prerender = false` present in all three auth routes — c8b81ce
- [x] 2.2 Linting, types and build pass (`npm run lint`, `npx astro check`, `npm run build`) — c8b81ce
- [x] 2.3 `npm run smoke` passes with the new redirect steps and updated sign-up posts — c8b81ce

#### Manual

- [x] 2.4 With JavaScript disabled, an empty sign-in submit lands on `/auth/signin?error=invalid_email` — c8b81ce
- [x] 2.5 A real sign-up reaches `/auth/confirm-email` and signing in still reaches `/` — c8b81ce

### Phase 3: Pages and rule

#### Automated

- [x] 3.1 The pages only read `?error=` through `authErrorMessage` — 0471a58
- [x] 3.2 Linting, types and build pass (`npm run lint`, `npx astro check`, `npm run build`) — 0471a58
- [x] 3.3 `npm run smoke` passes with the HTML steps, including the injected-text steps — 0471a58
- [x] 3.4 `npm run check:ui` passes — 0471a58

#### Manual

- [x] 3.5 Wrong password, existing e-mail and short password show their fixed messages without Supabase text — 0471a58
- [x] 3.6 `/auth/signin?error=anything-you-like` shows only the generic message — 0471a58
- [x] 3.7 `CLAUDE.md` names the `?error=<code>` contract — 0471a58
