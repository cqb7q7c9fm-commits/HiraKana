# Results List UI Cleanup Implementation Plan

## Overview

`/results` (the history list) is built from palette and white-alpha classes with a hand-built panel, CTA and row surface. This change makes it read role tokens and the shared `Card` / `buttonVariants()`, adds a real in-layout error state and a perfect-session cue, proves the 7-state matrix on a dev kitchen sink, and extends the existing guard (check + `CLAUDE.md` rule) to the cleaned files. It is a cleanup, not a restyle: layout, copy and `listResults` stay. The detail view `results/[id].astro` is a separate follow-up change (`results-detail-ui-cleanup`).

## Current State Analysis

`src/pages/results/index.astro` has 7 hard-coded scan lines (16, 17, 20, 25, 28, 39, 42), 0 token-role classes and 0 `ui/` imports. The contract exists and is proven by `dashboard.astro`, `practice.astro` and the in-progress `hot-5.astro` (`Card`, `buttonVariants()`, `text-muted-foreground`, plain `text-foreground` headings, in-layout error). The page returns a bare-text 500 outside the layout when Supabase is missing (`:8-10`) and does not catch a `listResults` throw (`:11`, `session-store.ts:204`). The row link, the main click target (up to 20 per page), and the back link have no `focus-visible` style. `results/*` is not in `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs:8-20`) or `lint-staged` (`package.json:60-76`).

## Desired End State

`/results` shows a `Card` with a muted back link, a plain heading and `border-border bg-muted` rows with a `hover:bg-accent` and a visible focus ring; a perfect session (`score === total`) shows its fraction in `text-success`. The empty state's CTA is a `buttonVariants()` link. A failed load renders an in-layout message (`text-destructive`, `role="alert"`) with "Try again" and the back link, status 500. The hard-coded scan on the cleaned files returns 0 (from 7). `/dev/kitchen-sink-results` shows list, long labels, empty and error plus the 7-state table. The next agent is stopped by the check and the `CLAUDE.md` rule.

### Key Discoveries:

- No new token or component is needed: `--card`, `--muted`, `--accent`, `--muted-foreground`, `--destructive`, `--success`, `--ring` are published in `global.css:75-94`; `Card` and `buttonVariants` exist (`ui/card.tsx`, `ui/button.tsx:8`).
- Reference shell and states: `hot-5.astro:35-47`, `HotFiveList.astro:15-49` (error `role="alert"`, empty CTA, rows `border-border bg-muted rounded-xl border px-4 py-3`); reference kitchen sink: `src/pages/dev/kitchen-sink-hot-5.astro`.
- `Button asChild` does not work from Astro: use `buttonVariants()` on a plain `<a>` (`CLAUDE.md` `### UI`, `dashboard.astro:8-9`).
- `bg-cosmic` is already token-derived (`global.css:110-112`), so `index.astro:15` stays.
- `--accent` is 20% white (`global.css:26`) and `--muted` 10% (`:24`), so a `bg-muted` row brightens from today's 5%; to be judged on screenshots.
- `hot-5-ui-cleanup` and `mastery-ui-cleanup` edit the same guard lists (`check-hardcoded-ui.mjs`, `package.json` lint-staged) and `CLAUDE.md`; `hot-5` entries are already merged there.

## What We're NOT Doing

- `src/pages/results/[id].astro` (own follow-up change; it will reuse the shell decisions and `results-format.ts`).
- `listResults`, `session-store.ts`, SQL, API routes, middleware, `results-format.ts`.
- Pagination or a "latest 20" hint (charge C6: product decision, deferred).
- A shared `BackLink`/`PageShell` component and a shared `ErrorNotice` across hot-5/mastery/results (deferred: would touch two active changes; only the local link gets `focus-visible`, and the error markup is a third copy of the `HotFiveList` shape).
- Changing `hot-5.astro`, `mastery.astro` or `Topbar.astro` (its legacy `text-purple-300` link is another view).
- New tokens, `shadcn init`, a second palette, a screenshot test runner, light theme.

## Implementation Approach

