# Hot 5 UI Cleanup Implementation Plan

## Overview

`/hot-5` is built from palette and white-alpha classes with a hand-built panel and CTA. This change makes it read role tokens and the shared `Card` / `buttonVariants()`, adds a real in-layout error state, proves the 7-state matrix on a dev kitchen sink, and extends the existing guard (check + `CLAUDE.md` rule) to the cleaned files. It is a cleanup, not a restyle: layout, copy and ranking logic stay.

## Current State Analysis

`src/pages/hot-5.astro` has 8 hard-coded scan lines (21, 22, 25, 30, 33, 42, 46, 50), 0 token-role classes and 0 `ui/` imports. The contract it should use already exists and is proven by `dashboard.astro` and `practice.astro` (`Card`, `buttonVariants()`, `text-muted-foreground`, plain `text-foreground` headings). The page returns a bare-text 500 outside the layout when Supabase is missing (`:7-10`) and does not catch a `getCharStats` throw (`:12`, `session-store.ts:221`). `hot-5.astro` is not in `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs:8`) or `lint-staged` (`package.json:64`).

## Desired End State

`/hot-5` shows a `Card` with a muted back link, a plain heading, `bg-muted` rows with token text, and an empty state whose CTA is a `buttonVariants()` link. A failed load renders an in-layout message (`text-destructive`, `role="alert"`) with "Try again" and back-to-dashboard links and status 500. The hard-coded scan on the cleaned files returns 0 (from 8). `/dev/kitchen-sink-hot-5` shows list, empty and error plus the 7-state table. The next agent is stopped by the check and the `CLAUDE.md` rule.

### Key Discoveries:

- No new token or component is needed: `--card`, `--muted`, `--muted-foreground`, `--destructive`, `--ring` are published in `global.css:75-91`; `Card` and `buttonVariants` exist (`ui/card.tsx`, `ui/button.tsx:8`).
- Reference shell: `practice.astro:8-18` (`Card className="w-full max-w-xl gap-0 rounded-2xl p-6 backdrop-blur-xl sm:p-8"`; back link `text-muted-foreground hover:text-foreground mb-4 inline-block py-2 text-sm hover:underline`).
- `Button asChild` does not work from Astro: use `buttonVariants()` on a plain `<a>` (`CLAUDE.md` `### UI`, `dashboard.astro:8-9`).
- `bg-cosmic` is already token-derived (`global.css:107-109`), so it stays.
- `mastery-ui-cleanup` (untracked, status new) edits the same two guard lists and has the same guard/back-link patterns; `practice-ui-cleanup` also edits them.

## What We're NOT Doing

- Ranking logic (`src/lib/hot-five.ts`), `getCharStats`, SQL, API routes, middleware.
- Other views (`mastery`, `results`, auth) and the shared `BackLink` component (charge C5, deferred; only the local link gets `focus-visible`).
- Unifying the copy "Hot-5" (dashboard) vs "Hot 5" (title/heading): copy-only, dashboard is another view.
- New tokens, `shadcn init`, a second palette, a screenshot test runner, light theme.
- Changing the behaviour of `mastery.astro` to match the new error state (that change should copy it).

## Implementation Approach

Contract before pixels, three phases: (1) the view reads tokens and components, with the list extracted into a component so states can render without Supabase; (2) error state, kitchen sink and screenshots; (3) guard and rule. The hard-coded scan must only fall phase after phase. Phase 1 and 2 touch only the hot-5 files; shared files (`check-hardcoded-ui.mjs`, `package.json` lint-staged, `CLAUDE.md`) are touched only in Phase 3, re-read first because two sibling changes edit them.

## Phase 1: View from tokens and components

### Overview

Charges C1 and C2: replace every literal with a role token and the hand-built panel/CTA with `Card` / `buttonVariants()`.

### Changes Required:

#### 1. List component

**File**: `src/components/HotFiveList.astro` (new), `src/types.ts`

**Intent**: Move the list/empty markup out of the page so the page and the kitchen sink render the same component. Rows use `border border-border bg-muted`, rank and romaji `text-muted-foreground`, kana and counts `text-foreground`; the empty-state text is `text-muted-foreground` and the CTA is `<a href="/practice" class:list={buttonVariants({ size: "lg" })}>Start practice</a>`.

**Contract**: `Props { items: HotFiveItem[]; failed?: boolean }` with `HotFiveItem = CharStat & { hiragana: string; katakana: string }` added to `src/types.ts`. `failed` is added in Phase 2; in this phase the component renders list or empty only. Keep the `<ol aria-label="Your five most difficult characters">`, each `<li>` `aria-label`, `lang="ja"` and `{errors}/{answers}` text exactly as today.

#### 2. Page

**File**: `src/pages/hot-5.astro`

