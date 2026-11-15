---
date: 2026-11-15T12:40:00+01:00
researcher: Claude (Sonnet 5.5)
git_commit: 8ad59154a563e01b3a221cb3fa06208559d92d4e
branch: main
repository: HiraKana
topic: "Audit of src/pages/results/index.astro against the design-system contract (10x-ui)"
tags: [research, ui, results, tokens, shadcn, tailwind]
status: complete
last_updated: 2026-11-15
last_updated_by: Claude (Sonnet 5.5)
---

# Research: results/index.astro vs the design-system contract

**Date**: 2026-11-15T12:40:00+01:00
**Git Commit**: 8ad5915 (main; working tree has uncommitted `hot-5-ui-cleanup` and `mastery-ui-cleanup` edits)

## Research Question

Which charges (missing tokens, missing shared component, accidental architecture) apply to `src/pages/results/index.astro`, in both directions (source → view, view → source), so `/10x-plan` can phase a cleanup (not a restyle)?

## Summary

`results/index.astro` is a 59-line Astro page that reads no token role and no component from the design system: the hard-coded scan hits 7 lines (16, 17, 20, 25, 28, 39, 42), there are 0 token-role classes and 0 imports from `src/components/ui/`. The contract exists and is proven by `dashboard.astro`, `practice.astro` and the in-progress `hot-5.astro` / `mastery.astro` (all use `Card`, role tokens, and a back link with `focus-visible`). Five charges (C1-C5) plus one deferred (C6). Evidence was read locally (one view, no sub-agents); scan and greps cover only the files named in each claim.

Correction to my pre-audit message: the 7 scan lines are 16, 17, 20, 25, 28, 39, 42 (earlier I listed 17, 20, 25, 28, 42 and missed 16 and 39). Count (7) was right.

## Detailed Findings

### Source → view

- Values: `src/styles/global.css:12-35` define `--card`, `--muted`, `--muted-foreground`, `--primary`, `--ring`, `--border`, `--destructive`, `--success`, `--warning`, published as `--color-*` at `:75-94` (correct `:root` → `@theme inline` split). `bg-cosmic` (`:110-112`) is built from `var(--background)`/`var(--popover)`, so `index.astro:15` using it is not a charge.
- Components: `src/components/ui/` has `badge.tsx`, `button.tsx` (`buttonVariants`), `card.tsx`, `choice-button.tsx`, `spinner.tsx`, `LibBadge.astro`. `results/index.astro` imports none of them (imports at `:2-4` are `Layout`, `listResults`, `results-format`).
- Reference shell: `hot-5.astro:36-46` (`Card className="w-full max-w-xl gap-0 rounded-2xl p-6 backdrop-blur-xl sm:p-8"`, back link with `focus-visible:ring-3`, plain `text-foreground` h1) and `HotFiveList.astro:15-29` (in-layout error with `role="alert"`, empty state with `buttonVariants({ size: "lg" })` CTA, rows `border-border bg-muted rounded-xl border px-4 py-3`). Token-role class usage per view (grep of `bg|text|border-(card|muted|muted-foreground|foreground|primary|destructive|success|warning|border)`): dashboard 2, hot-5 3, mastery 3, practice 2, results/index 0, results/[id] 0.

### View → source (results/index.astro)

- `:16` panel `rounded-2xl border border-white/10 bg-white/10 p-6 text-white backdrop-blur-xl …` → `Card` (`bg-card text-card-foreground border`), same override as `hot-5.astro:37`.
- `:17` back link `text-purple-300 hover:text-purple-100` → `text-muted-foreground hover:text-foreground` plus `focus-visible:ring-ring/50 rounded-sm outline-none focus-visible:ring-3` (as `hot-5.astro:38-41`).
- `:20` h1 gradient `from-blue-200 to-purple-200 bg-clip-text text-transparent` → plain `text-foreground` (the gradient has no token; hot-5 and dashboard dropped it).
- `:25` `text-blue-100/80` → `text-muted-foreground` (`global.css:25`).
- `:28` CTA `rounded-lg bg-purple-600 … hover:bg-purple-500` → `buttonVariants({ size: "lg" })` on the `<a>` (`Button asChild` does not work from Astro, per `CLAUDE.md`).
- `:39` session row `border-white/10 bg-white/5 hover:bg-white/10` → `border-border bg-muted` with a token hover; no 5% surface token exists, same open decision as hot-5 (row = `bg-muted`, hover = `hover:bg-accent`, since `--accent` is 20% white, `global.css:26`).
- `:42` `text-blue-100/70` → `text-muted-foreground`.
- Unflagged by the scan but token-less: the score `text-2xl font-bold` (`:49`) and body `text-white` (`:16`) inherit/hard-code foreground; `text-foreground` covers both.

