# Auth UI Cleanup Implementation Plan

## Overview

Make the auth screens (`/auth/signin`, `/auth/signup`, `/auth/confirm-email` and `src/components/auth/*`) read the design tokens and shared components that already exist instead of palette classes and hand-built primitives. Add one shared component (`ui/input`), send signed-in users away from the sign-in/sign-up pages, give form errors accessible semantics, and leave a kitchen sink, the extended pre-commit check and the rule so the screens do not regress. One view family plus no token changes; no restyle, no change to the auth API.

## Current State Analysis

- Contract variant: existing design system, extended (`dashboard-ui-cleanup`, `practice-ui-cleanup`). Values live in `src/styles/global.css:11-31` (dark-only, cosmic); `--destructive`, `--ring`, `--input`, `--muted-foreground`, `--card`, `--border` already exist. No new token is needed (`research.md`).
- 21 hard-coded scan hits in 7 files (3 pages x 4, `FormField` 5, `ServerError` 1, `PasswordToggle` 1, `SignUpForm` 1); `SignInForm` and `SubmitButton` have 0. Token-role classes used on these files: 0.
- Pages hand-build the card (`signin.astro:10`, `signup.astro:10`, `confirm-email.astro:23`) and a gradient heading; links are `text-purple-300` (`:17`, `:29`).
- `FormField.tsx:5-6,42-55` hand-builds the input (`focus:outline-none`, palette ring, no `pr-*`, so long passwords run under the eye button) and the label (`:37`); `PasswordToggle.tsx:10-19` is a hand-built icon button with no focus style.
- `SubmitButton.tsx:12-30` already uses `Button` + `Spinner`.
- `src/middleware.ts:5,20-25` guards `PROTECTED_ROUTES` only; `/auth/*` is not redirected for signed-in users.
- Error semantics absent: no `aria-invalid`, `aria-describedby`, `role="alert"` (`FormField.tsx:42-60`, `ServerError.tsx:11`), no `autoComplete` (`SignInForm.tsx:44-78`, `SignUpForm.tsx:67-125`).
- No auth kitchen sink in `src/pages/dev/`; `scripts/smoke.mjs:70-85` exercises the API routes only, never GETs the auth pages.
- `ui/` has `badge`, `button`, `card`, `choice-button`, `spinner`; no `input`, no `label`. `package.json` has one Radix package, `@radix-ui/react-slot` (`package.json:23`).

## Desired End State

The auth screens render from tokens and `ui/` components only: a `Card` surface, plain `text-foreground` heading, muted secondary text, `link`-variant anchors, a token-based `Input`, a ghost icon `Button` for the password toggle and a `destructive` server error. Hard-coded scan on the 9 auth view files plus `ui/input.tsx` and `kitchen-sink-auth.astro` returns 0 (from 21). Field errors and the server error are exposed to assistive tech. A signed-in user opening `/auth/signin` or `/auth/signup` lands on `/dashboard`; `/auth/confirm-email` stays reachable. `/dev/kitchen-sink-auth` shows the 7-state matrix; `CLEANED_VIEWS`, `lint-staged` and `CLAUDE.md` cover the cleaned files.

### Key Discoveries:

- No new token: contrast with `practice-ui-cleanup` (`--success`) and `mastery-ui-cleanup` (`--warning`). Phase 1 only records the literal → role mapping in `tokens.md`.
- Dashboard already set the vocabulary: `Card className="w-full max-w-sm … backdrop-blur-xl"` and `buttonVariants()` on `<a>` in Astro (`src/pages/dashboard.astro:8-9,14-24`); `Button asChild` does not work from Astro (`CLAUDE.md`).
- `FormField` takes `error`, `hint` and `endContent` as props, so the kitchen sink can render field-error and hint states without submitting a form.
- The sign-in/sign-up forms are native `POST` + redirect (`SignInForm.tsx:43`); the pending state from `useFormStatus` shows only until navigation, so the loading cell is shown in the kitchen sink with a pending-looking `Button` (disabled + `Spinner`), not by submitting.
- `confirm-email` branches on `import.meta.env.DEV` (`confirm-email.astro:4-18`); production only ever renders "Check your email", so the kitchen sink must render both content variants from fixtures.
- `dark:` variants in shadcn files are inert (`<html>` never gets `dark`); do not copy them into new code.

