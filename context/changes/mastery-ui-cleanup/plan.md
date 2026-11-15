# Mastery UI Cleanup Implementation Plan

## Overview

Make `/mastery` (`src/pages/mastery.astro`) read the design tokens and shared components that already exist instead of palette classes and hand-built surfaces. Add one token (`--warning`) and one shared component (`ui/badge.tsx`), extract the group grid into one reusable Astro component, and leave the rule and extended pre-commit check so the page does not regress. One view plus global tokens; no restyle of other views, no logic change.

## Current State Analysis

- Contract variant: existing design system, extended (`dashboard-ui-cleanup`, `practice-ui-cleanup`). Values: `src/styles/global.css`; raw values and mapping: `context/archive/2026-11-14-dashboard-ui-cleanup/tokens.md`, `context/archive/2026-11-14-practice-ui-cleanup/tokens.md`.
- `mastery.astro` has 11 scan hits, 0 role-token classes, 0 imports from `ui/` (`research.md` § View → source).
- Strength map `STRENGTH` uses green/amber/red/white palette classes (`mastery.astro:15-18`); "Mastered" text `text-green-200` (`:56`); pills share `markerBase` (`:21-22,36,49,69`).
- Page surface and group tiles are hand-built (`:27`, `:46`); back link purple (`:28`); h1 gradient (`:31`).
- Roles available: `--success` (`global.css:29`, added by practice-ui-cleanup p2), `--destructive` (`:28`), `--muted-foreground` (`:25`), `--secondary`, `--border`. No warning role.
- No `badge` component in `src/components/ui/` (`button.tsx`, `card.tsx`, `choice-button.tsx`, `LibBadge.astro`).
- Entry guard is correct: `/mastery` is in `PROTECTED_ROUTES` (`middleware.ts:5`). With no stats the page renders 13 groups of "New" (`mastery.ts:32-33,49-58`).

## Desired End State

`/mastery` renders from tokens and `ui/` components only. Strength uses `success`, `warning`, `destructive` and `secondary`/`muted-foreground` roles through one `Badge`, the panel and group tiles are `Card`s, the h1 is plain `text-foreground`, the back link is muted. Strength is still shown by label, symbol and `aria-label`, not only colour. The hard-coded scan on the page, `MasteryGrid.astro` and `badge.tsx` returns 0 (from 11). `/dev/kitchen-sink-mastery` shows the 7-state matrix; `CLEANED_VIEWS` and `lint-staged` cover the cleaned files; `CLAUDE.md` mentions `--warning` and `Badge`.

### Key Discoveries:

- Colour is not the only carrier of strength: label text, symbols ▲◆▼○ and `aria-label` (`mastery.astro:14-19,49,69`; archived plan `plan.md:43,131`), so only colours change.
- `buildGroupMastery` is a pure function (`mastery.ts:49`), so a kitchen sink can render the grid from fixtures without a session once the grid takes `groups` as a prop.
- `Button asChild` does not work from Astro; this change needs no button, so no link helper is required (empty state deferred).
- `dark:` variants in `ui/button.tsx` are inert (`<html>` never gets `dark`); do not copy that pattern into `Badge`.
- `getCharStats` error is intentionally not swallowed (`archive/2026-11-14-group-mastery-view/plan.md:99`; `session-store.ts:218-222`).

## What We're NOT Doing

- No change to `src/lib/mastery.ts`, `getCharStats` or thresholds.
- No empty-state hint for a user with no stats and no new error UI (charge C5 deferred: the all-"New" page is valid output and keeping this a cleanup avoids new copy; bare-text 500 stays consistent with `hot-5` and `results`).
- No change to other views; purple links in `hot-5.astro`, `results/*.astro`, `Topbar.astro` and the shared panel/back-link/h1 pattern across `hot-5` and `results/index` stay (deferred).
- No new npm dependency beyond what the shadcn `badge` file needs (verified after the CLI runs), no `shadcn init`, no second palette, no light theme.
- No Playwright added to the repo; screenshots use a throwaway setup outside it.
- No CI change.

