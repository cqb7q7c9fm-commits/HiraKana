---
date: 2026-11-15T12:30:00+01:00
researcher: Claude
git_commit: 6a3db29
branch: main
repository: HiraKana
topic: "mastery-ui-cleanup: audit of /mastery against the design-token contract (10x-ui charges)"
tags: [research, codebase, ui, mastery, design-tokens]
status: complete
last_updated: 2026-11-15
last_updated_by: Claude
---

# Research: /mastery UI audit (10x-ui charges)

**Date**: 2026-11-15, **Git Commit**: 6a3db29 (uncommitted work of other changes present), **Branch**: main

## Research Question

Which hard-coded values, missing shared components and accidental-architecture issues does `src/pages/mastery.astro` have against the token and component contract in `src/styles/global.css` and `src/components/ui/`, and what has to be decided before planning?

## Summary

On the inspected file `src/pages/mastery.astro` (one Astro page, 0 React islands) the 10x-ui scan returns 11 lines, 0 role-token classes and 0 imports from `src/components/ui/`. Five charges (C1 to C5) follow. Strength is conveyed by label and symbol as well as colour (`mastery.astro:14-19`), so the colour change does not remove information. The only open design choice is the colour for `medium`: `global.css` has no warning/amber role (roles found: `destructive` l.28, `success` l.29, `primary`, `accent`, `muted-foreground`). The page has no real empty state: with zero stats it renders 13 groups of "New" markers (`mastery.ts:32-33,49-58`, `kana.ts:79-92`), which is valid output but gives no guidance.

## Detailed Findings

### Source -> views (tokens and components)

- Token roles available: `--card`, `--border`, `--secondary`, `--accent`, `--muted-foreground`, `--destructive`, `--success`, `--ring` (`src/styles/global.css:15-32`); published as `--color-*` (`:84-91`). No `warning`/`amber` role exists (grep of `global.css`).
- `src/components/ui/` holds `button.tsx`, `card.tsx`, `choice-button.tsx`, `LibBadge.astro` (the last is not a status badge; not read in depth). No `badge` component exists in this directory listing.
- `mastery.astro` imports only `Layout`, `buildGroupMastery`/`Strength`, `getCharStats` (`:2-4`); `dashboard.astro` is the precedent for `Card` and `buttonVariants()` from Astro (`dashboard.astro:3-4,14`).

### View -> source (the 11 scan lines)

- `mastery.astro:15-18` strength map: green/amber/red/white palette classes in `border-*`, `bg-*`, `text-*` (4 lines). Role mapping: strong -> `success`, weak -> `destructive`, new -> `border-border bg-secondary text-muted-foreground`, medium -> undecided.
- `:27` panel `border-white/10 bg-white/10 text-white` duplicates `Card` surface (`card.tsx:6`, `--card` is the same white 10%).
- `:28` back link `text-purple-300 hover:text-purple-100`.
- `:31` h1 gradient `from-blue-200 to-purple-200 bg-clip-text text-transparent`.
- `:46` group tile `border-white/10 bg-white/5`.
- `:54` and `:67` `text-blue-100/80` (equals `--muted-foreground`, `global.css:25`).
- `:56` "Mastered" `text-green-200` -> `text-success`.

### Architecture (category 3)

- Entry guard is correct: `/mastery` is in `PROTECTED_ROUTES` (`middleware.ts:5`) and an unauthenticated request is redirected (`:21-23`).
- `mastery.astro:8-10` returns a bare-text 500 when `user` or `supabase` is missing. This inspected branch is reachable only if config is missing; the same code exists in `hot-5.astro` and `results/index.astro` (not audited here).
- `getCharStats` throws on RPC error (`session-store.ts:218-222`), and the page does not catch it (`mastery.astro:11`). The archived plan decided not to swallow it (`archive/2026-11-14-group-mastery-view/plan.md:99`). Whether Astro shows a framework error page is not verified (gap).
- Empty case: no stats yields all-`new` groups, every group "0/N strong" (`mastery.ts:33,55-58`). Not a blank frame, but no hint to start practising.

## Charges