Contract before pixels, three phases (the environment/token phase is N/A: every token exists): (1) the view reads tokens and components, with the list extracted into a component so states can render without Supabase; (2) error state, perfect-session cue, kitchen sink and screenshots; (3) guard and rule. The hard-coded scan must only fall phase after phase. Phases 1 and 2 touch only results-index files; shared files (`check-hardcoded-ui.mjs`, `package.json` lint-staged, `CLAUDE.md`) are touched only in Phase 3, re-read first because sibling changes edit them.

## Phase 1: View from tokens and components

### Overview

Charges C1 and C2: replace every literal with a role token and the hand-built panel/CTA/row with `Card`, `buttonVariants()` and token rows; give the interactive elements a visible focus ring.

### Changes Required:

#### 1. List component

**File**: `src/components/results/ResultsList.astro` (new)

**Intent**: Move the list/empty markup out of the page so the page and the kitchen sink render the same component. Rows are `<a>` links with `border-border bg-muted hover:bg-accent focus-visible:ring-ring/50 rounded-xl border px-4 py-3 outline-none focus-visible:ring-3`; the date and secondary text `text-muted-foreground`; label and score `text-foreground`. The empty state text is `text-muted-foreground` and its CTA is `<a href="/practice" class:list={buttonVariants({ size: "lg" })}>Start practice</a>`.

**Contract**: `Props { sessions: SessionRecord[]; failed?: boolean }` (`SessionRecord` from `@/types`, `types.ts:47`). `failed` is added in Phase 2; in this phase the component renders list or empty only. Keep the markup semantics (`<ul>`, link `href={`/results/${session.id}`}`, `formatSessionDate(session.completedAt ?? session.createdAt)`, `ALPHABET_LABELS` · `DIRECTION_LABELS`, `{score ?? 0}/{total}`, `min-w-0` / `break-words` / `shrink-0`) exactly as today.

#### 2. Page

**File**: `src/pages/results/index.astro`

**Intent**: Panel becomes `Card className="w-full max-w-xl gap-0 rounded-2xl p-6 backdrop-blur-xl sm:p-8"`; back link gets `text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-sm outline-none focus-visible:ring-3`; the h1 is plain `text-foreground` (gradient dropped, as in hot-5); the body is `<ResultsList sessions={sessions} />`.

**Contract**: Data code (`listResults`, the guard) unchanged in this phase; the page keeps the `bg-cosmic` wrapper and `min-h-dvh` layout. Use `ring-3`, not `ring-[3px]` (the check flags arbitrary values).

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on `src/pages/results/index.astro` and `src/components/results/ResultsList.astro` returns 0 lines (was 7): `node scripts/check-hardcoded-ui.mjs src/pages/results/index.astro src/components/results/ResultsList.astro`
- `index.astro` imports `@/components/ui/card`; `ResultsList.astro` imports `buttonVariants` from `@/components/ui/button`
- `src/lib` is untouched: `git diff --stat src/lib` is empty
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- With local Supabase, "before" (taken first, from `git stash` or `main`) and "after" screenshots of `/results` with sessions and with none, at 1280 px and 390 px, saved in `screens/` as `results-<before|after>-<list|empty>-<desktop|mobile>.png`; each shade difference explained (rows brighter: 10% vs 5% white; heading no longer gradient; back link no longer purple), no layout shift
- Keyboard: Tab shows the focus ring on the back link, on every session row and on "Start practice"
- Signed out, `/results` redirects to `/auth/signin`
- Contrast of `text-muted-foreground` and `text-foreground` on `bg-muted` (and on `bg-accent` on hover) is readable in the screenshots

**Implementation Note**: Pause for manual confirmation before Phase 2.

---

## Phase 2: States and visual gate

### Overview

Charges C3 and C5 plus the 7-state matrix: a real error state, the perfect-session cue, and a dev page that shows every state.

### Changes Required:

#### 1. Error state in the page and component

**File**: `src/pages/results/index.astro`, `src/components/results/ResultsList.astro`

**Intent**: Replace the bare-text 500 and the uncaught throw with an in-layout error. When `user`/`supabase` is missing or `listResults` throws, the page still renders inside the `Card` with `failed` set and answers with status 500. The component's failed branch shows "Couldn't load your results." in `text-destructive` with `role="alert"`, a muted sentence, and a "Try again" link (`buttonVariants({ variant: "outline", size: "lg" })`, `href="/results"`); the back link stays above.

