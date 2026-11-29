# Auth API Zod Validation — Plan Brief

> Full plan: `context/changes/auth-api-zod-validation/plan.md`

## What & Why

Validate sign-in and sign-up posts with zod on the server and stop rendering free text from `?error=`. Both were deferred from `auth-ui-cleanup` (D1 and review finding F6): the routes cast `form.get(...) as string`, and a crafted link can show attacker-chosen, unbounded text in an announced alert on the trusted domain.

## Starting Point

`api/auth/{signin,signup}.ts` pass unvalidated form values to Supabase and redirect with `?error=<Supabase message>`; the pages hand that string to `ServerError`. Client rules (email regex, 6-character minimum) live in the two React forms; `confirmPassword` is posted but ignored. Zod is installed and used in `/api/practice`. Smoke covers the auth routes but cannot assert on HTML.

## Desired End State

Bad input redirects back with a short code (`invalid_email`, `password_too_short`, `passwords_mismatch`, `invalid_credentials`, `user_already_exists`, …); pages render fixed copy for known codes and a generic message for anything else; unknown Supabase errors are logged server-side. Server and client share one email pattern and minimum length. Smoke proves the codes and that injected `?error=` text never reaches the HTML.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Error transport | Closed set of codes in `?error=`, fixed copy on pages | Removes content injection and unbounded length; smoke's `startsWith` still works | Plan |
| Invalid input via native POST | Redirect with a code | Matches the existing redirect contract, works without JS | Plan |
| Schema sharing | Shared constants only, zod stays server-side | Keeps zod out of the client bundle | Plan |
| `confirmPassword` | Checked on the server (`passwords_mismatch`) | Parity with client validation for users without JS | Plan |
| Email rule | Same regex as the client (not `z.email()`), trimmed | Server never rejects what the form accepted | Plan |
| Password bounds | Sign-in: non-empty, max 128; sign-up: 6–72 | Sign-in must not lock out existing users; 72 is bcrypt's limit | Plan |
| Out of scope | Rate limiting, enumeration hardening, `/api/practice` | Not part of the deferred items | Plan |

## Scope

**In scope:** `src/lib/auth.ts`, the three `api/auth` routes (`prerender = false`), the two auth pages, constants import in the forms, smoke (new redirect and HTML steps), one rule in `CLAUDE.md`.

**Out of scope:** client-side zod, rate limiting, UI restyle, `src/lib/http.ts`, new dependencies, Supabase config.

## Architecture / Approach

One module (`src/lib/auth.ts`) holds schemas, the code set, fixed copy and the Supabase-error mapping. Routes `safeParse`, map failures to a code and redirect; pages call `authErrorMessage(param)` and pass a string or `null` to the existing form islands. Phases 2 and 3 form one deploy unit (the contract changes on both sides).

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Shared auth module | Schemas, codes, copy, mapping; forms use shared constants | Zod leaking into the client bundle |
| 2. API routes | Validation + code redirects, `prerender`, smoke steps | Supabase `error.code` values differ from assumed ones |
| 3. Pages and rule | Fixed copy on pages, HTML smoke checks, `CLAUDE.md` rule | Runner needs a small extension for text assertions |

**Prerequisites:** local Supabase running (`npx supabase start`) for smoke.
**Estimated effort:** ~1–2 sessions across 3 phases.

## Open Risks & Assumptions

- Supabase's `error.code` strings for wrong password and duplicate e-mail are assumed (`invalid_credentials`, `user_already_exists`); Phase 2 smoke confirms them against local Supabase.
- Do not push between phases 2 and 3: after phase 2 alone the pages would show raw codes.
- Old bookmarked `?error=<text>` links show the generic message (accepted).

## Success Criteria (Summary)

- Invalid posts redirect with a code and show fixed copy; the server enforces the same rules as the forms.
- No user-controlled text from `?error=` is rendered.
- Lint, types, build and smoke are green, and `CLAUDE.md` documents the contract.
