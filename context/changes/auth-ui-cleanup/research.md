---
date: 2026-11-15T12:39:28+01:00
researcher: Claude (Sonnet 5.5)
git_commit: 8ad59154a563e01b3a221cb3fa06208559d92d4e
branch: main
repository: HiraKana
topic: "Audit of the auth screens (pages/auth/* + components/auth/*) against the design-system contract (10x-ui)"
tags: [research, ui, auth, tokens, shadcn, tailwind, states]
status: complete
last_updated: 2026-11-15
last_updated_by: Claude (Sonnet 5.5)
---

# Research: auth screens vs the design-system contract

**Date**: 2026-11-15T12:39:28+01:00
**Git Commit**: 8ad5915 (main; working tree had unrelated uncommitted hot-5/mastery changes at session start, none touching `src/pages/auth` or `src/components/auth`)

## Research Question

Which charges (missing tokens, missing shared component, accidental architecture) apply to the auth screens, in both directions (source → views, view → source), so `/10x-plan` can phase a cleanup (not a restyle)? Screens: `src/pages/auth/{signin,signup,confirm-email}.astro` plus `src/components/auth/*` (6 files), treated as one view with `signin` as the lead.

## Summary

The token layer, `Button`, `Spinner` and `Card` exist, but the auth screens read almost none of them. The 10x-ui scan hits **21 lines in 7 of the 9 view files** (3 pages x 4, `FormField` 5, `ServerError` 1, `PasswordToggle` 1, `SignUpForm` 1; `SignInForm` and `SubmitButton` 0). Token-role classes used on these files: **0**, apart from the shadcn `Button` inside `SubmitButton`. `SubmitButton` is already clean (default `Button` + `Spinner`, no overrides). All 3 pages repeat the same hand-built surface and gradient heading; the form field is a hand-built `<input>` with `focus:outline-none` and a palette ring. Unlike practice, there is **no missing token**: `--destructive`, `--ring`, `--input`, `--muted-foreground`, `--card` and `--border` already cover every role used here. Architecture: a signed-in user can open `/auth/signin` and `/auth/signup` (no redirect), and form error semantics (`aria-invalid`, `role="alert"`, `autocomplete`) are absent. Scope was one screen, evidence read locally and in full; no sub-agents.

## Detailed Findings

### Source → views

- Token values: `src/styles/global.css:11-31` (`:root, .dark`, dark-only, cosmic); published by `@theme inline` (`global.css:60-96`). `bg-cosmic` is an `@utility` (`global.css:110`) used by every page, including already-cleaned `dashboard.astro:13`; it is not a literal and is **not** a charge.
- Components available in `src/components/ui/`: `badge`, `button`, `card`, `choice-button`, `spinner`, `LibBadge.astro`. **No `input` or `label`.**
- `Card` is used by `dashboard.astro:14` (`<Card className="w-full max-w-sm text-center backdrop-blur-xl">` with `CardHeader/Title/Description/Content`); no auth file imports it. `buttonVariants()` is the Astro-side pattern (`dashboard.astro:8-9,24`).
- Auth files import `Button` once (`SubmitButton.tsx:3`) and `Spinner` once (`SubmitButton.tsx:4`).

### View → source (literal → role)

- Surface, all 3 pages: `signin.astro:10`, `signup.astro:10`, `confirm-email.astro:23` `rounded-2xl border border-white/10 bg-white/10 p-8 text-white backdrop-blur-xl` → `Card` (`bg-card` = white 10%, `border` = white 10%, `text-card-foreground`).
- Gradient heading `from-blue-200 to-purple-200 bg-clip-text text-transparent`: `signin.astro:11`, `signup.astro:11`, `confirm-email.astro:25` → `text-foreground` (the choice already made for the dashboard heading, `dashboard.astro:17`).
- Secondary copy `text-blue-100/60|80`: `signin.astro:15`, `signup.astro:15`, `confirm-email.astro:28` → `text-muted-foreground`; hint `SignUpForm.tsx:59` `text-blue-100/50` → `text-muted-foreground`; label `FormField.tsx:37` `text-blue-100/80` → `Label` / `text-muted-foreground`.
- Links `text-purple-300 hover:underline`: `signin.astro:17`, `signup.astro:17`, `confirm-email.astro:29` → `buttonVariants({ variant: "link" })` on a plain `<a>` (`text-primary underline-offset-4 hover:underline`, `button.tsx:19`). The link has no visible focus style today beyond the browser default.
- Input, `FormField.tsx:6`: `bg-white/10 border … text-white placeholder-white/40 focus:outline-none focus:ring-2` → `ui/input` (to be added via `npx shadcn@latest add input`; tokens `bg-input`/`border-input`/`ring-ring`); `:53` `border-red-400/60 focus:ring-red-400` → `border-destructive` + `ring-destructive`; `:59` `text-red-300` → `text-destructive`; `:41` icon `text-white/40` → `text-muted-foreground`.
- `ServerError.tsx:11` `border-red-500/30 bg-red-900/30 text-red-300` → `border-destructive/30 bg-destructive/10 text-destructive`.
- `PasswordToggle.tsx:13` `text-white/40 hover:text-white/70`, a hand-built icon button with no focus style → `Button variant="ghost" size="icon"` (adds `focus-visible:ring-ring/50`).
- `FormField.tsx:55-56` the toggle is placed inside the `relative` wrapper, absolutely positioned; any new input must keep `pl-10` (left icon) and right padding for the toggle (currently no `pr-*` on the input, so long passwords can run under the eye icon: `inputBase` has `px-3 pl-10` only, `FormField.tsx:6`).

