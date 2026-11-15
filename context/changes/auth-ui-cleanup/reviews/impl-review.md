<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Auth UI Cleanup

- **Plan**: context/changes/auth-ui-cleanup/plan.md
- **Scope**: Full plan (5 of 5 phases)
- **Reviewed phases**: 1, 2, 3, 4, 5
- **Date**: 2026-11-15
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 5 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | WARNING |

Automated criteria re-run during review: `npm run check:ui` (36 files, 0 hits), `npm run lint`, `npx astro check` (0 errors), `npm run build`, no `cn` dependency in `package.json`/`package-lock.json`, production preview returns 404 for `/dev/kitchen-sink-auth`. All PASS. Plan drift check: no MISSING items; documented minor drifts only (`aria-invalid` moved to phase 2, `PasswordToggle` `right-1` instead of `right-3`, kitchen-sink table uses `shown`/`interaction` labels, extra `AuthStatesFixture.tsx`).

## Findings

### F1 — Link colour `--primary` fails contrast and links have no underline

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: src/pages/auth/signin.astro:8,25; src/pages/auth/signup.astro:8,25; src/pages/auth/confirm-email.astro:22,38
- **Detail**: Links use `buttonVariants({ variant: "link" })` = `text-primary`, no underline at rest (measured `text-decoration-line: none`). `--primary` (oklch 0.558 0.288 302) over the 10% white card on `--background` computes to about 2.7:1, below 4.5:1 for 14px text; inline links are distinguished from surrounding text by colour only (WCAG 1.4.1). Manual criterion 2.7 was confirmed by eye, but the measured value does not support it. The plan flagged this shade shift as a risk (`tokens.md`).
- **Fix**: Make the link a readable role colour with an underline: `text-ring` (purple-400, about 5.4:1 on the card) plus `underline underline-offset-4`, applied through one shared class/variant instead of `text-primary`.
  - Strength: uses an existing token (`--ring`), keeps the cosmic look, fixes 1.4.1 and 1.4.3.
  - Tradeoff: needs a small `link`-like variant or a `class:list` addition on 3 pages.
  - Confidence: HIGH — computed contrast for `--ring` on the card is above 4.5:1.
  - Blind spot: contrast was estimated from oklch values, not sampled from pixels.
- **Decision**: FIXED — link uses `text-ring` + underline (computed ~5.4:1 on the card)

### F2 — `h-auto p-0` override on inline links does not apply

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/auth/signin.astro:8; src/pages/auth/signup.astro:8; src/pages/auth/confirm-email.astro:22
- **Detail**: In Astro, `buttonVariants()` output goes straight into `class:list`, so `h-9` and `h-auto` both end up on the element (no tailwind-merge). Measured link height on `/auth/signin` is 36px, so the "inline" link is an inline-flex 36px box. If the override did apply, the standalone `confirm-email` link would drop to about 20px (below the 24px minimum of WCAG 2.5.8).
- **Fix**: Build the class with `cn(buttonVariants({ variant: "link" }), "h-auto p-0")` from `@/lib/utils` for the two inline links; leave the default height (or add `py-2`) on the standalone `confirm-email` link.
- **Decision**: FIXED — `cn(buttonVariants(...), "h-auto p-0")` on inline links; confirm-email link keeps default height

### F3 — Submit loading state is unreachable (native POST), double submit possible

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/SubmitButton.tsx:13; src/components/auth/AuthStatesFixture.tsx:112
- **Detail**: `useFormStatus().pending` only becomes true for forms whose `action` is a function. Both forms are native `<form method="POST" action="/api/auth/...">`, so the spinner and "Signing in..." never show and the button is never disabled. The kitchen-sink loading cell is a hand-built disabled `Button`, so it shows a state the app cannot reach (the cell text says so, but the matrix still reads as covered). `SubmitButton` predates this change, but the plan's 7-state matrix claims loading.
- **Fix**: Track `submitting` in `SignInForm`/`SignUpForm` state (set it in `handleSubmit` after `validate()` passes) and pass it to `SubmitButton` as a `pending` prop; keep the fixture, now truthful.
  - Strength: real spinner and disabled button on submit, stops double POSTs, small diff.
  - Tradeoff: state stays true if the browser keeps the page (back/forward cache); reset on `pageshow`.
  - Confidence: MED — behaviour of bfcache restore was not tested.
  - Blind spot: `useFormStatus` usage elsewhere in the repo was not checked.