## Implementation Approach

Contract before pixels: library, then token, then view, then states, then guard. The hard-coded scan is re-run after every visual phase and must only fall. Baseline screenshots are taken before the view changes so every difference can be explained. Phase 2 edits `global.css`, which `practice-ui-cleanup` also edits: it starts only when that change's `global.css` work is committed (p2 `dffbf3f`, p3 `6a3db29` already are) and `git status` shows `global.css` clean. The `amber` mapping (`medium`) becomes `--warning`, Tailwind amber-300, mirroring `--success` (green-300).

## Phase 1: Baseline and library

### Overview

Save "before" screenshots of `/mastery` and add the shared `Badge`.

### Changes Required:

#### 1. Badge component

**File**: `src/components/ui/badge.tsx`

**Intent**: One token-based pill for status markers (replaces `markerBase` plus the `STRENGTH` classes), added with the stack's path.

**Contract**: Run `npx shadcn@latest add badge`, then check the new file imports `cn` from `@/lib/utils` and that `package.json` gained no stray `cn` dependency (the CLI has generated both before). Exports `Badge` and `badgeVariants` (cva). Keep the existing variants only if they use role tokens; add `success` (`border-success/40 bg-success/20 text-success`), `warning` (`border-warning/40 bg-warning/20 text-warning`), `destructive` role variant for weak (`border-destructive/40 bg-destructive/20 text-destructive`) and `muted` (`border-border bg-secondary text-muted-foreground`). Accept `className`; focus ring tokens only; no palette classes, hex or arbitrary values. `warning` classes resolve after Phase 2.

#### 2. Baseline screenshots

**File**: `context/changes/mastery-ui-cleanup/screens/`

**Intent**: Capture the current look before any change.

**Contract**: `mastery-<state>-before-<desktop|mobile>.png` for `empty` (account with no answers, all "New"), `mixed` (account with strong/medium/weak groups) at 1280 px and 390 px (4 files). Taken against `npm run dev` with a throwaway Playwright setup outside the repo, signed in with a local test account; seed answers through the practice flow or the database.

### Success Criteria:

#### Automated Verification:

- `src/components/ui/badge.tsx` exists, exports `Badge` and `badgeVariants`, and `git diff --stat package.json package-lock.json` shows no new dependency besides what shadcn lists for badge (expected: none)
- Hard-coded scan on `src/components/ui/badge.tsx` returns 0 lines
- Linting and types pass: `npm run lint` and `npx astro check`
- 4 baseline files exist: `ls context/changes/mastery-ui-cleanup/screens/mastery-*-before-*.png | wc -l` prints `4`

#### Manual Verification:

- Baseline screenshots show the empty and mixed states at both widths

**Implementation Note**: After automated verification passes, pause for manual confirmation before Phase 2.

---

## Phase 2: Token values — `warning`

### Overview

Add the one missing role token. Additive; no existing value changes.

### Changes Required:

#### 1. Token

**File**: `src/styles/global.css`

**Intent**: Add `--warning` to the shared `:root, .dark` block and publish it as `--color-warning` in `@theme inline`, so `text-warning`, `border-warning/40` and `bg-warning/20` exist. Value is Tailwind amber-300, `oklch(0.879 0.169 91.605)`.

**Contract**: No other token changes; extend the `Source:` comment to name amber-300 as the source of `--warning`. Precondition: `git status --short src/styles/global.css` is empty when starting (no uncommitted edit by another change); otherwise stop and coordinate.

#### 2. Raw values record

**File**: `context/changes/mastery-ui-cleanup/tokens.md`

**Intent**: Persist the new token, its source and the literal → role mapping so the next session does not re-invent it.

