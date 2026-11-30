# Starter leftovers and mobile Topbar — Implementation Plan

## Overview

HiraKana was bootstrapped from "10x Astro Starter" and still carries the starter's identity in places users and GitHub visitors see: the README title and screenshot, the favicon, the package name and the docs link in the missing-config banner. Separately, the signed-in Topbar overflows at 390 px and pushes "Sign out" off the screen. Remove the starter identity and give the Topbar a two-row layout on narrow screens.

## Current State Analysis

- `README.md:1-5` — title "10x Astro Starter", `![](./public/template.png)` and "A modern, opinionated starter template…". `README.md:25-28` — `git clone https://github.com/przeprogramowani/10x-astro-starter.git` / `cd 10x-astro-starter`. The note under "Smoke test" says the script "exists primarily to guard the development of the starter itself" and tells the reader to add tests "once you build your own product on top of this starter". The rest (setup, Supabase, deploy, smoke, CI) is current HiraKana documentation.
- `public/template.png` — 1,27 MB, 1492×470, referenced only by `README.md:3`.
- `package.json:2` and `package-lock.json:2,8` — `"name": "10x-astro-starter"` (not user-visible).
- `public/favicon.png` — 32×32, added in commit `6c4acac Bootstrap HiraKana from 10x Astro Starter`; upscaled it is the starter's white-blue wordmark on navy. Linked from `src/layouts/Layout.astro:18` (`<link rel="icon" type="image/png" href="/favicon.png" />`).
- `src/lib/config-status.ts:16` — `docsUrl` of the Supabase banner points at `https://github.com/przeprogramowani/10x-astro-starter#supabase-configuration`. Not in the change notes; found during planning. Users see it on a Worker deployed without secrets.
- `src/components/Topbar.astro:11-30` — one `flex items-center justify-between` row: email `<span>` plus a `flex gap-3` group of Dashboard, Practice, Results and a sign-out form button. Nothing wraps or truncates, so at 390 px the email breaks onto two lines and "Sign out" overflows (`context/archive/2026-11-30-landing-description/screens/landing-after-signedin-mobile.png`). The signed-out branch (two links) fits.
- Topbar is rendered only by `src/components/Welcome.astro:23` and `src/pages/dev/kitchen-sink-landing.astro:89,91`. It is in `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs:48`).

## Desired End State

No project file (README, package files, `src/`, `public/`) names the starter. Out of the check by design: `scripts/smoke.mjs:157`, whose `!html.includes("Astro Starter")` is the guard that keeps the text from coming back, `.claude/skills/` (course skills that legitimately list the starter), `context/` and git history. The browser tab shows a HiraKana kana icon. The banner's docs link opens this project's README. A signed-in user on a 390 px phone sees the email on the first Topbar row (cut with an ellipsis if long) and all four controls on the second row, none clipped; from `sm` (640 px) up the Topbar looks as today.

Verify: `grep -rniE "10x-astro-starter|astro starter|starter" README.md package.json package-lock.json src public` returns nothing; screenshots at 390 px and 1280 px; e2e suite green.

### Key Discoveries:

- `tests/e2e/auth.setup.ts:25` asserts `getByRole("link", { name: "Dashboard" })` is visible on `/` after sign-in. The Topbar link must stay visible at the Playwright viewport and keep its name; nothing may add a second link whose name contains "Dashboard".
- `scripts/smoke.mjs:157` already fails if `/` contains "Astro Starter".
- `src/styles/global.css:14,20` — `--background: oklch(0.166 0.026 269.4)`, `--primary: oklch(0.558 0.288 302.321)`. An SVG favicon cannot read CSS variables, so its colours are literal hex values converted from these tokens.
- The repo remote is `https://github.com/cqb7q7c9fm-commits/HiraKana.git`; the README anchor `#supabase-configuration` exists (`README.md` "## Supabase Configuration").

## What We're NOT Doing

- No hamburger menu, React island or hidden email on mobile (considered; two rows chosen).
- No product screenshot in the README (considered; dropped to avoid an image that goes stale).
- No rewrite of the README's setup, Supabase, deploy, smoke or CI sections beyond the starter-specific sentences named above.
- No PNG/ICO fallback favicon, apple-touch-icon or web manifest.
- No change to the signed-out Topbar layout, Topbar links, other pages' navigation, tokens or `ui/` components.
- No change to the `version` field in `package.json`.

## Implementation Approach

Phase 1 handles the non-UI leftovers together, so a single grep closes them. Phase 2 changes the one view with responsive utilities only (no JS) and proves it through the existing landing kitchen sink, screenshots and the e2e suite.

## Critical Implementation Details

**Favicon glyph**: the "あ" is drawn as SVG `<text>`, so it renders in the viewer's system CJK font. Use a generic `font-family` list ending in `sans-serif`, centre it with `text-anchor="middle"` and `dominant-baseline="central"`, and check it in the tab on the dev machine. Converting the glyph to a `<path>` is acceptable if text rendering looks off.

## Phase 1: Remove starter leftovers

### Overview