### Interaction states

- Hover exists on the back link (`:17`), CTA (`:28`) and row links (`:39`). `focus-visible`: 0 occurrences in the file (grep `focus` → 0). Keyboard focus falls back to the global `outline-ring/50` (`global.css:116`). `buttonVariants()` gives the CTA the ring (`button.tsx:8`); the back link and the row `<a>` (`:37-40`, the main interactive element of the page, up to 20 of them) have none of their own.
- Disabled: N/A (only links). Loading: N/A (SSR, data awaited at `:11`).
- Empty: exists (`:23-32`: text + CTA) but the CTA is hand-built (C2).
- Error: missing (C3).

### Entry point / architecture

- `/results` is in `PROTECTED_ROUTES` (`middleware.ts:5`); anonymous requests redirect to `/auth/signin` (`middleware.ts:21-23`), asserted by smoke (`scripts/smoke.mjs:265`), so `user` is non-null in the page. The `!user || !supabase` guard (`index.astro:8-10`) can only trigger when Supabase is not configured and returns bare-text `500` outside the layout. `[id].astro:10-12` has the identical guard.
- `listResults` throws on a query error (`session-store.ts:204`, `throw new Error("Failed to list sessions: …")`) and `index.astro:11` does not catch it. On this inspected path a failed query yields the framework default 500, not an in-layout message with a way back. The hot-5 change fixes the same pattern (`hot-5-ui-cleanup/research.md` C3, `hot-5.astro:13-32`).
- Direct link: `/results` is reached from `dashboard.astro:27`, `SummaryStep.tsx:112` ("View history") and `Topbar.astro:16`; the last one still uses `text-purple-300` but is out of scope (not this view).
- The list is capped at 20 (`listResults(..., limit = 20)`, `session-store.ts:196`) with no indicator, so a user with more than 20 completed sessions sees the newest 20 and no hint that older ones exist. This is product behaviour, noted as deferred (C6), not a styling charge.
- Smoke covers `/results` for anon (302) and signed-in (200) (`smoke.mjs:265-266`); it checks status only, not markup, so the cleanup is not protected by it.
- Agent rules: `CLAUDE.md` `### UI` already states the contract; no rule encourages one-off values. `results/*` is not in `CLEANED_VIEWS` (`scripts/check-hardcoded-ui.mjs:8-20`). Three sibling changes (`practice-ui-cleanup` archived; `hot-5-ui-cleanup`, `mastery-ui-cleanup` active) edit the same lists: re-read before editing.

## Charges

| # | Category | Evidence (file:line) | User impact | Fix / phase |
|---|---|---|---|---|
| C1 | Missing tokens | `index.astro:16,17,20,25,28,39,42` palette/white-alpha classes (7 scan lines, 0 token roles) | Page ignores theme changes and drifts from dashboard/practice/hot-5 when navigating | Phase tokens/view: role tokens (`bg-card`, `border-border`, `text-muted-foreground`, `text-foreground`); row surface `bg-muted`, hover `hover:bg-accent`; no new token expected |
| C2 | Missing shared component | `:16` hand-built panel (→ `Card`); `:28` hand-built CTA (→ `buttonVariants()`); `:37-52` row copies the muted surface by hand | CTA has no focus ring; list rows, the main click target, show hover but no visible keyboard focus | Phase view: import `Card`, `buttonVariants`; row link gets `focus-visible:ring-ring/50 focus-visible:ring-3`; no `shadcn add` needed |
| C3 | Accidental architecture | `index.astro:8-10` bare-text 500 outside the layout; `:11` uncaught `listResults` throw (`session-store.ts:204`) | A failed query shows a framework error page with no way back; missing-config shows plain text | Phase states: in-layout error state (`text-destructive`, `role="alert"`, Try again + back link), status 500, same shape as `HotFiveList.astro:15-22`; extract the list into a component so states render without Supabase |
| C4 | Accidental architecture (guard) | `check-hardcoded-ui.mjs:8-20` and `package.json` lint-staged do not list `results/index.astro` | Next agent can reintroduce literals unnoticed | Phase guard: add to `CLEANED_VIEWS` and lint-staged (re-read first, siblings edit them) |
| C5 | Missing shared component (state) | Result score `:49` is one neutral `text-2xl` number; no good/bad cue | User scanning the history cannot tell perfect from poor sessions without reading each fraction | Phase states: optional `text-success` when `score === total` (token exists, `global.css:29`); ensure the cue is not colour-only (the fraction stays). Plan decision |
| C6 | Product (deferred) | `session-store.ts:196` cap 20, no indicator or pagination (`index.astro:11`) | Users with more than 20 sessions cannot see older ones | **Deferred**: product change (pagination or "latest 20" note), not a token or component issue |