**Contract**: Table: `green-400/40 bg-green-500/20 text-green-200` → `Badge success` (`border-success/40 bg-success/20 text-success`); `amber-*` (same pattern) → `Badge warning`; `red-*` → `Badge destructive`; `white/20 bg-white/10 text-blue-100/80` → `Badge muted`; `border-white/10 bg-white/10` → `Card` (`--card` is the same value); `border-white/10 bg-white/5` → `border-border bg-secondary`; `text-blue-100/80` → `text-muted-foreground`; `purple-300` link → `text-muted-foreground hover:text-foreground`; gradient h1 → `text-foreground`; `text-green-200` → `text-success`. Name the accepted shade shifts (green-200 text → green-300 `--success`, etc.).

### Success Criteria:

#### Automated Verification:

- `tokens.md` exists in the change folder; `global.css` has `--warning:` in the shared block and `--color-warning:` in `@theme inline`
- The change to `global.css` is additive: `git diff --numstat src/styles/global.css` shows 0 deleted lines
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- A signed-in `/dashboard` and `/practice` render unchanged (the token is additive)

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: View — mastery from tokens and components

### Overview

Rewrite the page from tokens, `Card` and `Badge`, extract the grid. No logic change.

### Changes Required:

#### 1. Grid component

**File**: `src/components/mastery/MasteryGrid.astro`

**Intent**: Render the strength legend and the group tiles from a `groups` prop, so the page and the kitchen sink use one markup. Holds the `STRENGTH` presentation map (label, symbol, `Badge` variant) instead of the page.

**Contract**: Props `{ groups: GroupMastery[] }` (type from `@/lib/mastery`). Legend list `aria-label="Strength scale"` stays; each group is a `Card` tile (`className` for padding/gap; Astro elements get `class`); `Badge` for group and character strength with the same `aria-label` strings (`Group X: Strong`, `ka: Medium`); "Mastered" `text-success`; counts and romaji `text-muted-foreground`; `lang="ja"` stays. Because `Badge` is a React component rendered from Astro, it receives `className` (no client directive needed; it is static).

#### 2. Page

**File**: `src/pages/mastery.astro`

**Intent**: Use `Card` for the page surface, muted back link, plain `text-foreground` h1, and `MasteryGrid`.

**Contract**: Route, auth guard, the bare-text 500 branch, `getCharStats`/`buildGroupMastery` calls and link target (`/dashboard`) unchanged. No palette names, arbitrary values or hex. `bg-cosmic` wrapper stays.

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on `mastery.astro`, `MasteryGrid.astro` and `badge.tsx` returns 0 lines (was 11)
- `MasteryGrid.astro` imports `@/components/ui/badge` and `@/components/ui/card`; `mastery.astro` imports `@/components/ui/card` and `MasteryGrid`
- Logic untouched: `git diff --stat src/lib src/middleware.ts` is empty
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- "After" screenshots saved as `mastery-<state>-after-<desktop|mobile>.png`; each difference from the baseline explained (shade shifts, plain heading, muted link); no layout shift and no horizontal scroll at 390 px
- Strength is still readable in greyscale (label and symbol visible)
- Tab shows the focus ring on the back link; signed out, `/mastery` redirects to `/auth/signin`

**Implementation Note**: Pause for manual confirmation before Phase 4.

---

## Phase 4: States and visual gate — kitchen sink

### Overview

Prove the 7-state matrix on fixtures and save the screenshots as review evidence.

### Changes Required:

#### 1. Mastery kitchen sink

**File**: `src/pages/dev/kitchen-sink-mastery.astro`

**Intent**: Dev-only page rendering `MasteryGrid` from fixtures built with `buildGroupMastery` (all-new, mixed, all-strong) plus every `Badge` variant, and the 7-state table.

**Contract**: `export const prerender = false`; returns 404 when `import.meta.env.PROD`; not in `PROTECTED_ROUTES`, not linked; fixtures use `CharStat` from `@/types`; tokens and components only. Matrix: default (grid), hover (N/A with reason: no interactive control other than the back link, hover shown by screenshot of the link), focus-visible (back link, interaction screenshot), disabled (N/A: no disabled control), error (N/A: page has no input or recoverable action; DB failure is not swallowed by design), empty (shown as the all-new fixture; guidance deferred with reason), loading (N/A: server-rendered, no skeleton).