Rename the package, replace the README's starter identity, delete the template screenshot, repoint the banner link and replace the favicon.

### Changes Required:

#### 1. Package name

**File**: `package.json`, `package-lock.json`

**Intent**: Give the package the project's name so tooling and lockfile no longer say "10x-astro-starter".

**Contract**: `"name": "hirakana"` in `package.json`; regenerate the two lockfile entries with `npm install --package-lock-only` (no dependency changes in the diff).

#### 2. README

**File**: `README.md`

**Intent**: Make the README describe HiraKana instead of the starter while keeping the current technical docs.

**Contract**: Title `# HiraKana`; the image line removed; the intro sentence replaced with one or two sentences describing the app, consistent with the landing copy in `src/components/Welcome.astro` (learn hiragana and katakana by recognition, mistakes come back, progress saved to your account). "Getting Started" step 1 clones `https://github.com/cqb7q7c9fm-commits/HiraKana.git` and `cd HiraKana`. The "Smoke test" note drops the starter wording: say the script is a fast sanity check that dependency upgrades did not break the build, the Cloudflare adapter or the Supabase auth flow, and that the Vitest and Playwright suites are the real tests. All other sections unchanged.

#### 3. Template screenshot

**File**: `public/template.png`

**Intent**: Delete the starter screenshot; nothing references it once the README line is gone.

**Contract**: File removed.

#### 4. Banner docs link

**File**: `src/lib/config-status.ts`

**Intent**: Send a reader of the missing-Supabase banner to this project's setup instructions.

**Contract**: `docsUrl: "https://github.com/cqb7q7c9fm-commits/HiraKana#supabase-configuration"`; message and label unchanged.

#### 5. Favicon

**File**: `public/favicon.svg` (new), `public/favicon.png` (delete), `src/layouts/Layout.astro`

**Intent**: Replace the starter's icon with a HiraKana mark: the kana "あ" in the primary colour on the app's dark background.

**Contract**: Square SVG (`viewBox="0 0 32 32"`), rounded background in hex of `--background`, glyph in hex of `--primary` (hex computed from the token values in `src/styles/global.css:14,20`). Layout link becomes `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`.

### Success Criteria:

#### Automated Verification:

- No starter references remain: `grep -rniE "10x-astro-starter|astro starter|starter" README.md package.json package-lock.json src public` returns nothing
- `public/template.png` and `public/favicon.png` no longer exist and `public/favicon.svg` exists
- Lockfile is consistent: `npm ci` succeeds
- `npm run lint`, `npx astro check` and `npm test` pass
- `npm run build` succeeds

#### Manual Verification:

- The browser tab on `npm run dev` shows the "あ" icon, legible at tab size
- README renders on GitHub (or a Markdown preview) with the HiraKana title, no broken image and working clone URL
- With `SUPABASE_URL` unset, the banner link opens the HiraKana README at "Supabase Configuration"

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Topbar on mobile

### Overview

Lay out the signed-in Topbar in two rows below `sm`, show it in the kitchen sink with a long email, and prove it with screenshots and the e2e suite.

### Changes Required:

#### 1. Topbar layout

**File**: `src/components/Topbar.astro`

**Intent**: Stop "Sign out" from overflowing on phones by putting the email on its own row below `sm`, cut with an ellipsis when too long, and the four controls on a second row; keep today's single row from `sm` up.

**Contract**: Signed-in container stacks below `sm` and is a `justify-between` row from `sm` (e.g. `flex-col items-start gap-2 sm:flex-row sm:items-center`); the email element gets `min-w-0 max-w-full truncate` (and the full address in `title`); the link group keeps `gap-3` and may wrap (`flex-wrap`) as a last resort. Role tokens and `cn`/`class:list` only, no arbitrary values, so `npm run check:ui` stays green. Signed-out branch unchanged. Link names and order unchanged.

#### 2. Kitchen sink fixture

**File**: `src/pages/dev/kitchen-sink-landing.astro`

**Intent**: Make the truncation and two-row layout visible in the visual gate.

**Contract**: Add a third Topbar fixture "Topbar signed in, long email" with a long address (e.g. `a.very.long.address.for.testing@example.com`); add a sentence to the `default` state's `how` text that the mobile layout is two rows below `sm`, evidence `screens/topbar-after-signedin-mobile.png`.

#### 3. Screenshots

**File**: `context/changes/starter-leftovers/screens/`

**Intent**: Record before/after proof of the fix.

