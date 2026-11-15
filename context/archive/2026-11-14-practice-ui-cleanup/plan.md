# Practice UI Cleanup Implementation Plan

## Overview

Make the `/practice` screen (`src/pages/practice.astro` plus the five React components in `src/components/practice/`) read the design tokens and shared components that already exist, instead of palette classes and `Button` overrides. Add one token (`--success`) and one shared component (`ui/choice-button.tsx`), give the Start / Practice again buttons a loading indicator, and leave a rule plus an extended pre-commit check so the screen does not regress. One screen plus global tokens; no restyle of other views.

## Current State Analysis

- Contract variant: existing design system, extended by `dashboard-ui-cleanup` (cosmic values in `:root, .dark`, `Card`, `buttonVariants`, `### UI` block in `CLAUDE.md`, `scripts/check-hardcoded-ui.mjs`, `/dev/kitchen-sink`). Values and sources: `context/archive/2026-11-14-dashboard-ui-cleanup/tokens.md`.
- The screen has scan hits on 36 lines in 5 files (`practice.astro` 2, `SetupStep.tsx` 10, `QuestionStep.tsx` 10, `SummaryStep.tsx` 9, `SyncBanner.tsx` 5; `PracticeApp.tsx` 0) and uses 0 token-role classes (`research.md` § View → source).
- All 5 `Button` call sites override the component with palette classes (`SetupStep.tsx:135`, `QuestionStep.tsx:98`, `SummaryStep.tsx:89,98`, `SyncBanner.tsx:25`).
- Selected/unselected choice buttons are hand-built in 3 places (`SetupStep.tsx:47-65,96-114`, `QuestionStep.tsx:56-77`) with their own `ring-[3px] ring-purple-300/60`; keyboard behaviour comes from `useRadioGroup.ts:7-49`.
- No `success` token exists; green is used for correct answers and "Saved" (`QuestionStep.tsx:68,85`, `SyncBanner.tsx:16`, `SummaryStep.tsx:68`).
- After Start the button is disabled for up to 2500 ms with no feedback (`SetupStep.tsx:138`, `charStats.ts:4`, `usePracticeSession.ts:36-43`).
- Entry guard is correct: `/practice` is protected (`middleware.ts:5,19-23`).

## Desired End State

`/practice` renders from tokens and `ui/` components only. Correct/wrong/saved states use `success` and `destructive` roles, choice and answer buttons share one `ChoiceButton`, the screen surface is a `Card`, headings are plain `text-foreground`, links are muted, Start and Practice again show a spinner and "Starting…" while loading, and every control shows the `--ring` focus ring. The hard-coded scan on the screen's files returns 0 (from 36). `/dev/kitchen-sink-practice` shows the 7-state matrix; `CLEANED_VIEWS` and `lint-staged` cover the cleaned files; `CLAUDE.md` mentions the new token and component.

### Key Discoveries:

- Correct/wrong feedback is not colour-only (icons `QuestionStep.tsx:72-73`, screen-reader text `:75-76,91`, words `:86`), so only colours change.
- All six view files take plain props, so a kitchen sink can render them from fixtures without a session (`research.md` § Architecture Insights).
- Tailwind 4.3.3 has `ring-3` (3 px ring; verified by compiling the utility), so the check script's arbitrary-value pattern needs no change; `ring-[3px]` is replaced instead.
- `dark:` variants in `ui/button.tsx` are inert (`<html>` never gets `dark`), so `outline` renders an opaque `bg-background` fill (archived `tokens.md`, "Known limitation").
- `SubmitButton.tsx` already shows a spinner while pending (`border-primary-foreground/30 border-t-primary-foreground … animate-spin`): precedent for the loading indicator.

## What We're NOT Doing

