# Landing page that describes HiraKana — Plan Brief

> Full plan: `context/changes/landing-description/plan.md`

## What & Why

After sign-in the user lands on `/`, which still shows the "10x Astro Starter" template: a starter headline, cards about auth and tooling, and Sign In / Sign Up buttons even when already signed in. The page should instead explain what HiraKana does.

## Starting Point

`src/components/Welcome.astro` holds the starter hero and three cards; `src/layouts/Layout.astro:10` sets the default tab title to "10x Astro Starter". The view already uses role tokens (cleaned in `landing-ui-cleanup`) and has a visual gate at `/dev/kitchen-sink-landing`.

## Desired End State

Everyone on `/` sees "HiraKana", a one-line explanation and three cards: recognition practice, mistakes come back more often, and visible progress (mastery, Hot 5, saved results). Guests get Sign in / Sign up; signed-in users get Start practice and View progress. Tabs read "HiraKana" and no starter text remains.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Who sees the description | Everyone (guest and signed-in) | Guests learn what the app is before signing up, and there is one view to maintain. |
| Language | English | Matches the rest of the UI and `<html lang="en">`. |
| Signed-in hero buttons | Start practice + View progress | Leads to the main PRD flow and removes the misleading sign-in buttons. |
| Copy source | PRD and implemented features only | No claims about the writing path, OAuth or mistakes-only mode. |
| "View progress" label | Not "Dashboard" | A second "Dashboard" link would break `tests/e2e/auth.setup.ts:25` (strict mode). |
| Implementation | Edit `Welcome.astro` in place | No new component is needed for a static view. |

## Scope

**In scope:**
- New hero and card copy in `Welcome.astro`, session-dependent buttons
- Default title "HiraKana" in `Layout.astro`
- Smoke assertions for the guest and signed-in home
- Kitchen sink update and before/after screenshots

**Out of scope:**
- Redirecting signed-in users from `/` to `/dashboard` (considered and deferred: it would hide the description from signed-in users; can be a separate change, see the plan's notes)
- Polish copy or i18n
- Topbar, Banner, tokens, background or shared UI components

## Architecture / Approach

`Welcome.astro` resolves `user` the same way `Topbar.astro` does (prop override, else `Astro.locals.user`) and picks the button pair from it; the rest of the page is static markup built from `Card`, `buttonVariants` and role tokens. `scripts/smoke.mjs` checks the rendered HTML for the new text and the absence of the starter text.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Landing content and signed-in buttons | HiraKana copy, button variants, title, smoke guard | Copy promising a feature that does not exist |
| 2. Kitchen sink and visual proof | Both variants on the gate, screenshots, e2e green | Link name collision in the e2e setup |

**Prerequisites:** local Supabase (Docker) for `npm run smoke` and the e2e suite.
**Estimated effort:** one short session across 2 phases.

## Open Risks & Assumptions

- Card copy is condensed from the PRD; the exact wording is the implementer's, constrained to implemented features.
- The "before" screenshots must be taken before Phase 1 lands.

## Success Criteria (Summary)

- A guest and a signed-in user both understand from `/` what HiraKana does.
- A signed-in user sees practice and progress buttons, never Sign in / Sign up.
- `npm run smoke`, `check:ui` and the e2e suite pass, and "Astro Starter" is gone from `src/`.