## What We're NOT Doing

- No change to `src/pages/api/auth/*.ts` (no zod, no change to the `?error=` redirect contract); deferred (D1).
- No `Topbar.astro` cleanup (home page, own change; D2).
- Emoji on `confirm-email` stay (D3, user decision).
- No `ui/label` and no `@radix-ui/react-label`: the label stays a native `<label>` with token classes (user decision).
- No removal of the leading field icons; the layout stays, only paddings are fixed.
- No `shadcn init`, no second palette, no light theme, no new token.
- No Playwright added to the repo; screenshots use a throwaway setup outside it.
- No CI change beyond one smoke case.

## Implementation Approach

Contract before pixels: library, then view, then entry point and semantics, then states, then guard. The hard-coded scan is re-run after every visual phase and must only fall. "Before" screenshots are taken before the view changes so every visual difference can be explained; no "after" is accepted without that. Phases 2 and 3 both touch `FormField.tsx`; Phase 3 builds on the Phase 2 markup. `middleware.ts` is touched only in Phase 3.

## Phase 1: Baseline and library

### Overview

Save "before" screenshots, record the literal → role mapping and add `ui/input`.

### Changes Required:

#### 1. Input component

**File**: `src/components/ui/input.tsx`

**Intent**: One token-based text input, added with the stack's path, replacing the hand-built input in `FormField`.

**Contract**: Run `npx shadcn@latest add input`, then check the new file imports `cn` from `@/lib/utils` and that `package.json`/`package-lock.json` gained no dependency (the CLI has generated a stray `cn` before). Exports `Input` (accepts `className` and native input props). Uses `border-input`, `focus-visible:ring-ring/50 focus-visible:ring-3` (not `ring-[3px]`), `aria-invalid:border-destructive aria-invalid:ring-destructive/20`. If the generated file contains palette classes, hex or arbitrary values, replace them with role tokens; leave `dark:` variants out.

#### 2. Mapping record

**File**: `context/changes/auth-ui-cleanup/tokens.md`

**Intent**: Persist the literal → role mapping so the next session does not re-invent it. No token values change.

**Contract**: Table: `border-white/10 bg-white/10 text-white backdrop-blur-xl` card → `Card` (`--card` is the same value); gradient `from-blue-200 to-purple-200` heading → `text-foreground`; `text-blue-100/60|80|50` → `text-muted-foreground`; `text-purple-300 hover:underline` link → `buttonVariants({ variant: "link" })` (`text-primary`); `bg-white/10 border-white/20 focus:ring-purple-400` input → `Input` (`border-input`, `ring-ring`); `border-red-400/60 focus:ring-red-400` → `aria-invalid` (`border-destructive`, `ring-destructive/20`); `text-red-300` → `text-destructive`; `border-red-500/30 bg-red-900/30 text-red-300` → `border-destructive/30 bg-destructive/10 text-destructive`; `text-white/40` icon → `text-muted-foreground`. Name the accepted shade shifts (purple-300 link text becomes `--primary` purple-600-ish, which is darker; contrast checked in Phase 2).

#### 3. Baseline screenshots

**File**: `context/changes/auth-ui-cleanup/screens/`

**Intent**: Capture the current look before any change.

**Contract**: `auth-<signin|signup|confirm-email>-before-<desktop|mobile>.png` at 1280 px and 390 px (6 files), against `npm run dev` with a throwaway Playwright setup outside the repo. `signin`/`signup` also capture one field-error state (submit empty) so the error before/after is comparable.

### Success Criteria:

#### Automated Verification:

- `src/components/ui/input.tsx` exists and exports `Input`; `git diff --stat package.json package-lock.json` shows no new dependency (expected: none)
- Hard-coded scan on `src/components/ui/input.tsx` returns 0 lines: `node scripts/check-hardcoded-ui.mjs src/components/ui/input.tsx`
- Linting and types pass: `npm run lint` and `npx astro check`
- 6 baseline files exist: `ls context/changes/auth-ui-cleanup/screens/auth-*-before-*.png | wc -l` prints `6` (field-error shots may be extra files)
- `tokens.md` exists in the change folder