- No change to other views; the 4 purple back-links in `hot-5.astro:22`, `mastery.astro:28`, `results/index.astro:17` and `Topbar.astro` stay (deferred C5).
- No new npm dependency, no Radix `RadioGroup`/`ToggleGroup`, no `shadcn init`; `useRadioGroup.ts` and the other hooks stay as they are.
- No behaviour change beyond the loading indicator on Start / Practice again; no change to session, sync or answer logic and none to `PracticeApp.tsx`.
- No light theme or dark toggle; the `bg-cosmic` wrapper stays (already token-based); `ring-[3px]` in `ui/button.tsx` stays (not a cleaned file).
- No Playwright (or any screenshot tool) added to the repo; screenshots are taken with a throwaway setup outside it.
- No CI change.

## Implementation Approach

Contract before pixels: baseline and library, then the token, then the view, then states and gate, then the guard. The 10x-ui hard-coded scan is re-run after every visual phase and must only fall. Baseline screenshots of the real flow are taken before any file changes so every later difference can be explained (no baseline is updated to make a gate pass). Token choices that shift shades slightly (selected/unselected surfaces, success and destructive tones, muted links) are verified by before/after screenshots rather than assumed equal.

## Phase 1: Baseline and library

### Overview

Save "before" screenshots of the real practice flow and add the shared choice component.

### Changes Required:

#### 1. Choice component

**File**: `src/components/ui/choice-button.tsx`

**Intent**: One token-based button for selected/unselected choices and answer options, replacing three hand-built copies. It owns colours, border, focus ring and transition; callers pass only layout classes (min height, text size, grid).

**Contract**: Exports `ChoiceButton` and `choiceButtonVariants` (cva, same style as `button.tsx`). Variants: `default` (unselected, `bg-secondary`, `border-input`, `hover:bg-accent`), `selected` (`border-ring bg-primary/40`), `correct` (`border-success bg-success/30 ring-2 ring-success`), `wrong` (`border-destructive bg-destructive/30 ring-2 ring-destructive`), `dimmed` (answered, not chosen, `text-foreground/50`). Focus ring `focus-visible:ring-ring/50 focus-visible:ring-3 outline-none`. Accepts `React.ComponentProps<"button">` including `ref` (needed by `useRadioGroup.itemProps`). Uses `cn()` from `@/lib/utils`; no palette classes, hex or arbitrary values. Depends on the `--success` token added in Phase 2 (classes may be written now; they resolve after Phase 2).

#### 2. Baseline screenshots

**File**: `context/changes/practice-ui-cleanup/screens/`

**Intent**: Capture the current look of every step of the flow before it changes.

**Contract**: PNG files named `practice-<step>-before-<desktop|mobile>.png` for six steps (`setup`, `question`, `correct`, `wrong`, `summary-mistakes`, `summary-perfect`) at 1280 px and 390 px wide (12 files). Taken against `npm run dev` with a throwaway Playwright setup outside the repo (no change to `package.json`), signed in with a local test account, driving a real session (answer wrong on purpose for `wrong` and `summary-mistakes`, all correct for `summary-perfect`).

### Success Criteria:

#### Automated Verification:

- `src/components/ui/choice-button.tsx` exists, exports `ChoiceButton` and `choiceButtonVariants`, and `git diff --stat package.json package-lock.json` is empty
- Hard-coded scan on `src/components/ui/choice-button.tsx` returns 0 lines
- Linting and type checks pass: `npm run lint` and `npx astro check`
- 12 baseline files exist: `ls context/changes/practice-ui-cleanup/screens/practice-*-before-*.png | wc -l` prints `12`

#### Manual Verification:

- The baseline screenshots show every step of the flow (setup, unanswered question, correct, wrong, summary with mistakes, perfect summary) at both widths

**Implementation Note**: After automated verification passes, pause for manual confirmation before Phase 2.

---

## Phase 2: Token values — `success`

### Overview

Add the one missing role token. The change is additive; no existing value changes.

### Changes Required:

#### 1. Token

**File**: `src/styles/global.css`