**Contract**: `try { sessions = await listResults(supabase, user.id) } catch (error) { console.error("results: failed to list sessions", error); failed = true }` (logged with the same `eslint-disable-next-line no-console` comment style as `hot-5.astro:16,27`); `Astro.response.status = 500` when `failed`. Missing config shows the same generic message (no config detail to the user). Message text carries the meaning, not colour alone. `hot-5.astro`, `mastery.astro` and `[id].astro` are not changed.

#### 2. Perfect-session cue

**File**: `src/components/results/ResultsList.astro`

**Intent**: The score fraction is `text-success` when `session.score === session.total`, `text-foreground` otherwise, so perfect sessions stand out in the history.

**Contract**: Colour is not the only signal: the `score/total` text stays, and the row's accessible content is unchanged. No new token (`--success`, `global.css:29`). A session with `score` null is treated as 0 (`?? 0`) and is never "perfect" unless `total` is 0 (not expected: `total` is the question count).

#### 3. Kitchen sink

**File**: `src/pages/dev/kitchen-sink-results.astro` (new)

**Intent**: Dev-only page rendering `ResultsList` from fixtures in the real shell: several rows incl. one perfect and one with `score` null and a long label case, empty, failed; plus the 7-state table.

**Contract**: `export const prerender = false`; returns 404 when `import.meta.env.PROD`; not in `PROTECTED_ROUTES`, not linked. Matrix: default (list), hover (rows, CTA, Try again; interaction), focus-visible (Tab through; interaction), disabled N/A (no control can be disabled on this page), error (failed card), empty (empty card), loading N/A (server-rendered, data awaited before render, no layout shift). Fixtures use `SessionRecord` from `@/types`. Modelled on `kitchen-sink-hot-5.astro`.

#### 3b. Screenshots

**File**: `context/changes/results-index-ui-cleanup/screens/`

**Intent**: Desktop and 390 px screenshots of the kitchen sink plus hover and focus shots.

**Contract**: `kitchen-sink-results-<state>-<desktop|mobile>.png`.

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on `index.astro`, `ResultsList.astro` and `kitchen-sink-results.astro` returns 0 lines
- `kitchen-sink-results.astro` exports `prerender = false` and returns 200 in `npm run dev`; 404 on a production build served locally (`curl -s -o /dev/null -w '%{http_code}'`)
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`
- `npm run smoke` still passes (`/results` anon 302, signed-in 200, `scripts/smoke.mjs:265-266`)

#### Manual Verification:

- Every cell of the 7-state matrix is shown or N/A with a reason; screenshots saved and listed in `change.md`
- Forcing a failure locally (stop Supabase or temporarily break `SUPABASE_URL`) shows the in-layout error with working "Try again" and back links and HTTP 500
- Keyboard focus ring visible on back link, session rows, "Start practice" and "Try again"
- A perfect session shows its fraction in `text-success`, and an imperfect one does not; the fraction is readable in greyscale

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: Guard and rule

### Overview

Charge C4: keep the next agent on the contract.

### Changes Required:

#### 1. Check and hook

**File**: `scripts/check-hardcoded-ui.mjs`, `package.json`

**Intent**: Add `src/pages/results/index.astro`, `src/components/results/ResultsList.astro` and `src/pages/dev/kitchen-sink-results.astro` to `CLEANED_VIEWS` and to the `lint-staged` glob for `check-hardcoded-ui.mjs`.

**Contract**: Re-read both files first; append to whatever lists the sibling changes have already merged (`hot-5` is present in `package.json:70`), never overwrite them. The glob must match all three paths. `results/[id].astro` is not added (not cleaned yet).

#### 2. Rule

**File**: `CLAUDE.md` (`### UI`, outside any `10x-cli` block)

**Intent**: Extend the existing visual-gate line (it already names `/dev/kitchen-sink-hot-5` and the `failed` pattern) with `/dev/kitchen-sink-results` and `src/components/results/ResultsList.astro`.

**Contract**: One short clause; no duplicate block; re-read the file first (it changed on disk during planning).

#### 3. Review

**File**: `context/changes/results-index-ui-cleanup/reviews/`