### Accidental architecture (what happens off the happy path)

- **Signed-in user on auth pages**: `src/middleware.ts:5,20-25` redirects anonymous users from `PROTECTED_ROUTES`; `/auth/*` is not listed and the pages never read `Astro.locals.user`, so an authenticated user sees the sign-in form (inspected path: GET `/auth/signin` and `/auth/signup` with a session). The signout flow redirects to `/` (`api/auth/signout.ts:9`), so this is reachable via back button or a bookmark. Fix belongs in the entry point (middleware or page frontmatter), not in styling.
- **Error state is invisible to assistive tech**: `FormField.tsx:42-55` has no `aria-invalid`, no `aria-describedby` linking the message (`:59`), and `ServerError.tsx:11` has no `role="alert"`. Errors are shown with an icon plus text (not colour only, `FormField.tsx:60`, `ServerError.tsx:12`), so the 10x-ui "not colour alone" criterion is already met; the gap is semantics.
- **Missing input hints**: neither `SignInForm.tsx:44-78` nor `SignUpForm.tsx:67-125` sets `autoComplete` (`email`, `current-password`, `new-password`) or `autoFocus`; password managers lose context.
- **Server error comes from the URL**: `signin.astro:5`, `signup.astro:5` read `?error=` and render it (`ServerError.tsx:13`); React escapes it, so no XSS, but any link can display arbitrary text inside the form. The API redirects set it with Supabase's `error.message` (`api/auth/signin.ts:16`). Inspected paths only; treated as a deferred hardening note, not a UI charge.
- **Pending state is wired**: `SubmitButton.tsx:13-28` uses `useFormStatus` (form is a native POST, `SignInForm.tsx:43`); pending shows `Spinner` + text and `Button` disabled. Because the submit is a full-page POST + redirect, the spinner shows only until navigation; no layout jump (same label slot).
- **Empty state / confirm-email**: `confirm-email.astro:4-18` branches on `import.meta.env.DEV` (auto-confirm copy in dev, "Check your email" in production). In production only the "Check your email" variant is rendered, so the "Registration successful" variant is unreachable outside dev and needs a kitchen-sink fixture to be inspected. Emoji (`✅`, `📧`) are used as icons (`:8,14,24`).
- **No kitchen sink for auth**: `src/pages/dev/` holds `kitchen-sink.astro`, `kitchen-sink-practice.astro`, `kitchen-sink-hot-5.astro` only; no auth fixture, so field error, server error, disabled and the two confirm-email variants are not visible together.
- **Related uncleaned view**: `src/components/Topbar.astro` (used only from `Welcome.astro:2,18`) carries 7 `text-purple-300`/`border-white/10` literals and links to the auth pages; out of scope here (home page, own change).

### Agent rules

- `CLAUDE.md` `### UI` already forbids literal colours, arbitrary values and palette classes in views, names `ui/` as the component catalogue, and points to the kitchen sinks and `npm run check:ui`. No rule encourages one-off values; the rule/check work for this change is only to extend `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs:8-20`) and `lint-staged` with the cleaned auth files and to name `/dev/kitchen-sink-auth`.
- Smoke coverage: `scripts/smoke.mjs:70-85` exercises the API routes (signup → `/auth/confirm-email`, wrong password → `/auth/signin?error=`, correct password) but never GETs `/auth/signin`/`signup`/`confirm-email`, so markup changes are not exercised by CI; a redirect for signed-in users would need a new smoke case.

## Charges (for /10x-plan)