### Success Criteria:

#### Automated Verification:

- `kitchen-sink-mastery.astro` exists, exports `prerender = false`, returns 200 in `npm run dev` and 404 on a fresh production build served with `wrangler dev`
- Hard-coded scan on it returns 0 lines
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- The page shows all four strength variants of `Badge`, the three grid fixtures and every matrix cell (shown or N/A with reason)
- Success, warning, destructive and muted text are readable on the card and page background (contrast by eye)
- Desktop and 390 px screenshots (`kitchen-sink-mastery-<state>-<desktop|mobile>.png`) are saved in the change's `screens/`

**Implementation Note**: Pause for manual confirmation before Phase 5.

---

## Phase 5: Guard — rule and check

### Overview

Extend the existing check and rule to the cleaned view.

### Changes Required:

#### 1. Check list and hook

**Files**: `scripts/check-hardcoded-ui.mjs`, `package.json`

**Intent**: Add `mastery.astro`, `components/mastery/MasteryGrid.astro`, `ui/badge.tsx` and `dev/kitchen-sink-mastery.astro` to `CLEANED_VIEWS` and the `lint-staged` glob.

**Contract**: No change to regex or exit codes; no new dependency. If `practice-ui-cleanup` p5 changed the same two files since, merge into its list instead of overwriting.

#### 2. Agent rule

**File**: `CLAUDE.md`

**Intent**: In the `### UI` block mention `--warning` (next to `--success`), `ui/badge` for status markers, `/dev/kitchen-sink-mastery` as the mastery gate, and the extended cleaned-views list.

**Contract**: Outside any `<!-- BEGIN @przeprogramowani/10x-cli -->` block; no rule encourages arbitrary values; merge with the practice change's edits to the same block.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` exits 0 on the default list (now including the mastery files) and `node scripts/check-hardcoded-ui.mjs` exits 1 on a throwaway file containing `bg-amber-500`
- Staging a throwaway `bg-green-600` in `src/pages/mastery.astro` makes `npx lint-staged` exit non-zero, and the tree is restored afterwards
- `CLAUDE.md` mentions `--warning`, `badge` and `kitchen-sink-mastery`, and passes `npx prettier --check CLAUDE.md`
- Build and smoke pass: `npm run build` and `npm run smoke`

#### Manual Verification:

- `/10x-impl-review mastery-ui-cleanup` was run and every UI finding is fixed or recorded as deferred with a reason
- The merge checklist `.claude/skills/10x-ui/references/ui-quality-checklist.md` was walked, and CI is not treated as the gate

---

## Testing Strategy

### Unit Tests:

- None (no test runner in the repo); the check script is verified by one passing and one deliberately failing input.

### Integration Tests:

- `npm run smoke` for the auth flow after the token and component changes.

### Manual Testing Steps:

1. Phase 1: baseline screenshots (empty and mixed accounts).
2. After each visual phase: re-run the scan and compare screenshots at desktop and 390 px.
3. Tab to the back link; view the page in greyscale.

## Performance Considerations

None: no new request or dependency beyond the shadcn file; the kitchen-sink route returns 404 in production.

## Migration Notes

Phase 2 is additive; rollback is reverting `global.css`. Phase 3 changes markup and classes only; reverting the page and `MasteryGrid.astro` restores the old look; no data is affected.

## References