| #   | Category                 | Evidence                                                                 | User impact                                                                                                                | Proposed fix                                                                                                                  |
| --- | ------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| C1  | Missing tokens           | `mastery.astro:15-18,56` palette classes in `STRENGTH`                   | The strength colours cannot follow a theme change and drift from the `success`/`destructive` used in practice.             | Map to `success`, `destructive`, `secondary`/`muted-foreground`; decide `medium` (below).                                     |
| C2  | Missing shared component | `:27`, `:46` hand-built surfaces; `:21-22,36,49,69` repeated pill markup | Cards and pills diverge from `Card` and from other views.                                                                  | `Card` for panel and tiles; one local marker helper, or `npx shadcn@latest add badge` (check `ui/` first; it is not present). |
| C3  | Missing tokens           | `:28` purple back link                                                   | Link colour is the only purple text; hover jumps to a different shade.                                                     | `text-muted-foreground hover:text-foreground` (as in the practice plan).                                                      |
| C4  | Missing tokens           | `:31` gradient h1                                                        | Heading is lower contrast at the gradient's blue end than plain foreground.                                                | Plain `text-foreground`.                                                                                                      |
| C5  | Accidental architecture  | `:8-10`, `:11`, empty case above                                         | Missing config shows plain text; DB failure behaviour unverified; new user sees 13 identical "New" tiles without guidance. | Decide in plan: keep (consistent with other views) or add an empty hint with a `buttonVariants()` link to `/practice`.        |

Deferred (not this change): purple links in `hot-5.astro:22`, `results/index.astro:17`, `results/[id].astro:29`, `Topbar.astro` (all from grep of `purple-300` on 2026-11-15); the same panel/back-link/h1 pattern appears in `hot-5.astro:21-25` and `results/index.astro:16-20`. A shared page shell would remove it but spans three views.

## Code References

- `src/pages/mastery.astro:14-22` strength map, `SCALE`, `markerBase`
- `src/pages/mastery.astro:26-33` page surface, back link, h1
- `src/pages/mastery.astro:46-56,60-70` group tile and character rows
- `src/lib/mastery.ts:32-69` `strengthOf`, `buildGroupMastery` (logic out of scope)
- `src/middleware.ts:5,21-23` guard
- `src/styles/global.css:15-32,84-91` roles

## Architecture Insights

- Contract variant: existing design system, extended (same as `practice-ui-cleanup`). `Button asChild` does not work from Astro, so links use `buttonVariants()` (`CLAUDE.md` UI block).
- Status of a character is not colour-only: label text plus symbols ▲◆▼○ plus `aria-label` (`mastery.astro:14-19,49,69`; archived plan `:43,131`). Keep that when recolouring.

## Historical Context (from prior changes)

- `context/archive/2026-11-14-group-mastery-view/plan.md:43,131` - symbol plus label, scale distinguishable in greyscale: supported by the current markup.
- `context/archive/2026-11-14-group-mastery-view/plan.md:99` - `getCharStats` error is not swallowed: supported (`mastery.astro:11`).
- `context/archive/2026-11-14-practice-ui-cleanup/plan.md` - adds `--success`, `ChoiceButton`, kitchen-sink-practice; its `global.css` work is committed at `dffbf3f` (p2), later phases still in progress.

## Related Research

- `context/archive/2026-11-14-practice-ui-cleanup/research.md`; `context/archive/2026-11-15-hot-5-ui-cleanup/change.md` (same panel pattern).

## Open Questions

1. `medium` colour: add `--warning` (amber-300, mirrors `--success`) to `global.css`, or render `medium` with an existing role (e.g. `primary`/`accent`) and rely on the ◆ symbol? Adding the token touches `global.css`, shared with the other change; sequence after practice-ui-cleanup p5.
2. `Badge`: add via shadcn (new dependency-free file in `ui/`) or one local marker class set in the page? A `Badge` would also serve hot-5/results later.
3. Empty hint (C5): in scope or deferred?
4. Gap: behaviour on an RPC failure was not run; verify in the plan's state phase.
5. Kitchen sink coverage: `/dev/kitchen-sink-mastery` fixtures from `buildGroupMastery` (pure function) are feasible; the page itself reads session data, so fixtures need the markup extracted or duplicated.
