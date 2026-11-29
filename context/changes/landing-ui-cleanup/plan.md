# Landing UI Cleanup Implementation Plan

## Overview

The landing page `/` (`Welcome.astro`, `Topbar.astro`) and the config `Banner.astro` that `Layout.astro` renders on every route are built from palette and white-alpha classes, hand-built buttons and cards, hex values in a scoped `<style>` and inline `rgba()`. This change makes them read role tokens and the shared `Card`/`buttonVariants`, fixes the two rule violations in `ui/button.tsx`, deletes the unused `ui/LibBadge.astro`, proves the 7-state matrix on a dev kitchen sink and extends the existing guard (check, lint-staged, `CLAUDE.md`) to the cleaned files. It is a cleanup, not a restyle: layout, copy, routes and auth behaviour stay. It follows `results-detail-ui-cleanup` (archived). The auth views are handled by another change and are not touched.

## Current State Analysis

Pre-audit scan (`10x-ui`, 2026-11-15): `Welcome.astro` 20 hits, `Topbar.astro` 9, `Banner.astro` 9, `ui/LibBadge.astro` 2, `ui/button.tsx` 2 (rule violations, not literals in a view). `Welcome.astro` has a gradient heading (`:22`), three orbs with `bg-purple-500/20`, `h-[350px]`, `blur-[120px]` (`:7-9`), a star field with inline `rgba(255,255,255,…)` (`:14`), CTA links built by hand with `bg-purple-600` (`:31`, `:37`) and three `border-white/10 bg-white/5` feature cards (`:46`, `:68`, `:90`). `Topbar.astro` uses `border-white/10 bg-white/5`, `text-purple-300`, `text-blue-100/70` (`:5-34`) and is imported only by `Welcome` (it reads `Astro.locals.user`, so the signed-in links are not reachable from a fixture). `Banner.astro` styles three variants in a scoped `<style>` with `#dbeafe`/`#fee2e2`/… (`:27-41`); only `variant="error"` is used (`Layout.astro:23`), for the missing-Supabase message. `LibBadge.astro` has no importer. `button.tsx:8` has `focus-visible:ring-[3px]` and `:14` `text-white` in the destructive variant. `smoke.mjs:69` already asserts `/` returns 200. `/` is not in `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs`) or `lint-staged`.

## Desired End State

`/` shows the same layout with token colours: plain `text-foreground` heading, `text-muted-foreground` lead, `buttonVariants()` CTAs (default and outline), `Card`s for the features, orbs and stars from tokens. `Topbar` is a token-coloured bar with visible focus on every link and button. The config banner renders from tokens in all three variants without a `<style>` block. `button.tsx` follows the `ring-3`/token rule, `LibBadge.astro` is gone. The scan returns 0 on the cleaned files (from 40 across the three views plus the two rule fixes). `/dev/kitchen-sink-landing` shows every state plus the 7-state table. The check and `CLAUDE.md` rule keep the next agent on the contract.

### Key Discoveries:

- No new token or component is needed: `--primary`, `--ring`, `--card`, `--muted`, `--muted-foreground`, `--accent`, `--destructive`, `--warning` are in `global.css`; `Card` and `buttonVariants` exist. One token-derived utility (`bg-stars`) is added next to `bg-cosmic` (`global.css:110`), the same way `bg-cosmic` already encodes a token gradient.
- Precedent: headings became plain `text-foreground` and links got `focus-visible:ring-3 ring-ring/50` in `results/index.astro:30-44` and `results/[id].astro`; badges map status to tokens in `ui/badge.tsx:13-16` (`border-destructive/40 bg-destructive/20 text-foreground`, `border-warning/40 bg-warning/20 text-warning`, `border-border bg-secondary text-muted-foreground`).
- `Button asChild` does not work from Astro: use `buttonVariants()` on a plain `<a>` (`CLAUDE.md` `### UI`).
- Tailwind 4 has dynamic spacing (`size-88` = 22rem ≈ 352px, close to the 350px orbs) and `blur-3xl` (64px). The old `blur-[100px]`/`[120px]`/`[140px]` become scale blurs; the orbs are decorative, so a visible but small difference is checked in screenshots rather than reproduced px for px.
- `bg-cosmic` is token-derived, so the wrappers keep it.
- `bg-destructive text-white` on `ui/button.tsx:14` renders white on a light red (`--destructive` L 0.70); `text-foreground` is the same colour, so the token swap is visually neutral. A contrast problem there is a pre-existing token question and is noted, not fixed here.