**Intent**: Add `--success` to the shared `:root, .dark` block and publish it as `--color-success` in `@theme inline`, so `text-success`, `border-success`, `bg-success/30` and `ring-success` exist. Use Tailwind green-300, `oklch(0.871 0.15 154.449)`, which is used as a text, border, ring and 30% background tone.

**Contract**: No other token value changes; existing names and the `Source:` comment remain; extend the comment to mention green-300 as the source of `--success`.

#### 2. Raw values record

**File**: `context/changes/practice-ui-cleanup/tokens.md`

**Intent**: Persist the new token, its source and the mapping from the old literals to roles so the next session does not re-invent it.

**Contract**: Table literal → role (e.g. `green-200 text` → `text-success`, `green-300 border`/`ring` → `border-success`/`ring-success`, `green-500/30` → `bg-success/30`, `red-*` → `destructive`, `white/5|10|20` → `secondary`/`accent`/`input`, `blue-100/70|80` → `muted-foreground`, `purple-300` selected border → `border-ring`, `bg-purple-500/40` → `bg-primary/40`, `text-white` → `text-foreground`) with the accepted shade shifts.

### Success Criteria:

#### Automated Verification:

- `tokens.md` exists in the change folder; `global.css` has `--success:` in the shared block and `--color-success:` in `@theme inline`
- The change to `global.css` is additive: `git diff --numstat src/styles/global.css` shows 0 deleted lines
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- A signed-in `/dashboard` renders unchanged (the token is additive)

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: View — practice from tokens and components

### Overview

Rewrite the five styled files from tokens, `Card`, `Button` and `ChoiceButton`; add the loading indicator. No logic changes.

### Changes Required:

#### 1. Page surface

**File**: `src/pages/practice.astro`

**Intent**: Replace the hand-built surface with `Card` (`className` for width, padding and blur) and make the back-link muted (`text-muted-foreground hover:text-foreground hover:underline`).

**Contract**: Route, link target (`/dashboard`) and `<PracticeApp client:load />` unchanged. React components receive `className`; Astro elements receive `class`. No palette names, arbitrary values or hex.

#### 2. Setup step

**File**: `src/components/practice/SetupStep.tsx`

**Intent**: `ChoiceGroup` and `GroupChoice` render `ChoiceButton` (`default`/`selected`); labels `text-muted-foreground`; heading plain `text-foreground`; Start is a default-variant `Button` without palette overrides and shows a spinner and "Starting…" while `starting` is true.

**Contract**: `useRadioGroup` usage, `role="radiogroup"`/`role="radio"`, `aria-checked`, `itemProps` ref and `onKeyDown` unchanged. Start keeps `disabled={starting}`; while loading its content is the spinner (as in `SubmitButton.tsx`) plus "Starting…"; otherwise `Play` icon plus "Start". Layout classes (`min-h-16`, grid) stay on the caller.

#### 3. Question step

**File**: `src/components/practice/QuestionStep.tsx`

**Intent**: Answer options use `ChoiceButton` variants (`default` before answering; `correct`, `wrong`, `dimmed` after); counters and prompt use `text-muted-foreground` / `text-foreground`; result line uses `text-success` / `text-destructive`; Next is a default `Button` without overrides.

**Contract**: `disabled={answered}`, icons (`Check`/`X`), `sr-only` text, `aria-live` region, focus-on-Next behaviour and `lang` attributes unchanged.

#### 4. Summary step

**File**: `src/components/practice/SummaryStep.tsx`

**Intent**: Heading plain `text-foreground`; score and secondary text on tokens; "Perfect session" line `text-success`; mistake rows on `border-border bg-secondary`; "Practice again" default `Button` with the same loading indicator; "Change settings" `Button variant="outline"` without overrides; "View history" link muted.

**Contract**: `SyncBanner` usage, `useFocusOnChange`, props and callbacks unchanged.

#### 5. Sync banner

**File**: `src/components/practice/SyncBanner.tsx`