- **Decision**: FIXED — forms track `submitting` (reset on `pageshow`) and pass `pending` to `SubmitButton`; `useFormStatus` removed

### F4 — Two identical "Show password" buttons on sign-up

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/PasswordToggle.tsx:17; src/components/auth/SignUpForm.tsx:97,121
- **Detail**: Both toggles use the same `aria-label` ("Show password" / "Hide password"), so a screen-reader user cannot tell which field each toggles.
- **Fix**: Add an optional `label` prop to `PasswordToggle` ("password" default, "confirm password" for the second field) and build the `aria-label` from it.
- **Decision**: FIXED — `PasswordToggle` `label` prop ("Show confirm password")

### F5 — Error semantics incomplete: hint not linked, no focus move, stale server error

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/FormField.tsx:52-64; src/components/auth/ServerError.tsx:12; src/components/auth/SignInForm.tsx:36-40; src/components/auth/SignUpForm.tsx:57-63
- **Detail**: (a) The sign-up hint `<p>` has no id and is not in `aria-describedby`. (b) On a failed validation, up to 3 `role="alert"` messages appear but focus stays on the submit button. (c) `ServerError` (rendered from `?error=` on load) stays visible while the user retypes or fails client validation.
- **Fix**: On validation failure focus the first `[aria-invalid]` field; give the hint an id and set `aria-describedby` to the error id or the hint id; hide `ServerError` once the user edits a field or validation fails.
  - Strength: keyboard and AT users land on the problem; hint becomes audible.
  - Tradeoff: needs a ref/`querySelector` for focus and local state for the dismissed server error in both forms.
  - Confidence: MED — focus behaviour after a native POST re-render was not exercised in a screen reader.
  - Blind spot: duplicate announcements (field `role="alert"` plus server alert) were not listened to.
- **Decision**: FIXED — focus first invalid field, hint linked via `aria-describedby`, `ServerError` hidden on edit/failed validation

### F6 — `?error=` text is rendered verbatim (content injection)

- **Severity**: 💡 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/pages/auth/signin.astro:7,20; src/pages/auth/signup.astro:7,20; src/pages/api/auth/signin.ts:16
- **Detail**: React escapes the text (no XSS), but a crafted link can show attacker-chosen text inside the form's announced alert. Length is unbounded and the API forwards `error.message`. This is the already-deferred D1 in `research.md` and `plan.md` ("What We're NOT Doing"), together with missing zod validation in `api/auth/*`.
- **Fix**: Keep deferred; handle in a separate change that maps error codes (`?error=invalid_credentials`) to fixed copy and adds zod.
- **Decision**: SKIPPED — stays deferred as D1 (separate change: error codes + zod)

### F7 — Redirect misses trailing slash; smoke lacks signup and confirm-email cases

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/middleware.ts:30; scripts/smoke.mjs:90-94
- **Detail**: `AUTH_ROUTES.includes(pathname)` is an exact match, so `/auth/signin/` (served by Astro with the default `trailingSlash: "ignore"`) is not redirected for signed-in users. The protected branch uses `route` and `route + "/"`. Smoke covers signed-in `/auth/signin` only, not signup and not "confirm-email stays reachable". Cosmetic: this is a UX guard, not a security boundary.
- **Fix**: Normalise the path (`pathname.replace(/\/+$/, "")`) before the `includes`, and add the two smoke steps.
- **Decision**: FIXED — trailing slash normalised in middleware; 3 smoke steps added (signup redirect, trailing slash, confirm-email reachable)

### F8 — Password input attributes and toggle size

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/PasswordToggle.tsx:16; src/components/auth/FormField.tsx:41-54
- **Detail**: When a password is revealed (`type="text"`), spellcheck, autocorrect and autocapitalize stay on. The eye button is 28px (`size-7`): meets WCAG 2.2 AA (24px) but is below the 44px AAA target.
- **Fix**: Add `spellCheck={false}`, `autoCapitalize="off"`, `autoCorrect="off"` to password fields; use `size-8` if the `pr-10` padding allows.
- **Decision**: FIXED — `spellCheck`/`autoCapitalize`/`autoCorrect` off on fields; eye button `size-8`
