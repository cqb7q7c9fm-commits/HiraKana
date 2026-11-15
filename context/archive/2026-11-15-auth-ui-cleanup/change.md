---
change_id: auth-ui-cleanup
title: Auth UI cleanup
status: archived
created: 2026-11-15
updated: 2026-11-15
archived_at: 2026-11-15T13:37:07Z
---

## Notes

UI change via /10x-ui (cleanup, not restyle). Follows `dashboard-ui-cleanup` and `practice-ui-cleanup` (archived in `context/archive/`).

- **View:** `src/pages/auth/signin.astro` plus the shared React components in `src/components/auth/` (FormField, ServerError, SubmitButton, PasswordToggle, SignInForm). `signup.astro`, `SignUpForm.tsx` and `confirm-email.astro` reuse them and are cleaned in the same pass (same card/heading/link pattern).
- **Token source:** `src/styles/global.css` (`:root`/`.dark` + `@theme inline`, cosmic values; raw values in archived `dashboard-ui-cleanup/tokens.md`, `--success` in archived `practice-ui-cleanup/tokens.md`).
- **Contract variant:** existing design system, extended. Do not run `shadcn init` and do not fork a second palette. The `CLAUDE.md` `### UI` block, `scripts/check-hardcoded-ui.mjs` (`CLEANED_VIEWS`) and the `lint-staged` entry must be extended with the cleaned files.
- **Pre-audit (2026-11-15):** 21 hard-coded scan hits (3 pages x 4, FormField 5, ServerError 1, PasswordToggle 1, SignUpForm 1, SignInForm/SubmitButton 0). All 3 pages still use legacy `bg-cosmic`.
- **Open decisions for the plan:** (1) card built from `div` + classes instead of `ui/card`; gradient heading and `text-purple-300` links; (2) hand-built input in `FormField.tsx:6` (add `ui/input` + `ui/label` via `npx shadcn@latest add`); (3) `SubmitButton` vs `ui/button` + `ui/spinner`; (4) architecture charge: signed-in user opening `/auth/signin` or `/auth/signup` is not redirected (`src/middleware.ts` only guards `PROTECTED_ROUTES`); (5) kitchen sink coverage for auth states (field error, server error, disabled/submitting, confirm-email variants).