**Intent**: Status text uses `text-muted-foreground` (saving), `text-success` (saved), `text-destructive` (failed); Retry is a plain `Button variant="outline" size="sm"`; the sign-in link hover uses `hover:text-foreground`.

**Contract**: Statuses, `aria-live`, messages and the `sessionExpired` branch unchanged.

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on `practice.astro`, `SetupStep.tsx`, `QuestionStep.tsx`, `SummaryStep.tsx` and `SyncBanner.tsx` returns 0 lines (was 36)
- `SetupStep.tsx` and `QuestionStep.tsx` import `@/components/ui/choice-button`, and `practice.astro` imports `@/components/ui/card`
- Hooks are untouched: `git diff --stat src/components/hooks src/components/practice/PracticeApp.tsx` is empty
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- "After" screenshots of the six steps at 1280 px and 390 px are saved as `practice-<step>-after-<desktop|mobile>.png`, and each difference from the baseline is explained (shade shifts for selected/unselected, correct/wrong, muted links, plain headings); no layout shift
- Keyboard: Tab enters each choice group, arrows/Home/End move selection as before, every control shows the focus ring, and after answering focus lands on Next
- Start shows the spinner and "Starting…" while stats load (verified with a deliberately slow `/api/practice/stats`) and returns to "Start" if the session is restarted
- Signed out, `/practice` redirects to `/auth/signin`

**Implementation Note**: Pause for manual confirmation before Phase 4.

---

## Phase 4: States and visual gate — kitchen sink

### Overview

Prove the 7-state matrix on fixtures and save the screenshots as review evidence.

### Changes Required:

#### 1. Practice kitchen sink

**File**: `src/pages/dev/kitchen-sink-practice.astro`

**Intent**: Dev-only page rendering the screen's components from fixtures: `ChoiceButton` in every variant and disabled; `SetupStep` (idle and `starting`); `QuestionStep` (unanswered, answered correct, answered wrong); `SummaryStep` (with mistakes, perfect); `SyncBanner` (pending, saved, failed, session expired), plus a 7-state table: default, hover, focus-visible (interaction), disabled (`ChoiceButton`, Start while loading), error (sync failed), empty ("Perfect session"), loading ("Starting…").

**Contract**: `export const prerender = false`; returns a 404 when `import.meta.env.PROD`; not in `PROTECTED_ROUTES`, not linked from any page; fixtures use `KANA`/`buildSession` types from `@/types`; tokens and components only.

#### 2. Screenshots

**File**: `context/changes/practice-ui-cleanup/screens/`

**Intent**: Store desktop and 390 px screenshots of the page plus hover and keyboard-focus shots.

**Contract**: `kitchen-sink-practice-<state>-<desktop|mobile>.png`.

### Success Criteria:

#### Automated Verification:

- `src/pages/dev/kitchen-sink-practice.astro` exists, exports `prerender = false`, returns 200 in `npm run dev` and `404` on a fresh production build served with `wrangler dev` (`curl -s -o /dev/null -w '%{http_code}'`)
- Hard-coded scan on `src/pages/dev/kitchen-sink-practice.astro` returns 0 lines
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- The page shows default, disabled, error, empty and loading cells; hover and focus-visible are demonstrated by interaction screenshots
- Success, destructive and muted text are readable on the card and on the page background (minimum contrast check by eye)
- Desktop and 390 px screenshots are saved in `context/changes/practice-ui-cleanup/screens/`

**Implementation Note**: Pause for manual confirmation before Phase 5.

---

## Phase 5: Guard — rule and check

### Overview

Extend the existing check and rule to cover the cleaned screen.

### Changes Required:

#### 1. Check list and hook

**Files**: `scripts/check-hardcoded-ui.mjs`, `package.json`

**Intent**: Add the cleaned files (`practice.astro`, the five practice components, `ui/choice-button.tsx`, `dev/kitchen-sink-practice.astro`) to `CLEANED_VIEWS` and to the `lint-staged` glob so a literal in them fails the commit.