- Related research: `context/changes/mastery-ui-cleanup/research.md`
- Sibling change: `context/archive/2026-11-14-practice-ui-cleanup/plan.md` (token `--success`, kitchen sink pattern)
- Token source: `src/styles/global.css`; view: `src/pages/mastery.astro`; logic: `src/lib/mastery.ts:32-69`
- Archived design decisions: `context/archive/2026-11-14-group-mastery-view/plan.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline and library

#### Automated

- [x] 1.1 `src/components/ui/badge.tsx` exists, exports `Badge` and `badgeVariants`, and `git diff --stat package.json package-lock.json` shows no new dependency besides what shadcn lists for badge (expected: none) — 04a921f
- [x] 1.2 Hard-coded scan on `src/components/ui/badge.tsx` returns 0 lines — 04a921f
- [x] 1.3 Linting and types pass: `npm run lint` and `npx astro check` — 04a921f
- [x] 1.4 4 baseline files exist: `ls context/changes/mastery-ui-cleanup/screens/mastery-*-before-*.png | wc -l` prints `4` — 04a921f

#### Manual

- [x] 1.5 Baseline screenshots show the empty and mixed states at both widths — 04a921f

### Phase 2: Token values — `warning`

#### Automated

- [x] 2.1 `tokens.md` exists in the change folder; `global.css` has `--warning:` in the shared block and `--color-warning:` in `@theme inline` — 8ad5915
- [x] 2.2 The change to `global.css` is additive: `git diff --numstat src/styles/global.css` shows 0 deleted lines — 8ad5915
- [x] 2.3 Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build` — 8ad5915

#### Manual

- [x] 2.4 A signed-in `/dashboard` and `/practice` render unchanged (the token is additive) — 8ad5915

### Phase 3: View — mastery from tokens and components

#### Automated

- [x] 3.1 Hard-coded scan on `mastery.astro`, `MasteryGrid.astro` and `badge.tsx` returns 0 lines (was 11) — e8a77bf
- [x] 3.2 `MasteryGrid.astro` imports `@/components/ui/badge` and `@/components/ui/card`; `mastery.astro` imports `@/components/ui/card` and `MasteryGrid` — e8a77bf
- [x] 3.3 Logic untouched: `git diff --stat src/lib src/middleware.ts` is empty — e8a77bf
- [x] 3.4 Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build` — e8a77bf

#### Manual

- [x] 3.5 "After" screenshots saved as `mastery-<state>-after-<desktop|mobile>.png`; each difference from the baseline explained; no layout shift and no horizontal scroll at 390 px — e8a77bf
- [x] 3.6 Strength is still readable in greyscale (label and symbol visible) — e8a77bf
- [x] 3.7 Tab shows the focus ring on the back link; signed out, `/mastery` redirects to `/auth/signin` — e8a77bf

### Phase 4: States and visual gate — kitchen sink

#### Automated

- [x] 4.1 `kitchen-sink-mastery.astro` exists, exports `prerender = false`, returns 200 in `npm run dev` and 404 on a fresh production build served with `wrangler dev` — c9ac979
- [x] 4.2 Hard-coded scan on `kitchen-sink-mastery.astro` returns 0 lines — c9ac979
- [x] 4.3 Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build` — c9ac979

#### Manual

- [x] 4.4 The page shows all four strength variants of `Badge`, the three grid fixtures and every matrix cell (shown or N/A with reason) — c9ac979
- [x] 4.5 Success, warning, destructive and muted text are readable on the card and page background (contrast by eye) — c9ac979
- [x] 4.6 Desktop and 390 px screenshots are saved in the change's `screens/` — c9ac979

### Phase 5: Guard — rule and check

#### Automated

- [x] 5.1 `npm run check:ui` exits 0 on the default list (now including the mastery files) and `node scripts/check-hardcoded-ui.mjs` exits 1 on a throwaway file containing `bg-amber-500` — c81c580
- [x] 5.2 Staging a throwaway `bg-green-600` in `src/pages/mastery.astro` makes `npx lint-staged` exit non-zero, and the tree is restored afterwards — c81c580
- [x] 5.3 `CLAUDE.md` mentions `--warning`, `badge` and `kitchen-sink-mastery`, and passes `npx prettier --check CLAUDE.md` — c81c580
- [x] 5.4 Build and smoke pass: `npm run build` and `npm run smoke` — c81c580

#### Manual

- [x] 5.5 `/10x-impl-review mastery-ui-cleanup` was run and every UI finding is fixed or recorded as deferred with a reason — a636e26
- [x] 5.6 The merge checklist `.claude/skills/10x-ui/references/ui-quality-checklist.md` was walked, and CI is not treated as the gate
