---
date: 2026-11-15T12:21:53+01:00
researcher: Claude (Sonnet 5.5)
git_commit: 6a3db29088c664a9f30a784bd1408bd9a593a245
branch: main
repository: HiraKana
topic: "Audit of src/pages/hot-5.astro against the design-system contract (10x-ui)"
tags: [research, ui, hot-5, tokens, shadcn, tailwind]
status: complete
last_updated: 2026-11-15
last_updated_by: Claude (Sonnet 5.5)
---

# Research: hot-5.astro vs the design-system contract

**Date**: 2026-11-15T12:21:53+01:00
**Git Commit**: 6a3db29 (main; working tree has uncommitted `practice-ui-cleanup` edits, an untracked `mastery-ui-cleanup/` folder and this change)

## Research Question

Which charges (missing tokens, missing shared component, accidental architecture) apply to `src/pages/hot-5.astro`, in both directions (source → view, view → source), so `/10x-plan` can phase a cleanup (not a restyle)?

## Summary

`hot-5.astro` is a ~55-line single Astro page that reads no token and no component from the design system: the hard-coded scan hits 8 lines (21, 22, 25, 30, 33, 42, 46, 50), there are 0 token-role classes and 0 imports from `src/components/ui/`. Meanwhile the contract it should follow now exists and is proven by two sibling views: `dashboard.astro` and `practice.astro` already use `Card`, `buttonVariants()` and role tokens. Four charges below (C1-C4) plus one deferred (C5). Evidence was read locally (one view, no sub-agents); the scan and greps cover only the files named in each claim.

Corrections to the `change.md` pre-audit: the scan reports **8 lines** (some lines carry several literals), matching the count in `change.md`; "empty/error need real states" refined: the **empty** state is already a real state (text + CTA, `:28-36`), the **error** state is missing (see C3).

## Detailed Findings

### Source → view (where values and components live)

- Values: `src/styles/global.css:16-32` hold `--card`, `--muted-foreground`, `--primary`, `--ring`, `--border`, `--secondary`, `--accent`, `--destructive`, `--success`, published as `--color-*` at `:75-91` (correct `:root` → `@theme inline` split). `--success` was added by `practice-ui-cleanup` p2 (`global.css:9,29`).
- `bg-cosmic` (`global.css:107-109`) is now built from `var(--background)`/`var(--popover)`, i.e. already token-derived; `hot-5.astro:20` using it is correct, not a charge.
- Components: `src/components/ui/` contains `button.tsx` (exports `buttonVariants`), `card.tsx`, `choice-button.tsx`, `LibBadge.astro`. `hot-5.astro` imports none of them (imports at `:2-5` are `Layout`, `KANA`, `rankHotFive`, `getCharStats`).
- Reference implementations in this repo for the same shell: `practice.astro:8-18` (`Card className="w-full max-w-xl gap-0 rounded-2xl p-6 backdrop-blur-xl sm:p-8"` + back link `text-muted-foreground hover:text-foreground mb-4 inline-block py-2 text-sm hover:underline`) and `dashboard.astro:5-12,19-21` (`buttonVariants({...})` on `<a>` with `class:list`, `h1 class="text-foreground …"`).

### View → source (hot-5.astro)

- `:21` panel `rounded-2xl border border-white/10 bg-white/10 p-6 text-white backdrop-blur-xl …` → `Card` (`bg-card text-card-foreground border`), same as `practice.astro:9`.
- `:22` back link `text-purple-300 hover:text-purple-100` → `text-muted-foreground hover:text-foreground` (as `practice.astro:11`).
- `:25` h1 gradient `from-blue-200 to-purple-200 bg-clip-text text-transparent` → `text-foreground` (as `dashboard.astro:15`); the gradient has no token.
- `:30` and `:50` `text-blue-100/80` → `text-muted-foreground` (`global.css:25`).
- `:33` CTA `rounded-lg bg-purple-600 px-6 py-3 … hover:bg-purple-500` → `buttonVariants({ size: "lg" })` on the `<a>` (`Button asChild` does not work from Astro, per `CLAUDE.md`).
- `:42` row `border-white/10 bg-white/5` → `border-border bg-muted` or similar (`--muted` is `oklch(1 0 0 / 10%)`, `global.css:24`); no 5% token exists, so a row is either `bg-muted` (slightly brighter than now) or a nested `Card`. Decision for plan.
- `:46` rank number `text-purple-300` → no exact role: `text-primary` is purple-600 (`global.css:20`) on a dark surface, `text-muted-foreground` or `text-foreground` are the safe choices. Contrast must be checked in the gate.