#### Manual Verification:

- Baseline screenshots show signin, signup, confirm-email at both widths, plus a field error on signin

**Implementation Note**: After automated verification passes, pause for manual confirmation before Phase 2.

**Gate note (1.3)**: `npm run lint` failed on a prettier error in `src/components/results/ResultsList.astro:47`, a file owned by `results-index-ui-cleanup` and untouched here. Accepted by the user for this phase: lint was clean on every file of this change (`eslint src/components/ui/input.tsx`), `astro check` reported 0 errors. Re-run full `npm run lint` in later phases; it must be green by Phase 5.

---

## Phase 2: Views from tokens and components

### Overview

Rewrite the three pages and the auth components from tokens, `Card`, `Input`, `Button` and `buttonVariants`. No change to forms' behaviour, validation, routes or copy.

### Changes Required:

#### 1. Pages

**File**: `src/pages/auth/signin.astro`, `src/pages/auth/signup.astro`, `src/pages/auth/confirm-email.astro`

**Intent**: Replace the hand-built card and gradient heading with `Card` and a plain `text-foreground` heading; secondary text `text-muted-foreground`; links via `buttonVariants({ variant: "link" })` on `<a>` (`class:list`).

**Contract**: Mirror `dashboard.astro:14-24`: `<Card className="w-full max-w-sm backdrop-blur-xl">` with `CardHeader`/`CardTitle` (the `<h1>`) and `CardContent`; `confirm-email` keeps `text-center`, the emoji and both DEV/production copy variants. Keep `bg-cosmic` wrapper, `serverError` prop and `client:load`. No palette names, arbitrary values or hex.

#### 2. Form field

**File**: `src/components/auth/FormField.tsx`

**Intent**: Use `Input` instead of the hand-built input, keep the leading icon and the `endContent` slot, and fix the long-password overlap.

**Contract**: Same props. `<Input … className="pl-10 pr-10">` (layout classes only; colour, border and focus ring come from `Input`); error style via `aria-invalid` (set in Phase 3), message `text-destructive`; label stays a native `<label>` with `text-muted-foreground`; icon span `text-muted-foreground`. `cn` import stays only if still used.

#### 3. Password toggle

**File**: `src/components/auth/PasswordToggle.tsx`

**Intent**: Replace the hand-built icon button with the shared `Button` so it gets a token-driven focus ring and hover.

**Contract**: `<Button type="button" variant="ghost" size="icon" …>` with the same `aria-label` and positioning classes (`absolute top-1/2 right-3 -translate-y-1/2`); the size is reduced through layout classes only (e.g. `size-7`), icon colour `text-muted-foreground`. Keep the same `visible`/`onToggle` props.

#### 4. Server error and hint

**File**: `src/components/auth/ServerError.tsx`, `src/components/auth/SignUpForm.tsx`

**Intent**: Move the server error surface and the password hint onto role tokens.

**Contract**: `ServerError`: `border-destructive/30 bg-destructive/10 text-destructive`; `SignUpForm.tsx:59` hint `text-muted-foreground`. No change to copy.

### Success Criteria:

#### Automated Verification:

- Hard-coded scan returns 0 on the 9 files: `node scripts/check-hardcoded-ui.mjs src/pages/auth/signin.astro src/pages/auth/signup.astro src/pages/auth/confirm-email.astro src/components/auth/FormField.tsx src/components/auth/PasswordToggle.tsx src/components/auth/ServerError.tsx src/components/auth/SignInForm.tsx src/components/auth/SignUpForm.tsx src/components/auth/SubmitButton.tsx`
- `signin.astro`, `signup.astro` and `confirm-email.astro` import `@/components/ui/card`; `FormField.tsx` imports `@/components/ui/input`; `PasswordToggle.tsx` imports `@/components/ui/button`
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- Desktop and 390 px screenshots (after) of signin, signup, confirm-email; every visual difference from the baseline is explained (heading gradient dropped, link colour, input surface); no "after" is accepted without that
- A long password (30+ characters) no longer runs under the eye icon
- Tab order: email → password → eye → submit → link; the eye button shows the focus ring
- Link and muted-text contrast is acceptable on the cosmic background

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: Entry point and error semantics

