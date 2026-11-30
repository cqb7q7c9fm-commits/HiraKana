# Landing page that describes HiraKana — Implementation Plan

## Overview

The home page (`/`), where sign-in lands, still shows the "10x Astro Starter" template: a starter headline, three cards about auth/stack/tooling, and Sign In / Sign Up buttons even for a signed-in user. Replace that content with an English description of what HiraKana does, taken from the PRD, and make the hero buttons depend on whether the visitor is signed in.

## Current State Analysis

- `src/pages/index.astro` renders `<Layout><Welcome /></Layout>`; the page is public (not in `PROTECTED_ROUTES`, `src/lib/routes.ts:5`).
- `src/components/Welcome.astro:21-23` — h1 "10x Astro Starter" and a starter subtitle.
- `src/components/Welcome.astro:25-31` — Sign In / Sign Up buttons shown to everyone; a signed-in user who clicks Sign In is redirected away from `/auth/signin` (AUTH_ROUTES).
- `src/components/Welcome.astro:35-96` — three `Card`s: "Authentication Ready", "Modern Stack", "Developer Experience", each with an inline SVG icon.
- `src/layouts/Layout.astro:10` — default `title = "10x Astro Starter"` (every page without its own title, including `/`).
- `src/components/Topbar.astro:5` — already reads `Astro.locals.user` (with a `user` prop override for fixtures) and renders the signed-in or signed-out nav.
- The view was already cleaned in `landing-ui-cleanup` (archived 2026-11-29): `Welcome.astro` is in `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs:47`) and in `lint-staged` (`package.json`), and `/dev/kitchen-sink-landing` is its visual gate.
- Product content source: `context/foundation/prd.md:18-46` (vision, recognition path, Primary success flow) and FR-009..FR-013. Implemented surfaces: `/practice`, `/dashboard`, `/mastery`, `/hot-5`, `/results`.

## Desired End State

Anyone who opens `/` sees the HiraKana name, a one-line explanation (learn hiragana and katakana by recognition) and three cards describing what the app does today. A guest sees Sign in / Sign up; a signed-in user sees "Start practice" (to `/practice`) and "View progress" (to `/dashboard`). Browser tabs without their own title read "HiraKana". No "Astro Starter" text remains in `src/`.

Verify: `grep -rn "Astro Starter" src` returns nothing; `npm run smoke` passes with the new home assertions; `/dev/kitchen-sink-landing` shows both hero variants.

### Key Discoveries:

- `tests/e2e/auth.setup.ts:25` asserts `getByRole("link", { name: "Dashboard" })` is visible on `/` after sign-in. Playwright name matching is case-insensitive substring and strict, so a second link whose name contains "dashboard" would break the e2e setup.
- `scripts/smoke.mjs:151` "home renders" runs anonymously and supports a `text: (html) => boolean` check (pattern at `scripts/smoke.mjs:168`); after the sign-in step (`scripts/smoke.mjs:240-250`) `request` is the signed-in client.
- Screenshot naming from the previous landing change: `landing-<before|after>-<signedout|signedin>-<desktop|mobile>.png` at 1280 px and 390 px.

## What We're NOT Doing

- No redirect of signed-in users from `/` to `/dashboard` (middleware, routes and e2e stay as they are). Considered and deferred to a possible separate change, because it would hide the description from signed-in users. Notes for that change: `isAuthOnlyPath` strips trailing slashes (`src/lib/routes.ts:17`), so adding `"/"` to `AUTH_ROUTES` would silently never match; `src/pages/api/auth/signin.ts:25` would redirect to `/dashboard` directly; `tests/e2e/auth.setup.ts:25` would need a different landing assertion (the dashboard has no Topbar "Dashboard" link).
- No different description for guests and signed-in users; only the hero buttons differ.
- No Polish copy or i18n; the UI stays English with `<html lang="en">`.
- No description of features that do not exist yet: the writing path, OAuth login (FR-015) and the mistakes-only mode (FR-008) are not mentioned.
- No changes to `Topbar`, `Banner`, tokens, shared UI components or the orbs/star-field background.
- No new screenshot test runner; screenshots stay a manual gate.