**Contract**: `topbar-before-signedin-mobile.png` (copy of `context/archive/2026-11-30-landing-description/screens/landing-after-signedin-mobile.png` or a fresh capture before editing), `topbar-after-signedin-mobile.png` (390 px, `/` signed in), `topbar-after-signedin-desktop.png` (1280 px, `/` signed in), `kitchen-sink-landing-topbar-mobile.png` (390 px, kitchen sink Topbar card).

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` passes
- `npm run lint` and `npx astro check` pass
- `npm run build` succeeds
- E2E suite passes, including `auth.setup` ("Dashboard" link visible after sign-in): `npx playwright test` against a local Supabase

#### Manual Verification:

- At 390 px, signed in on `/`: email on row one (ellipsis for the long fixture in the kitchen sink), Dashboard, Practice, Results and Sign out on row two, nothing clipped and no horizontal scroll
- At 1280 px the signed-in and signed-out Topbar look as before
- Sign out from the 390 px layout works and returns to `/` signed out
- Keyboard focus ring visible on all four controls at 390 px
- Screenshots saved under `context/changes/starter-leftovers/screens/`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful.

---

## Testing Strategy

### Unit Tests:

- None: no logic changes. `npm test` runs as a regression check.

### Integration Tests:

- `npm run smoke` (existing "home renders" guard against "Astro Starter") and the Playwright e2e suite, whose `auth.setup` depends on the Topbar "Dashboard" link.

### Manual Testing Steps:

1. `npm run dev`, open `/`: tab shows the "あ" icon.
2. Sign in, set the viewport to 390 px: Topbar has two rows, Sign out visible and clickable.
3. Open `/dev/kitchen-sink-landing` at 390 px: long-email fixture is truncated with an ellipsis.
4. Resize to 1280 px: Topbar is a single row as before.

## Performance Considerations

Deleting `template.png` removes 1,27 MB from the repo checkout and the Worker's static assets; the SVG favicon is under 1 KB.

## References

- Change notes: `context/changes/starter-leftovers/change.md`
- Origin: `context/archive/2026-11-30-landing-description/reviews/impl-review.md` (F6)
- Before screenshot: `context/archive/2026-11-30-landing-description/screens/landing-after-signedin-mobile.png`
- Topbar consumers: `src/components/Welcome.astro:23`, `src/pages/dev/kitchen-sink-landing.astro:89-91`
- E2E dependency: `tests/e2e/auth.setup.ts:25`

## Implementation Notes

Deviations from the plan, approved during implementation (added by the implementation review, F1):

- **Phase 1, change 5 (favicon)**: the user supplied their own logo set before implementation started: `public/favicon.png` (64×64, "あア"), `public/apple-touch-icon.png` (180×180), `logo.png` (512×512) and `logo.svg`. No `favicon.svg` was drawn and `favicon.png` was kept. `Layout.astro` links `favicon.png` (`sizes="64x64"`) and `apple-touch-icon.png`; the README header shows `logo.png`. After the review (F2), `logo.png` and `logo.svg` moved from `public/` to `docs/`, because nothing in the app uses them. Progress 1.2 was checked as: `template.png` gone, `favicon.png` and `apple-touch-icon.png` present. Progress 1.6 was checked against the "あア" icon. Commit 24b3022.
- **Phase 2, change 2 (kitchen sink)**: the fixture email was lengthened to `a.very.long.address.for.testing.truncation@subdomain.example.com` (the planned example fitted at 390 px, so no ellipsis showed), and the Topbar card got `min-w-0`, because as a grid item it otherwise grew with the email instead of truncating it. The real landing needs neither: there the Topbar sits in a plain block. Commit f88818b.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Remove starter leftovers

#### Automated

- [x] 1.1 No starter references remain: `grep -rniE "10x-astro-starter|astro starter|starter" README.md package.json package-lock.json src public` returns nothing — 24b3022
- [x] 1.2 `public/template.png` and `public/favicon.png` no longer exist and `public/favicon.svg` exists — 24b3022
- [x] 1.3 Lockfile is consistent: `npm ci` succeeds — 24b3022
- [x] 1.4 `npm run lint`, `npx astro check` and `npm test` pass — 24b3022
- [x] 1.5 `npm run build` succeeds — 24b3022

#### Manual

- [x] 1.6 The browser tab on `npm run dev` shows the "あ" icon, legible at tab size — 24b3022
- [x] 1.7 README renders on GitHub (or a Markdown preview) with the HiraKana title, no broken image and working clone URL — 24b3022
- [x] 1.8 With `SUPABASE_URL` unset, the banner link opens the HiraKana README at "Supabase Configuration" — 24b3022

### Phase 2: Topbar on mobile

#### Automated

- [x] 2.1 `npm run check:ui` passes — f88818b
- [x] 2.2 `npm run lint` and `npx astro check` pass — f88818b
- [x] 2.3 `npm run build` succeeds — f88818b
- [x] 2.4 E2E suite passes, including `auth.setup` ("Dashboard" link visible after sign-in): `npx playwright test` against a local Supabase — f88818b

#### Manual

- [x] 2.5 At 390 px, signed in on `/`: email on row one (ellipsis for the long fixture in the kitchen sink), Dashboard, Practice, Results and Sign out on row two, nothing clipped and no horizontal scroll — f88818b
- [x] 2.6 At 1280 px the signed-in and signed-out Topbar look as before — f88818b
- [x] 2.7 Sign out from the 390 px layout works and returns to `/` signed out — f88818b
- [x] 2.8 Keyboard focus ring visible on all four controls at 390 px — f88818b
- [x] 2.9 Screenshots saved under `context/changes/starter-leftovers/screens/` — f88818b