## What We're NOT Doing

- Auth views, `kitchen-sink-auth`, auth components and their entries in `check-hardcoded-ui.mjs`/`lint-staged`/`CLAUDE.md` (another change).
- Landing copy, routes, the signed-in/out logic of `Topbar`, the missing links to Hot 5 and Mastery in `Topbar`, the Polish text of the config message in `config-status.ts` (all deferred; they are content or behaviour, not UI contract).
- New tokens, `shadcn init`, a screenshot test runner, a light theme, a shared `PageShell`.
- Removing the `info`/`warning` variants of `Banner` (kept, mapped to tokens).
- Fixing destructive-button contrast (pre-existing token value).

## Implementation Approach

Contract before pixels, four phases. (1) shared files first: `button.tsx` and the dead `LibBadge`, so shared-component fallout is visible alone; (2) the views read tokens and components, with a `bg-stars` utility for the star field; (3) states, kitchen sink and screenshots; (4) guard, rule and review. The scan must only fall phase after phase. Phases 1-3 touch only landing and shared-UI files; the shared guard files (`check-hardcoded-ui.mjs`, `package.json` lint-staged, `CLAUDE.md`) are touched only in Phase 4 and re-read first because the auth change edits them.

## Phase 1: Shared UI fixes

### Overview

Bring `ui/button.tsx` in line with the written rule and delete the unused starter badge, with no visual change.

### Changes Required:

#### 1. Button

**File**: `src/components/ui/button.tsx`

**Intent**: Replace the arbitrary focus ring and the literal white text so the shared button obeys `CLAUDE.md`.

**Contract**: `focus-visible:ring-[3px]` → `focus-visible:ring-3` (`:8`); destructive variant `text-white` → `text-foreground` (`:14`). No variant added or removed, no prop change. Keep the file's `cn` import as is.

#### 2. Dead component

**File**: `src/components/ui/LibBadge.astro` (delete)

**Intent**: Remove an unused starter component whose literals would otherwise be copied.

**Contract**: Confirm with a repo-wide search that nothing imports `LibBadge` before deleting; `git rm`.

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on `src/components/ui/button.tsx` returns 0 lines: `node scripts/check-hardcoded-ui.mjs src/components/ui/button.tsx`
- `LibBadge` has no importer and the file is gone: `grep -r LibBadge src` returns nothing
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- Dashboard, practice and results kitchen sinks look unchanged (buttons default/outline/destructive; focus ring still 3px at 50% `--ring` on Tab)

**Implementation Note**: Pause for manual confirmation before Phase 2.

---

## Phase 2: Views from tokens and components

### Overview

`Welcome`, `Topbar` and `Banner` read role tokens and the shared `Card`/`buttonVariants`; the star field and orbs come from tokens.

### Changes Required:

#### 1. Star field utility

**File**: `src/styles/global.css`

**Intent**: Express the three-layer star field as a token-derived utility next to `bg-cosmic`, so the view carries no inline `rgba()`.

**Contract**: `@utility bg-stars` with the same three radial gradients and `background-size`/`background-position` as `Welcome.astro:14`, colour from `color-mix(in oklch, var(--foreground) 15% | 10% | 7%, transparent)` (the same alphas as today). Re-read the file first; add the utility only, touch no value in `:root`/`.dark`.

#### 2. Landing

