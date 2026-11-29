<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Auth API Zod Validation

- **Plan**: context/changes/auth-api-zod-validation/plan.md
- **Scope**: Full plan (3 of 3 phases)
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-11-29
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 4 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

Automated criteria re-run during review: grep checks (no `as string`, `prerender = false` in all three routes, pages read `?error=` only via `authErrorMessage`, no duplicated constants in the forms), `npm run lint`, `npx astro check` (0 errors), `npm run check:ui`, `npm run build`, no zod in `dist/client`, `npm run smoke` against a production preview (all steps). All PASS. Plan drift check: no MISSING items; documented adaptations only (constants in `auth-constants.ts` from the start, `formData().catch`, phase 3 code in commit `0471a58` per the plan's Commit note). Mild EXTRA: four more Supabase codes mapped than the plan listed.

## Findings

### F1 — Email regex is quadratic and the email has no length cap

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/auth-constants.ts:4; src/lib/auth.ts:48
- **Detail**: `EMAIL_PATTERN` backtracks quadratically on input like `"a@" + ".".repeat(n) + "@"`. Measured here: 10k chars 104 ms, 20k 391 ms, 40k 1.4 s. The sign-in and sign-up POST routes are unauthenticated and the email schema has no `.max()` (passwords do), so one request body can burn Worker CPU. The same regex runs in the client forms.
- **Fix**: Cap the email before the regex with `.max(254, { abort: true })` (failure maps to `invalid_email`) and add a matching length check to the client forms.
  - Strength: Removes the quadratic case on the server with a one-line schema change; 254 is the RFC limit.
  - Tradeoff: Client forms need the same cap (a constant in `auth-constants.ts`).
  - Confidence: HIGH — the timing was measured on this regex.
  - Blind spot: Cloudflare's request-size limits were not checked.
- **Decision**: FIXED — email capped at 254 (`.max(254, { abort: true })` before the regex, client checks the same limit); 40k-char input now rejected in ~1 ms

### F2 — Auth routes are not wrapped; an unexpected exception becomes a raw 500

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Pattern Consistency
- **Location**: src/pages/api/auth/signin.ts:7; src/pages/api/auth/signup.ts:7; src/pages/api/auth/signout.ts:6
- **Detail**: `/api/practice/*` handlers use `withErrors` (`src/lib/http.ts:31`), but `withErrors` returns JSON, which is wrong for a form POST. In the auth routes an exception from `createClient`, `cookies.set` or a non-`AuthError` thrown by supabase-js (network failure) escapes the handler and the user sees a bare 500 page; only the `error` branch is logged.
- **Fix**: Add a small redirect-based wrapper (for example `withAuthErrors(page, handler)` in `src/lib/auth.ts`) that logs with `console.error` and redirects with `unknown`; use it for `signin` and `signup`, and for `signout` fall through to `/` after logging.
  - Strength: Same safety net as the practice routes, in the redirect contract the forms understand.
  - Tradeoff: One more helper to keep in sync with `authErrorRedirect`.
  - Confidence: HIGH — the pattern exists in `http.ts`, only the response type differs.
  - Blind spot: Behaviour of a thrown `cookies.set` on Cloudflare was not exercised.
- **Decision**: FIXED — `withAuthErrors` in `src/lib/auth.ts` wraps signin, signup (redirect with `unknown`) and signout (log, redirect to `/`)

### F3 — Supabase error mapping has gaps and ignores HTTP status

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/auth.ts:72-87
- **Detail**: Unmapped Supabase codes become `unknown`, show the generic copy and are logged at error level: `signup_disabled`, `email_provider_disabled`, `over_sms_send_rate_limit`, `user_banned`, `email_address_not_authorized` (hosted default SMTP), `captcha_failed`, `same_password`. A 429 without a `code` (older gotrue or a gateway) also maps to `unknown`.
- **Fix**: Map `signup_disabled`/`email_provider_disabled` to `not_configured`, add `over_sms_send_rate_limit` to `rate_limited`, and fall back to `rate_limited` when `error.status === 429`; leave the rest as `unknown`.
- **Decision**: FIXED — `signup_disabled`/`email_provider_disabled` → `not_configured`, `over_sms_send_rate_limit` and HTTP 429 → `rate_limited`

### F4 — Password max of 72 counts UTF-16 units, not bytes

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/auth.ts:58
- **Detail**: bcrypt and gotrue limit passwords to 72 bytes. `.max(72)` allows a 40-character password of 3-byte characters (120 bytes) and wrongly counts emoji as 2. Gotrue's rejection (probably `validation_failed`) maps to `invalid_input` ("Check the form and try again.") with no hint. This only matters on sign-up; the sign-in cap of 128 is harmless. The client has no max at all.
- **Fix**: Replace `.max(72)` with a refine on `new TextEncoder().encode(password).length <= 72` and a `password_too_long` code with its own copy ("Password is too long.").
- **Decision**: FIXED — password limit counted in bytes (`PASSWORD_MAX_BYTES = 72`), new code `password_too_long`, client check added

### F5 — Smoke assumes email confirmation is off and misses a few cases

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: scripts/smoke.mjs:129-137
- **Detail**: The duplicate-email step relies on `enable_confirmations = false` (`supabase/config.toml`); with confirmations on, gotrue returns an obfuscated success and the step would fail. Not covered: a `formData()` failure (JSON content type), a very long email (would have caught F1), and both email and password invalid at once. CI generates its own local Supabase, so this is fine today.
- **Fix**: Add a one-line comment on the duplicate step about the confirmation setting, and add steps for a JSON-content-type POST (`invalid_input`) and a 300-character email (`invalid_email`) once F1 is fixed.
- **Decision**: FIXED — comment on the duplicate-email step; smoke steps for an over-long email and a non-form body

### F6 — Client form drifts from the shared rules

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/auth/SignUpForm.tsx:110; src/components/auth/SignInForm.tsx:25; src/components/auth/SignUpForm.tsx:28
- **Detail**: The placeholder hard-codes "Min. 6 characters" instead of `MIN_PASSWORD_LENGTH`. The client tests the untrimmed email while the server trims it (`type="email"` strips outer whitespace in practice, so mostly theoretical).
- **Fix**: Build the placeholder from `MIN_PASSWORD_LENGTH` and test `email.trim()` in both forms.
- **Decision**: FIXED — placeholder built from `MIN_PASSWORD_LENGTH`; clients test `email.trim()`

### F7 — Origin check for the form POSTs is implicit

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: astro.config.mjs (no `security` block)
- **Detail**: CSRF protection for the form POSTs (including sign-out) relies on Astro's default `security.checkOrigin`, which was not verified for Astro 7 in this review. Low risk: logout-CSRF, and sign-in/sign-up carry no session.
- **Fix**: Confirm the default in the Astro 7 docs and, if it is on, leave as is; otherwise set `security: { checkOrigin: true }` explicitly.
- **Decision**: FIXED (verified, no code change) — Astro 7 defaults `security.checkOrigin` to `true` (`node_modules/astro/dist/types/public/config.d.ts:587`)