### Overview

Fix the "accidental architecture" charges: signed-in users on auth pages (C3) and invisible errors (C4).

### Changes Required:

#### 1. Redirect signed-in users

**File**: `src/middleware.ts`

**Intent**: Send an authenticated user who opens the sign-in or sign-up page to `/dashboard`, in the same place where unauthenticated users are sent away from protected routes.

**Contract**: New constant `AUTH_ROUTES = ["/auth/signin", "/auth/signup"]` next to `PROTECTED_ROUTES`; exact match on `pathname`; when `context.locals.user` is set, `return context.redirect("/dashboard")`. `/auth/confirm-email` and `/api/auth/*` are not listed (signout and the POST handlers must keep working). The existing protected-route branch is unchanged.

#### 2. Smoke coverage

**File**: `scripts/smoke.mjs`

**Intent**: Prove the new entry behaviour and that the auth pages render, which CI never exercised.

**Contract**: Add three steps to `steps`: anonymous `GET /auth/signin` and `/auth/signup` return `200` (before "signup creates account"); signed-in `GET /auth/signin` returns `302` with `location: "/dashboard"` (right after "signin accepts correct password"). Follow the existing `[name, fn, expected]` tuple shape.

#### 3. Field semantics

**File**: `src/components/auth/FormField.tsx`, `src/components/auth/ServerError.tsx`, `src/components/auth/SignInForm.tsx`, `src/components/auth/SignUpForm.tsx`

**Intent**: Expose errors to assistive tech and give password managers context.

**Contract**: `FormField` sets `aria-invalid={Boolean(error)}` and `aria-describedby` pointing at the error element id (`${id}-error`) when an error shows; the error `<p>` gets that id and `role="alert"`. `ServerError` gets `role="alert"`. Add optional `autoComplete` prop to `FormField`: `email` for email, `current-password` on sign-in password, `new-password` on both sign-up password fields. No change to validation rules or messages.

### Success Criteria:

#### Automated Verification:

- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`
- Smoke passes with the three new steps: `npm run smoke` against a production preview with local Supabase
- `grep -n "aria-invalid\|role=\"alert\"\|autoComplete" src/components/auth/*.tsx` finds all three in the expected files

#### Manual Verification:

- Signed in, opening `/auth/signin` and `/auth/signup` lands on `/dashboard`; `/auth/confirm-email` still renders when signed in
- Signed out, sign out → `/` still works and sign-in still reaches `/` (post-login redirect unchanged)
- Submitting an empty sign-in form shows the field errors with the destructive border (via `aria-invalid`); a screen reader (or the accessibility tree) announces the message
- Password manager offers autofill on sign-in and a new-password suggestion on sign-up

**Implementation Note**: Pause for manual confirmation before Phase 4.

**Gate note (3.2)**: Smoke was run against the dev server (`BASE_URL=http://localhost:4321`, all steps passed). The pre-existing preview server on port 4322 (pid 24279, not started by this change) served a stale build and failed the new redirect step, so it was not used; CI runs its own production preview.

---

## Phase 4: States and visual gate

### Overview

Show every cell of the 7-state matrix on one dev page and take the "after" screenshots.

### Changes Required:

#### 1. Kitchen sink

**File**: `src/pages/dev/kitchen-sink-auth.astro`

**Intent**: Dev-only visual gate for the auth screens on fixtures; 404 in production (same guard as `kitchen-sink-practice.astro:15-17`).

**Contract**: `export const prerender = false`; `import.meta.env.PROD` → `new Response(null, { status: 404 })`. Renders, in `Card`s: the sign-in form (default), a `FormField` with `error`, a `FormField` with `hint` (password length), `ServerError` with a message, the submit `Button` in default/disabled/pending (disabled + `Spinner`) variants, a `PasswordToggle` for hover/focus review, and both `confirm-email` content variants side by side (DEV copy and production copy, from fixtures that mirror `confirm-email.astro:6-18`). A table lists each of the 7 states with "Shown: …" or "N/A: reason" (empty = blank form, no `?error`).

#### 2. After screenshots

**File**: `context/changes/auth-ui-cleanup/screens/`

**Intent**: Gate evidence.

**Contract**: `auth-kitchen-sink-after-<desktop|mobile>.png` plus `auth-<signin|signup|confirm-email>-after-<desktop|mobile>.png`; keyboard focus screenshot of the eye button and the input.

### Success Criteria:

#### Automated Verification:

- `/dev/kitchen-sink-auth` returns 200 in dev and 404 against the production preview
- Hard-coded scan on `src/pages/dev/kitchen-sink-auth.astro` returns 0 lines
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- Every one of the 7 states is shown or marked N/A with a reason: default, hover, focus-visible (token ring on input, eye button, link), disabled, error (field + server, text plus icon, not colour only), empty, loading (no layout jump)
- Desktop and 390 px "after" screenshots exist and each difference from "before" is explained

**Implementation Note**: Pause for manual confirmation before Phase 5.

---

## Phase 5: Guard

### Overview

Keep the next agent on the contract: extend the check, the pre-commit hook and the rule.

### Changes Required:

#### 1. Check list

**File**: `scripts/check-hardcoded-ui.mjs`

**Intent**: Add the cleaned auth files to `CLEANED_VIEWS`.

**Contract**: Append the 3 pages, `FormField`, `PasswordToggle`, `ServerError`, `SignInForm`, `SignUpForm`, `SubmitButton`, `ui/input.tsx` and `dev/kitchen-sink-auth.astro`. `npm run check:ui` passes.

#### 2. Pre-commit

**File**: `package.json`

**Intent**: Run the same check on commit for the cleaned auth files.

**Contract**: Add `src/pages/{auth/*,dev/kitchen-sink-auth}.astro` and `src/components/{auth/*,ui/input}.tsx` entries to `lint-staged` running `node scripts/check-hardcoded-ui.mjs`; follow the existing brace-glob style.

#### 3. Rule

**File**: `CLAUDE.md`

**Intent**: Name the new kitchen sink and the redirect rule so a future auth page inherits both.

**Contract**: Extend the `### UI` "Visual gate" bullet with `/dev/kitchen-sink-auth`; add one sentence under Auth flow: signed-in users are redirected from `AUTH_ROUTES` in `src/middleware.ts` (new auth pages that must not be shown to signed-in users are added there). Outside the `10x-cli` managed block, if any.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` passes and `CLEANED_VIEWS` lists the auth files: `grep -c "auth" scripts/check-hardcoded-ui.mjs` ≥ 10
- A deliberately dirtied copy of a cleaned view (one `text-purple-300` added) fails `node scripts/check-hardcoded-ui.mjs <copy>` with a non-zero exit, then the copy is removed
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`
- `npm run smoke` passes (CI parity)

#### Manual Verification:

- `CLAUDE.md` names `/dev/kitchen-sink-auth` and the `AUTH_ROUTES` rule and contains no instruction encouraging one-off values
- A staged edit adding `text-purple-300` to a cleaned auth file is blocked by the hook

**Implementation Note**: After this phase, run `/10x-impl-review auth-ui-cleanup`; review findings are fixed or deferred with a reason, then the visual gate is re-run.

---

## Testing Strategy

### Unit Tests:

- None added: the repo has no unit-test runner for components; behaviour is covered by smoke and the visual gate.

### Integration Tests:

- `npm run smoke`: anonymous GET `/auth/signin` and `/auth/signup` → 200; signed-in GET `/auth/signin` → 302 `/dashboard`; existing signup/signin/signout steps unchanged.

### Manual Testing Steps:

1. Anonymous: open `/auth/signin`, submit empty form → field errors; submit wrong password → server error banner; tab through every control and check the focus ring.
2. Sign up with a 3-character password → hint and error; success → `/auth/confirm-email`.
3. Signed in: open `/auth/signin`, `/auth/signup` → `/dashboard`; `/auth/confirm-email` renders.
4. Review `/dev/kitchen-sink-auth` at 1280 px and 390 px.

## Performance Considerations

None: the middleware already awaits `getUser()` on every request; the redirect adds one string comparison.

## Migration Notes

None. No data, schema or API contract changes. Phase 1 adds a shadcn file only; no new npm dependency is expected.

## References

- Related research: `context/changes/auth-ui-cleanup/research.md`
- Similar implementation: `context/changes/mastery-ui-cleanup/plan.md`, `src/pages/dashboard.astro:8-44`, `src/pages/dev/kitchen-sink-practice.astro`
- Token source: `src/styles/global.css:11-31`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline and library

#### Automated

- [x] 1.1 `ui/input.tsx` exists, exports `Input`, and no new dependency appears in `package.json`/`package-lock.json` — 5f2d200
- [x] 1.2 Hard-coded scan on `src/components/ui/input.tsx` returns 0 lines — 5f2d200
- [x] 1.3 Linting and types pass (`npm run lint`, `npx astro check`) — 5f2d200
- [x] 1.4 6 baseline screenshots and `tokens.md` exist in the change folder — 5f2d200

#### Manual

- [x] 1.5 Baseline screenshots show signin, signup, confirm-email at both widths, plus a field error on signin — 5f2d200

### Phase 2: Views from tokens and components

#### Automated

- [x] 2.1 Hard-coded scan returns 0 on the 9 auth view files — eef6e95
- [x] 2.2 Pages import `ui/card`, `FormField` imports `ui/input`, `PasswordToggle` imports `ui/button` — eef6e95
- [x] 2.3 Linting, types and build pass (`npm run lint`, `npx astro check`, `npm run build`) — eef6e95

#### Manual

- [x] 2.4 Desktop and 390 px "after" screenshots show every difference from baseline explained — eef6e95
- [x] 2.5 A 30+ character password no longer runs under the eye icon — eef6e95
- [x] 2.6 Tab order is email, password, eye, submit, link, and the eye button shows the focus ring — eef6e95
- [x] 2.7 Link and muted-text contrast is acceptable on the cosmic background — eef6e95

### Phase 3: Entry point and error semantics

#### Automated

- [x] 3.1 Linting, types and build pass (`npm run lint`, `npx astro check`, `npm run build`) — ade51b8
- [x] 3.2 `npm run smoke` passes with the three new auth-page steps — ade51b8
- [x] 3.3 `aria-invalid`, `role="alert"` and `autoComplete` are present in the expected auth components — ade51b8

#### Manual

- [x] 3.4 Signed in, `/auth/signin` and `/auth/signup` redirect to `/dashboard`; `/auth/confirm-email` still renders — ade51b8
- [x] 3.5 Sign out and sign in still work and post-login still lands on `/` — ade51b8
- [x] 3.6 Empty submit shows field errors with the destructive border and the message is announced — ade51b8
- [x] 3.7 Password manager offers autofill on sign-in and a new-password suggestion on sign-up — ade51b8

### Phase 4: States and visual gate

#### Automated

- [x] 4.1 `/dev/kitchen-sink-auth` returns 200 in dev and 404 against the production preview — 42e37e6
- [x] 4.2 Hard-coded scan on `src/pages/dev/kitchen-sink-auth.astro` returns 0 lines — 42e37e6
- [x] 4.3 Linting, types and build pass (`npm run lint`, `npx astro check`, `npm run build`) — 42e37e6

#### Manual

- [x] 4.4 All 7 states (default, hover, focus-visible, disabled, error, empty, loading) are shown or marked N/A with a reason — 42e37e6
- [x] 4.5 Desktop and 390 px "after" screenshots exist and each difference from "before" is explained — 42e37e6

### Phase 5: Guard

#### Automated

- [x] 5.1 `npm run check:ui` passes and `CLEANED_VIEWS` lists the auth files — c1e7487
- [x] 5.2 A deliberately dirtied file fails the check and is then removed — c1e7487
- [x] 5.3 Linting, types and build pass (`npm run lint`, `npx astro check`, `npm run build`) — c1e7487
- [x] 5.4 `npm run smoke` passes — c1e7487

#### Manual

- [x] 5.5 `CLAUDE.md` names `/dev/kitchen-sink-auth` and the `AUTH_ROUTES` rule, with no one-off-value instruction — c1e7487
- [x] 5.6 A staged edit adding a palette class to a cleaned auth file is blocked by the hook — c1e7487