**File**: `src/components/Welcome.astro`

**Intent**: Orbs use `bg-primary/20`, `bg-ring/15`, `bg-accent/10` with scale sizes (`size-88`, `size-64`, `size-72`) and scale blurs (`blur-3xl`); the star div uses `bg-stars`; the h1 is plain `text-foreground` (no gradient); the lead is `text-muted-foreground`; the two CTAs are plain `<a>` with `buttonVariants({ size: "lg" })` (Sign In, default) and `buttonVariants({ variant: "outline", size: "lg" })` (Sign Up); the three feature cards are `Card` with `backdrop-blur-xl`, icons `text-primary`, titles `text-foreground`, text `text-muted-foreground`.

**Contract**: Copy, order, the `bg-cosmic` wrapper, section structure and the `href`s unchanged. Use `class` for Astro elements (not `className`); `Card` is the React component from `@/components/ui/card` (as in `results/[id].astro`), so pass `className`. Use `ring-3`, not `ring-[3px]`. Check at 1280 px and 390 px that the layout does not shift and the hero stays centred.

#### 3. Topbar

**File**: `src/components/Topbar.astro`

**Intent**: A token-coloured bar (`border-border bg-card text-muted-foreground`), links `text-primary`-family replaced by `text-muted-foreground hover:text-foreground`, with a visible `focus-visible` ring on every link and the sign-out button.

**Contract**: Add an optional prop `user?: { email?: string | null } | null`; when it is `undefined` the component keeps reading `Astro.locals.user` (production behaviour unchanged), when passed (kitchen sink) it overrides. Links `/dashboard`, `/practice`, `/results`, the sign-out form (`POST /api/auth/signout`) and the signed-out links stay exactly as today. Shared link class: `rounded-sm text-sm outline-none transition-colors hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50`.

#### 4. Banner

**File**: `src/components/Banner.astro`

**Intent**: Drop the scoped `<style>` block and map the variants to tokens: `error` → `border-destructive/40 bg-destructive/20 text-foreground`, `warning` → `border-warning/40 bg-warning/20 text-warning`, `info` → `border-border bg-muted text-foreground` (the shape of `ui/badge.tsx:13-16`).

**Contract**: Props (`variant`), `role` (`alert` for error, `status` otherwise) and the slot stay. Base classes: `border-b px-4 py-3 text-center text-sm`; links inside the slot stay underlined and semibold (`[&_a]:font-semibold [&_a]:underline`). Use `class:list` (Astro), no concatenated strings. The error variant must stay legible without relying on colour alone (the "Uwaga:" label and message text remain).

### Success Criteria:

#### Automated Verification:

- Hard-coded scan returns 0 lines (was 40): `node scripts/check-hardcoded-ui.mjs src/components/Welcome.astro src/components/Topbar.astro src/components/Banner.astro`
- `Welcome.astro` imports `@/components/ui/card` and `buttonVariants`; `Banner.astro` has no `<style>` block
- `src/lib` is untouched: `git diff --stat src/lib` is empty
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- "Before" screenshots (taken first, from `main` or `git stash`) and "after" of `/` signed out and signed in, and of the banner with `SUPABASE_URL` unset, at 1280 px and 390 px, saved in `screens/` as `landing-<before|after>-<signedout|signedin|banner>-<desktop|mobile>.png`; each difference explained (heading no longer gradient, buttons now shadcn `Button` shapes, card tone, orb blur), no layout shift
- Keyboard: Tab shows the focus ring on Topbar links, the sign-out button, Sign In and Sign Up
- Contrast of `text-muted-foreground` and `text-foreground` on `bg-card` and `bg-cosmic` is readable in the screenshots

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: States and visual gate

### Overview

A dev page that renders every state of the landing, the topbar and the banner without Supabase or a session.

### Changes Required:

#### 1. Kitchen sink

**File**: `src/pages/dev/kitchen-sink-landing.astro` (new)