## Implementation Approach

Edit the existing `Welcome.astro` in place: new hero copy, three new cards built the same way as today (`Card`, role tokens, inline icon), and a `user` resolution identical to `Topbar` so fixtures can render both variants. Change the layout default title. Extend the smoke test so the old starter text cannot come back unnoticed, then update the kitchen sink and take screenshots.

## Critical Implementation Details

**Accessible names**: the signed-in CTA to `/dashboard` must not contain the word "Dashboard" (use "View progress"), otherwise `auth.setup.ts:25` finds two matching links and fails in strict mode. Run the e2e suite in Phase 2 to prove it.

## Phase 1: Landing content and signed-in buttons

### Overview

Replace the starter text with the HiraKana description, make the hero buttons depend on the session, fix the default title and guard it in the smoke test.

### Changes Required:

#### 1. Hero and cards

**File**: `src/components/Welcome.astro`

**Intent**: Replace the starter headline, subtitle and three cards with HiraKana content drawn only from the PRD and implemented features, so the page explains the app instead of the template.

**Contract**:
- h1: "HiraKana". Subtitle: one sentence saying the app helps beginners memorise hiragana and katakana by recognising characters and their romaji.
- Three cards (same `Card` + icon + h3 + p structure, role tokens only, icons may change):
  1. Recognition practice — pick hiragana or katakana, a direction (kana → romaji or romaji → kana) and a group or the whole alphabet; answer 10–15 questions with 4 options and see immediately whether you were right.
  2. Mistakes come back — characters you get wrong reappear more often in later sessions.
  3. Progress you can see — every session is saved to your account; group mastery on a 3-level scale, your 5 hardest characters (Hot 5) and past results.
- Nothing in the copy names Astro, Supabase or tooling.

#### 2. Session-dependent hero buttons

**File**: `src/components/Welcome.astro`

**Intent**: Stop showing Sign In / Sign Up to signed-in users and point them to the main flow instead.

**Contract**: optional prop `user?: { email?: string | null } | null`, resolved exactly like `Topbar.astro:5` (`undefined` → `Astro.locals.user`). Guest: "Sign in" (`/auth/signin`, default) and "Sign up" (`/auth/signup`, outline), as today. Signed in: "Start practice" (`/practice`, default) and "View progress" (`/dashboard`, outline). Plain `<a>` with `buttonVariants({ size: "lg" })` as now.

#### 3. Default page title

**File**: `src/layouts/Layout.astro`

**Intent**: Browser tabs show the product name instead of the template name.

**Contract**: `title` default becomes `"HiraKana"`; the prop stays optional.

#### 4. Smoke guard

**File**: `scripts/smoke.mjs`

**Intent**: Prove the new content renders and the starter text is gone, for guests and signed-in users.

**Contract**: the "home renders" step (line 151) adds `text: (html) => html.includes("HiraKana") && html.includes('href="/auth/signup"') && !html.includes("Astro Starter")`. A new step after "signin page redirects signed-in user to dashboard": `"home shows signed-in actions"`, `request("/")`, status 200, text includes "Start practice" and does not include `href="/auth/signin"`.

### Success Criteria:

#### Automated Verification:

- `grep -rn "Astro Starter" src` returns no matches
- `npm run lint` passes
- `npx astro check` passes
- `npm run check:ui` passes
- `npm test` passes
- `npm run build` passes
- `npm run smoke` passes against the preview with local Supabase, including both home steps

#### Manual Verification:

- Signed out, `/` shows the HiraKana hero, three cards and Sign in / Sign up
- Signed in, `/` shows the same text with Start practice and View progress, and both links open the right pages
- The browser tab on `/` reads "HiraKana"

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Kitchen sink and visual proof

### Overview

Show both hero variants and the new card on the landing visual gate, take screenshots and run the e2e suite.

### Changes Required:

#### 1. Landing kitchen sink

**File**: `src/pages/dev/kitchen-sink-landing.astro`