**Intent**: Run `/10x-impl-review`; triage UI findings by user impact, fix or defer with a reason.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` passes and includes the three results files
- A deliberate literal (`bg-purple-600`) in `index.astro` makes `node scripts/check-hardcoded-ui.mjs` exit non-zero (then reverted)
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- Staging a file with a literal triggers the lint-staged check on commit
- `CLAUDE.md` mentions the results gate and `ResultsList`
- Review findings are fixed or listed as deferred in `change.md`; C6, the shared `BackLink`/`ErrorNotice` and `results/[id].astro` are recorded as deferred

---

## Testing Strategy

### Unit Tests:

- None: no logic changes; `listResults` and `results-format.ts` are untouched. The check script and the kitchen sink are the gates.

### Integration Tests:

- `npm run smoke` against a production preview (auth flow, `/results` anon redirect and signed-in 200).

### Manual Testing Steps:

1. Signed in with sessions (including a perfect one), then with none, at 1280 px and 390 px; compare before/after.
2. Tab through the page; every control shows the `--ring` focus ring.
3. Break Supabase locally; the error state shows with status 500.
4. Signed out, `/results` redirects to `/auth/signin`.
5. Open a row; `/results/<id>` still renders (detail view unchanged).

## Performance Considerations

None: same SSR query; one extra Astro component, no client JS.

## Migration Notes

Presentation only; no data or API change. Rollback is reverting the page, component and dev page; the only behavioural change is the 500 page becoming an in-layout error.

## References

- Related research: `context/changes/results-index-ui-cleanup/research.md`
- Closest precedent: `context/changes/hot-5-ui-cleanup/plan.md`, `src/pages/hot-5.astro:35-47`, `src/components/HotFiveList.astro:15-49`, `src/pages/dev/kitchen-sink-hot-5.astro`
- Reference shells: `src/pages/practice.astro:8-18`, `src/pages/dashboard.astro:5-12`
- Guard: `scripts/check-hardcoded-ui.mjs:8-20`, `package.json:60-76`, `src/middleware.ts:5`
- Smoke: `scripts/smoke.mjs:265-269`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: View from tokens and components

#### Automated

- [x] 1.1 Hard-coded scan on index.astro and ResultsList.astro returns 0 lines — 76d7eb8
- [x] 1.2 index.astro imports Card and ResultsList.astro imports buttonVariants — 76d7eb8
- [x] 1.3 src/lib is untouched — 76d7eb8
- [x] 1.4 Linting, types and build pass — 76d7eb8

#### Manual

- [x] 1.5 Before/after screenshots at 1280 px and 390 px with differences explained — 76d7eb8
- [x] 1.6 Keyboard focus ring on back link, every session row and Start practice — 76d7eb8
- [x] 1.7 Signed-out redirect to /auth/signin — 76d7eb8
- [x] 1.8 Contrast of muted and foreground text on bg-muted and bg-accent is readable — 76d7eb8

### Phase 2: States and visual gate

#### Automated

- [x] 2.1 Hard-coded scan on the three results files returns 0 lines — 22aa4df
- [x] 2.2 Kitchen sink returns 200 in dev and 404 in production build — 22aa4df
- [x] 2.3 Linting, types and build pass — 22aa4df
- [x] 2.4 npm run smoke passes — 22aa4df

#### Manual

- [x] 2.5 Every cell of the 7-state matrix shown or N/A with reason, screenshots saved — 22aa4df
- [x] 2.6 Forced failure shows in-layout error with working links and HTTP 500 — 22aa4df
- [x] 2.7 Focus ring visible on back link, session rows, Start practice and Try again — 22aa4df
- [x] 2.8 Perfect session fraction is text-success, imperfect is not, readable in greyscale — 22aa4df

### Phase 3: Guard and rule

#### Automated

- [x] 3.1 npm run check:ui passes and includes the three results files — 4ca59a3
- [x] 3.2 A deliberate literal makes the check exit non-zero — 4ca59a3
- [x] 3.3 Linting, types and build pass — 4ca59a3

#### Manual

- [x] 3.4 Staged literal triggers the lint-staged check on commit — 4ca59a3
- [x] 3.5 CLAUDE.md mentions the results gate and ResultsList — 4ca59a3
- [x] 3.6 Review findings fixed or deferred with reasons in change.md — 4ca59a3