**Intent**: Dev-only page rendering `Welcome` content pieces from the real components and fixtures: `Topbar` signed out and signed in (via the `user` prop), the three `Banner` variants, plus the landing itself (link to `/`), and the 7-state table.

**Contract**: `export const prerender = false`; returns 404 when `import.meta.env.PROD`; not in `PROTECTED_ROUTES`, not linked. Matrix: default (shown), hover (links and CTAs; interaction), focus-visible (Tab; interaction), disabled N/A (no control can be disabled: links and one form button), error (banner `error`; the landing itself has no error state), empty N/A (static content, no data), loading N/A (server-rendered, nothing awaited, no layout shift). Modelled on `kitchen-sink-results-detail.astro`.

#### 2. Screenshots

**File**: `context/changes/landing-ui-cleanup/screens/`

**Intent**: Desktop and 390 px screenshots of the kitchen sink, hover, focus and greyscale shots, and the real `/` with the banner.

**Contract**: `kitchen-sink-landing-<state>-<desktop|mobile>.png`. Save them in this change and list them in `change.md` (the previous change shipped without them).

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on the three views and `kitchen-sink-landing.astro` returns 0 lines
- `kitchen-sink-landing.astro` exports `prerender = false`, returns 200 in `npm run dev` and 404 on a production build served locally (`curl -s -o /dev/null -w '%{http_code}'`)
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`
- `npm run smoke` still passes (`scripts/smoke.mjs:69`: home 200)

#### Manual Verification:

- Every cell of the 7-state matrix is shown or N/A with a reason; screenshots exist under `screens/` and are listed in `change.md`
- Focus ring visible on Topbar links, sign-out, Sign In and Sign Up
- Banner variants are readable and the error text carries the meaning without colour

**Implementation Note**: Pause for manual confirmation before Phase 4.

---

## Phase 4: Guard and rule

### Overview

Keep the next agent on the contract.

### Changes Required:

#### 1. Check and hook

**File**: `scripts/check-hardcoded-ui.mjs`, `package.json`

**Intent**: Add `src/components/Welcome.astro`, `src/components/Topbar.astro`, `src/components/Banner.astro`, `src/components/ui/button.tsx` and `src/pages/dev/kitchen-sink-landing.astro` to `CLEANED_VIEWS` and to `lint-staged` with the same `check-hardcoded-ui.mjs` command.

**Contract**: Re-read both files first and append to what the auth change has merged or left uncommitted; never overwrite. `button.tsx` already satisfies the check after Phase 1. Verify the new glob matches the five paths with picomatch (as done for the `[id]` bracket glob) and does not match `src/pages/index.astro`.

#### 2. Rule

**File**: `CLAUDE.md` (`### UI`, outside any `10x-cli` block)

**Intent**: Extend the visual-gate line with `/dev/kitchen-sink-landing` (landing: `Topbar` signed in/out, `Banner` variants), and note that the config `Banner` uses role tokens.

**Contract**: One short clause; no duplicate block; re-read the file first (auth also edits this line).

#### 3. Review

**File**: `context/changes/landing-ui-cleanup/reviews/`