**Intent**: The visual gate covers what the landing now renders.

**Contract**: the "Landing CTAs" card shows both variants (signed out: Sign in / Sign up; signed in: Start practice / View progress) with labels; the "Feature card" sample uses one of the real card texts; the `default` row of the state matrix mentions both CTA variants. Other states stay as they are.

#### 2. Screenshots

**File**: `context/changes/landing-description/screens/`

**Intent**: Visual evidence of the change.

**Contract**: `landing-<before|after>-<signedout|signedin>-<desktop|mobile>.png` at 1280 px and 390 px ("before" taken from `main` before Phase 1 lands, or with `git stash`), plus `kitchen-sink-landing-default-desktop.png`.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` passes
- `npm run lint` passes
- `npm run build` passes
- Playwright e2e suite passes (`auth.setup.ts` still finds exactly one "Dashboard" link on `/`)

#### Manual Verification:

- `/dev/kitchen-sink-landing` shows both CTA variants and the new card text
- Screenshots saved in `context/changes/landing-description/screens/`; at 390 px the hero and cards do not overflow horizontally
- Text is readable on the cosmic background (contrast as in the previous landing screenshots)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human.

---

## Testing Strategy

### Unit Tests:

- None: the change is static Astro markup with no logic beyond the `user` check.

### Integration Tests:

- `npm run smoke`: anonymous home has the HiraKana text and sign-up link and no starter text; signed-in home has "Start practice" and no sign-in link.
- Playwright e2e: the existing suite must stay green, in particular `auth.setup.ts:25`.

### Manual Testing Steps:

1. Open `/` signed out at 1280 px and 390 px; read the hero and the three cards.
2. Sign in; you land on `/`; check the hero buttons and follow both.
3. Open `/dev/kitchen-sink-landing` and compare both CTA variants.

## Performance Considerations

None: same server-rendered page, no new data or requests.

## Migration Notes

None.

## References

- PRD content: `context/foundation/prd.md:18-46`
- Previous landing change: `context/archive/2026-11-29-landing-ui-cleanup/plan.md`
- User resolution pattern: `src/components/Topbar.astro:5`
- E2E constraint: `tests/e2e/auth.setup.ts:25`
- Smoke step format: `scripts/smoke.mjs:151`, `scripts/smoke.mjs:168`, `scripts/smoke.mjs:247`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Landing content and signed-in buttons

#### Automated

- [x] 1.1 `grep -rn "Astro Starter" src` returns no matches — a9ae723
- [x] 1.2 `npm run lint` passes — a9ae723
- [x] 1.3 `npx astro check` passes — a9ae723
- [x] 1.4 `npm run check:ui` passes — a9ae723
- [x] 1.5 `npm test` passes — a9ae723
- [x] 1.6 `npm run build` passes — a9ae723
- [x] 1.7 `npm run smoke` passes against the preview with local Supabase, including both home steps — a9ae723

#### Manual

- [x] 1.8 Signed out, `/` shows the HiraKana hero, three cards and Sign in / Sign up — a9ae723
- [x] 1.9 Signed in, `/` shows the same text with Start practice and View progress, and both links open the right pages — a9ae723
- [x] 1.10 The browser tab on `/` reads "HiraKana" — a9ae723

### Phase 2: Kitchen sink and visual proof

#### Automated

- [x] 2.1 `npm run check:ui` passes — 688463c
- [x] 2.2 `npm run lint` passes — 688463c
- [x] 2.3 `npm run build` passes — 688463c
- [x] 2.4 Playwright e2e suite passes (`auth.setup.ts` still finds exactly one "Dashboard" link on `/`) — 688463c

#### Manual

- [x] 2.5 `/dev/kitchen-sink-landing` shows both CTA variants and the new card text — 688463c
- [x] 2.6 Screenshots saved in `context/changes/landing-description/screens/`; at 390 px the hero and cards do not overflow horizontally — 688463c
- [x] 2.7 Text is readable on the cosmic background (contrast as in the previous landing screenshots) — 688463c