**Contract**: No change to the regex or the script's exit codes; `lint-staged` keeps one entry for the script with a glob that matches all cleaned paths; no new dependency.

#### 2. Agent rule

**File**: `CLAUDE.md`

**Intent**: Update the `### UI` block: `--success` exists (use `text-success`/`border-success`/`bg-success/30`), choice and answer buttons use `ui/choice-button`, `/dev/kitchen-sink-practice` is the practice gate, `ring-3` instead of `ring-[3px]`, and the cleaned-views list now includes the practice screen.

**Contract**: Written outside any `<!-- BEGIN @przeprogramowani/10x-cli -->` block; no rule encourages arbitrary values.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` exits 0 on the default list (now including the practice files), and `node scripts/check-hardcoded-ui.mjs` exits 1 on a throwaway file containing `bg-green-500`
- Staging a throwaway `bg-purple-600` in `src/components/practice/SetupStep.tsx` makes `npx lint-staged` exit non-zero, and the tree is restored afterwards
- `CLAUDE.md` mentions `--success`, `choice-button` and `kitchen-sink-practice`, and passes `npx prettier --check CLAUDE.md`
- Build and smoke pass: `npm run build` and `npm run smoke` (needs local Supabase and a production-build server, as in the CI `smoke` job)

#### Manual Verification:

- `/10x-impl-review practice-ui-cleanup` was run and every UI finding is fixed or recorded as deferred with a reason
- The merge checklist `.claude/skills/10x-ui/references/ui-quality-checklist.md` was walked, and CI is not treated as the gate

---

## Testing Strategy

### Unit Tests:

- None (no test runner in the repo); the check script is verified by one passing and one deliberately failing input.

### Integration Tests:

- `npm run smoke` for the auth and session flow after the token and component changes.

### Manual Testing Steps:

1. Before Phase 3: baseline screenshots of the six steps (Phase 1).
2. After each visual phase: re-run the scan and compare screenshots at desktop and 390 px.
3. Tab, arrow and Home/End through the three choice groups; answer correctly and wrongly and watch focus; hold `/api/practice/stats` slow to see "Starting…".

## Performance Considerations

None: no new dependency or request; the spinner is CSS; the kitchen-sink routes return 404 in production.

## Migration Notes

Phase 2 is additive; rollback is reverting `global.css`. Phase 3 changes only classes and the Start/Practice again content, so reverting the five files restores the old look; no data is affected.

## References

- Related research: `context/changes/practice-ui-cleanup/research.md`
- Previous change: `context/archive/2026-11-14-dashboard-ui-cleanup/` (plan, tokens.md, reviews/impl-review.md)
- Token source: `src/styles/global.css`; Button variants: `src/components/ui/button.tsx:8-30`
- Entry guard: `src/middleware.ts:5,19-23`; spinner precedent: `src/components/auth/SubmitButton.tsx`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline and library

#### Automated

- [x] 1.1 `src/components/ui/choice-button.tsx` exists, exports `ChoiceButton` and `choiceButtonVariants`, and `git diff --stat package.json package-lock.json` is empty — 9a8f90c
- [x] 1.2 Hard-coded scan on `src/components/ui/choice-button.tsx` returns 0 lines — 9a8f90c
- [x] 1.3 Linting and type checks pass: `npm run lint` and `npx astro check` — 9a8f90c
- [x] 1.4 12 baseline files exist: `ls context/changes/practice-ui-cleanup/screens/practice-*-before-*.png | wc -l` prints `12` — 9a8f90c

#### Manual

- [x] 1.5 The baseline screenshots show every step of the flow (setup, unanswered question, correct, wrong, summary with mistakes, perfect summary) at both widths — 9a8f90c

### Phase 2: Token values — `success`

#### Automated

- [x] 2.1 `tokens.md` exists in the change folder; `global.css` has `--success:` in the shared block and `--color-success:` in `@theme inline` — dffbf3f
- [x] 2.2 The change to `global.css` is additive: `git diff --numstat src/styles/global.css` shows 0 deleted lines — dffbf3f
- [x] 2.3 Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build` — dffbf3f