**Intent**: Run `/10x-impl-review`; triage by user impact, fix or defer with a reason in `change.md`, recording the deferred `Topbar` navigation (no Hot 5/Mastery), the Polish banner copy and the destructive-button contrast.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` passes and includes the five files
- A deliberate literal (`bg-purple-600`) in `Welcome.astro` makes `node scripts/check-hardcoded-ui.mjs` exit non-zero (then reverted)
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- Staging a landing file with a literal triggers the lint-staged check on commit
- `CLAUDE.md` mentions the landing gate and the token-based `Banner`
- Review findings are fixed or listed as deferred in `change.md`

---

## Testing Strategy

### Unit Tests:

- None: no logic changes (the `Topbar` prop only overrides a read of `Astro.locals.user`). The check script and the kitchen sink are the gates.

### Integration Tests:

- `npm run smoke` against a production preview (`/` returns 200, signed-out and signed-in flows unchanged).

### Manual Testing Steps:

1. Open `/` signed out and signed in, at 1280 px and 390 px; compare before/after.
2. Tab through the page; every link and button shows the `--ring` focus ring.
3. Unset `SUPABASE_URL` locally; the error banner renders from tokens on `/` and on another route.
4. Open `/dev/kitchen-sink-landing`; every state is visible.
5. Click Sign In and Sign Up; they still go to `/auth/signin` and `/auth/signup`.

## Performance Considerations

None: same SSR, no client JS; one CSS utility.

## Migration Notes

Presentation only; no data or API change. Rollback is reverting the views, the utility and `button.tsx`. Behavioural change: none (the `Topbar` prop is optional and defaults to current behaviour).

## References

- Closest precedent: `context/archive/2026-11-15-results-detail-ui-cleanup/plan.md`, `src/pages/results/[id].astro`, `src/components/ui/badge.tsx:13-16`, `src/pages/dev/kitchen-sink-results-detail.astro`
- Current views: `src/components/Welcome.astro`, `src/components/Topbar.astro`, `src/components/Banner.astro`, `src/layouts/Layout.astro:23`, `src/components/ui/button.tsx:8,14`
- Guard: `scripts/check-hardcoded-ui.mjs`, `package.json` lint-staged
- Smoke: `scripts/smoke.mjs:69`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Shared UI fixes

#### Automated

- [x] 1.1 Hard-coded scan on button.tsx returns 0 lines — 4cc8629
- [x] 1.2 LibBadge has no importer and the file is gone — 4cc8629
- [x] 1.3 Linting, types and build pass — 4cc8629

#### Manual

- [x] 1.4 Dashboard, practice and results kitchen sinks look unchanged, focus ring intact — 4cc8629

### Phase 2: Views from tokens and components

#### Automated

- [x] 2.1 Hard-coded scan on Welcome, Topbar and Banner returns 0 lines — 88cc120
- [x] 2.2 Welcome imports Card and buttonVariants, Banner has no style block — 88cc120
- [x] 2.3 src/lib is untouched — 88cc120
- [x] 2.4 Linting, types and build pass — 88cc120

#### Manual

- [x] 2.5 Before/after screenshots at 1280 px and 390 px with differences explained — 99771ca
- [x] 2.6 Keyboard focus ring on Topbar links, sign-out, Sign In and Sign Up — 0356d5b
- [x] 2.7 Contrast of muted and foreground text on card and cosmic backgrounds is readable — 0356d5b

### Phase 3: States and visual gate

#### Automated

- [x] 3.1 Hard-coded scan on the views and kitchen sink returns 0 lines — 0ae5383
- [x] 3.2 Kitchen sink returns 200 in dev and 404 in production build — 0ae5383
- [x] 3.3 Linting, types and build pass — 0ae5383
- [x] 3.4 npm run smoke passes — 0ae5383

#### Manual

- [x] 3.5 Every cell of the 7-state matrix shown or N/A with reason, screenshots saved and listed in change.md — 99771ca
- [x] 3.6 Focus ring visible on Topbar links, sign-out, Sign In and Sign Up — 0ae5383
- [x] 3.7 Banner variants readable, error text carries the meaning without colour — 0ae5383

### Phase 4: Guard and rule

#### Automated

- [x] 4.1 npm run check:ui passes and includes the five files — 8a0817c
- [x] 4.2 A deliberate literal makes the check exit non-zero — 8a0817c
- [x] 4.3 Linting, types and build pass — 8a0817c

#### Manual

- [x] 4.4 Staged literal triggers the lint-staged check on commit — 8a0817c
- [x] 4.5 CLAUDE.md mentions the landing gate and the token-based Banner — 8a0817c
- [x] 4.6 Review findings fixed or deferred with reasons in change.md