| # | Category | Where | User impact | Proposed home |
|---|---|---|---|---|
| C1 | Missing tokens | `signin.astro:10-17`, `signup.astro:10-17`, `confirm-email.astro:23-29`, `SignUpForm.tsx:59` (palette: `bg-white/10`, `blue-100/*`, gradient, `purple-300`) | Auth pages look different from the cleaned dashboard/practice (gradient heading, ad-hoc greys); any token change leaves them behind | Phase: views from tokens |
| C2 | Missing shared component | `FormField.tsx:5-6,42-55` hand-built input, `:37` hand-built label; `PasswordToggle.tsx:10-19` hand-built icon button; 3 pages hand-build the card (`:10`/`:23`) and link | Inputs and the eye toggle have no token-driven focus ring (`focus:outline-none`, toggle has none), so keyboard users lose focus position; copied card drifts from `Card` | Phase: components (add `ui/input`, `ui/label` via shadcn; reuse `Card`, `Button`, `buttonVariants`) |
| C3 | Accidental architecture | `src/middleware.ts:5,20-25`, `signin.astro`/`signup.astro` | A signed-in user opening `/auth/signin` or `/auth/signup` is shown a login form instead of being sent to `/dashboard` | Phase: entry point (middleware or page redirect) plus a smoke case |
| C4 | Accidental architecture (a11y semantics) | `FormField.tsx:42-60`, `ServerError.tsx:11`, `SignInForm.tsx:44-78`, `SignUpForm.tsx:67-125` | Screen readers do not hear field or server errors; password managers get no `autocomplete` hints | Phase: states (`aria-invalid`, `aria-describedby`, `role="alert"`, `autoComplete`) |
| C5 | Missing state coverage | `src/pages/dev/` (no auth fixture) | disabled/error/server-error/confirm-email variants cannot be reviewed together; "Registration successful" is dev-only | Phase: states + kitchen sink |
| D1 | Deferred | `api/auth/*.ts` cast `form.get(...) as string` with no zod (`CLAUDE.md` asks for zod on API routes); `?error=` text reflected | Not a visual issue; changes API contract | Deferred, separate change |
| D2 | Deferred | `Topbar.astro` literals (home page) | Home page legacy styling | Deferred, own change |
| D3 | Deferred | Emoji icons on `confirm-email.astro` | Cosmetic; no token impact | Deferred unless cheap with lucide icons |

## 7-state matrix preview (for the states phase)

default, hover, focus-visible, disabled, error (field + server), empty (blank form / no `?error`), loading (pending submit). `hover`/`disabled`/`loading` come from `Button`/`Spinner`; `focus-visible` and `error` are the cells that currently fail (C2, C4).

## Code References

- `src/pages/auth/signin.astro:9-22` - page shell, card, heading, link (same shape in `signup.astro`, `confirm-email.astro:22-33`)
- `src/components/auth/FormField.tsx:5-6,37,42-55,58-65` - hand-built label/input/error
- `src/components/auth/PasswordToggle.tsx:10-19` - hand-built icon button
- `src/components/auth/ServerError.tsx:10-15` - server error surface
- `src/components/auth/SubmitButton.tsx:12-30` - already on `Button` + `Spinner`
- `src/middleware.ts:5,20-25` - guard list, no `/auth` redirect for signed-in users
- `src/pages/dashboard.astro:8-9,14-42` - reference pattern (Card + buttonVariants)
- `src/styles/global.css:11-31,60-96,110` - tokens, `@theme inline`, `bg-cosmic`
- `scripts/check-hardcoded-ui.mjs:8-20` - `CLEANED_VIEWS`

## Architecture Insights

- The dashboard and practice changes already settled the vocabulary: `Card` for surfaces, plain `text-foreground` headings (gradient dropped), `buttonVariants()` on `<a>` in Astro, `ring-3` focus ring, `text-muted-foreground` for secondary text. Auth should adopt it without new decisions.
- No new token is needed (contrast with practice's `--success`).
- Since the app is dark-only (`global.css:6`), `dark:` classes in a newly added shadcn `input` are inert (same limitation noted in `practice-ui-cleanup`); after `npx shadcn@latest add input`, check the new file imports `cn` from `@/lib/utils` and `package.json` gained no stray `cn` dependency (`CLAUDE.md` `### UI`).

## Historical Context (from prior changes)

- `context/archive/2026-11-14-dashboard-ui-cleanup/plan.md:107-124` - changed `SubmitButton` onto `Button` and took before/after screenshots of `/auth/signin` and `/auth/signup`; supported: `SubmitButton.tsx` is clean today (0 scan hits).
- `context/archive/2026-11-14-dashboard-ui-cleanup/research.md:77` - recorded `SubmitButton` Button override as a charge; now resolved.
- `context/archive/2026-11-14-dashboard-ui-cleanup/research.md` (C5, legacy `bg-cosmic`/palette classes deferred) - partial: `bg-cosmic` is an `@utility` token-backed gradient and still intended; the palette literals in auth remain.
- `context/archive/2026-11-14-practice-ui-cleanup/research.md`, `plan.md` - template for phases (tokens → view → states, kitchen sink, rule/check extension).

## Related Research

- `context/archive/2026-11-14-dashboard-ui-cleanup/research.md`, `context/archive/2026-11-14-practice-ui-cleanup/research.md`, `context/changes/mastery-ui-cleanup/research.md`, `context/changes/hot-5-ui-cleanup/` (in progress).

## Open Questions

1. C3: redirect signed-in users from `/auth/*` in `middleware.ts` (one list, covers future auth pages) or in each page's frontmatter? Recommendation: middleware (`AUTH_ROUTES = ["/auth/signin", "/auth/signup"]`; `confirm-email` stays reachable).
2. Add `ui/input` + `ui/label` through shadcn (new Radix dependency `@radix-ui/react-label`) or `ui/input` only and a native `<label>` with tokens? Dependency decision belongs to the participant.
3. Leading icons inside the input (`FormField.tsx:41`): keep (needs `pl-10` override on `Input`) or drop for plain fields? Not a contract question; layout preference.
4. Emoji on confirm-email (D3): keep or replace with lucide icons.