**Intent**: Panel becomes `Card className="w-full max-w-xl gap-0 rounded-2xl p-6 backdrop-blur-xl sm:p-8"`; back link gets `text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-sm outline-none focus-visible:ring-3`; the h1 is plain `text-foreground`; the body is `<HotFiveList items={items} />`.

**Contract**: Data code (`getCharStats`, `rankHotFive`, `KANA` mapping, the guard) unchanged in this phase; page keeps `bg-cosmic` wrapper and `min-h-dvh` layout. Use `ring-3`, not `ring-[3px]` (the check flags arbitrary values).

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on `src/pages/hot-5.astro` and `src/components/HotFiveList.astro` returns 0 lines (was 8): `node scripts/check-hardcoded-ui.mjs src/pages/hot-5.astro src/components/HotFiveList.astro`
- `hot-5.astro` imports `@/components/ui/card`; `HotFiveList.astro` imports `buttonVariants` from `@/components/ui/button`
- `src/lib/hot-five.ts` and `src/lib/services/session-store.ts` are untouched: `git diff --stat src/lib` is empty
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- With local Supabase, "before" (taken first, from `git stash` or `main`) and "after" screenshots of `/hot-5` with errors and with none, at 1280 px and 390 px, saved in `screens/` as `hot-5-<before|after>-<list|empty>-<desktop|mobile>.png`; each shade difference explained (rows brighter: 10% vs 5% white; rank no longer purple; plain heading), no layout shift
- Keyboard: Tab shows the focus ring on the back link and on "Start practice"
- Signed out, `/hot-5` redirects to `/auth/signin`
- Contrast of `text-muted-foreground` and `text-foreground` on `bg-muted` is readable in the screenshots

**Implementation Note**: Pause for manual confirmation before Phase 2.

---

## Phase 2: States and visual gate

### Overview

Charge C3 and the 7-state matrix: a real error state and a dev page that shows every state.

### Changes Required:

#### 1. Error state in the page and component

**File**: `src/pages/hot-5.astro`, `src/components/HotFiveList.astro`

**Intent**: Replace the bare-text 500 and the uncaught throw with an in-layout error. When `user`/`supabase` is missing or `getCharStats` throws, the page still renders inside the `Card` with `failed` set and answers with status 500. The component's failed branch shows "Couldn't load your Hot 5." in `text-destructive` with `role="alert"`, and two links: "Try again" (`buttonVariants({ variant: "outline" })`, `href="/hot-5"`) and the existing back link stays above.

**Contract**: `try { stats = await getCharStats(supabase) } catch (error) { console.error("hot-5: failed to load character stats", error); failed = true }` (the error is logged, not swallowed silently); `Astro.response.status = 500` when `failed`. Message text carries the error meaning, not colour alone. Missing config shows the same generic message (no config detail to the user). `mastery.astro` is not changed.

#### 2. Kitchen sink

**File**: `src/pages/dev/kitchen-sink-hot-5.astro` (new)

**Intent**: Dev-only page rendering `HotFiveList` from fixtures in the real shell: five rows, one row, empty, failed; plus the 7-state table.

**Contract**: `export const prerender = false`; returns 404 when `import.meta.env.PROD`; not in `PROTECTED_ROUTES`, not linked. Matrix: default (list), hover (link/CTA, interaction), focus-visible (Tab through, interaction), disabled N/A (no control can be disabled on this page), error (failed card), empty (empty card), loading N/A (server-rendered, data awaited before render, no layout shift). Fixtures use `HotFiveItem` from `@/types`.

#### 3. Screenshots

**File**: `context/changes/hot-5-ui-cleanup/screens/`

**Intent**: Desktop and 390 px screenshots of the kitchen sink plus hover and focus shots.

**Contract**: `kitchen-sink-hot-5-<state>-<desktop|mobile>.png`.

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on `hot-5.astro`, `HotFiveList.astro` and `kitchen-sink-hot-5.astro` returns 0 lines
- `kitchen-sink-hot-5.astro` exports `prerender = false` and returns 200 in `npm run dev`; 404 on a production build served locally (`curl -s -o /dev/null -w '%{http_code}'`)
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`
- `npm run smoke` still passes (auth flow unaffected)

#### Manual Verification:

- Every cell of the 7-state matrix is shown or N/A with a reason; screenshots saved and listed in `change.md`
- Forcing a failure locally (stop Supabase or temporarily break `SUPABASE_URL`) shows the in-layout error with working "Try again" and back links and HTTP 500
- Keyboard focus ring visible on back link, "Start practice" and "Try again"

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: Guard and rule

### Overview

Charge C4: keep the next agent on the contract.

### Changes Required:

#### 1. Check and hook

**File**: `scripts/check-hardcoded-ui.mjs`, `package.json`

**Intent**: Add `src/pages/hot-5.astro`, `src/components/HotFiveList.astro` and `src/pages/dev/kitchen-sink-hot-5.astro` to `CLEANED_VIEWS` and to the `lint-staged` glob for `check-hardcoded-ui.mjs`.

**Contract**: Re-read both files first; append to whatever lists `practice-ui-cleanup` / `mastery-ui-cleanup` have already merged, never overwrite them. The glob must match all three paths.

#### 2. Rule

**File**: `CLAUDE.md` (`### UI`, outside any `10x-cli` block)