### Interaction states

- `hot-5.astro` defines `hover:` on the back link (`:22`) and the CTA (`:33`) and `focus-visible` nowhere (grep `focus` on the file: 0 hits). Keyboard focus falls back to the global `outline-ring/50` (`global.css:115`). Adopting `buttonVariants()` gives the CTA the `focus-visible:ring-[3px]` ring (`button.tsx:8`); the back link needs `focus-visible` classes (not covered by `practice.astro:11` either: that is a shared gap, see C5).
- Rows are a non-interactive `<ol>` (`:39-56`): hover/disabled N/A.
- Loading: N/A (SSR, data is awaited before render, `:13`).
- Empty: exists (`:28-36`), but its CTA is hand-built (C2).
- Error: see C3.

### Entry point / architecture

- `/hot-5` is in `PROTECTED_ROUTES` (`middleware.ts:5`); a logged-out request is redirected to `/auth/signin` (`middleware.ts:21-23`), so `user` is non-null in the page. The `!user || !supabase` guard (`hot-5.astro:7-10`) can only trigger when Supabase is not configured and returns a bare-text `500` (`"Supabase is not configured"`), outside the layout. `mastery.astro:7-10` has the identical guard.
- `getCharStats` throws on an RPC error (`session-store.ts:221`) and `hot-5.astro:12` does not catch it. On this inspected path a failed query yields the framework default 500 page, not an in-layout error state with a way back to the dashboard.
- Entry via link: the dashboard links to it (`dashboard.astro:25-27`, label "Hot-5" while the page title is "Hot 5": spelling mismatch, copy only).
- Row `aria-label` (`:43`) on a `<li>` replaces the visible content for screen readers: a semantics smell but accessible; not a charge for the cleanup.
- Agent rules: `CLAUDE.md` already has the `### UI` block and `scripts/check-hardcoded-ui.mjs:8` lists only `dashboard.astro` and `dev/kitchen-sink.astro`; `package.json` `lint-staged` (`:64`) has the same two paths. No rule encourages one-off values. `hot-5.astro` is not covered, so the next agent can regress it unnoticed. (`practice-ui-cleanup` and `mastery-ui-cleanup` will also edit these two lists: merge-conflict risk.)

## Charges

