# Result Detail UI Cleanup Implementation Plan

## Overview

`/results/[id]` (one saved session: score, date, characters to review) is built from palette and white-alpha classes with a hand-built panel, a gradient heading and a bare-text 500. This change makes it read role tokens and the shared `Card`, moves the body into a component so every state renders without Supabase, adds a real in-layout error state next to the existing 404, proves the 7-state matrix on a dev kitchen sink and extends the existing guard (check, lint-staged, `CLAUDE.md`) to the cleaned files. It is a cleanup, not a restyle: layout, copy, `getResult` and `results-format.ts` stay. It follows the closed `results-index-ui-cleanup` change, which deferred this view.

## Current State Analysis

`src/pages/results/[id].astro` has 10 hard-coded scan lines (28, 29, 35, 41, 42, 47, 50, 53, 57, 67), 0 token-role classes and 0 `ui/` imports. The contract is proven by `results/index.astro`, `ResultsList.astro` and `hot-5.astro` (`Card`, `text-muted-foreground`, plain `text-foreground` heading, `border-border bg-muted` rows, in-layout error with `role="alert"`). The page returns a bare-text 500 outside the layout when Supabase is missing (`:9-11`) and does not catch a `getResult` throw (`:12`, `session-store.ts:185-193`, which throws via `findSession`/`loadAnswers`). "Result not found" (404) is already in-layout (`:63-68`) but uses literals. The back link has no `focus-visible` style. `results/[id]` is not in `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs:8-30`) or `lint-staged` (`package.json:60-80`). `scripts/smoke.mjs:274-276` already asserts 200 (own), 404 (other user's) and 404 (unknown id) for this route.

## Desired End State

`/results/<id>` shows a `Card` with a muted back link, a plain `text-foreground` heading, the score fraction in `text-foreground` (or `text-success` for a perfect session), muted date and labels, and "Characters to review" rows in `border-border bg-muted`. A perfect session shows its fraction and its message in `text-success`. A missing session renders the in-layout 404 card (token colours, back link). A failed load (missing Supabase or a thrown `getResult`) renders an in-layout `role="alert"` message in `text-destructive` with "Try again" and the back link, HTTP 500. The scan on the cleaned files returns 0 (from 10). `/dev/kitchen-sink-results-detail` shows every state plus the 7-state table. The check and the `CLAUDE.md` rule keep the next agent on the contract.

### Key Discoveries:

- No new token or component is needed: `--card`, `--muted`, `--accent`, `--muted-foreground`, `--destructive`, `--success`, `--ring` are published in `global.css`; `Card` (`ui/card.tsx`) and `buttonVariants` (`ui/button.tsx`) exist.
- Reference shell and states: `src/pages/results/index.astro:30-44` (Card, back link classes, heading), `src/components/results/ResultsList.astro:14-24` (failed branch markup, `buttonVariants({ variant: "outline", size: "lg" })`), and `src/pages/dev/kitchen-sink-results.astro` (kitchen-sink shape).
- Mistaken-character rows are the list rows of `ResultsList` without a link: `border-border bg-muted rounded-xl border px-4 py-3` (hover is not needed, they are not interactive).
- `Button asChild` does not work from Astro: use `buttonVariants()` on a plain `<a>` (`CLAUDE.md` `### UI`).
- `bg-cosmic` is token-derived (`global.css`), so the page wrapper keeps it.
- Two `text-5xl`/`text-3xl` sizes are standard Tailwind scale, not arbitrary values, and pass the check.
- `uniqueRomaji` and `KANA` lookups (`[id].astro:17-20`) stay; they move with the markup into the component.

## What We're NOT Doing

- `getResult`, `session-store.ts`, SQL, API routes, middleware, `results-format.ts`, `uniqueRomaji` (unchanged).
- `results/index.astro` and `ResultsList.astro` (closed change; not touched, not re-styled).
- A shared `BackLink`/`PageShell` or `ErrorNotice` (deferred again by decision: would touch hot-5/mastery and the closed list; the error shape stays a local copy in `ResultDetail`).
- Showing a dash for a `null` score: `score ?? 0` stays, same as the list (`ResultsList.astro:46-47`); null is not expected for completed sessions.
- A `success` badge for the perfect session (colour plus text is enough).
- Pagination, per-answer detail, delete/share actions, new tokens, `shadcn init`, a screenshot test runner, light theme.

## Implementation Approach

Contract before pixels, three phases (the token phase is N/A: every token exists). (1) the view reads tokens and components, with the body extracted into `ResultDetail.astro` so states can render without Supabase; (2) error state, perfect cue, kitchen sink and screenshots; (3) guard and rule. The scan must only fall phase after phase. Phases 1 and 2 touch only detail files; shared files (`check-hardcoded-ui.mjs`, `package.json` lint-staged, `CLAUDE.md`) are touched only in Phase 3 and re-read first because sibling changes (`auth-ui-cleanup`) edit them.

## Phase 1: View from tokens and components

### Overview

Replace every literal with a role token and the hand-built panel with `Card`; give the back link a visible focus ring; extract the body so it renders from props.

### Changes Required:

#### 1. Detail component

**File**: `src/components/results/ResultDetail.astro` (new)

**Intent**: Move the success and not-found markup out of the page so the page and the kitchen sink render the same component. Score heading block: plain `text-foreground` h1 "Session result", fraction `text-5xl font-bold text-foreground`, date and "Alphabet · Direction" in `text-muted-foreground`. Mistakes: h2 `text-muted-foreground text-sm font-medium`, rows `border-border bg-muted flex items-center justify-between rounded-xl border px-4 py-3`, kana `text-foreground text-3xl` with `lang="ja"`, romaji `text-muted-foreground text-lg`. Not-found: h1 `text-foreground text-2xl font-bold`, text `text-muted-foreground`.

**Contract**: `Props { result: SessionResult | null; failed?: boolean }` (`SessionResult` from `@/types`, `types.ts:58`). In this phase the component renders found or not-found only (`result === null` → not found); `failed` is added in Phase 2. It keeps `uniqueRomaji(result.mistakes)` and the `KANA.find(...)?.[session.alphabet]` lookup, `formatSessionDate(session.completedAt ?? session.createdAt)`, `ALPHABET_LABELS`/`DIRECTION_LABELS` and `{session.score ?? 0}/{session.total}` exactly as today.

#### 2. Page

**File**: `src/pages/results/[id].astro`

**Intent**: Panel becomes `Card className="w-full max-w-xl gap-0 rounded-2xl p-6 backdrop-blur-xl sm:p-8"`; the back link gets `text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 mb-4 inline-block self-start rounded-sm py-2 text-sm outline-none hover:underline focus-visible:ring-3` (same as `results/index.astro:34-38`); the body is `<ResultDetail result={result} />`.

**Contract**: Data code (`getResult`, guard, `Astro.response.status = 404`) unchanged in this phase; the page keeps the `bg-cosmic` wrapper and `min-h-dvh` layout. Use `ring-3`, not `ring-[3px]` (the check flags arbitrary values). The `Card` is `flex-col`, hence `self-start` on the link (otherwise the focus ring spans the card).

### Success Criteria:

#### Automated Verification:

- Hard-coded scan returns 0 lines (was 10): `node scripts/check-hardcoded-ui.mjs "src/pages/results/[id].astro" src/components/results/ResultDetail.astro`
- `[id].astro` imports `@/components/ui/card` and `ResultDetail`
- `src/lib` is untouched: `git diff --stat src/lib` is empty
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- With local Supabase, "before" (taken first, from `main` or `git stash`) and "after" screenshots of `/results/<id>` for an imperfect session, a perfect session and an unknown id, at 1280 px and 390 px, saved in `screens/` as `detail-<before|after>-<imperfect|perfect|notfound>-<desktop|mobile>.png`; each shade difference explained (heading no longer gradient, back link no longer purple, rows brighter 10% vs 5% white), no layout shift
- Keyboard: Tab shows the focus ring on the back link
- Signed out, `/results/<id>` redirects to `/auth/signin`
- Contrast of `text-muted-foreground` and `text-foreground` on `bg-card` and `bg-muted` is readable in the screenshots

**Implementation Note**: Pause for manual confirmation before Phase 2.

---

## Phase 2: States and visual gate

### Overview

The real error state, the perfect-session cue and a dev page that shows every state.

### Changes Required:

#### 1. Error state in page and component

**File**: `src/pages/results/[id].astro`, `src/components/results/ResultDetail.astro`

**Intent**: Replace the bare-text 500 and the uncaught throw with an in-layout error, separate from the 404. When `user`/`supabase` is missing or `getResult` throws, the page still renders inside the `Card` with the back link and `failed` set, status 500. The component's failed branch shows "Couldn't load this result." in `text-destructive font-medium` with `role="alert"`, a muted sentence ("Something went wrong on our side. Try again in a moment."), and a "Try again" link (`buttonVariants({ variant: "outline", size: "lg" })`) to the same URL. A session that does not exist or is not the user's still renders the not-found state with status 404 (smoke stays 404/404/200).

**Contract**: `try { result = id ? await getResult(supabase, user.id, id) : null } catch (error) { console.error("results: failed to load result", error); failed = true }` with the same `eslint-disable-next-line no-console` comment style as `results/index.astro:17-20`. Status: `failed` → 500, `result === null && !failed` → 404. Missing config shows the same generic message (no config detail to the user). Retry href is `Astro.url.pathname` (the page passes it in, or the component receives `retryHref`; the kitchen sink passes a fixed path). Message text carries the meaning, not colour alone.

#### 2. Perfect-session cue

**File**: `src/components/results/ResultDetail.astro`

**Intent**: A session with `score === total` shows the fraction in `text-success` and the message "Perfect session! Every character was recognised correctly." in `text-success` (was `text-green-200`); imperfect sessions keep `text-foreground` for the fraction and the review list.

**Contract**: Colour is not the only signal: the fraction text and the message stay. `score ?? 0` means a null score is never "perfect" unless `total` is 0 (not expected). No new token (`--success`).

#### 3. Kitchen sink

**File**: `src/pages/dev/kitchen-sink-results-detail.astro` (new)

**Intent**: Dev-only page rendering `ResultDetail` from fixtures in the real shell: imperfect session with mistakes (including a repeated romaji to prove dedupe), perfect session, session with a null score, not found, failed; plus the 7-state table.

**Contract**: `export const prerender = false`; returns 404 when `import.meta.env.PROD`; not in `PROTECTED_ROUTES`, not linked. Matrix: default (found), hover (back link and "Try again"; interaction), focus-visible (Tab through; interaction), disabled N/A (no control can be disabled), error (failed card), empty (not-found and the perfect session with no mistakes), loading N/A (server-rendered, data awaited before render, no layout shift). Fixtures use `SessionResult` from `@/types`; mistakes use romaji present in `KANA`. Modelled on `kitchen-sink-results.astro`.

#### 3b. Screenshots

**File**: `context/changes/results-detail-ui-cleanup/screens/`

**Intent**: Desktop and 390 px screenshots of the kitchen sink plus hover, focus and greyscale shots, and the real page with a forced failure.

**Contract**: `kitchen-sink-results-detail-<state>-<desktop|mobile>.png`, `detail-after-error-<desktop|mobile>.png`.

### Success Criteria:

#### Automated Verification:

- Hard-coded scan on `[id].astro`, `ResultDetail.astro` and `kitchen-sink-results-detail.astro` returns 0 lines
- `kitchen-sink-results-detail.astro` exports `prerender = false` and returns 200 in `npm run dev`, 404 on a production build served locally (`curl -s -o /dev/null -w '%{http_code}'`)
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`
- `npm run smoke` still passes (`scripts/smoke.mjs:274-276`: own 200, other user's 404, unknown id 404)

#### Manual Verification:

- Every cell of the 7-state matrix is shown or N/A with a reason; screenshots saved and listed in `change.md`
- Forcing a failure locally (stop Supabase or temporarily break `SUPABASE_URL`) shows the in-layout error with working "Try again" and back links and HTTP 500; an unknown id still shows the 404 card
- Focus ring visible on the back link and "Try again"
- A perfect session shows fraction and message in `text-success`, an imperfect one does not; the fraction is readable in greyscale
- A session with a repeated mistake shows that character once

**Implementation Note**: Pause for manual confirmation before Phase 3.

---

## Phase 3: Guard and rule

### Overview

Keep the next agent on the contract.

### Changes Required:

#### 1. Check and hook

**File**: `scripts/check-hardcoded-ui.mjs`, `package.json`

**Intent**: Add `src/pages/results/[id].astro`, `src/components/results/ResultDetail.astro` and `src/pages/dev/kitchen-sink-results-detail.astro` to `CLEANED_VIEWS` and to the `lint-staged` glob for `check-hardcoded-ui.mjs`.

**Contract**: Re-read both files first; append to what sibling changes have merged (the results-index and auth-ui-cleanup entries are present or coming), never overwrite. The glob must match all three paths (the `[id]` bracket is a glob character: verify with a staged file, or list the path via a `*`-free brace entry; do not assume).

#### 2. Rule

**File**: `CLAUDE.md` (`### UI`, outside any `10x-cli` block)

**Intent**: Extend the existing visual-gate line (it names `/dev/kitchen-sink-results` and `ResultsList`) with `/dev/kitchen-sink-results-detail` (result detail: `ResultDetail`, found, perfect, not found and error).

**Contract**: One short clause; no duplicate block; re-read the file first.

#### 3. Review

**File**: `context/changes/results-detail-ui-cleanup/reviews/`

**Intent**: Run `/10x-impl-review`; triage findings by user impact, fix or defer with a reason in `change.md`, recording the shared `BackLink`/`ErrorNotice` and `score ?? 0` as deferred.

### Success Criteria:

#### Automated Verification:

- `npm run check:ui` passes and includes the three detail files
- A deliberate literal (`bg-purple-600`) in `[id].astro` makes `node scripts/check-hardcoded-ui.mjs` exit non-zero (then reverted)
- Linting, types and build pass: `npm run lint`, `npx astro check`, `npm run build`

#### Manual Verification:

- Staging a detail file with a literal triggers the lint-staged check on commit
- `CLAUDE.md` mentions the detail gate and `ResultDetail`
- Review findings are fixed or listed as deferred in `change.md`

---

## Testing Strategy

### Unit Tests:

- None: no logic changes; `getResult`, `uniqueRomaji` and `results-format.ts` are untouched. The check script and the kitchen sink are the gates.

### Integration Tests:

- `npm run smoke` against a production preview (own result 200, other user's 404, unknown id 404).

### Manual Testing Steps:

1. Open an imperfect and a perfect session from `/results`, at 1280 px and 390 px; compare before/after.
2. Tab through the page; the back link (and "Try again") shows the `--ring` focus ring.
3. Open an unknown id (404 card) and break Supabase locally (500 card, retry works).
4. Signed out, `/results/<id>` redirects to `/auth/signin`.
5. Back link returns to `/results`.

## Performance Considerations

None: same SSR query; one extra Astro component, no client JS.

## Migration Notes

Presentation only; no data or API change. Rollback is reverting the page, component and dev page; the only behavioural change is the bare-text 500 becoming an in-layout error.

## References

- Closest precedent: `context/archive/2026-11-15-results-index-ui-cleanup/plan.md`, `src/pages/results/index.astro:30-44`, `src/components/results/ResultsList.astro:14-24`, `src/pages/dev/kitchen-sink-results.astro`
- Current view: `src/pages/results/[id].astro`, `src/lib/services/session-store.ts:185`, `src/types.ts:58`
- Guard: `scripts/check-hardcoded-ui.mjs:8-30`, `package.json:60-80`
- Smoke: `scripts/smoke.mjs:274-276`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: View from tokens and components

#### Automated

- [x] 1.1 Hard-coded scan on [id].astro and ResultDetail.astro returns 0 lines — d9e373a
- [x] 1.2 [id].astro imports Card and ResultDetail — d9e373a
- [x] 1.3 src/lib is untouched — d9e373a
- [x] 1.4 Linting, types and build pass — d9e373a

#### Manual

- [x] 1.5 Before/after screenshots at 1280 px and 390 px with differences explained — d9e373a
- [x] 1.6 Keyboard focus ring on the back link — d9e373a
- [x] 1.7 Signed-out redirect to /auth/signin — d9e373a
- [x] 1.8 Contrast of muted and foreground text on card and muted backgrounds is readable — d9e373a

### Phase 2: States and visual gate

#### Automated

- [x] 2.1 Hard-coded scan on the three detail files returns 0 lines — 8a25ebd
- [x] 2.2 Kitchen sink returns 200 in dev and 404 in production build — 8a25ebd
- [x] 2.3 Linting, types and build pass — 8a25ebd
- [x] 2.4 npm run smoke passes — 8a25ebd

#### Manual

- [x] 2.5 Every cell of the 7-state matrix shown or N/A with reason, screenshots saved — 8a25ebd
- [x] 2.6 Forced failure shows in-layout error with working links and HTTP 500, unknown id still 404 — 8a25ebd
- [x] 2.7 Focus ring visible on back link and Try again — 8a25ebd
- [x] 2.8 Perfect session fraction and message are text-success, imperfect is not, readable in greyscale — 8a25ebd
- [x] 2.9 A repeated mistake is shown once — 8a25ebd

### Phase 3: Guard and rule

#### Automated

- [x] 3.1 npm run check:ui passes and includes the three detail files — 739f900
- [x] 3.2 A deliberate literal makes the check exit non-zero — 739f900
- [x] 3.3 Linting, types and build pass — 739f900

#### Manual

- [x] 3.4 Staged literal triggers the lint-staged check on commit — 739f900
- [x] 3.5 CLAUDE.md mentions the detail gate and ResultDetail — 739f900
- [x] 3.6 Review findings fixed or deferred with reasons in change.md — 739f900