Shared and deferred: the repeated shell + back link across `results/index`, `results/[id]`, `hot-5`, `mastery`, `practice` is not extracted (a `BackLink`/`PageShell` component is deferred, same as C5 in `hot-5-ui-cleanup`); in this change only the local link gets `focus-visible`.

## Code References

- `src/pages/results/index.astro:8-11` - guard and data fetch (C3)
- `src/pages/results/index.astro:14-59` - markup; scan hits at 16, 17, 20, 25, 28, 39, 42
- `src/lib/services/session-store.ts:196-206` - `listResults` (limit 20, throws on error)
- `src/styles/global.css:12-35,75-94,110-112` - values, published tokens, `bg-cosmic`
- `src/components/ui/card.tsx:5-11` - `Card` (default `gap-6 rounded-xl border py-6`)
- `src/components/ui/button.tsx:8,31-37` - `buttonVariants`, focus ring, sizes
- `src/pages/hot-5.astro:35-47`, `src/components/HotFiveList.astro:15-49` - reference shell, error, empty, rows
- `src/middleware.ts:5,21-23` - protected route and redirect
- `scripts/smoke.mjs:265-269` - results routes covered by status only
- `scripts/check-hardcoded-ui.mjs:8-20` - guard list

## Architecture Insights

- The contract is complete for this view: no new token and no new component is required; reuse mirrors `hot-5-ui-cleanup` almost 1:1, so decisions (row surface, error shape, kitchen-sink layout) should be copied from it to keep the three list views consistent.
- Extract the list into `src/components/results/ResultsList.astro` (props: `sessions`, `failed`) so the kitchen sink can render list/empty/error without Supabase, as `HotFiveList.astro` does. `[id].astro` (next change) can reuse the date/label helpers (`results-format.ts`) it already shares.
- `Card` defaults (`gap-6 py-6`) need the override `hot-5.astro:37` uses to keep current spacing.

## Historical Context (from prior changes)

- `context/changes/hot-5-ui-cleanup/research.md` and `plan.md` - same audit, same fix pattern (supported: charges C1-C4 map directly; the row surface and rank colour questions are the same open question here).
- `context/changes/mastery-ui-cleanup/research.md` - parallel cleanup; error-state approach should match.
- `context/archive/2026-11-14-save-session-results/plan.md` - original feature (history list, cap 20); `src/lib/results-format.ts` out of scope.
- `context/archive/2026-11-14-practice-ui-cleanup` - origin of `--success` and the 7-state matrix approach.

## Related Research

- `context/changes/hot-5-ui-cleanup/research.md`
- `context/changes/mastery-ui-cleanup/research.md`

## Open Questions

1. Row surface/hover (C1): `bg-muted` + `hover:bg-accent` (as proposed) vs nested `Card`; verify contrast in the screenshot gate.
2. Perfect-session cue (C5): `text-success` on the fraction when `score === total`, or leave neutral and drop C5?
3. Error state (C3): reuse the exact `HotFiveList` shape, or share a tiny `ErrorNotice` component across hot-5/results/mastery (would touch sibling changes)?
4. Kitchen sink: separate dev page `kitchen-sink-results.astro` (like hot-5) covering list / long labels / empty / error; the detail view gets its own in the next change.