| # | Category | Evidence (file:line) | User impact | Fix / phase |
|---|---|---|---|---|
| C1 | Missing tokens | `hot-5.astro:21,22,25,30,33,42,46,50` palette/white-alpha classes (8 scan lines, 0 token roles) | Page ignores theme changes; colours drift from dashboard/practice when navigating | Phase tokens/view: replace by role tokens (`bg-card`, `border-border`, `text-muted-foreground`, `text-foreground`); decide row surface (`bg-muted`) and rank colour; no new token expected |
| C2 | Missing shared component | `:21` hand-built panel (→ `Card`, `ui/card.tsx`); `:33` hand-built CTA (→ `buttonVariants()` on `<a>`, `ui/button.tsx`) | CTA has no focus-visible ring and no disabled/hover consistency; panel diverges from `practice.astro:9` | Phase view: import `Card`, `buttonVariants`; no `shadcn add` needed |
| C3 | Accidental architecture | `hot-5.astro:7-10` bare-text 500 outside layout; `:12` uncaught `getCharStats` throw (`session-store.ts:221`) | User with a failed query sees a framework error page with no way back; a missing-config user sees plain text | Phase states: in-layout error state (token `destructive`, text + back link), keep the guard in a layout-wrapped form; check `mastery-ui-cleanup` for the same fix to avoid divergence |
| C4 | Accidental architecture (guard) | `check-hardcoded-ui.mjs:8` and `package.json:64` do not list `hot-5.astro` | Next agent can reintroduce literals unnoticed | Phase guard: add to `CLEANED_VIEWS` and `lint-staged` (coordinate with the two sibling changes) |
| C5 | Missing tokens (shared) | Back link repeated per view (`hot-5.astro:22`, `mastery.astro:30`, `practice.astro:11`); no `focus-visible` style on it | Keyboard users get no visible focus on "← Back to dashboard" | **Deferred** as a shared component (a `BackLink`); in this change only fix the local link with `focus-visible` classes, record the rest |

## Code References

- `src/pages/hot-5.astro:7-13` - guard and data fetch (C3)
- `src/pages/hot-5.astro:19-58` - markup, scan hits listed above
- `src/styles/global.css:16-32,75-91,107-109` - values, published tokens, `bg-cosmic`
- `src/components/ui/card.tsx:5-11` - `Card` (default `gap-6 rounded-xl border py-6`)
- `src/components/ui/button.tsx:8,31-37` - `buttonVariants`, focus-visible, sizes
- `src/pages/practice.astro:8-18`, `src/pages/dashboard.astro:5-12` - cleaned reference shells
- `src/middleware.ts:5,21-23` - protected route and redirect
- `src/lib/services/session-store.ts:218-224` - `getCharStats` throws on RPC error
- `scripts/check-hardcoded-ui.mjs:8`, `package.json:64-66` - guard lists

## Architecture Insights

- The design-system contract is now complete for this view: no new token and no new component are required; this is the smallest of the three UI cleanups.
- `Card` defaults (`gap-6 py-6`) need the same override `practice.astro:9` uses (`gap-0 … p-6 sm:p-8`) to keep the current spacing.
- Sibling `mastery-ui-cleanup` (untracked, status new) has the same panel/back-link/h1/guard patterns (`mastery.astro:7-10,29-33`), so the decisions for C1/C3 should match.

## Historical Context (from prior changes)

- `context/archive/2026-11-14-dashboard-ui-cleanup/research.md` - same audit format; charge C5 there deferred other views (`bg-cosmic`, purple back-links), which this change now picks up for `/hot-5`.
- `context/archive/2026-11-14-hot-five-difficult-chars/plan.md` - original feature (ranking logic `src/lib/hot-five.ts`, out of scope here).
- `context/changes/practice-ui-cleanup/change.md` - `--success` token and the 7-state matrix approach; still `implementing`.
- `context/changes/mastery-ui-cleanup/change.md` - parallel cleanup, asks to agree on shared token/component edits.

## Related Research

- `context/archive/2026-11-14-dashboard-ui-cleanup/research.md`
- `context/changes/practice-ui-cleanup/research.md`

## Open Questions

1. Row surface and rank colour (C1): `bg-muted` + `text-muted-foreground`/`text-foreground`, or nested `Card`? Decide in plan, verify contrast in the screenshot gate.
2. Error state (C3): one shared approach with `mastery-ui-cleanup` (catch around `getCharStats`, render in-layout message), or per view?
3. Kitchen sink: extend `src/pages/dev/kitchen-sink.astro` with a hot-5 section (empty / list / error), or a separate dev page like `kitchen-sink-practice.astro` (untracked)? Rendering requires the view body to be extractable (e.g. a `HotFiveList.astro` component) so states can be shown without Supabase.
4. Copy: "Hot-5" (dashboard) vs "Hot 5" (title/h1): unify? (copy-only, not a token issue)