**Intent**: Add `/dev/kitchen-sink-hot-5` to the visual-gate line and note that the Hot 5 list lives in `src/components/HotFiveList.astro` with a `failed` state, so views that load data render an in-layout error instead of a bare 500.

**Contract**: One or two sentences; no duplicate block.

#### 3. Review

**File**: `context/changes/hot-5-ui-cleanup/reviews/`

**Intent**: Run `/10x-impl-review`; triage UI findings by user impact, fix or defer with a reason.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` passes and includes the three hot-5 files
- A deliberate literal (`bg-purple-600`) in `hot-5.astro` makes `node scripts/check-hardcoded-ui.mjs` exit non-zero (then reverted)
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- Staging a file with a literal triggers the lint-staged check on commit
- `CLAUDE.md` mentions the hot-5 gate and `HotFiveList`
- Review findings are fixed or listed as deferred in `change.md`; charge C5 and the "Hot-5/Hot 5" copy are recorded as deferred

---

## Testing Strategy

### Unit Tests:

- None: no logic changes; `rankHotFive` is untouched. The check script and the kitchen sink are the gates.

### Integration Tests:

- `npm run smoke` against a production preview (auth flow, protected redirect).

### Manual Testing Steps:

1. Signed in with errors, then with none, at 1280 px and 390 px; compare before/after.
2. Tab through the page; every control shows the `--ring` focus ring.
3. Break Supabase locally; the error state shows with status 500.
4. Signed out, `/hot-5` redirects to `/auth/signin`.

## Performance Considerations

None: same SSR query; one extra Astro component, no client JS.

## Migration Notes

Presentation only; no data or API change. Rollback is reverting the page, component and dev page; the only behavioural change is the 500 page becoming an in-layout error.

## References

- Related research: `context/changes/hot-5-ui-cleanup/research.md`
- Reference shells: `src/pages/practice.astro:8-18`, `src/pages/dashboard.astro:5-12`
- Kitchen sink precedent: `src/pages/dev/kitchen-sink-practice.astro`, `src/pages/dev/kitchen-sink.astro`
- Previous changes: `context/archive/2026-11-14-dashboard-ui-cleanup/`, `context/changes/practice-ui-cleanup/`, `context/changes/mastery-ui-cleanup/`
- Guard: `scripts/check-hardcoded-ui.mjs:8`, `package.json:60-70`, `src/middleware.ts:5`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: View from tokens and components

#### Automated

- [x] 1.1 Hard-coded scan on hot-5.astro and HotFiveList.astro returns 0 lines — 43a3be8
- [x] 1.2 hot-5.astro imports Card and HotFiveList.astro imports buttonVariants — 43a3be8
- [x] 1.3 src/lib is untouched — 43a3be8
- [x] 1.4 Linting, types and build pass — 43a3be8

#### Manual

- [x] 1.5 Before/after screenshots at 1280 px and 390 px with differences explained — 43a3be8
- [x] 1.6 Keyboard focus ring on back link and Start practice — 43a3be8
- [x] 1.7 Signed-out redirect to /auth/signin — 43a3be8
- [x] 1.8 Contrast of muted and foreground text on bg-muted is readable — 43a3be8

### Phase 2: States and visual gate

#### Automated

- [x] 2.1 Hard-coded scan on the three hot-5 files returns 0 lines — 0cd8975
- [x] 2.2 Kitchen sink returns 200 in dev and 404 in production build — 0cd8975
- [x] 2.3 Linting, types and build pass — 0cd8975
- [x] 2.4 npm run smoke passes — 0cd8975

#### Manual

- [x] 2.5 Every cell of the 7-state matrix shown or N/A with reason, screenshots saved — 0cd8975
- [x] 2.6 Forced failure shows in-layout error with working links and HTTP 500 — 0cd8975
- [x] 2.7 Focus ring visible on back link, Start practice and Try again — 0cd8975

### Phase 3: Guard and rule

#### Automated

- [x] 3.1 npm run check:ui passes and includes the three hot-5 files — 2e6ac93
- [x] 3.2 A deliberate literal makes the check exit non-zero — 2e6ac93
- [x] 3.3 Linting, types and build pass — 2e6ac93

#### Manual

- [x] 3.4 Staged literal triggers the lint-staged check on commit — 2e6ac93
- [x] 3.5 CLAUDE.md mentions the hot-5 gate and HotFiveList — 2e6ac93
- [x] 3.6 Review findings fixed or deferred with reasons in change.md — 2e6ac93