#### Manual

- [x] 2.4 A signed-in `/dashboard` renders unchanged (the token is additive) — dffbf3f

### Phase 3: View — practice from tokens and components

#### Automated

- [x] 3.1 Hard-coded scan on `practice.astro`, `SetupStep.tsx`, `QuestionStep.tsx`, `SummaryStep.tsx` and `SyncBanner.tsx` returns 0 lines (was 36) — 6a3db29
- [x] 3.2 `SetupStep.tsx` and `QuestionStep.tsx` import `@/components/ui/choice-button`, and `practice.astro` imports `@/components/ui/card` — 6a3db29
- [x] 3.3 Hooks are untouched: `git diff --stat src/components/hooks src/components/practice/PracticeApp.tsx` is empty — 6a3db29
- [x] 3.4 Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build` — 6a3db29

#### Manual

- [x] 3.5 "After" screenshots of the six steps at 1280 px and 390 px are saved as `practice-<step>-after-<desktop|mobile>.png`, and each difference from the baseline is explained; no layout shift — 6a3db29
- [x] 3.6 Keyboard: Tab enters each choice group, arrows/Home/End move selection as before, every control shows the focus ring, and after answering focus lands on Next — 6a3db29
- [x] 3.7 Start shows the spinner and "Starting…" while stats load (verified with a deliberately slow `/api/practice/stats`) and returns to "Start" if the session is restarted — 6a3db29
- [x] 3.8 Signed out, `/practice` redirects to `/auth/signin` — 6a3db29

### Phase 4: States and visual gate — kitchen sink

#### Automated

- [x] 4.1 `src/pages/dev/kitchen-sink-practice.astro` exists, exports `prerender = false`, returns 200 in `npm run dev` and `404` on a fresh production build served with `wrangler dev` — 8e2fc1f
- [x] 4.2 Hard-coded scan on `src/pages/dev/kitchen-sink-practice.astro` returns 0 lines — 8e2fc1f
- [x] 4.3 Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build` — 8e2fc1f

#### Manual

- [x] 4.4 The page shows default, disabled, error, empty and loading cells; hover and focus-visible are demonstrated by interaction screenshots — 8e2fc1f
- [x] 4.5 Success, destructive and muted text are readable on the card and on the page background (minimum contrast check by eye) — 8e2fc1f
- [x] 4.6 Desktop and 390 px screenshots are saved in `context/changes/practice-ui-cleanup/screens/` — 8e2fc1f

### Phase 5: Guard — rule and check

#### Automated

- [x] 5.1 `npm run check:ui` exits 0 on the default list (now including the practice files), and `node scripts/check-hardcoded-ui.mjs` exits 1 on a throwaway file containing `bg-green-500` — a3b9630
- [x] 5.2 Staging a throwaway `bg-purple-600` in `src/components/practice/SetupStep.tsx` makes `npx lint-staged` exit non-zero, and the tree is restored afterwards — a3b9630
- [x] 5.3 `CLAUDE.md` mentions `--success`, `choice-button` and `kitchen-sink-practice`, and passes `npx prettier --check CLAUDE.md` — a3b9630
- [x] 5.4 Build and smoke pass: `npm run build` and `npm run smoke` (needs local Supabase and a production-build server, as in the CI `smoke` job) — a3b9630

#### Manual

- [x] 5.5 `/10x-impl-review practice-ui-cleanup` was run and every UI finding is fixed or recorded as deferred with a reason — 4d2eb77
- [x] 5.6 The merge checklist `.claude/skills/10x-ui/references/ui-quality-checklist.md` was walked, and CI is not treated as the gate — a3b9630
